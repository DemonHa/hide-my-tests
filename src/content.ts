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
  const matches = getMatches(settings);
  const fileMatches = matches.map(toFileMatch);

  return {
    isGitHubPullFilesPage: isGitHubPullFilesPage(),
    matchedCount: matches.length,
    hiddenCount: fileMatches.filter((file) => file.hidden).length,
    viewedCount: fileMatches.filter((file) => file.viewed).length,
    markedViewedCount,
    matches: fileMatches,
    message,
  };
}

function preview(settings: ExtensionSettings) {
  clearPreview();
  for (const file of getMatches(settings)) {
    file.block.classList.add(previewClassName);
  }

  return createStatus(settings);
}

function applyFilter(settings: ExtensionSettings) {
  clearPreview();
  for (const file of getMatches(settings)) {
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

chrome.runtime.onMessage.addListener((message: ContentMessage, _sender, sendResponse) => {
  sendResponse(handleMessage(message));
});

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

const observer = new MutationObserver(() => {
  scheduleAutoFilter();
});

observer.observe(document.body, {
  childList: true,
  subtree: true,
});
