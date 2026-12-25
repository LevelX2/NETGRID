import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  chromium,
  expect,
  test,
  type Locator,
  type Page,
} from "@playwright/test";
import { testAudioOptions } from "./helpers/browser-audio";
import { captureServerFrames, type FrameCapture } from "./helpers/leak-scan";
import {
  BASE_URL,
  clickFirstAction,
  createHumanVsAiGame,
  installFirstCorpCard,
  waitForActiveAndResolveSetup,
} from "./helpers/match-flow";

const desktop = { width: 1680, height: 980 };
test.use({
  viewport: desktop,
  launchOptions: { firefoxUserPrefs: { "media.volume_scale": "0.0" } },
});

async function openPosition(
  runner: Page,
  corp: Page,
  position: "resources" | "duplicates" | "overflow",
) {
  test.setTimeout(150_000);
  const { stdout } = await promisify(execFile)(process.execPath, [
    "--import",
    "tsx",
    "tests/e2e/helpers/card-order-position.mjs",
    position,
  ]);
  const seats: string[] = JSON.parse(stdout);
  await Promise.all(
    [runner, corp].map(async (page, index) => {
      await page.addInitScript((seat) => {
        if (!sessionStorage.getItem("netgrid-mvp-0-3-session"))
          sessionStorage.setItem("netgrid-mvp-0-3-session", seat);
      }, seats[index]!);
      await page.goto(BASE_URL);
    }),
  );
  await waitForActiveAndResolveSetup(runner, corp);
}

function hand(page: Page) {
  return page.locator(".handCardsRow button.card");
}

function titles(row: Locator) {
  return row.evaluateAll((cards) =>
    cards.map((card) => card.getAttribute("aria-label")!.split(", ")[0]),
  );
}

function orders(frames: FrameCapture) {
  return frames.received
    .filter((frame) => frame.includes('"card_order_update"'))
    .map((frame) => JSON.parse(frame))
    .filter((message) => message.type === "card_order_update")
    .map((message) => message.payload.zone);
}

async function drag(
  page: Page,
  row: Locator,
  from: number,
  to: number,
  cancel?: "escape" | "outside",
) {
  await row.nth(from).scrollIntoViewIfNeeded();
  const start = (await row.nth(from).boundingBox())!;
  const end = (await row.nth(to).boundingBox())!;
  const x = start.x + start.width * 0.25;
  const y = start.y + start.height * 0.42;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 2, y + 1);
  await expect(page.locator(".cardOrderGap")).toHaveCount(0);
  await page.mouse.move(x + end.x - start.x, y + end.y - start.y, {
    steps: 10,
  });
  await expect(page.locator(".cardOrderGap")).toBeVisible();
  await expect(page.locator("[data-card-lifted]")).toHaveCount(1);
  if (cancel === "escape") {
    await page.screenshot({ path: test.info().outputPath("insertion.png") });
    await page.keyboard.press("Escape");
  } else if (cancel === "outside") {
    await page.mouse.move(10, 10);
    await expect(page.locator(".cardOrderGap")).toBeHidden();
  }
  await page.mouse.up();
  await expect(page.locator(".cardOrderGap")).toHaveCount(0);
}

async function cardTouch(page: Page, defaultY: number) {
  // Playwright's touchscreen API only supports taps. Use native touch sequences
  // so the test also exercises browser scrolling and implicit pointer capture.
  const cdp = await page.context().newCDPSession(page);
  return (
    type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel",
    x?: number,
    y = defaultY,
  ) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x === undefined ? [] : [{ x, y }],
    });
}

