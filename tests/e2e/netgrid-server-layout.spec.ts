import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const stylesheetUrl = new URL(
  "../../apps/web/app/globals.css",
  import.meta.url,
);
const stylesheet = readFileSync(stylesheetUrl, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, path: string) => readFileSync(new URL(path, stylesheetUrl), "utf8"),
);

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
