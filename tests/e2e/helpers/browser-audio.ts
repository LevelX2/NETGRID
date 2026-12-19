import type { LaunchOptions } from "@playwright/test";

/** Silence the test browser, including popups, without changing NETGRID preferences. */
export function testAudioOptions(
  browser: "firefox" | "chromium",
): LaunchOptions {
  const audible = process.env.NETGRID_E2E_AUDIO === "1";
  if (browser === "firefox") {
    return audible ? {} : { firefoxUserPrefs: { "media.volume_scale": "0.0" } };
  }
  return audible
    ? { ignoreDefaultArgs: ["--mute-audio"] }
    : { args: ["--mute-audio"] };
}
