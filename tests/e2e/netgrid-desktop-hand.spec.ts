import { expect, test, type Page } from "@playwright/test";

import {
  createHumanVsHumanLobby,
  joinHumanVsHumanLobby,
  readyAndWaitForActive,
} from "./helpers/match-flow";

const desktop = { width: 1440, height: 800 };

async function openHandOptions(page: Page) {
  await page.getByRole("button", { name: "Optionen öffnen" }).click();
  await page.getByRole("tab", { name: "Darstellung" }).click();
  return page.getByRole("group", { name: "Handkarten", exact: true });
}

async function returnToGame(page: Page) {
  await page.getByRole("button", { name: "Zurück zum aktiven Spiel" }).click();
}

async function expectBoardClearsHand(page: Page) {
  const panel = page.locator(".desktopHandPanel");
  const board = page.getByTestId("active-board");
  await page.evaluate(() => window.scrollTo(0, 0));
  const initial = await panel.boundingBox();
  expect(initial).not.toBeNull();
  expect(initial!.y + initial!.height).toBeCloseTo(desktop.height, 0);

  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await expect.poll(() => panel.boundingBox()).toEqual(initial);
  await expect
    .poll(async () => {
      const bottom = await board.boundingBox();
      return bottom ? initial!.y - (bottom.y + bottom.height) : -1;
    })
    .toBeGreaterThan(0);
}

test("Corp and Runner can pin their own hand and scroll every board card clear", async ({
  browser,
  page: corp,
}) => {
  const runnerContext = await browser.newContext({ viewport: desktop });
  try {
    const runner = await runnerContext.newPage();
    await corp.setViewportSize(desktop);
    const joinUrl = await createHumanVsHumanLobby(corp, "desktop-hand", "corp");
    await joinHumanVsHumanLobby(runner, joinUrl);
    await readyAndWaitForActive(corp, runner);

    const corpHq = corp
      .getByTestId("server")
      .and(corp.locator('[data-server-id="hq"]'));
    const corpInlineHand = corpHq.locator(".corpHqHandPanel");
    const runnerInlineHand = runner.locator(".runnerGripZone");
    for (const [page, inlineHand] of [
      [corp, corpInlineHand],
      [runner, runnerInlineHand],
    ] as const) {
      const inlineCount = await inlineHand.getByTestId("known-card").count();
      expect(inlineCount).toBeGreaterThan(0);
      const options = await openHandOptions(page);
      await expect(
        options.getByRole("button", { name: "Im Spielfeld" }),
      ).toHaveAttribute("aria-pressed", "true");
      await options
        .getByRole("button", { name: "Am unteren Fensterrand" })
        .click();
      await returnToGame(page);
      await expect(inlineHand).toHaveCount(0);
      const panel = page.locator(".desktopHandPanel");
      await expect(panel.getByTestId("known-card")).toHaveCount(inlineCount);
      await expect(panel.getByTestId("hidden-card")).toHaveCount(0);
      await expectBoardClearsHand(page);
    }

    await expect(corpHq.locator(".rootLane")).toBeVisible();
    await expect(corpHq.locator(".iceLane")).toBeVisible();
    await expect(runner.locator(".corpOpponentHqHandPanel")).toBeVisible();

    const corpHand = corp.locator(".desktopHandPanel");
    const marker = corpHand.getByTestId("card-action-marker").last();
    await marker.click();
    await expect(corp.getByRole("menu")).toBeVisible();
    await corp.keyboard.press("Escape");

    const runnerHand = runner.locator(".desktopHandPanel");
    const initialHeight = (await runnerHand.boundingBox())!.height;
    await openHandOptions(runner);
    await runner.getByRole("slider", { name: "Handkarten" }).fill("170");
    await returnToGame(runner);
    await expect
      .poll(async () => (await runnerHand.boundingBox())?.height ?? 0)
      .toBeGreaterThan(initialHeight);
    await expectBoardClearsHand(runner);

    for (const viewport of [
      { width: 900, height: 800 },
      { width: 1440, height: 600 },
      desktop,
    ]) {
      await runner.setViewportSize(viewport);
      if (viewport === desktop) await expect(runnerHand).toBeVisible();
      else await expect(runnerInlineHand).toBeVisible();
    }
    await runner.reload();
    await expect(runnerHand).toBeVisible();
    const options = await openHandOptions(runner);
    await options.getByRole("button", { name: "Im Spielfeld" }).click();
    await returnToGame(runner);
    await expect(runnerHand).toHaveCount(0);
    await expect(runnerInlineHand).toBeVisible();
  } finally {
    await runnerContext.close();
  }
});
