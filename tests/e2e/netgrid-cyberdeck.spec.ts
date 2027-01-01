import { expect, test, type Page } from "@playwright/test";
import { testAudioOptions } from "./helpers/browser-audio";
import {
  openCyberDeck,
  showDeck,
  type DeckState,
} from "./helpers/cyberdeck-fixture";

// Headless Linux may report no pointing device. Exercise the mouse layout.
test.use({
  launchOptions: {
    firefoxUserPrefs: {
      ...testAudioOptions("firefox").firefoxUserPrefs,
      "ui.primaryPointerCapabilities": 6,
      "ui.allPointerCapabilities": 6,
    },
  },
});

const track = (page: Page) => page.locator(".cyberdeck .rigGroupsTrack");
const card = (page: Page, name: string) =>
  page.locator(`.cyberdeck .rigGroupsTrack [data-card-name="${name}"]`);

async function show(
  page: Page,
  width: number,
  height: number,
  state: DeckState,
) {
  await page.setViewportSize({ width, height });
  await showDeck(page, state);
  await page.mouse.move(1, 1);
  await page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      ),
  );
}

// Names of top-level cards whose own visible strip belongs to another card.
function coveredCards(page: Page) {
  return track(page).evaluate((root) =>
    [
      ...root.querySelectorAll<HTMLElement>(
        ".rigGroupCards > .cardSlot, .rigGroupCards > .runnerHostedCardCluster > .cardSlot",
      ),
    ]
      .filter((slot) => {
        slot.scrollIntoView({ block: "center" });
        const box = slot.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + 14, box.top + 9);
        return !slot.contains(hit);
      })
      .map((slot) => slot.dataset.cardName),
  );
}

for (const side of ["runner", "corp"] as const) {
  test(`the deck saves space in stages and keeps every card reachable for ${side}`, async ({
    page,
  }) => {
    await openCyberDeck(page);
    const crowded = {
      side,
      programs: 7,
      hardware: 4,
      resources: 5,
      modules: true,
    };
    for (const [width, height, state, stages] of [
      [1500, 900, { side, modules: true }, ["full"]],
      [1860, 950, crowded, ["full", "stagger", "heads"]],
      [1100, 700, crowded, ["chips"]],
      [390, 844, crowded, ["stagger", "heads"]],
      [320, 700, { side, modules: true }, ["full", "stagger", "heads"]],
    ] as const) {
      await show(page, width, height, state);
      const label = `${width}x${height}`;
      expect(stages, label).toContain(
        await track(page).getAttribute("data-rig-stage"),
      );
      expect(await coveredCards(page), label).toEqual([]);
      expect(
        await page
          .locator(".cyberdeck")
          .evaluate((deck) => deck.getBoundingClientRect().right),
        label,
      ).toBeLessThanOrEqual(width);
      expect(
        await track(page).evaluate((root) => {
          const bounds = root.getBoundingClientRect();
          return [...root.querySelectorAll(".rigGroup")].every((bay) => {
            const box = bay.getBoundingClientRect();
            return box.left >= bounds.left - 1 && box.right <= bounds.right + 1;
          });
        }),
        label,
      ).toBe(true);
    }
  });
}

test("offered actions mark cards without moving the Rig", async ({ page }) => {
  await openCyberDeck(page);
  const state: DeckState = {
    side: "runner",
    programs: 5,
    hardware: 3,
    resources: 4,
  };
  const boxes = () =>
    page.locator(".cyberdeck .rigGroupCards .cardSlot").evaluateAll((slots) => {
      // Clicking may scroll the page, so measure within the deck.
      const deck = slots[0]!.closest(".cyberdeck")!.getBoundingClientRect();
      return slots.map((slot) => {
        const { x, y, width, height } = slot.getBoundingClientRect();
        return [x - deck.x, y - deck.y, width, height].map(Math.round);
      });
    });
  for (const [width, height] of [
    [1500, 900],
    [1100, 600],
    [390, 844],
  ] as const) {
    await show(page, width, height, state);
    const before = await boxes();
    await show(page, width, height, {
      ...state,
      acting: ["program-1", "resource-0"],
    });
    expect(await boxes(), `${width}`).toEqual(before);
    const marker = card(page, "Nachschlüssel").getByTestId(
      "card-action-marker",
    );
    await marker.click();
    await page.getByTestId("card-action-button").first().click();
    await expect(page.getByTestId("done")).toHaveText("use-program-1");
    expect(await boxes(), `${width} after use`).toEqual(before);
  }
});

