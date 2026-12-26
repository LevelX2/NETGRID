// node --require tsx/cjs tests/project-lion/measure-markers.cjs [--reference]
// Read only the changed TypeScript sources from 12a for this process.
// Keep the checkout, dependencies, fixtures and compiler identical.
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { syncBuiltinESMExports } = require("node:module");
if (process.argv.includes("--reference")) {
  const base = "104b9dc79a";
  const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
  const originals = new Map(
    git(
      "diff",
      "--name-only",
      "--diff-filter=M",
      base,
      "--",
      "packages/engine/src",
      "packages/shared/src",
    )
      .trim()
      .split(/\r?\n/)
      .filter((file) => file.endsWith(".ts"))
      .map((file) => [path.resolve(file), git("show", base + ":" + file)]),
  );
  const read = fs.readFileSync;
  fs.readFileSync = function (file, options) {
    const source =
      typeof file === "string" && originals.get(path.resolve(file));
    if (!source) return read(file, options);
    return typeof options === "string" || options?.encoding
      ? source
      : Buffer.from(source);
  };
  syncBuiltinESMExports();
}
require("./measure-markers.ts");
