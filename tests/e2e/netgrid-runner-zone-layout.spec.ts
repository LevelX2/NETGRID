import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const stylesheetUrl = new URL(
  "../../apps/web/app/globals.css",
  import.meta.url,
);
const stylesheet = readFileSync(stylesheetUrl, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, path: string) => readFileSync(new URL(path, stylesheetUrl), "utf8"),
);

const zoneOrder = ["grip", "stack", "rig", "heap"] as const;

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
type Perspective = "own" | "opponent";

// Production frame hierarchy and CSS, with plain bodies instead of card images.
async function showRunnerZones(
  page: Page,
  perspective: Perspective,
  playmat = false,
) {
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
  const grip = zone(
    "grip",
    perspective === "own" ? "runnerGripZone" : "runnerOpponentGripZone",
    330,
  );
  const stack = zone(
    "stack",
    perspective === "own" ? "runnerStackZone" : "runnerOpponentStackZone",
    108,
  );
  const heap = zone(
    "heap",
    perspective === "own" ? "runnerHeapZone" : "runnerOpponentHeapCompact",
    400,
  );
  const rig = zone("rig", "runnerRigZone", 1000);

  const board =
    perspective === "own"
      ? `<div class="runnerGripHeapLayout" data-board>${grip}${stack}${heap}${rig}</div>`
      : `<div class="opponentRunnerBoardStrip" data-board><section class="runnerOpponentZonesStrip">${grip}${stack}${heap}</section>${rig}</div>`;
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

test("opponent playmat wraps Grip, Stack and Heap only when space runs out", async ({
  page,
}) => {
  await showRunnerZones(page, "opponent", true);
  await setCollapsedZones(page, ["grip", "stack"]);
  for (const width of [1200, 390, 1200]) {
    await page.setViewportSize({ width, height: 900 });
    const zones = await zoneGeometry(page);
    expect(zones.map((zone) => zone.name)).toEqual([
      "grip",
      "stack",
      "heap",
      "rig",
    ]);
    const [grip, stack, heap, rig] = zones;
    expect(stack!.top).toBe(grip!.top);
    if (width === 390) expect(heap!.top).toBeGreaterThan(stack!.top);
    else expect(heap!.top).toBe(stack!.top);
    expect(rig!.top).toBeGreaterThan(heap!.top);
    expect(heap!.right).toBeLessThanOrEqual(heap!.boardRight + 1);
    expectCenteredRows(zones);
  }
});

for (const perspective of ["own", "opponent"] as const) {
  test(`${perspective} playmat centers each row even with a collapsed Rig`, async ({
    page,
  }) => {
    await showRunnerZones(page, perspective, true);
    await setCollapsedZones(page, zoneOrder);
    expectCenteredRows(await zoneGeometry(page));
    await page.setViewportSize({ width: 390, height: 900 });
    await setCollapsedZones(page, ["stack", "rig"]);
    expectCenteredRows(await zoneGeometry(page));
  });

  for (const width of [390, 720, 1200]) {
    test(`${perspective} Runner groups collapsed zones above the open Rig at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1400 });
      await showRunnerZones(page, perspective);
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

  test(`${perspective} Runner restores expanded zone order through collapse and resize`, async ({
    page,
  }) => {
    await showRunnerZones(page, perspective);
    for (const width of [1200, 390, 720, 1200]) {
      await page.setViewportSize({ width, height: 1400 });
      for (let mask = 15; mask >= 0; mask--) {
        const collapsed = zoneOrder.filter((_, index) => mask & (1 << index));
        // The opponent's Stack is always count-only.
        if (perspective === "opponent" && !collapsed.includes("stack"))
          continue;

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
}
