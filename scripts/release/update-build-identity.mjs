import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, readFile, readdir } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { checkWindowsReleaseAsset } from "../check-windows-release-asset-size.mjs";
import { gitSourceMetadata, packageSpecs } from "./update-manifest.mjs";

function requireFact(condition, code) {
  if (!condition) throw Error(code);
}

async function parse(path) {
  return JSON.parse((await readFile(path, "utf8")).replace(/^\uFEFF/, ""));
}

async function hash(path) {
  requireFact((await lstat(path)).isFile(), "update_build_file_invalid");
  const sum = createHash("sha256");
  for await (const chunk of createReadStream(path)) sum.update(chunk);
  return sum.digest("hex");
}

export async function assertBuiltIdentity(
  platform,
  dir,
  source,
  metadataDir = dir,
  sourceRoot = process.cwd(),
) {
  if (platform === "linux") {
    const meta = await parse(join(dir, "build.json"));
    requireFact(
      meta.revision === source.commit &&
        meta.commit === source.commit.slice(0, 9) &&
        meta.buildNumber === String(source.build) &&
        meta.productVersion === source.version &&
        meta.dirty === false &&
        meta.updateProtocol === 3,
      "update_build_linux_identity_invalid",
    );
    // Compare the signed software candidate against the actual checked-out
    // source release selection, not just its self-described build.json.
    const { readDeliverySelection } =
      await import("../lib/card-asset-delivery-selection.mjs");
    const { collectLinuxGameIndex, validateLinuxGameIndex } =
      await import("../linux/prepare-game-index.mjs");
    const sourceChoice = readDeliverySelection(sourceRoot).game;
    const { gameAssets, selection } = await collectLinuxGameIndex({
      root: sourceRoot,
      indexFile: resolve(dir, "game-assets", sourceChoice.indexName),
    });
    const installed = validateLinuxGameIndex({
      root: dir,
      indexFile: resolve(dir, "game-assets", sourceChoice.indexName),
      current: selection.proof.bindings,
    });
    const same = (a, b) =>
      a &&
      b &&
      Object.keys(a).length === Object.keys(b).length &&
      Object.keys(b).every((key) => a[key] === b[key]);
    requireFact(
      same(meta.gameAssets, gameAssets) &&
        same(installed.gameAssets, gameAssets),
      "update_build_linux_game_assets_invalid",
    );
    return;
  }
  requireFact(platform === "windows", "update_build_platform_invalid");
  const meta = await parse(join(metadataDir, "release-metadata.json"));
  const sums = (await readFile(join(metadataDir, "SHA256SUMS.txt"), "utf8"))
    .trimEnd()
    .split(/\r?\n/);
  requireFact(
    meta.schemaVersion === "netgrid-windows-installer-release-v1" &&
      meta.platform === "windows-x64" &&
      meta.product?.commit === source.commit &&
      meta.product?.buildNumber === source.build &&
      meta.product?.installerVersion === source.version &&
      meta.product?.sourceDirty === false &&
      /^24\./.test(meta.runtime?.nodeVersion ?? ""),
    "update_build_windows_identity_invalid",
  );
  const specs = packageSpecs(source.build, source.commit).filter(
    (spec) => spec.platform === "windows",
  );
  const files = (await readdir(dir)).filter((name) =>
    /\.(?:exe|msi)$/i.test(name),
  );
  requireFact(
    sums.length === specs.length &&
      files.length === specs.length &&
      Array.isArray(meta.artifacts) &&
      meta.artifacts.length === specs.length,
    "update_build_windows_package_set_invalid",
  );
  for (const { filename } of specs) {
    const entry = meta.artifacts.find((item) => item?.name === filename);
    requireFact(
      files.includes(filename) &&
        entry?.byteSize === checkWindowsReleaseAsset(join(dir, filename)) &&
        entry?.sha256 === (await hash(join(dir, filename))) &&
        sums.includes(`${entry.sha256}  ${filename}`),
      "update_build_windows_package_binding_invalid",
    );
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [platform, dir, commit, metadataDir] = process.argv.slice(2);
  Promise.resolve()
    .then(() =>
      assertBuiltIdentity(
        platform,
        dir,
        gitSourceMetadata(process.cwd(), commit),
        metadataDir,
      ),
    )
    .catch((error) => {
      console.error(
        (/^update_(?:build|manifest)_[a-z_]+$/.test(error?.message ?? "") &&
          error.message) ||
          "update_build_io_failed",
      );
      process.exitCode = 1;
    });
}
