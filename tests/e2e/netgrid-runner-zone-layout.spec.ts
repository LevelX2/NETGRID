import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";

import { testAudioOptions } from "./helpers/browser-audio";

// Headless Linux may report no pointing device. This fixture exercises
// the desktop mouse layout, including hover stacking and keyboard focus.
test.use({
  launchOptions: {
    firefoxUserPrefs: {
      ...testAudioOptions("firefox").firefoxUserPrefs,
      "ui.primaryPointerCapabilities": 6,
      "ui.allPointerCapabilities": 6,
    },
  },
});

const stylesheetUrl = new URL(
  "../../apps/web/app/globals.css",
  import.meta.url,
);
const stylesheet = readFileSync(stylesheetUrl, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, path: string) => readFileSync(new URL(path, stylesheetUrl), "utf8"),
);

const zoneOrder = ["grip", "stack", "rig", "heap"] as const;

for (const side of ["runner", "corp"]) {
  test(`playmat Rig grows from the center and wraps toward the Runner for ${side}`, async ({
    page,
  }) => {
    const own = side === "runner";
    await page.setViewportSize({ width: 2000, height: 900 });
    await page.setContent(`<section class="boardPanel"><div class="fortColumns"></div>
      <div class="${own ? "runnerGripHeapLayout" : "opponentRunnerBoardStrip"}">
        ${own ? '<div class="sideZoneFrame runnerStackZone">Stack</div>' : ""}
        <div class="sideZoneFrame runner runnerRigZone">
          <div class="sideZoneLead">Rig</div><div class="sideZoneBody">
            <div class="rigGroups rigGroupsHorizontal rigGroupsTrack runnerRigZoneGroups">
              ${["program", "hardware", "resource"].map((type) => `
                <div class="rigGroup rigGroupHorizontal" style="--cards-min-width:108px">
                  <div class="rigGroupLead"><h3 class="rigGroupSideLabel">${type}</h3></div>
                  <div class="cards rigGroupCards rigGroupCardsFull">
                    <div class="cardSlot" style="height:151px"></div>
                  </div>
                </div>`).join("")}
            </div>
          </div>
        </div>
      </div></section>`);
    await page.addStyleTag({ content: stylesheet });
    const rig = page.locator(".runnerRigZone");
    const centeredWidth = async () => {
      const box = (await rig.boundingBox())!;
      expect(box.x + box.width / 2).toBeCloseTo(page.viewportSize()!.width / 2, 0);
      return box.width;
    };
    const compact = await centeredWidth();
    const groups = rig.locator(".rigGroup");
    const first = (await groups.first().boundingBox())!;
    const last = (await groups.last().boundingBox())!;
    expect(first.y).toBe(last.y);
    expect((await rig.locator(".sideZoneBody").boundingBox())!.width).toBeCloseTo(
      last.x + last.width - first.x, 0,
    );
    if (own) {
      const stack = (await page.locator(".runnerStackZone").boundingBox())!;
      expect(stack.y).toBeGreaterThan(first.y + first.height);
    }
    await rig.locator(".rigGroupCards").evaluateAll((rows) => {
      for (const row of rows) row.append(row.firstElementChild!.cloneNode(true));
    });
    expect(await centeredWidth()).toBeGreaterThan(compact);
    await page.setViewportSize({ width: 390, height: 900 });
    expect(await centeredWidth()).toBeLessThanOrEqual(390);
    const rows = await groups.evaluateAll((items) =>
      items.map((item) => ({
        type: item.textContent!.trim(),
        top: item.getBoundingClientRect().top,
      })).sort((a, b) => a.top - b.top),
    );
    expect(new Set(rows.map((row) => row.top)).size).toBe(3);
    const fromIce = ["program", "hardware", "resource"];
    expect(rows.map((row) => row.type)).toEqual(own ? fromIce : fromIce.reverse());
  });
}

