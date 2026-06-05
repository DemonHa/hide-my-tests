import { defaultPatterns, loadSettings, normalizeSettings, saveSettings } from "./settings";
import type {
  ActionStatus,
  ContentMessage,
  ContentMessageType,
  ExtensionMode,
  ExtensionSettings,
} from "./types";

function requiredElement<ElementType extends Element>(selector: string) {
  const element = document.querySelector<ElementType>(selector);
  if (!element) {
    throw new Error(`Popup markup is missing ${selector}.`);
  }

  return element;
}

const patternsInput = requiredElement<HTMLTextAreaElement>("#patterns");
const autoRunInput = requiredElement<HTMLInputElement>("#auto-run");
const confirmMarkInput = requiredElement<HTMLInputElement>("#confirm-mark");
const previewButton = requiredElement<HTMLButtonElement>("#preview");
const applyButton = requiredElement<HTMLButtonElement>("#apply");
const clearButton = requiredElement<HTMLButtonElement>("#clear");
const resetPatternsButton = requiredElement<HTMLButtonElement>("#reset-patterns");
const statusSummary = requiredElement<HTMLParagraphElement>("#status-summary");
const matchesList = requiredElement<HTMLUListElement>("#matches");
const modeInputs = Array.from(document.querySelectorAll<HTMLInputElement>("input[name='mode']"));

function getSelectedMode(): ExtensionMode {
  return modeInputs.find((input) => input.checked)?.value === "markViewed"
    ? "markViewed"
    : "filter";
}

function renderSettings(settings: ExtensionSettings) {
  patternsInput.value = settings.patterns.join("\n");
  autoRunInput.checked = settings.autoRun;
  confirmMarkInput.checked = settings.confirmBeforeMarkViewed;

  for (const input of modeInputs) {
    input.checked = input.value === settings.mode;
  }

  updateActionText();
}

function readSettingsFromForm() {
  return normalizeSettings({
    patterns: patternsInput.value.split(/\r?\n/),
    mode: getSelectedMode(),
    autoRun: autoRunInput.checked,
    showBadge: true,
    confirmBeforeMarkViewed: confirmMarkInput.checked,
  });
}

function updateActionText() {
  const mode = getSelectedMode();
  applyButton.textContent =
    mode === "markViewed" ? "Mark matching files viewed" : "Hide matching files";
  clearButton.hidden = mode !== "filter";
  autoRunInput.disabled = mode !== "filter";
}

async function getActiveTabId() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    throw new Error("No active browser tab found.");
  }

  return tab.id;
}

function isMissingReceiverError(error: unknown) {
  return (
    error instanceof Error &&
    (error.message.includes("Could not establish connection") ||
      error.message.includes("Receiving end does not exist"))
  );
}

async function ensureContentScript(tabId: number) {
  await chrome.scripting.insertCSS({
    target: { tabId },
    files: ["content.css"],
  });

  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["content.js"],
  });
}

async function sendContentMessage(
  type: ContentMessageType,
  settings: ExtensionSettings,
): Promise<ActionStatus> {
  const tabId = await getActiveTabId();
  const message: ContentMessage = { type, settings } as ContentMessage;

  try {
    return await chrome.tabs.sendMessage(tabId, message);
  } catch (error) {
    if (!isMissingReceiverError(error)) {
      throw error;
    }

    await ensureContentScript(tabId);
    return await chrome.tabs.sendMessage(tabId, message);
  }
}

function renderStatus(status: ActionStatus) {
  matchesList.replaceChildren();

  if (!status.isGitHubPullFilesPage) {
    statusSummary.textContent = status.message ?? "Open a GitHub PR files page to begin.";
    return;
  }

  if (status.totalFileCount === 0) {
    statusSummary.textContent =
      "Connected, but no GitHub file blocks were detected on this page. Scroll or refresh the Files changed tab, then try again.";
    return;
  }

  const markedText =
    status.markedViewedCount > 0 ? ` Marked ${status.markedViewedCount} viewed.` : "";
  statusSummary.textContent = `${status.matchedCount} match${
    status.matchedCount === 1 ? "" : "es"
  } across ${status.totalFileCount} files, ${status.hiddenCount} hidden, ${
    status.viewedCount
  } viewed.${markedText}`;

  const visiblePaths =
    status.matches.length > 0 ? status.matches.map((match) => match.path) : status.detectedPaths;

  for (const path of visiblePaths.slice(0, 5)) {
    const item = document.createElement("li");
    item.textContent = path;
    matchesList.append(item);
  }

  if (visiblePaths.length > 5) {
    const item = document.createElement("li");
    item.textContent = `+ ${visiblePaths.length - 5} more`;
    matchesList.append(item);
  }
}

function renderError(error: unknown) {
  const message = error instanceof Error ? error.message : "Unable to reach this page.";
  statusSummary.textContent = message.includes("Could not establish connection")
    ? "Open or reload a GitHub PR files page to use the extension."
    : message;
  matchesList.replaceChildren();
}

async function saveFormSettings() {
  return await saveSettings(readSettingsFromForm());
}

async function runCommand(type: ContentMessageType) {
  const settings = await saveFormSettings();

  if (type === "MARK_VIEWED" && settings.confirmBeforeMarkViewed) {
    const confirmed = window.confirm(
      `Mark files matching ${settings.patterns.join(", ")} as viewed on this PR?`,
    );
    if (!confirmed) {
      return;
    }
  }

  try {
    statusSummary.textContent = "Running...";
    matchesList.replaceChildren();
    renderStatus(await sendContentMessage(type, settings));
  } catch (error) {
    renderError(error);
  }
}

for (const input of modeInputs) {
  input.addEventListener("change", () => {
    updateActionText();
    void saveFormSettings();
  });
}

patternsInput.addEventListener("change", () => {
  void saveFormSettings();
});

autoRunInput.addEventListener("change", () => {
  void saveFormSettings();
});

confirmMarkInput.addEventListener("change", () => {
  void saveFormSettings();
});

resetPatternsButton.addEventListener("click", () => {
  patternsInput.value = defaultPatterns.join("\n");
  void saveFormSettings();
});

previewButton.addEventListener("click", () => {
  void runCommand("PREVIEW");
});

applyButton.addEventListener("click", () => {
  void runCommand(getSelectedMode() === "markViewed" ? "MARK_VIEWED" : "APPLY_FILTER");
});

clearButton.addEventListener("click", () => {
  void runCommand("CLEAR_FILTER");
});

async function initialize() {
  const settings = await loadSettings();
  renderSettings(settings);

  try {
    renderStatus(await sendContentMessage("GET_STATUS", settings));
  } catch (error) {
    renderError(error);
  }
}

void initialize();
