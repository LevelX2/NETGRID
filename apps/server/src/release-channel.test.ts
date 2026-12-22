import { expect, it } from "vitest";
import { BetaAdministrationStore } from "./beta-administration";
import { lookupReleaseChannel, ServerReleaseChannel } from "./release-channel";
import { NetgridGitHub } from "./web-update-github";

const commit = "a".repeat(40);
const build = { buildNumber: "12506", commit: "a".repeat(9), dirty: false };
const prefix = "/repos/LevelX2/NETGRID/";

function github(release: object | number, tagged = commit) {
  return new NetgridGitHub(undefined, async (input) => {
    const { pathname } = new URL(String(input));
    if (pathname === prefix + "releases/tags/v1.0.12506")
      return typeof release === "number"
        ? new Response("", { status: release })
        : Response.json(release);
    if (pathname === prefix + "git/ref/tags/v1.0.12506")
      return Response.json({ object: { type: "commit", sha: tagged } });
    throw Error("unexpected_request:" + pathname);
  });
}

it("derives the channel from the published release of exactly this build", async () => {
  const stable = { draft: false, prerelease: false };
  const beta = { draft: false, prerelease: true };
  expect(await lookupReleaseChannel(github(stable), build)).toBe("stable");
  expect(await lookupReleaseChannel(github(beta), build)).toBe("beta");
  expect(await lookupReleaseChannel(github(404), build)).toBe("development");
  expect(
    await lookupReleaseChannel(github(stable, "b".repeat(40)), build),
  ).toBe("development");
  expect(
    await lookupReleaseChannel(github(stable), { ...build, dirty: true }),
  ).toBe("development");
  await expect(lookupReleaseChannel(github(403), build)).rejects.toThrow(
    "update_source_forbidden",
  );
});

it("prefers a manual choice for this build and drops it after an update", async () => {
  const store = new BetaAdministrationStore(":memory:");
  let answer: "development" | "stable" | undefined = "development";
  const lookup = async () => {
    if (!answer) throw Error("update_source_failed");
    return answer;
  };
  try {
    const channel = new ServerReleaseChannel("100", store, lookup);
    expect(channel.status().current).toBeNull();
    await channel.refresh();
    expect(channel.status().current).toBe("development");
    expect(channel.choose("nightly")).toBe(false);
    expect(channel.choose("stable")).toBe(true);
    expect(channel.status()).toEqual({
      build: "100",
      detected: "development",
      override: "stable",
      current: "stable",
    });
    expect(
      new ServerReleaseChannel("100", store, undefined).status().current,
    ).toBe("stable");
    expect(
      new ServerReleaseChannel("101", store, undefined).status().override,
    ).toBeNull();
    expect(channel.choose(null)).toBe(true);
    // A failed check keeps the last confirmed channel.
    answer = undefined;
    await channel.refresh();
    expect(channel.status().current).toBe("development");
    answer = "stable";
    await channel.refresh();
    expect(channel.status().current).toBe("stable");
    expect(
      new ServerReleaseChannel(null, store, undefined).choose("beta"),
    ).toBe(false);
  } finally {
    store.close();
  }
});
