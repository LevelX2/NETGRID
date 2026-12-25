import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../../", import.meta.url));
const git = (...args) =>
  execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
if (git("rev-parse", "--is-shallow-repository") !== "false")
  throw new Error("linux_source_full_history_required");
const commit = git("rev-parse", "HEAD");
const info = [
  git("rev-list", "--count", commit),
  commit,
  git("log", "-1", "--format=%cI", commit),
].join(",");
const policy = JSON.parse(
  git("show", commit + ":scripts/release-product-boundary.json"),
);
const inputs = policy.classifications
  .filter(({ id }) => ["product_runtime", "product_optional"].includes(id))
  // Linux installs optional card images separately from the program archive.
  .flatMap(({ id, paths }) =>
    id === "product_optional"
      ? paths.filter((p) => !p.endsWith(".webp"))
      : paths,
  );
if (!inputs.length || inputs.some((p) => !/^data\/[\w./-]+\.json$/.test(p)))
  throw new Error("linux_build_invalid_data_inputs");

// Only the audited synthetic reference packet may supplement the Git inputs.
const paths = [
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "tsconfig.base.json",
  "scripts/generate-card-spec-import-index.mjs",
  // The actual extracted source must be sufficient for the checked text index
  // and for building the installed game-only updater; no Git WebP contents.
  "scripts/card-image-manifests.json",
  // Required by the game collector, but classified through a policy pattern.
  // Export only this text input, never the surrounding localized image tree.
  "data/card-assets/localized/de/cards.de.json",
  "scripts/release-product-boundary.json",
  "scripts/check-release-product-boundary.mjs",
  "scripts/card-asset-delivery.mjs",
  "scripts/fetch-card-assets.mjs",
  "scripts/package-card-assets.mjs",
  "scripts/sync-card-assets.mjs",
  "scripts/lib/card-asset-bindings.mjs",
  "scripts/lib/browser-display-assets.mjs",
  "scripts/lib/card-asset-delivery-selection.mjs",
  "scripts/lib/card-asset-publication-contract.mjs",
  "scripts/lib/card-asset-zip.mjs",
  "scripts/lib/card-asset-image-validation.mjs",
  "scripts/lib/card-production-bindings.mjs",
  "scripts/lib/card-asset-workspace.mjs",
  "scripts/lib/card-asset-workspace.d.mts",
  "scripts/linux",
  "scripts/release/update-trust.mjs",
  "scripts/deck-release.mts",
  "apps/server/package.json",
  "apps/server/src",
  "apps/server/tsconfig.json",
  "apps/web/package.json",
  "apps/web/tsconfig.json",
  "apps/web/next.config.ts",
  ...["app", "features", "i18n", "lib", "messages", "public", "server"].map(
    (d) => "apps/web/" + d,
  ),
  "packages/*/package.json",
  "packages/*/src/*",
  ...inputs,
  "data/ai/ai-soak-seeds-0.9.json",
  "data/ai/ai-soak-seeds-1.4.3.json",
  "data/decks/deck-snapshots-0.8.json",
  "data/decks/deck-templates-0.8.json",
  ":(exclude)apps/web/app/tutorial/*",
  ":(exclude)apps/web/app/tutorial.ts",
  ":(exclude)*.test.*",
  ":(exclude)*.spec.*",
  ":(exclude)*.test-support.*",
  ":(exclude)*/__tests__/*",
  ":(exclude)*/.env*",
  ":(exclude)*.sqlite*",
  ":(exclude)*.pem",
  ":(exclude)*.key",
];
if (process.stdout.isTTY)
  throw new Error("redirect_linux_source_archive_to_file");
const labDir = "data/local/deck-lab";
const additions = [];
let labHash = "-";
if (existsSync(join(cwd, labDir, "index.sqlite"))) {
  if (
    git(
      "status",
      "--porcelain",
      "--",
      "scripts/deck-lab",
      "scripts/linux",
      "scripts/deck-release.mts",
      "scripts/netgrid-work.mjs",
      "packages",
      "data/decks",
      "pnpm-lock.yaml",
    )
  )
    throw Error("linux_lab_requires_clean_inputs");
  const sync = JSON.parse(
    execFileSync(
      process.execPath,
      ["--import", "tsx", "scripts/deck-lab/cli.mjs", "release-data"],
      { cwd, encoding: "utf8" },
    ),
  );
  if (
    !Number.isSafeInteger(sync.count) ||
    sync.count < 0 ||
    Boolean(sync.hash) !== sync.count > 0
  )
    throw Error("linux_lab_manifest_invalid");
  if (sync.count) {
    if (!/^[a-f0-9]{64}$/.test(sync.hash))
      throw Error("linux_lab_manifest_invalid");
    labHash = sync.hash;
    additions.push(
      "--add-file=" + labDir + "/releases/" + labHash + ".json.gz",
    );
  }
  console.error(
    "LINUX_LAB_REFERENCES",
    sync.count,
    "stale",
    sync.stale,
    "without turns",
    sync.skipped,
  );
  if (git("rev-parse", "HEAD") !== commit)
    throw Error("linux_lab_commit_changed");
}
execFileSync(
  "git",
  [
    "-c",
    "core.autocrlf=false",
    "-c",
    "core.eol=lf",
    "--attr-source=" + commit,
    "archive",
    // Avoid unpacking the whole commit into an attribute index in partial
    // clones. Attribute rules still come from the exact committed source.
    "--worktree-attributes",
    "--format=tar.gz",
    "--add-virtual-file=linux-source.txt:" + info + "," + labHash,
    ...additions,
    commit,
    "--",
    ...paths,
  ],
  {
    cwd,
    stdio: ["ignore", "inherit", "inherit"],
  },
);
