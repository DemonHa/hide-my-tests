export const hiddenClassName = "hmt-hidden-file";
export const previewClassName = "hmt-preview-file";
export const hiddenAttribute = "data-hmt-hidden";

export type GitHubFileBlock = {
  block: HTMLElement;
  path: string;
  viewedButton: HTMLButtonElement | null;
  isViewed: boolean;
};

const fileBlockSelectors = [
  "[data-testid='file-diff-view']",
  "[data-target='diff-file.container']",
  "[data-target='diff-file.file']",
  ".js-file",
  ".file.js-file",
  ".file",
];

const pathSelectors = [
  "[data-path]",
  "[data-clipboard-text]",
  "[data-copy-feedback]",
  "clipboard-copy[value]",
  "[data-testid='file-header'] a[title]",
  ".file-header a[title]",
  ".file-info a[title]",
  "a.Link--primary[title]",
  ".Truncate-text",
  "h3",
];

function cleanPathText(value: string) {
  return value
    .replace(/\b(?:Viewed|Not Viewed|Load diff|Display rich diff|Hide file contents)\b/g, " ")
    .replace(/\b(?:Copy path|Expand all|Collapse all|File renamed without changes)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getPathLikeTokens(value: string) {
  const cleaned = cleanPathText(value);
  const tokens = cleaned.match(/[A-Za-z0-9_.@+~-]+(?:\/[A-Za-z0-9_.@+~-]+)*\.[A-Za-z0-9]+/g);

  return tokens ?? [];
}

function isLikelyPath(value: string) {
  return getPathLikeTokens(value).length > 0;
}

function closestFileBlock(element: Element) {
  for (const selector of fileBlockSelectors) {
    const block = element.closest(selector);
    if (block instanceof HTMLElement) {
      return block;
    }
  }

  const diffBlock = element.closest("[id^='diff-']");
  if (diffBlock instanceof HTMLElement && diffBlock !== element) {
    return diffBlock;
  }

  if (element instanceof HTMLHeadingElement) {
    const wrapper = element.parentElement?.parentElement;
    if (wrapper instanceof HTMLElement) {
      return wrapper;
    }
  }

  return null;
}

function readPathFromElement(element: Element) {
  const dataPath = element.getAttribute("data-path");
  if (dataPath) {
    return cleanPathText(dataPath);
  }

  const clipboardText = element.getAttribute("data-clipboard-text");
  if (clipboardText && isLikelyPath(clipboardText)) {
    return cleanPathText(clipboardText);
  }

  const value = element.getAttribute("value");
  if (value && isLikelyPath(value)) {
    return cleanPathText(value);
  }

  const title = element.getAttribute("title");
  if (title && isLikelyPath(title)) {
    return cleanPathText(title);
  }

  const ariaLabel = element.getAttribute("aria-label");
  if (ariaLabel && isLikelyPath(ariaLabel)) {
    return cleanPathText(ariaLabel);
  }

  const text = cleanPathText(element.textContent ?? "");
  return getPathLikeTokens(text)[0] ?? text;
}

export function isGitHubPullFilesPage(location = window.location) {
  return location.hostname === "github.com" && /\/pull\/\d+(?:\/files)?/.test(location.pathname);
}

export function getFilePath(block: HTMLElement) {
  const directPath = block.getAttribute("data-path");
  if (directPath) {
    return cleanPathText(directPath);
  }

  for (const selector of pathSelectors) {
    const candidates = block.matches(selector)
      ? [block]
      : Array.from(block.querySelectorAll(selector));

    for (const candidate of candidates) {
      const path = readPathFromElement(candidate);
      if (path && isLikelyPath(path)) {
        return path;
      }
    }
  }

  const textPath = getPathLikeTokens(block.textContent ?? "")[0];
  if (textPath) {
    return textPath;
  }

  return "";
}

export function getViewedButton(block: HTMLElement) {
  const candidates = [
    block,
    block.nextElementSibling,
    block.parentElement,
    block.parentElement?.nextElementSibling,
    block.parentElement?.parentElement,
  ].filter((element): element is HTMLElement => element instanceof HTMLElement);

  for (const candidate of candidates) {
    const button = candidate.querySelector<HTMLButtonElement>(
      'button[aria-label="Not Viewed"], button[aria-label^="Not Viewed"]',
    );

    if (button) {
      return button;
    }
  }

  return null;
}

export function isFileViewed(block: HTMLElement) {
  const viewedButton = block.querySelector(
    'button[aria-label="Viewed"], button[aria-label^="Viewed"]',
  );
  const checkedInput = block.querySelector<HTMLInputElement>(
    'input[type="checkbox"][aria-label*="Viewed"]:checked',
  );

  return Boolean(viewedButton || checkedInput);
}

export function getGitHubFileBlocks(root: ParentNode = document): GitHubFileBlock[] {
  const blocks = new Set<HTMLElement>();
  const addBlock = (element: HTMLElement) => {
    blocks.add(closestFileBlock(element) ?? element);
  };

  for (const selector of fileBlockSelectors) {
    for (const element of Array.from(root.querySelectorAll(selector))) {
      if (element instanceof HTMLElement) {
        addBlock(element);
      }
    }
  }

  for (const header of Array.from(
    root.querySelectorAll("[data-testid='file-header'], .file-header, h3, h3[id^='diff-']"),
  )) {
    const block = closestFileBlock(header);
    if (block) {
      blocks.add(block);
    }
  }

  return Array.from(blocks)
    .map((block) => {
      const path = getFilePath(block);
      if (!path) {
        return null;
      }

      return {
        block,
        path,
        viewedButton: getViewedButton(block),
        isViewed: isFileViewed(block),
      };
    })
    .filter((block): block is GitHubFileBlock => block !== null);
}

export function clearPreview(root: ParentNode = document) {
  for (const element of Array.from(root.querySelectorAll(`.${previewClassName}`))) {
    element.classList.remove(previewClassName);
  }
}

export function clearFilter(root: ParentNode = document) {
  for (const element of Array.from(root.querySelectorAll(`[${hiddenAttribute}]`))) {
    if (element instanceof HTMLElement) {
      element.classList.remove(hiddenClassName, previewClassName);
      element.removeAttribute(hiddenAttribute);
    }
  }
}
