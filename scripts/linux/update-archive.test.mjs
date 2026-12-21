import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import {
  chmod,
  lstat,
  mkdir,
  mkdtemp,
  open,
  readFile,
  readdir,
  readlink,
  rm,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { extractUpdateArchive } from "./update-archive.mjs";

const linux = { skip: process.platform !== "linux" };
const fixtureScript = `
import io, json, sys, tarfile
with tarfile.open(sys.argv[1], "w:gz") as a:
    for name, kind, value in json.loads(sys.argv[2]):
        item = tarfile.TarInfo(name)
        item.mode = 0o7777
        if kind == "d":
            item.type = tarfile.DIRTYPE
            a.addfile(item)
        elif kind in {"l", "h"}:
            item.type = tarfile.SYMTYPE if kind == "l" else tarfile.LNKTYPE
            item.linkname = value
            a.addfile(item)
        else:
            body = value.encode()
            item.size = len(body)
            a.addfile(item, io.BytesIO(body))
`;
const root = ["netgrid-1", "d", ""];
const regular = ["netgrid-1/runtime.mjs", "f", "signed fixture\n"];

async function fixture(tcase, entries = [root, regular]) {
  const parent = await mkdtemp(join(tmpdir(), "netgrid-test-archive-"));
  tcase.after(() => rm(parent, { recursive: true, force: true }));
  const archivePath = join(parent, "package.tar.gz");
  const stagingParent = join(parent, "staging");
  await mkdir(stagingParent, { mode: 0o700 });
  execFileSync("/usr/bin/python3", [
    "-I",
    "-S",
    "-c",
    fixtureScript,
    archivePath,
    JSON.stringify(entries),
  ]);
  const bytes = await readFile(archivePath);
  const expectedSize = bytes.length;
  const expectedSha256 = createHash("sha256").update(bytes).digest("hex");
  return { archivePath, stagingParent, expectedSize, expectedSha256 };
}

test(
  "stages GNU release layout and preserves safe relative links",
  linux,
  async (tcase) => {
    const p = await fixture(tcase);
    const work = join(p.stagingParent, "fixture");
    await mkdir(join(work, "netgrid-1", "bin"), { recursive: true });
    const launched = join(work, "netgrid-1", "runtime.mjs");
    const visible = join(work, "netgrid-1", "bin", "runtime");
    await writeFile(launched, "source\n", { mode: 0o755 });
    await symlink("../runtime.mjs", visible);
    execFileSync("tar", ["-czf", p.archivePath, "-C", work, "netgrid-1"]);
    const bytes = await readFile(p.archivePath);
    const result = await extractUpdateArchive({
      ...p,
      expectedSize: bytes.length,
      expectedSha256: createHash("sha256").update(bytes).digest("hex"),
    });
    assert.equal(result.rootName, "netgrid-1");
    assert.equal(result.expandedBytes, 7);
    assert.equal(result.entryCount, 4);
    assert.deepEqual(await readdir(result.stagingPath), ["netgrid-1"]);
    const runtime = join(result.rootPath, "bin", "runtime");
    assert.equal(await readlink(runtime), "../runtime.mjs");
    assert.equal(await readFile(runtime, "utf8"), "source\n");
    assert.equal((await lstat(result.rootPath)).mode & 0o777, 0o755);
    assert.equal((await stat(runtime)).mode & 0o777, 0o755);
  },
);

test(
  "supports a held spool directory and strips tar metadata permissions",
  linux,
  async (tcase) => {
    const p = await fixture(tcase, [
      root,
      regular,
      ["netgrid-1/alias", "h", "netgrid-1/runtime.mjs"],
    ]);
    const spool = await open(join(p.archivePath, ".."), constants.O_DIRECTORY);
    tcase.after(() => spool.close());
    const result = await extractUpdateArchive({
      ...p,
      archivePath: undefined,
      archiveDirectoryFd: spool.fd,
      archiveName: "package.tar.gz",
    });
    const original = await stat(join(result.rootPath, "runtime.mjs"));
    const alias = await stat(join(result.rootPath, "alias"));
    assert.equal(original.ino, alias.ino);
    assert.equal(original.mode & 0o7777, 0o755);
  },
);

test(
  "rejects a wrong signed size or digest and removes only its private stage",
  linux,
  async (tcase) => {
    const p = await fixture(tcase);
    const unrelated = join(p.stagingParent, "unrelated");
    await mkdir(unrelated);
    await assert.rejects(
      extractUpdateArchive({ ...p, expectedSize: p.expectedSize + 1 }),
      { code: "update_archive_size_mismatch" },
    );
    await assert.rejects(
      extractUpdateArchive({ ...p, expectedSha256: "0".repeat(64) }),
      { code: "update_archive_sha256_mismatch" },
    );
    assert.deepEqual(await readdir(p.stagingParent), ["unrelated"]);
  },
);

test(
  "rejects archive path symlinks and unprotected staging",
  linux,
  async (tcase) => {
    const p = await fixture(tcase);
    const alias = join(p.archivePath, "..", "alias.tar.gz");
    await symlink("package.tar.gz", alias);
    await assert.rejects(extractUpdateArchive({ ...p, archivePath: alias }), {
      code: "update_archive_path",
    });
    await chmod(p.stagingParent, 0o777);
    await assert.rejects(extractUpdateArchive(p), {
      code: "update_archive_unprotected_staging",
    });
    assert.deepEqual(await readdir(p.stagingParent), []);
  },
);

test(
  "rejects duplicate names, noncanonical paths and links without an internal target",
  linux,
  async (tcase) => {
    for (const [other, code] of [
      [regular, "duplicate_path"],
      [["netgrid-1/./two", "f", "data"], "unsafe_path"],
      [["unrelated", "d", ""], "multiple_roots"],
      [["netgrid-1/link", "l", "not-in-the-archive"], "unsafe_link"],
      [["netgrid-1/link", "l", "/nonexistent"], "unsafe_link"],
    ]) {
      const p = await fixture(tcase, [root, regular, other]);
      await assert.rejects(extractUpdateArchive(p), {
        code: "update_archive_" + code,
      });
      assert.deepEqual(await readdir(p.stagingParent), []);
    }
  },
);

test("does not stage on cancellation", linux, async (tcase) => {
  const p = await fixture(tcase);
  await assert.rejects(
    extractUpdateArchive({ ...p, signal: AbortSignal.abort() }),
    { code: "update_archive_aborted" },
  );
  assert.deepEqual(await readdir(p.stagingParent), []);
});

test(
  "checks free space against declared expanded bytes before writing entries",
  linux,
  async (tcase) => {
    const p = await fixture(tcase);
    const simulateNoSpace = `
import os, runpy, sys
from unittest.mock import patch
m = runpy.run_path(sys.argv[1])
space = os.statvfs_result((4096, 4096, 1000, 0, 0, 10, 10, 10, 0, 255))
with patch.object(os, "statvfs", return_value=space):
    try:
        m["main"](*sys.argv[2:])
    except m["Rejected"] as error:
        print(error)
    else:
        sys.exit("expected insufficient space")
`;
    const result = execFileSync(
      "/usr/bin/python3",
      [
        "-I",
        "-S",
        "-c",
        simulateNoSpace,
        new URL("./update-archive.py", import.meta.url).pathname,
        p.archivePath,
        p.stagingParent,
      ],
      { encoding: "utf8" },
    );
    assert.equal(result.trim(), "update_archive_insufficient_space");
    assert.deepEqual(await readdir(p.stagingParent), []);
  },
);

test(
  "rejects a corrupted gzip with a known test digest",
  linux,
  async (tcase) => {
    const p = await fixture(tcase);
    const truncated = (await readFile(p.archivePath)).subarray(0, -6);
    await writeFile(p.archivePath, truncated);
    await assert.rejects(
      extractUpdateArchive({
        ...p,
        expectedSize: truncated.length,
        expectedSha256: createHash("sha256").update(truncated).digest("hex"),
      }),
      { code: "update_archive_invalid_archive" },
    );
    assert.deepEqual(await readdir(p.stagingParent), []);
  },
);