test("a raised card shows its whole face above its neighbours", async ({
  page,
}) => {
  await openCyberDeck(page);
  await show(page, 1100, 600, {
    side: "runner",
    programs: 8,
    hardware: 5,
    resources: 5,
    modules: true,
  });
  await expect(track(page)).toHaveAttribute("data-rig-stage", "chips");
  const slot = card(page, "Nachschlüssel");
  const face = slot.locator(".card");
  await expect(face).toHaveCSS("opacity", "0");
  await slot.hover();
  await expect(face).toHaveCSS("opacity", "1");
  await face.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await slot.hover();
  const box = (await face.boundingBox())!;
  expect(box.height).toBeGreaterThan(100);
  expect(
    await face.evaluate(
      (el, { x, y }) => el.contains(document.elementFromPoint(x, y)),
      {
        x: box.x + box.width / 2,
        y: box.y + box.height - 12,
      },
    ),
  ).toBe(true);
});

test("hosted programs and spare parts stay with their host in every stage", async ({
  page,
}) => {
  await openCyberDeck(page);
  await show(page, 1500, 900, { side: "runner", modules: true });
  const x = async (name: string) => (await card(page, name).boundingBox())!.x;
  expect(await x("Köder im Daemon")).toBeGreaterThan(await x("Daemon"));
  expect(await x("Wurm im Subdaemon")).toBeGreaterThan(await x("Subdaemon"));
  expect(await x("Ersatzklinge")).toBeGreaterThan(await x("Rückholfaden"));
  await expect(
    page.getByRole("group", { name: "Ersatzteile für Rückholfaden" }),
  ).toBeVisible();

  const crowded: DeckState = {
    side: "runner",
    programs: 8,
    hardware: 5,
    resources: 5,
    modules: true,
  };
  await show(page, 1100, 600, crowded);
  await expect(track(page)).toHaveAttribute("data-rig-stage", "chips");
  const guest = card(page, "Wurm im Subdaemon");
  await expect(guest).toBeHidden();
  const host = card(page, "Daemon");
  await expect(
    page.locator('[data-host-card-id="daemon"] > .rigModuleCounts'),
  ).toHaveText("2");
  await host.locator(".card").focus();
  await expect(guest).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(card(page, "Köder im Daemon").locator(".card")).toBeFocused();
  await card(page, "Köder im Daemon").locator(".card").blur();

  // A hosted card with an action must not be hidden behind its host.
  await show(page, 1100, 600, { ...crowded, acting: ["nested"] });
  await expect(guest).toBeVisible();
  await guest.getByTestId("card-action-marker").click();
  await page.getByTestId("card-action-button").first().click();
  await expect(page.getByTestId("done")).toHaveText("use-nested");
});

