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
type Zone = (typeof zoneOrder)[number];
type Perspective = "own" | "opponent";

// Production frame hierarchy and CSS, with plain bodies instead of card images.
async function showRunnerZones(page: Page, perspective: Perspective) {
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

  await page.setContent(
    perspective === "own"
      ? `<div class="runnerGripHeapLayout" data-board>${grip}${stack}${heap}${rig}</div>`
      : `<div class="opponentRunnerBoardStrip" data-board><section class="runnerOpponentZonesStrip">${grip}${stack}${heap}</section>${rig}</div>`,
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
          boardRight: board.right,
        };
      })
      .sort((a, b) => a.top - b.top || a.left - b.left);
  });
}

for (const perspective of ["own", "opponent"] as const) {
  for (const width of [390, 720, 1200]) {
    test(`${perspective} Runner groups collapsed zones above the open Rig at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 1400 });
      await showRunnerZones(page, perspective);
      await setCollapsedZones(page, ["grip", "stack", "heap"]);

      const zones = await zoneGeometry(page);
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
