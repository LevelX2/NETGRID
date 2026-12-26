import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  readFileSync,
  existsSync,
  mkdtempSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { join, dirname } from "node:path";
import { prepareLinuxGameAssets } from "../../scripts/linux/prepare-game-assets.mjs";
import {
  linuxGameSelectionDir,
  readLinuxGameBinding,
  sealLinuxGameSelection,
  verifySealedLinuxGameSelection,
} from "../../scripts/linux/update-game-assets.mjs";

const [, , phase, releaseDir] = process.argv;
const cache = join(dirname(releaseDir), "cache");
const binding = readLinuxGameBinding(releaseDir);
const digest =
  "928eeef4fc28e1bd7655dc5a504ae8954425b0cad51af8e5f6e62af428ce30e9";
assert.equal(binding.gameAssets.indexSha256, digest);
assert.equal(binding.bindings.length, 2930);
assert.equal(
  JSON.parse(readFileSync(join(releaseDir, "build.json"))).revision,
  "24073d97e1a357f1148a6d01928abc4d3750f974",
);
const offline = phase === "offline";
if (offline)
  assert.deepEqual(
    readFileSync("/proc/net/dev", "utf8")
      .trim()
      .split("\n")
      .slice(2)
      .map((s) => s.split(":")[0].trim()),
    ["lo"],
  );
else {
  assert.equal(phase, "online");
  assert(!existsSync(cache));
}
let requests = 0;
const start = Date.now();
const result = await prepareLinuxGameAssets({
  root: releaseDir,
  cache,
  fetcher: (...args) => {
    requests++;
    assert(!offline);
    return fetch(...args);
  },
});
assert.deepEqual(result.errors, []);
assert.equal(result.downloadedImageBytes, offline ? 0 : 1599264444);
const target = linuxGameSelectionDir(releaseDir);
if (offline) {
  assert.equal(requests, 0);
  assert.equal(result.archiveBytes, 0);
  assert.equal(verifySealedLinuxGameSelection({ releaseDir }), target);
} else {
  assert(!existsSync(target));
  const source = mkdtempSync(join(cache, "broken-"));
  const first = binding.bindings[0];
  const file = join(source, first.logicalPath);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.alloc(first.byteSize));
  assert.throws(
    () => sealLinuxGameSelection({ releaseDir, source }),
    /linux_game_asset_digest/,
  );
  assert(!existsSync(target));
  assert.equal(
    sealLinuxGameSelection({ releaseDir, source: result.consumer }),
    target,
  );
}
let bytes = 0;
for (const b of binding.bindings) {
  const payload = readFileSync(join(target, b.logicalPath));
  assert.equal(payload.length, b.byteSize);
  assert.equal(createHash("sha256").update(payload).digest("hex"), b.sha256);
  bytes += payload.length;
}
console.log(
  "SELECTION_OK",
  JSON.stringify({
    phase,
    digest,
    files: binding.bindings.length,
    bytes,
    requests,
    downloadedImageBytes: result.downloadedImageBytes,
    archiveBytes: result.archiveBytes,
    elapsedMs: Date.now() - start,
  }),
);
