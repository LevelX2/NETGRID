import { spawnSync } from "node:child_process";

// Compare the playing software with the reviewed tree, not the web UI's
// short display SHA. First Blood has separate facts, paths and evidence keys.
const reviewed = "18bf364bb5ec92280c9126149168920d99024108";
const scope = [
  "packages/ai",
  "packages/cards",
  "packages/engine",
  "packages/decks",
  "packages/shared",
  "packages/runtime-data",
  "apps/server/src",
  "data/ai",
  "data/decks",
  "data/scenarios",
  "package.json",
  "pnpm-lock.yaml",
  ":(exclude)**/*.test.*",
  ":(exclude)packages/ai/src/first-blood*.ts",
  // Generated editor facts have their own binding and never enter a match.
  ":(exclude)data/decks/first-blood-v1.json",
];

export function reviewedPlayingSoftware(root: string) {
  const git = (...args: string[]) =>
    spawnSync("git", args, {
      cwd: root,
      encoding: "utf8",
      windowsHide: true,
    });
  const diff = git(
    "diff",
    "--quiet",
    "--no-ext-diff",
    reviewed,
    "--",
    ...scope,
  );
  if (diff.status !== 0) return "";
  const extra = git(
    "ls-files",
    "--others",
    "--exclude-standard",
    "--",
    ...scope,
  );
  return extra.status === 0 && !extra.stdout ? reviewed : "";
}
