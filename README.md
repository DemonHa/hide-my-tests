# Hide My Tests

To install dependencies:

```bash
bun install
```

To build the Chrome extension:

```bash
bun run build
```

To run tests:

```bash
bun test
```

## Manual Chrome Verification

1. Run `bun run build`.
2. Open `chrome://extensions`.
3. Enable Developer Mode.
4. Choose `Load unpacked` and select the generated `dist` folder.
5. Open a GitHub pull request's `Files changed` page.
6. Use the popup to preview matches for patterns like `**/*.test.ts`.
7. Verify `Filter files` hides matching files without changing GitHub viewed state.
8. Verify `Clear filter` restores hidden files.
9. Verify `Mark viewed` only marks files currently shown as `Not Viewed`.
