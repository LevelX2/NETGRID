import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

import { iceOverlapRatio } from "../../apps/web/features/game-board/ice-overlap";

const stylesheetUrl = new URL(
  "../../apps/web/app/globals.css",
  import.meta.url,
);
const stylesheet = readFileSync(stylesheetUrl, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, path: string) => readFileSync(new URL(path, stylesheetUrl), "utf8"),
);

// The production server/lane hierarchy, with plain card faces to isolate layout
// from match setup, private artwork, and card interaction.
async function showServer(
  page: Page,
  {
    width,
    scale,
    rootCount = 4,
    iceCount = 8,
    hq = false,
  }: {
    width: number;
    scale: number;
    rootCount?: number;
    iceCount?: number;
    hq?: boolean;
  },
) {
  await page.setViewportSize({ width: 1920, height: 1400 });
  const cards = (count: number, ice: boolean) =>
    Array.from({ length: count }, (_, index) => {
      const card = `<div class="cardSlot"><div class="card compactCard">${index + 1}</div></div>`;
      return ice ? `<div class="iceCardSlot">${card}</div>` : card;
    }).join("");
  const lanes = `
    <div class="serverLaneGroup pairedServerLane" style="--lane-card-scale: ${scale}">
      <div class="lane rootLane">${cards(rootCount, false)}</div>
    </div>
    <div class="serverLaneGroup pairedServerLane" style="--lane-card-scale: ${scale}">
      <div class="lane iceLane ${iceCount >= 7 ? "scrollableIceLane" : ""}" data-overflow>
        <div class="iceStack" style="--ice-overlap: ${iceOverlapRatio("auto", iceCount, iceCount)}">${cards(iceCount, true)}</div>
      </div>
    </div>`;
  await page.setContent(`
    <div class="serverGrid" style="width: ${width}px">
      <div class="serverRow remotes">
        <article class="server ${hq ? "corpHqServer" : ""}" data-server-id="${hq ? "hq" : "remote-1"}">
          <div class="serverLayout">
            <div class="serverLead"><span>Remote</span></div>
            <div class="serverBody">
              <div class="${hq ? "corpHqComposite" : "pairedServerLanes"}">
                ${hq ? `<div class="corpHqHandPanel" style="--cards-min-width: 108px; --corp-hq-hand-preferred-width: 400px"><div style="height: 151px">HQ</div></div><div class="pairedServerLanes corpHqServerLanes">${lanes}</div>` : lanes}
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>`);
  await page.addStyleTag({ content: stylesheet });
}

test("floating messages paint above the hand while clicks reach the hand", async ({
  page,
}) => {
  await page.setContent(
    '<aside class="opponentCueOverlay floatingCue" style="bottom:0;left:45%"><div class="floatingCueMessage">Nachricht</div></aside><div class="desktopHandPanel"><button style="pointer-events:auto;width:500px;height:120px">Hand</button></div>',
  );
  await page.addStyleTag({ content: stylesheet });
  const message = page.locator(".floatingCueMessage");
  const box = (await message.boundingBox())!;
  const point = { x: box.x + 10, y: box.y + 10 };
  const hit = () =>
    page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.className,
      point,
    );
  await expect(page.getByRole("button")).toBeVisible();
  expect(
    await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.tagName,
      point,
    ),
  ).toBe("BUTTON");
  await message.evaluate((el) => (el.style.pointerEvents = "auto"));
  expect(await hit()).toContain("floatingCueMessage");
});

async function serverGeometry(page: Page) {
  return page.locator(".server").evaluate((server) => {
    const bounds = (selector: string) => {
      const element = server.querySelector<HTMLElement>(selector);
      if (!element) throw new Error(`Missing server element ${selector}`);
      const rect = element.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        width: rect.width,
      };
    };
    const ice = server.querySelector<HTMLElement>(".iceLane")!;
    return {
      server: server.getBoundingClientRect().toJSON(),
      root: bounds(".rootLane"),
      ice: bounds(".iceLane"),
      stack: bounds(".iceStack"),
      iceScrollWidth: ice.scrollWidth,
      iceClientWidth: ice.clientWidth,
      gridRight: server.closest(".serverGrid")!.getBoundingClientRect().right,
    };
  });
}

for (const scale of [0.8, 1, 1.35, 1.6]) {
  test(`ICE uses its content width at card scale ${scale}`, async ({
    page,
  }) => {
    await showServer(page, { width: 1750, scale });
    const geometry = await serverGeometry(page);

    expect(geometry.ice.top).toBeCloseTo(geometry.root.top, 0);
    expect(geometry.iceScrollWidth).toBeLessThanOrEqual(
      geometry.iceClientWidth,
    );
    expect(geometry.stack.right).toBeLessThanOrEqual(geometry.ice.right);
    expect(geometry.server.right).toBeLessThanOrEqual(geometry.gridRight + 1);
    expect(geometry.server.width).toBeLessThan(1750);
  });
}

