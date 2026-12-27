import { createPublicKey, verify } from "node:crypto";

export const UPDATE_REPOSITORY = "LevelX2/NETGRID";
export const UPDATE_CHANNELS = Object.freeze(["stable", "beta", "development"]);
export const UPDATE_MANIFEST_MAX_BYTES = 64 * 1024;
export const UPDATE_MAX_PACKAGE_BYTES = 8 * 1024 * 1024 * 1024;
const platformById = new Map([
  ["linux-x64-tar.gz", ["linux", "node24-glibc", ".tar.gz"]],
  ["windows-x64-exe", ["windows", "windows", ".exe"]],
  ["windows-x64-msi", ["windows", "windows", ".msi"]],
]);
const validCommit = /^[0-9a-f]{40}$/;
const validHash = /^[0-9a-f]{64}$/;
function reject() {
  throw Error("invalid_update_manifest");
}
function object(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}
function exact(v, keys) {
  if (
    !object(v) ||
    Object.keys(v).length !== keys.length ||
    !keys.every((k) => Object.hasOwn(v, k))
  )
    reject();
}
function canonicalUtc(v) {
  return (
    typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString() ===
      (v.length === 20 ? v.slice(0, -1) + ".000Z" : v)
  );
}

export function verifyUpdateManifest({
  manifestBytes,
  signatureBytes,
  publicKeyPem,
  allowedChannel,
}) {
  if (
    !(manifestBytes instanceof Uint8Array) ||
    manifestBytes.byteLength < 2 ||
    manifestBytes.byteLength > UPDATE_MANIFEST_MAX_BYTES ||
    !(signatureBytes instanceof Uint8Array) ||
    signatureBytes.byteLength !== 64
  )
    reject();
  try {
    const key = createPublicKey(publicKeyPem);
    if (
      key.asymmetricKeyType !== "ed25519" ||
      !verify(null, manifestBytes, key, signatureBytes)
    )
      reject();
  } catch {
    throw Error("update_manifest_signature_invalid");
  }
  let m;
  try {
    m = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(manifestBytes),
    );
  } catch {
    reject();
  }
  exact(m, [
    "schemaVersion",
    "repository",
    "channel",
    "version",
    "build",
    "commit",
    "createdAt",
    "changes",
    "updateProtocol",
    "packages",
  ]);
  if (
    m.schemaVersion !== 1 ||
    m.updateProtocol !== 1 ||
    m.repository !== UPDATE_REPOSITORY ||
    !UPDATE_CHANNELS.includes(m.channel) ||
    (allowedChannel !== undefined && m.channel !== allowedChannel) ||
    typeof m.version !== "string" ||
    !/^[0-9][0-9A-Za-z.+-]{0,62}$/.test(m.version) ||
    !Number.isSafeInteger(m.build) ||
    m.build < 1 ||
    typeof m.commit !== "string" ||
    !validCommit.test(m.commit) ||
    !canonicalUtc(m.createdAt) ||
    typeof m.changes !== "string" ||
    Buffer.byteLength(m.changes, "utf8") > 16 * 1024 ||
    !Array.isArray(m.packages) ||
    (m.packages.length !== platformById.size &&
      !(
        m.channel === "development" &&
        m.packages.length === 1 &&
        m.packages[0]?.id === "linux-x64-tar.gz"
      ))
  )
    reject();
  const names = new Set(),
    ids = new Set();
  for (const p of m.packages) {
    exact(p, [
      "id",
      "filename",
      "platform",
      "arch",
      "runtime",
      "size",
      "sha256",
    ]);
    const contract = platformById.get(p.id);
    if (
      !contract ||
      ids.has(p.id) ||
      names.has(p.filename) ||
      typeof p.filename !== "string" ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}$/.test(p.filename) ||
      !p.filename.endsWith(contract[2]) ||
      p.platform !== contract[0] ||
      p.runtime !== contract[1] ||
      p.arch !== "x64" ||
      !Number.isSafeInteger(p.size) ||
      p.size < 1 ||
      p.size >
        (p.platform === "linux" ? 4 * 1024 ** 3 : UPDATE_MAX_PACKAGE_BYTES) ||
      typeof p.sha256 !== "string" ||
      !validHash.test(p.sha256)
    )
      reject();
    ids.add(p.id);
    names.add(p.filename);
    Object.freeze(p);
  }
  Object.freeze(m.packages);
  return Object.freeze(m);
}
