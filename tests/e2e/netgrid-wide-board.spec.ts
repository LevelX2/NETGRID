import { expect, test, type Page } from "@playwright/test";
import {
  openCyberDeck,
  showDeck,
  type DeckState,
} from "./helpers/cyberdeck-fixture";

const board = (page: Page) =>
  page.evaluate(() => {
    const box = (selector: string) =>
      document.querySelector(selector)!.getBoundingClientRect();
    return {
      height: box(".boardPanel").height,
      fort: box('[data-server-id="hq"] .fortBox').height,
      row: document.querySelector<HTMLElement>(".serverRow")!.style.cssText,
      stage: document.querySelector<HTMLElement>("[data-adaptive=rig]")!.dataset
        .rigStage,
    };
  });

for (const side of ["runner", "corp"] as const)
  test(`The board view button saves height for the ${side} and fits again`, async ({
    page,
  }) => {
    const state: DeckState = { side, ice: 2, boardView: "tall" };
    await openCyberDeck(page, { width: 1045, height: 900 });
    await showDeck(page, state);
    const tall = await board(page);
    await page
      .getByRole("button", { name: "Zur breiten Ansicht wechseln" })
      .click();
    const wide = await board(page);
    expect(wide.height).toBeLessThan(tall.height * 0.8);
    expect(wide.fort).toBeLessThan(tall.fort * 0.7);
    expect(wide.stage).toBe("full");
    // The Rig saves space on its own and has no collapse button.
    await expect(page.getByRole("button", { name: /Rig/ })).toHaveCount(0);
    // The names stand beside the cards.
    const name = (await page
      .locator('[data-server-id="hq"] .serverLead')
      .boundingBox())!;
    const body = (await page
      .locator('[data-server-id="hq"] .serverBody')
      .boundingBox())!;
    expect(name.x + name.width).toBeLessThanOrEqual(body.x + 1);
    // Every ICE keeps its number in sight.
    for (const badge of await page
      .locator('[data-server-id="hq"] .cardPositionBadge')
      .all())
      await expect(badge).toBeVisible();
    await page
      .getByRole("button", { name: "Zur hohen Ansicht wechseln" })
      .click();
    expect(await board(page)).toEqual(tall);
  });

test("ICE covered in the wide view comes to the front when pointed at", async ({
  page,
}) => {
  await openCyberDeck(page, { width: 1045, height: 900 });
  await showDeck(page, { side: "runner", ice: 3, boardView: "wide" });
  const ice = page.locator('[data-server-id="hq"] .iceCardSlot');
  await expect(ice).toHaveCount(3);
  const inner = (await ice.first().boundingBox())!;
  const top = () =>
    page.evaluate(
      ([x, y]) =>
        document
          .elementFromPoint(x!, y!)
          ?.closest(".iceCardSlot")
          ?.parentElement?.querySelector(".iceCardSlot")
          ?.contains(document.elementFromPoint(x!, y!)),
      [inner.x + inner.width / 2, inner.y + inner.height - 6],
    );
  expect(await top()).toBe(false);
  await page.mouse.move(inner.x + inner.width / 2, inner.y + 8);
  await expect.poll(top).toBe(true);
});

test("Portrait phones keep the tall view and offer no button", async ({
  page,
}) => {
  await openCyberDeck(page, { width: 390, height: 844 });
  await showDeck(page, { side: "runner", boardView: "wide" });
  await expect(page.locator(".boardViewToggle")).toHaveCount(0);
  await expect(page.locator("[data-wide]")).toHaveCount(0);
});

test("fort labels stay in place when Run becomes available", async ({
  page,
}) => {
  await openCyberDeck(page);
  const runs = page.getByTestId("server-run-action");
  const positions = () =>
    page
      .locator(
        ".fortHeader > :is(.zoneIdentityIcon, .fortNumber, .fortName, .fortDetail)",
      )
      .evaluateAll((labels) =>
        labels.map((label) => {
          const { x, y } = label.getBoundingClientRect();
          return [label.className, x, y];
        }),
      );
  for (const width of [1920, 1024, 768]) {
    await page.setViewportSize({ width, height: 900 });
    const state: DeckState = { side: "runner", boardView: "wide" };
    await showDeck(page, state);
    await expect(runs).toHaveCount(0);
    await expect(
      page.locator(".fortColumns[data-wide] .fortNumber"),
    ).toHaveCount(2);
    await expect(page.locator(".fortHeader .zoneIdentityIcon")).toHaveCount(3);
    const before = await positions();
    await showDeck(page, { ...state, runAvailable: true });
    await expect(runs).toHaveCount(5);
    expect(await positions()).toEqual(before);
    await showDeck(page, state);
    await expect(runs).toHaveCount(0);
    expect(await positions()).toEqual(before);
  }
});
