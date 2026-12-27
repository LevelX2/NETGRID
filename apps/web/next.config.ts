import { execFileSync } from "node:child_process";
import path from "node:path";
import type { NextConfig } from "next";
import shellImages from "./lib/shell-images.json";
import { reviewedPlayingSoftware } from "./lib/first-blood-build";

function gitValue(args: string[], fallback: string): string {
  try {
    const value = execFileSync("git", args, {
      cwd: process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return value || fallback;
  } catch {
    return fallback;
  }
}

const gitStatus = gitValue(["status", "--porcelain"], "");

const allowedDevOrigins = (process.env.NETGRID_ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((entry) => entry.trim())
  .filter((entry) => entry.length > 0);
const repositoryRoot = path.resolve(process.cwd(), "../..");
const releaseBuild = process.env.NETGRID_RELEASE_BUILD === "true";
const releaseCardIndex = process.env.NETGRID_RELEASE_CARD_INDEX;
const webpackCache = process.env.NETGRID_WEBPACK_CACHE;

if (releaseBuild && !releaseCardIndex)
  throw new Error("release_card_index_required");

// Linux source archives carry Git metadata from the exporting checkout.
const archiveBuild =
  releaseBuild &&
  process.platform === "linux" &&
  process.env.NETGRID_LINUX_BUILD_INFO
    ? JSON.parse(process.env.NETGRID_LINUX_BUILD_INFO)
    : undefined;

const nextConfig: NextConfig = {
  // Keep the project-maintained AGENTS.md unchanged during next dev.
  agentRules: false,
  // Leave the bottom edge free for hand and decision controls in development.
  devIndicators: { position: "top-left" },
  async headers() {
    return Object.values(shellImages).map((source) => ({
      source,
      headers: [
        { key: "Cache-Control", value: "private, max-age=31536000, immutable" },
      ],
    }));
  },
  distDir: process.env.NETGRID_NEXT_DIST_DIR ?? ".next",
  ...(releaseBuild
    ? { output: "standalone" as const, outputFileTracingRoot: repositoryRoot }
    : {}),
  // Keep the dev server's image route compiled across turns and setup.
  onDemandEntries: { maxInactiveAge: 15 * 60_000, pagesBufferLength: 5 },
  transpilePackages: [
    "@netgrid/shared",
    "@netgrid/engine",
    "@netgrid/ai",
    "@netgrid/card-images",
    "@netgrid/runtime-data",
  ],
  env: {
    NETGRID_FIRST_BLOOD_SOFTWARE: reviewedPlayingSoftware(repositoryRoot),
    NEXT_PUBLIC_NETGRID_BUILD_NUMBER: gitValue(
      ["rev-list", "--count", "HEAD"],
      "lokal",
    ),
    NEXT_PUBLIC_NETGRID_BUILD_COMMIT: gitValue(
      ["rev-parse", "--short=9", "HEAD"],
      "nicht verfügbar",
    ),
    NEXT_PUBLIC_NETGRID_BUILD_SOURCE_DATE: gitValue(
      ["log", "-1", "--format=%cI", "HEAD"],
      "",
    ),
    NEXT_PUBLIC_NETGRID_BUILD_DIRTY: String(gitStatus.length > 0),
    ...(archiveBuild && {
      NEXT_PUBLIC_NETGRID_BUILD_NUMBER: archiveBuild.buildNumber,
      NEXT_PUBLIC_NETGRID_BUILD_COMMIT: archiveBuild.commit,
      NEXT_PUBLIC_NETGRID_BUILD_SOURCE_DATE: archiveBuild.sourceDate,
      NEXT_PUBLIC_NETGRID_BUILD_DIRTY: String(archiveBuild.dirty),
    }),
  },
  ...(allowedDevOrigins.length > 0 ? { allowedDevOrigins } : {}),
  ...(!releaseBuild && webpackCache
    ? {
        webpack(config) {
          if (config.cache?.type === "filesystem") {
            config.cache.cacheDirectory = webpackCache;
          }
          return config;
        },
      }
    : {}),
  ...(releaseBuild
    ? {
        webpack(config) {
          config.resolve.alias = {
            ...config.resolve.alias,
            [path.resolve(
              repositoryRoot,
              "packages/cards/src/generated/card-spec-import-index",
            )]: releaseCardIndex,
            [path.resolve(
              repositoryRoot,
              "packages/cards/src/generated/card-spec-import-index.ts",
            )]: releaseCardIndex,
            "@netgrid/runtime-data/deck-format-profiles": path.resolve(
              repositoryRoot,
              "packages/runtime-data/src/release-deck-fixtures.ts",
            ),
            "@netgrid/runtime-data/legacy-demo-decks": path.resolve(
              repositoryRoot,
              "packages/runtime-data/src/release-deck-fixtures.ts",
            ),
            [path.resolve(
              repositoryRoot,
              "packages/runtime-data/src/deck-format-profiles.ts",
            )]: path.resolve(
              repositoryRoot,
              "packages/runtime-data/src/release-deck-fixtures.ts",
            ),
            [path.resolve(
              repositoryRoot,
              "packages/runtime-data/src/legacy-demo-decks.ts",
            )]: path.resolve(
              repositoryRoot,
              "packages/runtime-data/src/release-deck-fixtures.ts",
            ),
          };
          return config;
        },
      }
    : {}),
};

export default nextConfig;
