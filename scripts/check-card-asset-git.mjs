import { execFileSync } from "node:child_process";
import path from "node:path";
import { collectCardAssetBindings } from "./lib/card-asset-bindings.mjs";
import { collectProductionBindings } from "./lib/card-production-bindings.mjs";

const root = path.resolve(import.meta.dirname, "..");
const managed = new Set();
for (const collect of [collectCardAssetBindings, collectProductionBindings]) {
  const { bindings } = await collect({
    root,
    verifyFiles: false,
    requireComplete: true,
  });
  for (const b of bindings) managed.add(b.sourcePath);
}
const git = (args, input) =>
  execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 32 * 1024 * 1024,
    input,
    windowsHide: true,
  })
    .split("\0")
    .filter(Boolean);
// ls-files also sees skip-worktree entries in a sparse CI checkout.
const tracked = git(["ls-files", "-z"]).filter((file) => managed.has(file));
const ignored = new Set(
  git(
    ["check-ignore", "--no-index", "-z", "--stdin"],
    [...managed].join("\0") + "\0",
  ),
);
const exposed = [...managed].filter((file) => !ignored.has(file));
if (tracked.length || exposed.length)
  throw Error(
    "CARD_ASSET_GIT_BOUNDARY:" +
      JSON.stringify({
        tracked: tracked.slice(0, 5),
        unignored: exposed.slice(0, 5),
      }),
  );
console.log("CARD_ASSET_GIT_OK", managed.size);