test("Root and ICE wrap without clipping ICE that fits on its own", async ({
  page,
}) => {
  await showServer(page, { width: 1100, scale: 1.6 });
  const geometry = await serverGeometry(page);

  expect(geometry.ice.top).toBeGreaterThan(geometry.root.top);
  expect(geometry.iceScrollWidth).toBeLessThanOrEqual(geometry.iceClientWidth);
  expect(geometry.stack.right).toBeLessThanOrEqual(geometry.ice.right);
  expect(geometry.server.right).toBeLessThanOrEqual(geometry.gridRight + 1);
});

test("resizing switches between one row, wrapping, and actual overflow", async ({
  page,
}) => {
  await showServer(page, { width: 480, scale: 1.35 });

  for (const width of [480, 1100, 1750, 1100, 480]) {
    await page.locator(".serverGrid").evaluate((grid, width) => {
      grid.style.width = `${width}px`;
    }, width);
    const geometry = await serverGeometry(page);

    expect(geometry.iceScrollWidth > geometry.iceClientWidth).toBe(
      width === 480,
    );
    expect(geometry.ice.top > geometry.root.top).toBe(width < 1750);
    expect(geometry.server.right).toBeLessThanOrEqual(geometry.gridRight + 1);
  }
});

test("ICE scrolls within the server only when its own row cannot fit", async ({
  page,
}) => {
  await showServer(page, { width: 480, scale: 1.35 });
  const geometry = await serverGeometry(page);

  expect(geometry.iceScrollWidth).toBeGreaterThan(geometry.iceClientWidth);
  expect(geometry.ice.right).toBeLessThanOrEqual(geometry.server.right);
  expect(geometry.server.right).toBeLessThanOrEqual(geometry.gridRight + 1);
  await page.locator(".iceLane").evaluate((lane) => {
    lane.scrollLeft = lane.scrollWidth;
  });
  const scrolled = await serverGeometry(page);
  expect(scrolled.stack.right).toBeLessThanOrEqual(scrolled.ice.right);
});

test("HQ also uses the available width before scrolling its ICE", async ({
  page,
}) => {
  await showServer(page, { width: 1750, scale: 1.35, hq: true });
  const geometry = await serverGeometry(page);

  expect(geometry.iceScrollWidth).toBeLessThanOrEqual(geometry.iceClientWidth);
  expect(geometry.stack.right).toBeLessThanOrEqual(geometry.ice.right);
  expect(geometry.server.right).toBeLessThanOrEqual(geometry.gridRight + 1);
});

for (const scale of [0.8, 1, 1.35, 1.6]) {
  test(`Archives continues concealed cards on the last public row at scale ${scale}`, async ({
    page,
  }) => {
    // Nine public cards and three concealed cards, matching the reported layout.
    const cards = Array.from({ length: 12 }, (_, index) => {
      const card = `<div class="cardSlot"><div class="card compactCard${index >= 9 ? " archiveFacedown" : ""}">${index + 1}</div></div>`;
      return index === 9
        ? `<div class="archivesFacedownStart">${card}<button class="archivesViewToggle">↔</button></div>`
        : card;
    }).join("");
    await page.setViewportSize({ width: 1920, height: 1400 });
    await page.setContent(`
      <div class="lane rootLane" style="width: ${500 * scale + 14}px; --lane-card-scale: ${scale}">
        <div class="archivesDualStack" style="--archive-card-scale: ${scale}">
          <div class="archivesOverlapRow" style="--archive-visible-steps: 11">${cards}</div>
        </div>
      </div>`);
    await page.addStyleTag({ content: stylesheet });

    for (const width of [500, 800, 350, 500]) {
      await page.locator(".lane").evaluate(
        (lane, width) => {
          lane.style.width = `${width}px`;
        },
        width * scale + 14,
      );
      const geometry = await page
        .locator(".archivesOverlapRow")
        .evaluate((row) => {
          const cards = [...row.querySelectorAll<HTMLElement>(".cardSlot")].map(
            (card) => card.getBoundingClientRect().toJSON(),
          );
          const toggle = row.querySelector(".archivesViewToggle")!;
          const toggleBounds = toggle.getBoundingClientRect();
          const toggleTarget = document.elementFromPoint(
            toggleBounds.x + toggleBounds.width / 2,
            toggleBounds.y + toggleBounds.height / 2,
          );
          return {
            cards,
            rows: new Set(cards.map((card) => Math.round(card.top))).size,
            rowRight: row.getBoundingClientRect().right,
            toggleReachable: toggle === toggleTarget,
          };
        });

      expect(geometry.rows).toBe(width === 800 ? 1 : width === 500 ? 2 : 3);
      expect(geometry.cards[9]!.top).toBeCloseTo(geometry.cards[8]!.top, 0);
      expect(geometry.toggleReachable).toBe(true);
      for (const card of geometry.cards) {
        expect(card.right).toBeLessThanOrEqual(geometry.rowRight + 1);
      }
    }
  });
}
