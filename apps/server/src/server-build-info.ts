import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  isServerBuildInfo,
  NETGRID_PRODUCT_VERSION,
  type ServerBuildInfo,
} from "@netgrid/shared";

function readBuildIdentity({
  embedded = process.env.NETGRID_SERVER_BUILD_INFO,
  startedAt = new Date().toISOString(),
  readGit = (args: string[]) =>
    execFileSync("git", args, {
      cwd: fileURLToPath(new URL("../../../", import.meta.url)),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 5000,
    }).trim(),
}: {
  embedded?: string | undefined;
  startedAt?: string;
  readGit?: (args: string[]) => string;
} = {}): ServerBuildInfo {
  let metadata: unknown;
  if (embedded !== undefined) {
    metadata = JSON.parse(embedded);
  } else {
    try {
      metadata = {
        buildNumber: readGit(["rev-list", "--count", "HEAD"]),
        commit: readGit(["rev-parse", "HEAD"]),
        sourceDate: readGit(["log", "-1", "--format=%cI", "HEAD"]),
        dirty: readGit(["status", "--porcelain"]).length > 0,
      };
    } catch {
      return {
        productVersion: NETGRID_PRODUCT_VERSION,
        buildNumber: null,
        commit: null,
        sourceDate: null,
        dirty: null,
        source: "unavailable",
        startedAt,
      };
    }
  }
  const build = {
    ...(metadata && typeof metadata === "object" ? metadata : {}),
    productVersion: NETGRID_PRODUCT_VERSION,
    source: embedded === undefined ? "git" : "embedded",
    startedAt,
  };
  if (!isServerBuildInfo(build))
    throw new Error("server_build_metadata_invalid");
  // Deliberate allowlist: environment/file metadata must never add paths or secrets.
  return {
    productVersion: build.productVersion,
    buildNumber: build.buildNumber,
    commit: build.commit,
    sourceDate: build.sourceDate,
    dirty: build.dirty,
    source: build.source,
    startedAt: build.startedAt,
  };
}

function displayBuild(build: ServerBuildInfo): ServerBuildInfo {
  return { ...build, commit: build.commit?.slice(0, 9) ?? null };
}

export function readServerBuildInfo(
  options?: Parameters<typeof readBuildIdentity>[0],
) {
  return displayBuild(readBuildIdentity(options));
}

// Both identities describe the same loaded process. Only the release check
// needs the full revision. Health and diagnostics retain the short commit.
export const SERVER_RELEASE_BUILD = readBuildIdentity();
export const SERVER_BUILD_INFO = displayBuild(SERVER_RELEASE_BUILD);
