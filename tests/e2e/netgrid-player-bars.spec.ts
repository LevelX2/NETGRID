import { expect, test, type Page } from "@playwright/test";
import { GAMEPLAY_SETTINGS_STORAGE_KEY } from "../../apps/web/lib/storage-keys";
import { createHumanVsAiGame } from "./helpers/match-flow";

async function pinTopbar(page: Page, pinned: boolean) {
  await page.getByRole("button", { name: "Optionen öffnen" }).click();
  await page.getByRole("tab", { name: "Darstellung" }).click();
  await page.getByTestId("sticky-topbar-toggle").setChecked(pinned);
  await page.getByRole("button", { name: "Zurück zum aktiven Spiel" }).click();
}

async function scrollGame(page: Page) {
  await page.evaluate(() => window.scrollTo(0, 380));
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(200);
}

async function setEmulatedViewportTop(page: Page, top: number | null) {
  await page.evaluate((offset) => {
    const viewport = window.visualViewport;
    if (!viewport) throw new Error("VisualViewport fehlt im Testbrowser.");
    if (offset === null) {
      Reflect.deleteProperty(viewport, "offsetTop");
      viewport.dispatchEvent(new Event("resize"));
    } else {
      Object.defineProperty(viewport, "offsetTop", {
        configurable: true,
        value: offset,
      });
      viewport.dispatchEvent(new Event("scroll"));
    }
  }, top);
}

async function expectBarAtTop(page: Page, viewportTop = 0) {
  const bar = page.locator(".opponentBar");
  await expect(bar).toBeVisible();
  await expect
    .poll(async () => Math.round((await bar.boundingBox())?.y ?? -1))
    .toBe(viewportTop);
}

async function expectBarBelowHeader(page: Page, viewportTop = 0) {
  const bar = page.locator(".opponentBar");
  const header = page.locator(".topbar");
  await expect(bar).toBeVisible();
  await expect
    .poll(async () => {
      const headerBox = await header.boundingBox();
      const barBox = await bar.boundingBox();
      if (!headerBox || !barBox) return null;
      return Math.round(barBox.y - headerBox.y - headerBox.height);
    })
    .toBe(0);
  await expect
    .poll(async () => Math.round((await header.boundingBox())?.y ?? -1))
    .toBe(viewportTop);
}

async function expectTopbarItemsToFit(page: Page) {
  const bounds = await page.locator(".topbar").evaluate((header) => {
    const selectors = [
      ".mark",
      ".brandWordmark",
      ".topbarVersion",
      ".connection",
      ".activeWorkspaceNav",
      ".toolbar",
    ];
    return {
      width: header.clientWidth,
      items: selectors.map((selector) => {
        const bounds = header.querySelector(selector)?.getBoundingClientRect();
        if (!bounds) throw new Error(`Missing header item ${selector}`);
        return {
          selector,
          left: bounds.left,
          right: bounds.right,
          top: bounds.top,
          bottom: bounds.bottom,
        };
      }),
    };
  });
  for (const [index, item] of bounds.items.entries()) {
    expect(item.left, item.selector).toBeGreaterThanOrEqual(0);
    expect(item.right, item.selector).toBeLessThanOrEqual(bounds.width + 1);
    for (const other of bounds.items.slice(index + 1)) {
      const overlaps =
        Math.min(item.right, other.right) - Math.max(item.left, other.left) >
          1 &&
        Math.min(item.bottom, other.bottom) - Math.max(item.top, other.top) > 1;
      expect(overlaps, `${item.selector} overlaps ${other.selector}`).toBe(
        false,
      );
    }
  }
}

test("die gegnerische Spielerleiste bleibt mit und ohne Kopfzeile sichtbar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 820, height: 760 });
  // The guest reviews both their own result and the shared replay after reload.
  await createHumanVsAiGame(page, "e2e-resource-strip", "runner", "view");
  await expectTopbarItemsToFit(page);
  await expect(page.getByTestId("credit-badge")).toHaveCount(2);
  await expect(page.getByTestId("agenda-points-stat")).toHaveCount(2);

  await page.setViewportSize({ width: 390, height: 640 });
  await expectTopbarItemsToFit(page);
  await expect(page.locator(".phoneBoardBar .handValues")).toBeVisible();
  await scrollGame(page);
  await expectBarAtTop(page);
  await setEmulatedViewportTop(page, 96);
  await expectBarAtTop(page, 96);
  await setEmulatedViewportTop(page, null);

  await page.setViewportSize({ width: 820, height: 760 });
  await scrollGame(page);
  await expectBarBelowHeader(page);
  await setEmulatedViewportTop(page, 96);
  await expectBarBelowHeader(page, 96);
  await setEmulatedViewportTop(page, null);

  await pinTopbar(page, false);
  await scrollGame(page);
  await expectBarAtTop(page);
  await expect
    .poll(async () => (await page.locator(".topbar").boundingBox())?.y ?? 0)
    .toBeLessThan(0);
  await setEmulatedViewportTop(page, 96);
  await expectBarAtTop(page, 96);
  await setEmulatedViewportTop(page, null);
  await pinTopbar(page, true);

  await page.getByRole("button", { name: "Aufgeben", exact: true }).click();
  await page
    .getByRole("alertdialog", { name: "Spiel aufgeben?" })
    .getByRole("button", { name: "Aufgeben", exact: true })
    .click();
  const replayResponse = () =>
    page.waitForResponse(
      (response) =>
        response.request().method() === "GET" &&
        new URL(response.url()).pathname.startsWith("/api/replays/"),
    );
  const participant = replayResponse();
  await page.getByRole("button", { name: "Replay ansehen" }).click();
  expect(await (await participant).json()).toMatchObject({ openHands: true });
  await expect(
    page.locator(".replayApp").getByTestId("active-board"),
  ).toBeVisible();
  await expect(page.getByTestId("credit-badge")).toHaveCount(2);
  await scrollGame(page);
  await expectBarBelowHeader(page);

  await page.evaluate((key) => {
    // Older profiles may still name the removed layout choices.
    const saved = JSON.parse(localStorage.getItem(key) ?? "{}");
    localStorage.setItem(
      key,
      JSON.stringify({
        ...saved,
        topbarStickyEnabled: false,
        fortColumns: false,
        handInfo: false,
        resourceStripMode: "on",
      }),
    );
  }, GAMEPLAY_SETTINGS_STORAGE_KEY);
  const shared = replayResponse();
  await page.reload();
  expect(await (await shared).json()).toMatchObject({ openHands: false });
  await expect(page.locator(".replayApp .fortColumns")).toBeVisible();
  await scrollGame(page);
  await expectBarAtTop(page);
});
