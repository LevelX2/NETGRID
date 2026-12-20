import { execFileSync } from "node:child_process";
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
  .flatMap(({ paths }) => paths);
if (!inputs.length || inputs.some((p) => !/^data\/[\w./-]+\.json$/.test(p)))
  throw new Error("linux_build_invalid_data_inputs");

// Stream only immutable build inputs. Neither the worktree nor Git history travels.
const paths = [
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "tsconfig.base.json",
  "scripts/generate-card-spec-import-index.mjs",
  "scripts/linux",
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
execFileSync(
  "git",
  [
    "archive",
    "--format=tar.gz",
    "--add-virtual-file=linux-source.txt:" + info,
    commit,
    "--",
    ...paths,
  ],
  {
    cwd,
    stdio: ["ignore", "inherit", "inherit"],
  },
);
