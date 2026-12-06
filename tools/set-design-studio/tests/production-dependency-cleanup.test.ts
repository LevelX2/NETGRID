import assert from "node:assert/strict";
import { test } from "node:test";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  symlinkSync,
  lstatSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { removeTemporaryProductionDependencies } from "../src/production-dependency-cleanup.ts";
import { StudioError } from "../src/validation.ts";

function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), "netgrid-dependency-cleanup-"));
  const workspace = path.join(root, "partial-checkout"),
    shared = path.join(root, "shared");
  mkdirSync(workspace);
  mkdirSync(shared);
  writeFileSync(path.join(shared, "keep.txt"), "shared source");
  const link = (relative: string, target = shared) => {
    const file = path.join(workspace, relative);
    mkdirSync(path.dirname(file), { recursive: true });
    symlinkSync(
      target,
      file,
      process.platform === "win32" ? "junction" : "dir",
    );
    return file;
  };
  return {
    root,
    workspace,
    shared,
    link,
    cleanup() {
      assert.equal(path.dirname(root), path.resolve(tmpdir()));
      rmSync(root, { recursive: true, force: true });
    },
  };
}

test("cleans actual temporary links after an incomplete package checkout", () => {
  const f = fixture();
  try {
    mkdirSync(path.join(f.workspace, "apps/server"), { recursive: true });
    writeFileSync(
      path.join(f.workspace, "apps/server/package.json"),
      JSON.stringify({ dependencies: { "@netgrid/ai": "workspace:*" } }),
    );
    const links = [
      f.link("node_modules"),
      f.link("apps/server/node_modules/@netgrid/ai"),
      f.link("apps/server/node_modules/.bin"),
    ];
    const ownFile = path.join(
      f.workspace,
      "apps/server/node_modules/local.txt",
    );
    writeFileSync(ownFile, "keep local evidence");
    removeTemporaryProductionDependencies(f);
    for (const file of links)
      assert.equal(lstatSync(file, { throwIfNoEntry: false }), undefined);
    assert.equal(
      readFileSync(path.join(f.shared, "keep.txt"), "utf8"),
      "shared source",
    );
    assert.equal(readFileSync(ownFile, "utf8"), "keep local evidence");
  } finally {
    f.cleanup();
  }
});

test("detaches broken temporary links without requiring their targets", () => {
  const f = fixture();
  try {
    const file = f.link(
      "tools/set-design-studio/node_modules",
      path.join(f.root, "missing-target"),
    );
    assert.equal(lstatSync(file).isSymbolicLink(), true);
    removeTemporaryProductionDependencies(f);
    assert.equal(lstatSync(file, { throwIfNoEntry: false }), undefined);
  } finally {
    f.cleanup();
  }
});

test("does not traverse package roots linked into a different checkout", () => {
  const f = fixture();
  try {
    f.link("apps");
    assert.throws(
      () => removeTemporaryProductionDependencies(f),
      (error: unknown) =>
        error instanceof StudioError &&
        error.code === "PRODUCTION_DEPENDENCIES_CLEANUP_PATH",
    );
    assert.equal(
      readFileSync(path.join(f.shared, "keep.txt"), "utf8"),
      "shared source",
    );
  } finally {
    f.cleanup();
  }
});