test("phone hand scrolls on swipe and reorders only after a hold", async ({
  page: corp,
}) => {
  const browser = await chromium.launch(testAudioOptions("chromium"));
  try {
    const runner = await browser.newPage({ viewport: desktop, hasTouch: true });
    const frames = captureServerFrames(runner);
    const other = captureServerFrames(corp);
    await openPosition(runner, corp, "overflow");
    await runner.setViewportSize({ width: 320, height: 740 });
    const panel = runner.locator(".phoneHand");
    const row = panel.locator("button.card");
    await runner
      .locator(".phoneBoardBar nav")
      .getByRole("button", { name: /^Hand / })
      .click();
    await expect(row.first()).toBeVisible();
    const before = await titles(row);
    const scrollLeft = () => panel.evaluate((el) => el.scrollLeft);
    const end = await panel.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(end).toBeGreaterThan(0);
    const start = (await row.first().boundingBox())!;
    const x = start.x + start.width / 2;
    const y = start.y + start.height / 2;
    const touch = await cardTouch(runner, y);
    const lifted = panel.locator("[data-card-lifted]");
    await touch("touchStart", x);
    await expect(lifted).toBeVisible();
    await expect(lifted.locator("button.card")).toHaveCSS(
      "outline-style",
      "solid",
    );
    await touch("touchMove", x + start.width);
    await expect
      .poll(() => titles(row))
      .toEqual([before[1], before[0], ...before.slice(2)]);
    await touch("touchCancel");
    await expect(lifted).toHaveCount(0);
    await expect.poll(() => titles(row)).toEqual(before);
    expect(orders(frames)).toEqual([]);

    await touch("touchStart", x);
    await expect(lifted).toBeVisible();
    await touch("touchMove", 305);
    await expect.poll(scrollLeft).toBe(end);
    const sorted = [...before.slice(1), before[0]];
    await expect.poll(() => titles(row)).toEqual(sorted);
    await touch("touchEnd");
    await expect.poll(() => orders(frames)).toEqual(["hand"]);
    await expect(lifted).toHaveCount(0);
    expect(await titles(row)).toEqual(sorted);

    const last = (await row.last().boundingBox())!;
    const right = last.x + last.width / 2;
    await touch("touchStart", right);
    await expect(lifted).toBeVisible();
    await touch("touchMove", right - last.width);
    await expect.poll(() => titles(row)).not.toEqual(sorted);
    await touch("touchMove", right - last.width, y - last.height);
    await touch("touchEnd");
    await expect.poll(() => titles(row)).toEqual(sorted);

    await touch("touchStart", right - last.width);
    await touch("touchMove", right);
    await touch("touchEnd");
    await expect.poll(scrollLeft).toBeLessThan(end);
    await expect(lifted).toHaveCount(0);
    expect(await titles(row)).toEqual(sorted);
    expect(orders(frames)).toEqual(["hand"]);
    expect(orders(other)).toEqual([]);
  } finally {
    await browser.close();
  }
});