test("playmat centers the Rig and keeps nested hosted programs reachable", async ({
  page,
}) => {
  const card = (name: string) =>
    `<div class="cardSlot"><button class="card" style="width:108px;height:151px">${name}</button></div>`;
  const cluster = (name: string, contents: string) => `
    <div class="runnerHostedCardCluster">${card(name)}
      <span class="runnerHostedCardConnector">→</span>
      <div class="runnerHostedCardLane">
        <div class="runnerHostedCardLaneCards">${contents}</div>
      </div>
    </div>`;
  await page.setViewportSize({ width: 1440, height: 800 });
  await page.setContent(`<section class="boardPanel"><div class="fortColumns"></div>
    <div class="runnerGripHeapLayout"><div class="sideZoneFrame runner runnerRigZone">
      <div class="sideZoneLead">Rig</div><div class="sideZoneBody">
        <div class="rigGroups rigGroupsHorizontal rigGroupsTrack runnerRigZoneGroups">
          <div class="rigGroup rigGroupHorizontal" style="--cards-min-width:108px">
            <div class="rigGroupLead">MU</div><div class="rigGroupCards rigGroupCardsFull">
              ${cluster("Daemon", card("A") + card("B") + cluster("Nested", card("C")))}
              ${card("D")}
            </div>
          </div>
        </div>
      </div>
    </div></div></section>`);
  await page.addStyleTag({ content: stylesheet });
  await page.mouse.move(1, 1);
  expect(await page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches)).toBe(true);
  const body = (await page.locator(".sideZoneBody").boundingBox())!;
  const group = (await page.locator(".rigGroup").boundingBox())!;
  expect(group.x + group.width / 2).toBeCloseTo(body.x + body.width / 2, 0);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const a = (await button("A").boundingBox())!;
  const b = (await button("B").boundingBox())!;
  expect(b.y - a.y).toBeGreaterThan(32);
  expect(b.y - a.y).toBeLessThan(a.height / 2);
  const topCard = () =>
    page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.textContent, {
      x: b.x + 40,
      y: b.y + 10,
    });
  expect(await topCard()).toBe("B");
  await button("A").hover({ position: { x: 40, y: 12 } });
  expect(await topCard()).toBe("A");
  await page.mouse.move(2, 2);
  await button("A").focus();
  expect(await topCard()).toBe("A");
  await page.keyboard.press("Tab");
  await expect(button("B")).toBeFocused();
  expect(await topCard()).toBe("B");
  await button("C").click();
  await expect(button("C")).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  const narrowA = (await button("A").boundingBox())!;
  const narrowB = (await button("B").boundingBox())!;
  expect(
    narrowB.y >= narrowA.y + narrowA.height ||
      narrowB.x >= narrowA.x + narrowA.width,
  ).toBe(true);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
type Zone = (typeof zoneOrder)[number];
// Production frame hierarchy of the player's own Runner zones.
async function showRunnerZones(page: Page, playmat = false) {
  const zone = (name: Zone, className: string, width: number) => `
    <div class="sideZoneFrame runner ${className}" data-zone="${name}">
      <div class="sideZoneLead">
        <div class="sideZoneLeadTop">
          <h2 class="sideZoneTitle rigGroupSideLabel runnerZoneSideLabel">${name}</h2>
          <span class="sideZoneCount runnerZoneSideLabel">5 Karten</span>
        </div>
        <div class="sideZoneLeadBottom"><button>${name}</button></div>
      </div>
      <div class="sideZoneBody"><div style="width: ${width}px; max-width: 100%; height: 151px">${name}</div></div>
    </div>`;
  const grip = zone("grip", "runnerGripZone", 330);
  const stack = zone("stack", "runnerStackZone", 108);
  const heap = zone("heap", "runnerHeapZone", 400);
  const rig = zone("rig", "runnerRigZone", 1000);

  const board = `<div class="runnerGripHeapLayout" data-board>${grip}${stack}${heap}${rig}</div>`;
  await page.setContent(
    playmat
      ? `<section class="boardPanel">${board}<div class="fortColumns"></div></section>`
      : board,
  );
  await page.addStyleTag({ content: stylesheet });
}

async function setCollapsedZones(page: Page, collapsed: readonly Zone[]) {
  await page.locator("[data-zone]").evaluateAll((frames, collapsed) => {
    const collapsedZones = new Set<string>(collapsed);
    for (const frame of frames) {
      const isCollapsed = collapsedZones.has(frame.getAttribute("data-zone")!);
      frame.classList.toggle("sideZoneFrameCountOnly", isCollapsed);
      frame.querySelector<HTMLElement>(".sideZoneBody")!.hidden = isCollapsed;
    }
  }, collapsed);
}

async function zoneGeometry(page: Page) {
  return page.locator("[data-zone]").evaluateAll((frames) => {
    const board = document
      .querySelector("[data-board]")!
      .getBoundingClientRect();
    return frames
      .map((frame) => {
        const rect = frame.getBoundingClientRect();
        return {
          name: frame.getAttribute("data-zone")!,
          top: rect.top,
          left: rect.left,
          right: rect.right,
          boardLeft: board.left,
          boardRight: board.right,
        };
      })
      .sort((a, b) => a.top - b.top || a.left - b.left);
  });
}

function expectCenteredRows(zones: Awaited<ReturnType<typeof zoneGeometry>>) {
  for (const top of new Set(zones.map((zone) => zone.top))) {
    const row = zones.filter((zone) => zone.top === top);
    const first = row[0]!;
    const last = row[row.length - 1]!;
    expect(first.left - first.boardLeft).toBeCloseTo(
      last.boardRight - last.right,
      0,
    );
  }
}

