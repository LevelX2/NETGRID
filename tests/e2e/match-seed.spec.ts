import { expect, test } from "@playwright/test";
import {
  captureServerFrames,
  expectNoServerPayloadLeaks,
} from "./helpers/leak-scan";
import { launchMultiplayerBrowserPair } from "./helpers/multiplayer-browser-pair";
import {
  BASE_URL,
  openApp,
  createHumanVsHumanLobby,
  joinHumanVsHumanLobby,
  readyAndWaitForActive,
} from "./helpers/match-flow";

for (const locale of ["de", "en", "fr"]) {
  test(
    "Seed only for matches with AI in " + locale,
    async ({ page, context }) => {
      await context.addCookies([
        { name: "netgrid.locale", value: locale, url: BASE_URL },
      ]);
      await openApp(page);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      const advanced = page.getByTestId("advanced-match-options");
      const seed = page.getByTestId("match-seed");
      for (const mode of ["human-vs-ai", "ai-vs-ai", "human-vs-human"]) {
        await page.getByTestId("play-mode-" + mode).click();
        if ((await advanced.getAttribute("open")) === null)
          await advanced.locator("summary").click();
        if (mode === "human-vs-human") {
          await expect(seed).toHaveCount(0);
          await advanced.getByRole("checkbox").first().check();
          await expect(seed).toHaveCount(0);
          await advanced.getByRole("checkbox").first().uncheck();
        } else {
          await expect(seed).toBeVisible();
          await seed.fill("manual-" + mode);
        }
      }
      const request = page.waitForRequest(
        (req) =>
          new URL(req.url()).pathname === "/api/matches" &&
          req.method() === "POST",
      );
      await page.getByTestId("create-match").click();
      const body = (await request).postDataJSON();
      expect(body.mode).toBe("human_vs_human");
      expect(body).not.toHaveProperty("seed");
      expect(JSON.stringify(body)).not.toContain("manual-");
      await expect(page.getByTestId("start-lobby")).toBeVisible();
    },
  );
}

test("binds random sides at countdown and keeps both players private across reload", async () => {
  test.setTimeout(120_000);
  const pair = await launchMultiplayerBrowserPair();
  try {
    const { host, joiner } = pair;
    const frames = [
      captureServerFrames(host, "/ws"),
      captureServerFrames(joiner, "/ws"),
    ];
    const url = await createHumanVsHumanLobby(host, "random");
    await joinHumanVsHumanLobby(joiner, url);
    await readyAndWaitForActive(host, joiner);
    await Promise.all([host.reload(), joiner.reload()]);
    for (const page of [host, joiner])
      await expect(page.getByTestId("active-game")).toBeVisible({
        timeout: 20000,
      });
    const sides = frames.map((capture) => {
      expectNoServerPayloadLeaks(capture);
      const updates = capture.received
        .map((raw) => JSON.parse(raw))
        .filter((message) => message.type === "state_update");
      expect(updates.length).toBeGreaterThan(0);
      const side = updates[0].payload.side;
      for (const { payload } of updates) {
        expect(payload.side).toBe(side);
        expect(payload.playerView.side).toBe(side);
      }
      expect(capture.received.join("")).not.toMatch(
        /"(?:seed|randomDrawRecords|randomAlgorithm|randomCounter)":/,
      );
      return side;
    });
    expect(sides.sort()).toEqual(["corp", "runner"]);
  } finally {
    await pair.close();
  }
});
