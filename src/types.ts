export type ExtensionMode = "filter" | "markViewed";

export type ExtensionSettings = {
  patterns: string[];
  mode: ExtensionMode;
  autoRun: boolean;
  showBadge: boolean;
  confirmBeforeMarkViewed: boolean;
};

export type FileMatch = {
  path: string;
  hidden: boolean;
  viewed: boolean;
  canMarkViewed: boolean;
};

export type ActionStatus = {
  isGitHubPullFilesPage: boolean;
  totalFileCount: number;
  matchedCount: number;
  hiddenCount: number;
  viewedCount: number;
  markedViewedCount: number;
  matches: FileMatch[];
  detectedPaths: string[];
  message?: string;
};

export type ContentMessage =
  | { type: "GET_STATUS"; settings: ExtensionSettings }
  | { type: "PREVIEW"; settings: ExtensionSettings }
  | { type: "APPLY_FILTER"; settings: ExtensionSettings }
  | { type: "CLEAR_FILTER"; settings: ExtensionSettings }
  | { type: "MARK_VIEWED"; settings: ExtensionSettings };

export type ContentMessageType = ContentMessage["type"];