test("private hands, public Runner row and a fresh device", async ({
  browser,
  page: runner,
}) => {
  const corp = await browser.newPage({ viewport: desktop });
  const runnerFrames = captureServerFrames(runner);
  const corpFrames = captureServerFrames(corp);
  const errors: string[] = [];
  for (const page of [runner, corp])
    page.on("pageerror", (e) => errors.push(e.message));
  try {
    // The two different resources can both be installed on turn one.
    await openPosition(runner, corp, "resources");
    await expect(
      corp.locator('[data-action-type="gain_credit"]').first(),
    ).toBeEnabled();
    for (const page of [runner, corp]) {
      await page.getByRole("button", { name: "Optionen öffnen" }).click();
      await page.getByRole("tab", { name: "Darstellung" }).click();
      await page
        .getByRole("button", { name: "Im Spielfeld", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Zurück zum aktiven Spiel" })
        .click();
    }
    const before = await titles(hand(runner));
    expect(before.length).toBeGreaterThan(2);
    const corpStart = corpFrames.received.length;
    await drag(runner, hand(runner), 0, 2, "escape");
    expect(await titles(hand(runner))).toEqual(before);
    await drag(runner, hand(runner), 0, 1, "outside");
    expect(await titles(hand(runner))).toEqual(before);
    expect(orders(runnerFrames)).toEqual([]);
    await drag(runner, hand(runner), 0, 2);
    const sorted = [before[1], before[2], before[0], ...before.slice(3)];
    await expect.poll(() => orders(runnerFrames)).toEqual(["hand"]);
    expect(await titles(hand(runner))).toEqual(sorted);
    expect(orders(corpFrames)).toEqual([]);
    expect(
      corpFrames.received
        .slice(corpStart)
        .some((frame) =>
          /"type"\s*:\s*"(?:state_update(?:_delta)?|card_order_update)"/.test(
            frame,
          ),
        ),
    ).toBe(false);
    const hq = await titles(hand(corp));
    await drag(corp, hand(corp), 1, 0);
    await expect.poll(() => orders(corpFrames)).toEqual(["hand"]);
    expect(await titles(hand(corp))).toEqual([hq[1], hq[0], ...hq.slice(2)]);
    expect(orders(runnerFrames)).toEqual(["hand"]);

    await installFirstCorpCard(corp);
    await expect(hand(corp)).toHaveCount(hq.length - 1);
    await clickFirstAction(corp, "end_turn");
    await expect(
      runner.locator('[data-action-type="gain_credit"]').first(),
    ).toBeEnabled();
    expect(await titles(hand(runner))).toEqual(sorted);
    const rig = (page: Page) =>
      page.locator(".rigGroupCards button.card.resource");
    for (const count of [1, 2]) {
      const slot = runner
        .locator(".runnerGripZone .cardSlot")
        .filter({ has: runner.locator("button.card.resource") })
        .first();
      await slot.getByTestId("card-action-marker").click();
      await runner
        .locator(
          '[data-testid="card-action-button"][data-action-type="install_card"]',
        )
        .first()
        .click();
      await expect(rig(runner)).toHaveCount(count);
      await expect(rig(corp)).toHaveCount(count);
    }
    const installed = await titles(rig(runner));
    expect(installed[0]).not.toEqual(installed[1]);
    expect(await titles(rig(corp))).toEqual(installed);
    await drag(runner, rig(runner), 1, 0);
    await expect.poll(() => orders(corpFrames)).toEqual(["hand", "resource"]);
    await expect
      .poll(() => titles(rig(corp)))
      .toEqual([...installed].reverse());
    expect(await titles(rig(runner))).toEqual([...installed].reverse());
    await expect(
      corp.locator(".rigGroupCards [data-card-sortable]"),
    ).toHaveCount(0);
    await rig(corp).first().dragTo(rig(corp).last());
    expect(await titles(rig(corp))).toEqual([...installed].reverse());
    const remaining = await titles(hand(runner));
    expect(remaining).toEqual(
      sorted.filter((title) => !installed.includes(title!)),
    );
    await clickFirstAction(runner, "draw_card");
    await expect(hand(runner)).toHaveCount(remaining.length + 1);
    const drawn = await titles(hand(runner));
    expect(drawn.slice(0, -1)).toEqual(remaining);
    // Installing both resources can restore the native order of the survivors.
    // Leave a visibly different, acknowledged order before changing device.
    await drag(runner, hand(runner), 0, drawn.length - 1);
    const saved = [...drawn.slice(1), drawn[0]];
    expect(saved).not.toEqual(drawn);
    await expect
      .poll(() => orders(runnerFrames))
      .toEqual(["hand", "resource", "hand"]);
    expect(await titles(hand(runner))).toEqual(saved);
    expect(orders(corpFrames)).toEqual(["hand", "resource"]);

    // Transfer only this synthetic seat, never UI settings or saved row data.
    const seat = await runner.evaluate(() =>
      sessionStorage.getItem("netgrid-mvp-0-3-session"),
    );
    if (!seat) throw new Error("Missing test seat");
    await runner.close();
    const device = await browser.newPage({ viewport: desktop });
    try {
      await device.addInitScript(
        (seat) => sessionStorage.setItem("netgrid-mvp-0-3-session", seat),
        seat,
      );
      await device.goto(BASE_URL);
      await expect(hand(device)).toHaveCount(drawn.length);
      await expect.poll(() => titles(hand(device))).toEqual(saved);
      await expect
        .poll(() => titles(rig(device)))
        .toEqual([...installed].reverse());
      await corp.reload();
      await expect
        .poll(() => titles(rig(corp)))
        .toEqual([...installed].reverse());
    } finally {
      await device.close();
    }
    expect(errors).toEqual([]);
  } finally {
    await corp.close();
  }
});

async function installRigPair(runner: Page, corp: Page, zone: string) {
  for (const count of [1, 2]) {
    const slot = runner
      .locator(".handCardsRow .cardSlot")
      .filter({ has: runner.locator("button.card." + zone) })
      .first();
    await slot.getByTestId("card-action-marker").click();
    await runner
      .locator(
        '[data-testid="card-action-button"][data-action-type="install_card"]',
      )
      .first()
      .click();
    for (const page of [runner, corp])
      await expect(
        page.locator(".rigGroupCards button.card." + zone),
      ).toHaveCount(count);
  }
}

test("tablet touch reorders the inline hand, Rig and hand fan across reload", async ({
  page: corp,
}) => {
  const browser = await chromium.launch(testAudioOptions("chromium"));
  try {
    const runner = await browser.newPage({
      viewport: { width: 820, height: 1180 },
      hasTouch: true,
    });
    const frames = captureServerFrames(runner);
    const other = captureServerFrames(corp);
    await openPosition(runner, corp, "resources");
    await installFirstCorpCard(corp);
    await clickFirstAction(corp, "end_turn");
    await expect(
      runner.locator('[data-action-type="gain_credit"]').first(),
    ).toBeEnabled();
    await installRigPair(runner, corp, "resource");

    async function moveLastToFront(cards: Locator) {
      await cards.last().scrollIntoViewIfNeeded();
      const before = await titles(cards);
      const start = (await cards.last().boundingBox())!;
      const end = (await cards.first().boundingBox())!;
      const touch = await cardTouch(runner, start.y + start.height / 2);
      await touch("touchStart", start.x + start.width / 2);
      await expect(runner.locator("[data-card-lifted] button.card")).toHaveCSS(
        "outline-style",
        "solid",
      );
      await touch("touchMove", end.x + end.width / 2, end.y + end.height / 2);
      const sorted = [before.at(-1), ...before.slice(0, -1)];
      await expect.poll(() => titles(cards)).toEqual(sorted);
      await touch("touchEnd");
      await expect(runner.locator(".cardOrderGap")).toHaveCount(0);
      return sorted;
    }

    const inline = runner.locator(".runnerGripZone .handCardsRow button.card");
    const rig = runner.locator(".rigGroupCards button.card.resource");
    const grip = await moveLastToFront(inline);
    await expect.poll(() => orders(frames)).toEqual(["hand"]);
    const installed = await moveLastToFront(rig);
    await expect.poll(() => orders(other)).toEqual(["resource"]);
    await runner.setViewportSize({ width: 1366, height: 1024 });
    const fan = runner.locator(".desktopHandFan button.card");
    await expect.poll(() => titles(fan)).toEqual(grip);
    const saved = await moveLastToFront(fan);
    await expect
      .poll(() => orders(frames))
      .toEqual(["hand", "resource", "hand"]);
    expect(orders(other)).toEqual(["resource"]);
    await runner.reload();
    await expect.poll(() => titles(fan)).toEqual(saved);
    await expect.poll(() => titles(rig)).toEqual(installed);
  } finally {
    await browser.close();
  }
});

for (const position of ["resources", "duplicates"] as const) {
  test(
    "phone Rig sorts only the Runner's own group – " + position,
    async ({ page: corp }) => {
      const browser = await chromium.launch(testAudioOptions("chromium"));
      try {
        const runner = await browser.newPage({
          viewport: desktop,
          hasTouch: true,
        });
        const frames = captureServerFrames(corp);
        await openPosition(runner, corp, position);
        await installFirstCorpCard(corp);
        await clickFirstAction(corp, "end_turn");
        await expect(
          runner.locator('[data-action-type="gain_credit"]').first(),
        ).toBeEnabled();
        const zones =
          position === "resources" ? ["resource"] : ["program", "hardware"];
        for (const zone of zones) await installRigPair(runner, corp, zone);
        // Four installs exhaust the Runner’s actions. Wait for the Corp’s
        // mandatory draw before beginning the two independent gestures.
        if (position === "duplicates") {
          await expect(
            corp.locator('[data-action-type="gain_credit"]').first(),
          ).toBeEnabled();
        }
        await runner.setViewportSize({ width: 390, height: 844 });
        await runner
          .locator(".phoneBoardBar nav")
          .getByRole("button", { name: "Rig", exact: true })
          .tap();
        await expect(
          corp.locator(".rigGroupCards [data-card-sortable]"),
        ).toHaveCount(0);
        const touch = await cardTouch(runner, 0);
        for (const zone of zones) {
          const cards = runner.locator(".rigGroupCards button.card." + zone);
          const labels = (page: Page) =>
            zone === "program"
              ? page
                  .locator(".rigGroupCards .cardInstanceMarker")
                  .allTextContents()
              : titles(page.locator(".rigGroupCards button.card." + zone));
          const before = await labels(runner);
          expect(before[0]).not.toEqual(before[1]);
          const sorted = [...before].reverse();
          await cards.first().evaluate((card) =>
            card.scrollIntoView({ block: "center" }),
          );
          await expect(cards.first()).toHaveAttribute("data-card-sortable", "");
          const a = (await cards.first().boundingBox())!;
          const b = (await cards.last().boundingBox())!;
          await touch("touchStart", a.x + a.width / 2, a.y + a.height / 2);
          await expect(
            runner.locator(
              ".rigGroupCards [data-card-lifted] button.card." + zone,
            ),
          ).toHaveCSS("outline-style", "solid");
          await touch("touchMove", (a.x + b.x + a.width) / 2, a.y + a.height / 2);
          await touch("touchMove", b.x + b.width / 2, b.y + b.height / 2);
          await expect.poll(() => labels(runner)).toEqual(sorted);
          // Translated bounding boxes have subpixel rounding in Chromium.
          expect((await cards.first().boundingBox())!.width).toBeCloseTo(a.width, 2);
          expect(await labels(corp)).toEqual(before);
          await touch("touchEnd");
          await expect.poll(() => labels(corp)).toEqual(sorted);
          await expect(runner.locator(".cardOrderGap")).toHaveCount(0);
        }
        expect(orders(frames)).toEqual(zones);
      } finally {
        await browser.close();
      }
    },
  );
}

test("Runner moves hardware and duplicate programs with their markers", async ({
  browser,
  page: runner,
}) => {
  const corp = await browser.newPage({ viewport: desktop });
  const frames = captureServerFrames(corp);
  try {
    await openPosition(runner, corp, "duplicates");
    await expect(
      corp.locator('[data-action-type="gain_credit"]').first(),
    ).toBeEnabled();
    const copies = runner
      .locator(".handCardsRow .cardSlot")
      .filter({ has: runner.locator("button.card.program") });
    const markers = copies.locator(".cardPositionBadge");
    await expect(markers).toHaveText(["#1", "#2"]);
    await drag(runner, hand(runner), 1, 2);
    await expect(markers).toHaveText(["#2", "#1"]);
    await installFirstCorpCard(corp);
    await expect(hand(corp)).toHaveCount(5);
    await clickFirstAction(corp, "end_turn");
    await expect(
      runner.locator('[data-action-type="gain_credit"]').first(),
    ).toBeEnabled();
    for (const zone of ["program", "hardware"]) {
      const rig = (page: Page) =>
        page.locator(".rigGroupCards button.card." + zone);
      await installRigPair(runner, corp, zone);
      const labels = (page: Page) =>
        zone === "program"
          ? page.locator(".rigGroupCards .cardInstanceMarker").allTextContents()
          : titles(rig(page));
      const before = await labels(runner);
      expect(before).toHaveLength(2);
      expect(before[0]).not.toEqual(before[1]);
      await drag(runner, rig(runner), 0, 1);
      await expect.poll(() => orders(frames)).toContain(zone);
      for (const page of [runner, corp])
        await expect.poll(() => labels(page)).toEqual([...before].reverse());
    }
    expect(orders(frames)).toEqual(["program", "hardware"]);
  } finally {
    await corp.close();
  }
});

test("hand fan against AI preserves click, hover, enlarged card and reload", async ({
  page,
}) => {
  const frames = captureServerFrames(page);
  await createHumanVsAiGame(page, "v1-0-7-ai-desktop");
  await page.getByRole("button", { name: "Optionen öffnen" }).click();
  await page.getByRole("tab", { name: "Darstellung" }).click();
  await page.getByRole("button", { name: "Am unteren Fensterrand" }).click();
  await page.getByRole("button", { name: "Zurück zum aktiven Spiel" }).click();
  const row = hand(page);
  await expect(row.first()).toBeVisible();
  const cards = await titles(row);
  await drag(page, row, 0, 2, "escape");
  expect(await titles(row)).toEqual(cards);
  await row.last().click();
  await expect
    .poll(() => titles(page.getByTestId("card-preview").locator("button.card")))
    .toEqual([cards.at(-1)]);
  expect(orders(frames)).toEqual([]);
  await drag(page, row, 0, cards.length - 1);
  await expect.poll(() => orders(frames)).toEqual(["hand"]);
  const sorted = [...cards.slice(1), cards[0]];
  expect(await titles(row)).toEqual(sorted);
  await row.last().hover();
  await expect(page.locator(".cardTooltip.visible")).toBeVisible();
  await row.last().dblclick();
  await expect(page.locator(".cardTooltip.pinned")).toBeVisible();
  await page.mouse.move(10, 10);
  await expect(page.locator(".cardTooltip.pinned")).toBeVisible();
  await page.locator(".cardTooltip.pinned").click();
  await expect(page.locator(".cardTooltip.pinned")).toHaveCount(0);
  expect(orders(frames)).toEqual(["hand"]);
  await page.reload();
  await expect.poll(() => titles(hand(page))).toEqual(sorted);
});
