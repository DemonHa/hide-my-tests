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
  ".js-file",
  ".file.js-file",
  ".file",
  "[data-path]",
  "[id^='diff-']",
];

const pathSelectors = [
  "[data-path]",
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
    .replace(/\s+/g, " ")
    .trim();
}

function isLikelyPath(value: string) {
  return value.includes("/") || /\.[A-Za-z0-9]+$/.test(value);
}

function closestFileBlock(element: Element) {
  for (const selector of fileBlockSelectors) {
    const block = element.closest(selector);
    if (block instanceof HTMLElement) {
      return block;
    }
  }

  return null;
}

function readPathFromElement(element: Element) {
  const dataPath = element.getAttribute("data-path");
  if (dataPath) {
    return cleanPathText(dataPath);
  }

  const title = element.getAttribute("title");
  if (title && isLikelyPath(title)) {
    return cleanPathText(title);
  }

  const ariaLabel = element.getAttribute("aria-label");
  if (ariaLabel && isLikelyPath(ariaLabel)) {
    return cleanPathText(ariaLabel);
  }

  return cleanPathText(element.textContent ?? "");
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

  return "";
}

export function getViewedButton(block: HTMLElement) {
  return block.querySelector<HTMLButtonElement>(
    'button[aria-label="Not Viewed"], button[aria-label^="Not Viewed"]',
  );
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
    root.querySelectorAll("[data-testid='file-header'], .file-header, h3"),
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