for (const width of [1400, 390]) {
  test(`the Runner reaches the own heap from its pile at ${width}px`, async ({
    page,
  }) => {
    await openCyberDeck(page);
    await show(page, width, 844, { side: "runner" });
    const heap = page.locator('[data-runner-zone="heap"]');
    await expect(heap).not.toHaveAttribute("data-offered");
    await show(page, width, 844, { side: "runner", heapActing: true });
    await expect(heap).toHaveAttribute("data-offered", "");
    await heap.getByText("Ablage", { exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByTestId("known-card")).toHaveCount(2);
    await dialog.getByTestId("card-action-marker").click();
    await page.getByTestId("card-action-button").first().click();
    await expect(page.getByTestId("done")).toHaveText("use-heap-0");
    await expect(dialog).toHaveCount(0);
  });
}

for (const side of ["runner", "corp"] as const) {
  test(`phone forts use half the width for their cards for ${side}`, async ({
    page,
  }) => {
    await openCyberDeck(page, { width: 390, height: 844 });
    await show(page, 390, 844, { side, modules: true });
    const ice = page.locator(".fortColumns .iceCardSlot").first();
    const fort = page.locator(".fortColumns article.server").first();
    const width = async (item: typeof ice) => (await item.boundingBox())!.width;
    expect(await width(ice)).toBeGreaterThan((await width(fort)) * 0.7);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  });
}

for (const side of ["runner", "corp"] as const) {
  test(`the deck renders valid HTML without React errors for ${side}`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" && !message.text().includes("load"))
        errors.push(message.text());
    });
    await openCyberDeck(page);
    await show(page, 1400, 900, { side, modules: true, heapActing: true });
    // The pile lies over the control, but clicks still open the heap.
    const heap = page.locator('[data-runner-zone="heap"]');
    const pile = (await page
      .locator('[data-runner-pile="heap"]')
      .boundingBox())!;
    const control = (await heap.boundingBox())!;
    expect(pile.x).toBeGreaterThanOrEqual(control.x);
    expect(pile.y).toBeGreaterThanOrEqual(control.y);
    expect(pile.y + pile.height).toBeLessThanOrEqual(
      control.y + control.height,
    );
    await page.mouse.move(pile.x + pile.width / 2, pile.y + pile.height / 2);
    await expect(page.getByRole("tooltip")).toContainText("Schnellzugriff");
    await page.mouse.click(pile.x + pile.width / 2, pile.y + pile.height / 2);
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await page.locator("button button").count()).toBe(0);
    await page.keyboard.press("Escape");
    await show(page, 1400, 900, { side, emptyHeap: true });
    await expect(page.locator('[data-runner-pile="heap"] .card')).toHaveCount(0);
    await heap.hover();
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

for (const width of [1400, 390]) {
  test(`the Corp inspects the Runner's piles without moving them at ${width}px`, async ({
    page,
  }) => {
    await openCyberDeck(page);
    await show(page, width, 900, { side: "corp" });
    const strip = page.getByTestId("runner-opponent-zones");
    const controls = strip.locator(".runnerOpponentZoneControl");
    await expect(controls).toHaveText(["Stack28", "Hand4/5", "Ablage2"]);
    const boxes = () =>
      controls.evaluateAll((items) =>
        items.map((item) => {
          const { x, y, width, height } = item.getBoundingClientRect();
          return [x, y + scrollY, width, height].map(Math.round);
        }),
      );
    const before = await boxes();
    const details = strip.locator(".runnerOpponentGripDetails");
    await strip.locator("button[aria-expanded]").click();
    await expect(details.getByTestId("hidden-card")).toHaveCount(4);
    await expect(details.getByTestId("known-card")).toHaveCount(0);
    expect(await boxes()).toEqual(before);
    await strip.locator('button[aria-haspopup="dialog"]').getByText("Ablage", { exact: true }).click();
    await expect(
      page.getByRole("dialog").getByTestId("known-card"),
    ).toHaveCount(2);
    await page.keyboard.press("Escape");
    expect(await boxes()).toEqual(before);
  });
}

test("the Runner heap fits fifteen cards and stays readable on resize", async ({ page }) => {
  await openCyberDeck(page);
  await show(page, 2454, 1419, { side: "runner", heapCount: 15 });
  await page.locator('[data-runner-zone="heap"]').getByText("Ablage", { exact: true }).click();
  const dialog = page.getByRole("dialog");
  const cards = dialog.locator(".cardSlot");
  await expect(cards).toHaveCount(15);
  await expect(dialog.locator(".cardInactiveZoneBadge").first()).toBeHidden();
  const width = () => cards.first().evaluate((el) => el.getBoundingClientRect().width);
  await expect.poll(width).toBeGreaterThan(240);
  expect(await dialog.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(width).toBeLessThan(180);
  expect(await width()).toBeGreaterThanOrEqual(144);
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await cards.last().scrollIntoViewIfNeeded();
  await expect(cards.last()).toBeInViewport();
  await dialog.getByRole("button", { name: "Schließen" }).click();
  await expect(dialog).toHaveCount(0);
});
