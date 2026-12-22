import type { ReleaseChannel, ServerBuildInfo } from "@netgrid/shared";
import { isReleaseChannel } from "@netgrid/shared";
import type { NetgridGitHub } from "./web-update-github";

type Build = Pick<ServerBuildInfo, "buildNumber" | "commit" | "dirty">;
export type ReleaseChannelLookup = () => Promise<ReleaseChannel>;
export type ReleaseChannelOverride = {
  build: string;
  commit: string;
  channel: ReleaseChannel;
};
type OverrideStore = {
  readReleaseChannel(): ReleaseChannelOverride | null;
  saveReleaseChannel(value: ReleaseChannelOverride | null): void;
};

const retryMs = 10 * 60_000;
const refreshMs = 6 * 60 * 60_000;

/**
 * The same signed package bytes are first a development build and may later be
 * published as beta or stable. The package therefore cannot know its channel;
 * the published GitHub release for exactly this build and commit decides.
 */
export async function lookupReleaseChannel(
  github: Pick<NetgridGitHub, "json" | "tagCommit">,
  build: Build,
): Promise<ReleaseChannel> {
  if (!build.buildNumber || !build.commit)
    throw Error("server_build_unavailable");
  if (build.dirty) return "development";
  const tag = "v1.0." + build.buildNumber;
  let release: { draft?: unknown; prerelease?: unknown } | null;
  try {
    release = (await github.json("releases/tags/" + tag)) as typeof release;
  } catch (error) {
    // GitHub answers 404 for a build without a published release.
    if (error instanceof Error && error.message === "update_source_unavailable")
      return "development";
    throw error;
  }
  if (
    release?.draft !== false ||
    typeof release.prerelease !== "boolean" ||
    (await github.tagCommit(tag)) !== build.commit
  )
    return "development";
  return release.prerelease ? "beta" : "stable";
}

/** Channel shown to players: a manual choice for this build, else GitHub's. */
export class ServerReleaseChannel {
  private detected: ReleaseChannel | null = null;
  private override: ReleaseChannelOverride | null;
  private checkedAt = 0;
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly build: Pick<Build, "buildNumber" | "commit">,
    private readonly store: OverrideStore,
    private readonly lookup: ReleaseChannelLookup | undefined,
  ) {
    this.override = store.readReleaseChannel();
  }

  start() {
    if (!this.lookup || !this.build.buildNumber || !this.build.commit) return;
    this.timer = setInterval(() => {
      if (Date.now() - this.checkedAt >= refreshMs) void this.refresh();
    }, retryMs);
    this.timer.unref();
    void this.refresh();
  }

  close() {
    clearInterval(this.timer);
  }

  async refresh() {
    if (!this.lookup) return;
    try {
      this.detected = await this.lookup();
      this.checkedAt = Date.now();
    } catch (error) {
      // Keep the last confirmed channel. Without one, no channel is claimed.
      console.warn(
        "server_release_channel_unavailable",
        error instanceof Error ? error.message : "unknown",
      );
    }
  }

  status() {
    // A manual choice belongs to one build and ends with the next update.
    const override =
      this.override &&
      this.override.build === this.build.buildNumber &&
      this.override.commit === this.build.commit
        ? this.override.channel
        : null;
    return {
      build: this.build.buildNumber,
      detected: this.detected,
      override,
      current: override ?? this.detected,
    };
  }

  /** null returns to automatic detection. False means the choice is invalid. */
  choose(channel: unknown): boolean {
    const { buildNumber, commit } = this.build;
    if (
      !buildNumber ||
      !commit ||
      (channel !== null && !isReleaseChannel(channel))
    )
      return false;
    const next =
      channel === null ? null : { build: buildNumber, commit, channel };
    this.store.saveReleaseChannel(next);
    this.override = next;
    return true;
  }
}
