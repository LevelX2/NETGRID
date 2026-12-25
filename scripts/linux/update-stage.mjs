import { randomUUID } from "node:crypto";
import {
  closeSync,
  constants,
  lstatSync,
  openSync,
  fstatSync,
  readSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { sameUpdatePin, updatePin } from "./update-pin.mjs";

import {
  readLinuxGameBinding,
  verifySealedLinuxGameSelection,
} from "./update-game-assets.mjs";

const pinFile = ".netgrid-update-pin.json";
const { O_RDONLY, O_NOFOLLOW, O_DIRECTORY, O_NONBLOCK } = constants;

export function protectedDirectory(path, owner) {
  const stat = lstatSync(path);
  if (
    !stat.isDirectory() ||
    stat.uid !== owner ||
    (stat.mode & 0o022) !== 0 ||
    realpathSync(path) !== path
  )
    throw Error("release_not_protected");
}

export function boundedFile(path, limit, uid) {
  const fd = openSync(path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
  try {
    const stat = fstatSync(fd);
    if (
      !stat.isFile() ||
      stat.uid !== uid ||
      (stat.mode & 0o022) !== 0 ||
      stat.size < 1 ||
      stat.size > limit
    )
      throw Error("invalid_update_input");
    const buffer = Buffer.alloc(stat.size + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const n = readSync(fd, buffer, offset, buffer.length - offset, offset);
      if (!n) break;
      offset += n;
    }
    if (offset !== stat.size) throw Error("update_input_changed");
    return buffer.subarray(0, offset);
  } finally {
    closeSync(fd);
  }
}

export function identifyUpdateRelease(root, dir, owner = 0) {
  if (!dir.startsWith(root + "/")) throw Error("invalid_release_directory");
  protectedDirectory(dir, owner);
  const {
    revision,
    buildNumber,
    commit,
    dirty,
    updateProtocol,
    productVersion,
  } = JSON.parse(boundedFile(join(dir, "build.json"), 32768, owner));
  if (
    !/^[a-f0-9]{40}$/.test(revision) ||
    commit !== revision.slice(0, 9) ||
    ![2, 3].includes(updateProtocol) ||
    dirty !== false ||
    !/^[1-9][0-9]*$/.test(buildNumber)
  )
    throw Error("invalid_release_identity");
  const gameAssets =
    updateProtocol === 3 ? readLinuxGameBinding(dir).gameAssets : undefined;
  const game = gameAssets ? { gameAssets } : {};
  const marker = join(dir, pinFile);
  if (!lstatSync(marker, { throwIfNoEntry: false }))
    return { dir, build: buildNumber, commit, revision, ...game };
  const pin = updatePin(JSON.parse(boundedFile(marker, 8192, owner)));
  if (
    pin.commit !== revision ||
    pin.build !== buildNumber ||
    pin.version !== productVersion ||
    dir !== releasePath(root, pin)
  )
    throw Error("release_identity_mismatch");
  return { dir, build: buildNumber, commit, revision, pin, ...game };
}

function releasePath(root, pin) {
  return join(root, "signed-" + pin.build + "-" + pin.sha256);
}

// The downloader supplies an untrusted, user-owned spool. The supervisor
// holds the directory and re-verifies exact manifest and archive bytes. It
// never executes binaries from the download or promotes a partial extract.
export async function stageVerifiedUpdate({
  root,
  state,
  uid,
  owner = 0,
  target,
  verifyUpdateManifest,
  extractUpdateArchive,
  prepareGameAssets,
  keyFile = "/etc/netgrid/update-public-key.pem",
}) {
  const pin = updatePin(target);
  protectedDirectory(root, owner);
  protectedDirectory(state, owner);
  let key;
  try {
    protectedDirectory(dirname(keyFile), owner);
    key = boundedFile(keyFile, 16384, owner);
  } catch {
    throw Error("update_trust_unconfigured");
  }
  const incoming = join(state, "incoming");
  let fd;
  try {
    protectedDirectory(incoming, uid);
    fd = openSync(
      join(incoming, pin.sha256),
      O_RDONLY | O_NOFOLLOW | O_DIRECTORY,
    );
  } catch (error) {
    if (error?.code === "ENOENT") throw Error("update_input_missing");
    throw error;
  }
  let snapshot;
  let link;
  try {
    const source = fstatSync(fd);
    if (source.uid !== uid || (source.mode & 0o022) !== 0)
      throw Error("invalid_update_input");
    const held = "/proc/self/fd/" + fd;
    const manifestBytes = boundedFile(
      join(held, "update-manifest.json"),
      65536,
      uid,
    );
    const signatureBytes = boundedFile(
      join(held, "update-manifest.sig"),
      64,
      uid,
    );
    const manifest = verifyUpdateManifest({
      manifestBytes,
      signatureBytes,
      publicKeyPem: key.toString("utf8"),
    });
    const asset = manifest.packages.find(({ id }) => id === pin.id);
    if (
      !asset ||
      manifest.version !== pin.version ||
      String(manifest.build) !== pin.build ||
      manifest.commit !== pin.commit ||
      asset.sha256 !== pin.sha256 ||
      asset.platform !== "linux" ||
      asset.arch !== "x64" ||
      asset.runtime !== "node24-glibc"
    )
      throw Error("release_identity_mismatch");

    snapshot = await extractUpdateArchive({
      archiveDirectoryFd: fd,
      archiveName: "package.tar.gz",
      stagingParent: root,
      expectedSize: asset.size,
      expectedSha256: asset.sha256,
      signal: AbortSignal.timeout(240000),
    });
    const extracted = identifyUpdateRelease(root, snapshot.rootPath, owner);
    const build = JSON.parse(
      boundedFile(join(snapshot.rootPath, "build.json"), 32768, owner),
    );
    if (
      extracted.pin ||
      !extracted.gameAssets ||
      extracted.revision !== pin.commit ||
      extracted.build !== pin.build ||
      build.productVersion !== pin.version
    )
      throw Error("release_identity_mismatch");
    writeFileSync(join(snapshot.rootPath, pinFile), JSON.stringify(pin), {
      flag: "wx",
      mode: 0o644,
    });
    const destination = releasePath(root, pin);
    if (!lstatSync(destination, { throwIfNoEntry: false }))
      renameSync(snapshot.rootPath, destination);
    const release = identifyUpdateRelease(root, destination, owner);
    if (
      !sameUpdatePin(release.pin, pin) ||
      JSON.stringify(release.gameAssets) !==
        JSON.stringify(extracted.gameAssets)
    )
      throw Error("release_identity_mismatch");

    await prepareGameAssets(release);
    verifySealedLinuxGameSelection({ releaseDir: destination, owner });

    link = join(root, ".candidate-" + randomUUID());
    symlinkSync(destination, link);
    renameSync(link, join(root, "candidate"));
    link = undefined;
    return release;
  } catch (error) {
    if (error?.code === "ENOENT") throw Error("update_input_missing");
    throw error;
  } finally {
    closeSync(fd);
    if (link) rmSync(link, { force: true });
    if (snapshot)
      rmSync(snapshot.stagingPath, { recursive: true, force: true });
  }
}
