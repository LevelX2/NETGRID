import { execFileSync } from "node:child_process";
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  sign,
  verify,
} from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const repository = "LevelX2/NETGRID";
export const manifestFilename = "update-manifest.json";
export const signatureFilename = "update-manifest.sig";
const manifestLimit = 64 * 1024;
const changesLimit = 8 * 1024;
const packageLimit = 2 * 1024 ** 3;
const channels = new Set(["stable", "beta", "development"]);

function requireFact(condition, code) {
  if (!condition) throw Error(code);
}

function ed25519(pem, kind) {
  let key;
  // Do not surface Node errors or provided key contents to workflow logs.
  try {
    key = kind === "private" ? createPrivateKey(pem) : createPublicKey(pem);
  } catch {
    throw Error("update_manifest_key_invalid");
  }
  requireFact(key.asymmetricKeyType === "ed25519", "update_manifest_key_type");
  return key;
}

export function packageSpecs(build, commit) {
  return [
    {
      id: "linux-x64-tar.gz",
      filename: `netgrid-linux-x64-${build}-${commit.slice(0, 9)}.tar.gz`,
      platform: "linux",
      arch: "x64",
      runtime: "node24-glibc",
    },
    {
      id: "windows-x64-exe",
      filename: `NETGRID-Setup-1.0.${build}-x64.exe`,
      platform: "windows",
      arch: "x64",
      runtime: "windows",
    },
    {
      id: "windows-x64-msi",
      filename: `NETGRID-1.0.${build}-x64.msi`,
      platform: "windows",
      arch: "x64",
      runtime: "windows",
    },
  ];
}

function sourceMetadata(meta) {
  const { build, commit, version, createdAt, changes } = meta;
  requireFact(
    Number.isSafeInteger(build) &&
      build > 0 &&
      /^[a-f0-9]{40}$/.test(commit) &&
      version === `1.0.${build}`,
    "update_manifest_source_invalid",
  );
  requireFact(
    typeof createdAt === "string" &&
      Number.isFinite(Date.parse(createdAt)) &&
      new Date(createdAt).toISOString() === createdAt &&
      typeof changes === "string" &&
      changes.trim().length > 0 &&
      Buffer.byteLength(changes, "utf8") <= changesLimit,
    "update_manifest_metadata_invalid",
  );
  return { build, commit, version, createdAt, changes };
}

async function hashPackage(dir, spec) {
  const file = join(dir, spec.filename);
  const info = await lstat(file);
  requireFact(
    info.isFile() &&
      info.size > 0 &&
      (spec.platform === "windows"
        ? info.size < packageLimit
        : info.size <= packageLimit),
    "update_manifest_package_invalid",
  );
  const digest = createHash("sha256");
  let size = 0;
  for await (const chunk of createReadStream(file)) {
    size += chunk.length;
    requireFact(size <= info.size, "update_manifest_package_size_changed");
    digest.update(chunk);
  }
  requireFact(size === info.size, "update_manifest_package_size_changed");
  return { ...spec, size, sha256: digest.digest("hex") };
}

export async function collectUpdateManifest({
  channel,
  meta,
  packageDir,
  packageMode = "full",
}) {
  requireFact(channels.has(channel), "update_manifest_channel_invalid");
  const source = sourceMetadata(meta);
  requireFact(
    packageMode === "full" ||
      (packageMode === "linux" && channel === "development"),
    "update_manifest_package_mode_invalid",
  );
  const specs = packageSpecs(source.build, source.commit).filter(
    (spec) => packageMode === "full" || spec.platform === "linux",
  );
  const fileNames = await readdir(packageDir);
  requireFact(
    fileNames.length === specs.length &&
      specs.every(({ filename }) => fileNames.includes(filename)),
    "update_manifest_package_set_invalid",
  );
  return {
    schemaVersion: 1,
    repository,
    channel,
    ...source,
    updateProtocol: 1,
    packages: await Promise.all(
      specs.map((spec) => hashPackage(packageDir, spec)),
    ),
  };
}

