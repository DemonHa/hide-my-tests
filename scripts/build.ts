import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const root = process.cwd();
const dist = join(root, "dist");

async function copyFile(source: string, target: string) {
  await writeFile(target, new Uint8Array(await Bun.file(source).arrayBuffer()));
}

async function build() {
  await rm(dist, { force: true, recursive: true });
  await mkdir(dist, { recursive: true });

  const result = await Bun.build({
    entrypoints: [join(root, "src/content.ts"), join(root, "src/popup.ts")],
    outdir: dist,
    target: "browser",
    format: "esm",
    minify: false,
    sourcemap: "external",
  });

  if (!result.success) {
    for (const log of result.logs) {
      console.error(log);
    }
    process.exit(1);
  }

  await Promise.all([
    copyFile(join(root, "manifest.json"), join(dist, "manifest.json")),
    copyFile(join(root, "src/popup.html"), join(dist, "popup.html")),
    copyFile(join(root, "src/popup.css"), join(dist, "popup.css")),
    copyFile(join(root, "src/content.css"), join(dist, "content.css")),
  ]);
}

await build();