test("Corp keeps Stack, Grip and Heap fixed while inspecting the Runner zones", async ({
  page,
}) => {
  const result = await build({
    stdin: {
      resolveDir: fileURLToPath(new URL("../../apps/web/", import.meta.url)),
      loader: "tsx",
      contents: `
        import { createRoot } from "react-dom/client";
        import { useState } from "react";
        import { IntlProvider } from "use-intl/react";
        import de from "./messages/de.json";
        import fr from "./messages/fr.json";
        import en from "./messages/en.json";
        import { RunnerOpponentZonesStrip, RunnerRigStrip } from "./features/game-board/RunnerBoardStrips";
        import { CardScaleSettingsContext } from "./features/cards/card-display-settings";
        import { CatalogCardPresentationsProvider } from "./features/catalog/catalog-card-presentations";
        const noop = () => {};
        function Fixture() {
          const [count, setCount] = useState(5);
          const [locale, setLocale] = useState("de");
          const [columns, setColumns] = useState(true);
          const discardCards = Array.from({length: count * 2}, (_, i) => ({
            instanceId: "discard-" + i, title: "Test " + i, type: "program", known: true, owner:"runner"
          }));
          const rig = ["program", "hardware", "program", "hardware"].map((type, i) => ({
            instanceId: "rig-" + i, title: type + i, type, known: true, owner:"runner"
          }));
          const props = {
            view: {side:"corp", opponent:{handCount:count, maxHandSize:5, deckCount:40, discardCards, discardCount: discardCards.length,rig,scoreArea:[]},
              own:{gripOrHq:[],heapOrArchives:[],scoreArea:[]}, servers:[],legalActions:[]},
            displayMode:"text-card", cardDetailsById:{}, contextualActions:[], selectedContext:null,
            highlightedZone:null, actionDisabled:true, onFocus:noop, onActionContext:noop,onAction:noop
          };
          return <IntlProvider locale={locale} messages={{de,fr,en}[locale]} timeZone="UTC">
            <CatalogCardPresentationsProvider value={{}}>
              <CardScaleSettingsContext.Provider value={{zonePercent:120,rigPercent:100,minimums:{zonePercent:70,rigPercent:70}}}>
                <section className="boardPanel">
                  <section className="opponentRunnerBoardStrip">
                    <RunnerOpponentZonesStrip {...props}/>
                    <RunnerRigStrip {...props}/>
                  </section>
                  {columns && <div className="fortColumns"/>}
                </section>
                <button onClick={()=>setCount(20)}>Large</button>
                <button onClick={()=>setCount(0)}>Empty</button>
                <button onClick={()=>setColumns(false)}>Classic</button>
                <button onClick={()=>setLocale("fr")}>FR</button>
                <button onClick={()=>setLocale("en")}>EN</button>
              </CardScaleSettingsContext.Provider>
            </CatalogCardPresentationsProvider>
          </IntlProvider>
        }
        createRoot(document.querySelector("#root")).render(<Fixture/>);
      `,
    },
    bundle: true,
    outfile: "zones.js",
    write: false,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "silent",
  });
  await page.setContent('<div id="root"></div>');
  await page.addStyleTag({ content: stylesheet });
  for (const file of result.outputFiles) {
    if (file.path.endsWith(".css"))
      await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
  const strip = page.getByTestId("runner-opponent-zones");
  const controls = strip.locator(".runnerOpponentZoneControl");
  const grip = strip.locator("button[aria-expanded]");
  const heap = strip.locator('button[aria-haspopup="dialog"]');
  const dialog = page.getByRole("dialog");
  await expect(controls).toHaveText(["Stack40", "Hand5/5", "Ablage10"]);
  await expect(grip).toHaveAttribute("aria-expanded", "false");
  const geometry = async () =>
    controls.evaluateAll((items) =>
      items.map((item) => {
        const { x, y, width, height } = item.getBoundingClientRect();
        return { x, y, width, height };
      }),
    );
  const checkRow = async () => {
    const positions = await geometry();
    const [stack, hand, discard] = positions;
    expect(stack!.x + stack!.width).toBeLessThanOrEqual(hand!.x);
    expect(hand!.x + hand!.width).toBeLessThanOrEqual(discard!.x);
    expect(new Set(positions.map((p) => p.y)).size).toBe(1);
    expect(hand!.x + hand!.width / 2).toBeCloseTo(
      page.viewportSize()!.width / 2,
      0,
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
    const rig = (await page.getByTestId("runner-rig").boundingBox())!;
    expect(rig.y).toBeGreaterThan(hand!.y + hand!.height);
    return positions;
  };
  for (const width of [1200, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const before = await checkRow();
    const rig = page.getByTestId("runner-rig");
    const frame = (await rig.boundingBox())!;
    expect(frame.x + frame.width / 2).toBeCloseTo(width / 2, 0);
    if (width === 1200) {
      const groups = rig.locator(".rigGroup");
      const programs = (await groups.first().boundingBox())!;
      const hardware = (await groups.last().boundingBox())!;
      expect(programs.y).toBe(hardware.y);
      expect((await rig.locator(".sideZoneBody").boundingBox())!.width)
        .toBeCloseTo(hardware.x + hardware.width - programs.x, 0);
    }
    await grip.click();
    await expect(strip.getByTestId("hidden-card")).toHaveCount(5);
    await expect(strip.getByTestId("known-card")).toHaveCount(0);
    expect(await checkRow()).toEqual(before);
    const backs = strip.locator(".card.hiddenBack");
    const left = (await backs.first().boundingBox())!;
    const right = (await backs.last().boundingBox())!;
    expect(left.x).toBeCloseTo(width - right.x - right.width, 0);
    expect(right.y).toBe(left.y);
    await heap.click();
    await expect(dialog.getByTestId("known-card")).toHaveCount(10);
    await page.keyboard.press("Escape");
    await expect(heap).toBeFocused();
    expect(await checkRow()).toEqual(before);
    await grip.click();
    await expect(strip.getByTestId("hidden-card")).toHaveCount(0);
  }
  const rigToggle = page
    .getByTestId("runner-rig")
    .locator(".zoneCollapseButton");
  const expanded = await checkRow();
  await rigToggle.click();
  await expect(rigToggle).toHaveAttribute("aria-expanded", "false");
  expect(await checkRow()).toEqual(expanded);
  await page.getByText("Classic", { exact: true }).click();
  await page.getByText("Large", { exact: true }).click();
  await grip.click();
  await expect(strip.getByTestId("hidden-card")).toHaveCount(18);
  await expect(strip.getByText("+2")).toBeVisible();
  await checkRow();
  await heap.click();
  await expect(dialog.getByTestId("known-card")).toHaveCount(40);
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await dialog.getByTestId("known-card").last().scrollIntoViewIfNeeded();
  await expect(dialog.getByTestId("known-card").last()).toBeInViewport();
  await dialog.locator("header button").click();
  await expect(heap).toBeFocused();
  await page.getByText("Empty", { exact: true }).click();
  await expect(strip.getByText("Keine Karten auf der Hand.")).toBeVisible();
  await heap.click();
  await expect(dialog.getByText("Keine Karten in der Ablage.")).toBeVisible();
  await page.keyboard.press("Escape");
  for (const locale of ["FR", "EN"]) {
    await page.getByText(locale, { exact: true }).click();
    await checkRow();
  }
});

test(`own playmat centers each row even with a collapsed Rig`, async ({
  page,
}) => {
  await showRunnerZones(page, true);
  await setCollapsedZones(page, zoneOrder);
  expectCenteredRows(await zoneGeometry(page));
  await page.setViewportSize({ width: 390, height: 900 });
  await setCollapsedZones(page, ["stack", "rig"]);
  expectCenteredRows(await zoneGeometry(page));
});

for (const width of [390, 720, 1200]) {
  test(`own Runner groups collapsed zones above the open Rig at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1400 });
    await showRunnerZones(page);
    await setCollapsedZones(page, ["grip", "stack", "heap"]);

    const zones = await zoneGeometry(page);
    expectCenteredRows(zones);
    expect(zones.map((zone) => zone.name)).toEqual([
      "grip",
      "stack",
      "heap",
      "rig",
    ]);
    expect(new Set(zones.slice(0, 3).map((zone) => zone.top)).size).toBe(1);
    expect(zones[3]!.top).toBeGreaterThan(zones[0]!.top);
  });
}

test(`own Runner restores expanded zone order through collapse and resize`, async ({
  page,
}) => {
  await showRunnerZones(page);
  for (const width of [1200, 390, 720, 1200]) {
    await page.setViewportSize({ width, height: 1400 });
    for (let mask = 15; mask >= 0; mask--) {
      const collapsed = zoneOrder.filter((_, index) => mask & (1 << index));

      await test.step(`${width}px, collapsed: ${collapsed.join(", ")}`, async () => {
        await setCollapsedZones(page, collapsed);
        const zones = await zoneGeometry(page);
        const names = zones.map((zone) => zone.name);
        expect(names.slice(0, collapsed.length).sort()).toEqual(
          [...collapsed].sort(),
        );
        expect(names.slice(collapsed.length)).toEqual(
          zoneOrder.filter((zone) => !collapsed.includes(zone)),
        );
        for (const zone of zones) {
          expect(zone.right).toBeLessThanOrEqual(zone.boardRight + 1);
        }
      });
    }
  }
});