export async function writeSignedManifest({ outDir, manifest, privateKey }) {
  const bytes = Buffer.from(JSON.stringify(manifest) + "\n", "utf8");
  requireFact(bytes.length <= manifestLimit, "update_manifest_too_large");
  const signature = sign(null, bytes, ed25519(privateKey, "private"));
  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, manifestFilename), bytes, { flag: "wx" });
  await writeFile(join(outDir, signatureFilename), signature, { flag: "wx" });
}

export async function verifyBuiltManifest({
  manifestDir,
  packageDir,
  publicKey,
}) {
  const bytes = await readFile(join(manifestDir, manifestFilename));
  const signature = await readFile(join(manifestDir, signatureFilename));
  requireFact(
    bytes.length > 0 &&
      bytes.length <= manifestLimit &&
      signature.length === 64 &&
      verify(null, bytes, ed25519(publicKey, "public"), signature),
    "update_manifest_signature_invalid",
  );
  let signed;
  try {
    signed = JSON.parse(bytes.toString("utf8"));
  } catch {
    throw Error("update_manifest_json_invalid");
  }
  const canonical = await collectUpdateManifest({
    channel: signed?.channel,
    meta: signed ?? {},
    packageDir,
  });
  const expected = Buffer.from(JSON.stringify(canonical) + "\n", "utf8");
  requireFact(
    expected.equals(bytes),
    "update_manifest_package_binding_invalid",
  );
  return canonical;
}

function git(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
}

export function gitSourceMetadata(cwd, expectedCommit) {
  requireFact(
    /^[a-f0-9]{40}$/.test(expectedCommit) &&
      git(cwd, "rev-parse", "HEAD") === expectedCommit &&
      git(cwd, "rev-parse", "--is-shallow-repository") === "false",
    "update_manifest_exact_full_history_required",
  );
  const build = Number(git(cwd, "rev-list", "--count", expectedCommit));
  const firstLine = git(cwd, "show", "-s", "--format=%s", expectedCommit);
  // A commit message is untrusted display text, never shell input.
  const changes = [...firstLine].slice(0, 1500).join("").trim();
  return sourceMetadata({
    build,
    commit: expectedCommit,
    version: `1.0.${build}`,
    createdAt: new Date(
      git(cwd, "show", "-s", "--format=%cI", expectedCommit),
    ).toISOString(),
    changes,
  });
}

async function main(args) {
  const [mode, ...rest] = args;
  const privateKey = process.env.NETGRID_UPDATE_SIGNING_KEY_PEM;
  if (mode === "build" && rest.length === 4) {
    const [packageMode, expectedCommit, packageDir, outDir] = rest;
    const manifest = await collectUpdateManifest({
      channel: "development",
      packageMode,
      meta: gitSourceMetadata(process.cwd(), expectedCommit),
      packageDir,
    });
    await writeSignedManifest({ outDir, manifest, privateKey });
    return;
  }
  if (mode === "draft" && rest.length === 5) {
    const [channel, expectedCommit, manifestDir, packageDir, outDir] = rest;
    requireFact(
      channel === "stable" || channel === "beta",
      "update_manifest_channel_invalid",
    );
    const publicKey = process.env.NETGRID_UPDATE_PUBLIC_KEY_PEM;
    const prior = await verifyBuiltManifest({
      manifestDir,
      packageDir,
      publicKey,
    });
    requireFact(
      prior.channel === "development" &&
        prior.commit === expectedCommit &&
        prior.build === gitSourceMetadata(process.cwd(), expectedCommit).build,
      "update_manifest_draft_source_invalid",
    );
    await writeSignedManifest({
      outDir,
      manifest: { ...prior, channel },
      privateKey,
    });
    await verifyBuiltManifest({ manifestDir: outDir, packageDir, publicKey });
    return;
  }
  throw Error("update_manifest_cli_arguments");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).catch((error) => {
    // Let only fixed error codes and fixed OS error classes reach logs.
    console.error(
      (/^update_manifest_[a-z_]+$/.test(error?.message ?? "") &&
        error.message) ||
        "update_manifest_io_failed",
    );
    process.exitCode = 1;
  });
