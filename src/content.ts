import { createPathMatcher } from "./glob";
import {
  clearFilter,
  clearPreview,
  getGitHubFileBlocks,
  hiddenAttribute,
  hiddenClassName,
  isGitHubPullFilesPage,
  previewClassName,
} from "./github";
import { loadSettings } from "./settings";
import type { ActionStatus, ContentMessage, ExtensionSettings, FileMatch } from "./types";

declare global {
  interface Window {
    __hideMyTestsMessageListener?: (
      message: ContentMessage,
      sender: chrome.runtime.MessageSender,
      sendResponse: (response?: ActionStatus) => void,
    ) => void;
    __hideMyTestsObserver?: MutationObserver;
  }
}

function getMatches(settings: ExtensionSettings) {
  const matchesPath = createPathMatcher(settings.patterns);

  return getGitHubFileBlocks().filter((file) => matchesPath(file.path));
}

function toFileMatch(file: ReturnType<typeof getGitHubFileBlocks>[number]): FileMatch {
  return {
    path: file.path,
    hidden: file.block.hasAttribute(hiddenAttribute),
    viewed: file.isViewed,
    canMarkViewed: Boolean(file.viewedButton),
  };
}

function createStatus(
  settings: ExtensionSettings,
  markedViewedCount = 0,
  message?: string,
): ActionStatus {
  const files = getGitHubFileBlocks();
  const matches = getMatches(settings);
  const fileMatches = matches.map(toFileMatch);

  return {
    isGitHubPullFilesPage: isGitHubPullFilesPage(),
    totalFileCount: files.length,
    matchedCount: matches.length,
    hiddenCount: fileMatches.filter((file) => file.hidden).length,
    viewedCount: fileMatches.filter((file) => file.viewed).length,
    markedViewedCount,
    matches: fileMatches,
    detectedPaths: files.map((file) => file.path),
    message,
  };
}

function preview(settings: ExtensionSettings) {
  clearPreview();
  for (const file of getMatches(settings)) {
    if (file.block.hasAttribute(hiddenAttribute) || file.block.querySelector(`[${hiddenAttribute}]`)) {
      continue;
    }

    file.block.classList.add(previewClassName);
  }

  return createStatus(settings);
}

function canHideFileBlock(block: HTMLElement) {
  if (block.hasAttribute(hiddenAttribute)) {
    return false;
  }

  // If a container contains an already hidden file, do not hide the container
  // on a later run. This keeps the action idempotent.
  return !block.querySelector(`[${hiddenAttribute}]`);
}

function applyFilter(settings: ExtensionSettings) {
  clearPreview();
  for (const file of getMatches(settings)) {
    if (!canHideFileBlock(file.block)) {
      continue;
    }

    file.block.classList.add(hiddenClassName);
    file.block.setAttribute(hiddenAttribute, "true");
  }

  return createStatus(settings);
}

function markViewed(settings: ExtensionSettings) {
  clearPreview();
  let markedViewedCount = 0;

  for (const file of getMatches(settings)) {
    if (!file.viewedButton) {
      continue;
    }

    file.viewedButton.click();
    markedViewedCount += 1;
  }

  return createStatus(settings, markedViewedCount);
}

function handleMessage(message: ContentMessage): ActionStatus {
  if (!isGitHubPullFilesPage()) {
    return createStatus(message.settings, 0, "Open a GitHub pull request files page first.");
  }

  switch (message.type) {
    case "GET_STATUS":
      return createStatus(message.settings);
    case "PREVIEW":
      return preview(message.settings);
    case "APPLY_FILTER":
      return applyFilter(message.settings);
    case "CLEAR_FILTER":
      clearFilter();
      return createStatus(message.settings);
    case "MARK_VIEWED":
      return markViewed(message.settings);
  }
}

if (window.__hideMyTestsMessageListener) {
  chrome.runtime.onMessage.removeListener(window.__hideMyTestsMessageListener);
}

window.__hideMyTestsObserver?.disconnect();

const messageListener = (
  message: ContentMessage,
  _sender: chrome.runtime.MessageSender,
  sendResponse: (response?: ActionStatus) => void,
) => {
  sendResponse(handleMessage(message));
};

window.__hideMyTestsMessageListener = messageListener;
chrome.runtime.onMessage.addListener(messageListener);

let autoFilterTimer: ReturnType<typeof setTimeout> | undefined;

async function runAutoFilter() {
  const settings = await loadSettings();
  if (!settings.autoRun || settings.mode !== "filter" || !isGitHubPullFilesPage()) {
    return;
  }

  applyFilter(settings);
}

function scheduleAutoFilter() {
  clearTimeout(autoFilterTimer);
  autoFilterTimer = setTimeout(() => {
    void runAutoFilter();
  }, 250);
}

scheduleAutoFilter();

if (globalThis.chrome?.storage?.sync) {
  window.__hideMyTestsObserver = new MutationObserver(() => {
    scheduleAutoFilter();
  });

  window.__hideMyTestsObserver.observe(document.body, {
    childList: true,
    subtree: true,
  });
}
