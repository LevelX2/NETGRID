import { openCyberDeck, showDeck } from "./helpers/cyberdeck-fixture";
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

for (const side of ["corp", "runner"] as const) {
  test(
    "Archives groups all cards without overlap for " + side,
    async ({ page }) => {
      await openCyberDeck(page);
      await page.setViewportSize({ width: 2454, height: 1419 });
      await showDeck(page, { side, archiveOpen: 9, archiveHidden: 6 });
      await page.locator('[data-server-id="archives"] .fortExpand').click();
      const dialog = page.getByRole("dialog");
      const open = dialog.getByRole("group", { name: "Offen" });
      const hidden = dialog.getByRole("group", { name: "Verdeckt" });
      await expect(open.locator(".cardSlot")).toHaveCount(9);
      await expect(hidden.locator(".cardSlot")).toHaveCount(6);
      await expect
        .poll(() =>
          open
            .locator(".cardSlot")
            .first()
            .evaluate((el) => el.clientWidth),
        )
        .toBeGreaterThan(220);
      expect(
        await dialog.evaluate((el) => el.scrollHeight - el.clientHeight),
      ).toBeLessThanOrEqual(1);
      const dimensions = await dialog
        .locator(".cardSlot > .card")
        .evaluateAll((cards) =>
          cards.map((card) => [card.clientWidth, card.clientHeight]),
        );
      expect(dimensions).toHaveLength(15);
      for (const size of dimensions) expect(size).toEqual(dimensions[0]);
      const toggle = hidden.locator(".archivesViewToggle");
      if (side === "corp") {
        await expect(hidden.getByTestId("known-card")).toHaveCount(6);
        await toggle.click();
        await expect(hidden.locator(".corpHiddenBack")).toHaveCount(6);
        await toggle.click();
        await expect(hidden.locator(".corpHiddenBack")).toHaveCount(0);
      } else {
        await expect(toggle).toHaveCount(0);
        await expect(hidden.locator(".corpHiddenBack")).toHaveCount(6);
        await expect(hidden.getByTestId("known-card")).toHaveCount(0);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await expect
        .poll(() =>
          open
            .locator(".cardSlot")
            .first()
            .evaluate((el) => el.clientWidth),
        )
        .toBeLessThan(180);
      const layout = await dialog.evaluate((el) => {
        const cards = Array.from(el.querySelectorAll(".cardSlot"), (c) =>
          c.getBoundingClientRect(),
        );
        return {
          scroll: el.scrollWidth - el.clientWidth,
          overlap: cards.some((a, i) =>
            cards
              .slice(i + 1)
              .some(
                (b) =>
                  a.left < b.right &&
                  b.left < a.right &&
                  a.top < b.bottom &&
                  b.top < a.bottom,
              ),
          ),
        };
      });
      expect(layout).toEqual({ scroll: 0, overlap: false });
      await hidden.locator(".cardSlot").last().scrollIntoViewIfNeeded();
      await expect(hidden.locator(".cardSlot").last()).toBeInViewport();
      await dialog.getByRole("button", { name: "Schließen" }).click();
      await expect(dialog).toHaveCount(0);
    },
  );
}

test("Archives keeps actions beyond eighteen cards reachable", async ({
  page,
}) => {
  await openCyberDeck(page);
  await showDeck(page, {
    side: "corp",
    archiveOpen: 21,
    archiveHidden: 20,
    acting: ["open-20"],
  });
  await page.locator('[data-server-id="archives"] .fortExpand').click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator(".cardSlot")).toHaveCount(41);
  await dialog.getByTestId("card-action-marker").click();
  await page.getByTestId("card-action-button").first().click();
  await expect(page.getByTestId("done")).toHaveText("use-open-20");
});

test("HQ damage keeps Continue visible and uses desktop width", async ({
  page,
}) => {
  await openCyberDeck(page);
  await showDeck(page, { side: "runner", accessDamage: true });
  const panel = page.locator(".accessRevealPanel");
  const next = panel.getByRole("button", { name: "Weiter" });
  await expect(next).toBeFocused();
  for (const [width, height] of [
    [1440, 900],
    [1024, 600],
    [390, 667],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect(next).toBeInViewport({ ratio: 1 });
    const layout = await panel.evaluate((el) => {
      const card = el
        .querySelector(".accessRevealCard")!
        .getBoundingClientRect();
      const stage = el
        .querySelector(".accessDamageStage")!
        .getBoundingClientRect();
      const button = el
        .querySelector(".accessDamageContinue")!
        .getBoundingClientRect();
      return {
        beside: card.right <= stage.left,
        overflow: el.scrollWidth - el.clientWidth,
        extraHeight: el.scrollHeight - el.clientHeight,
        inside:
          button.bottom <= el.getBoundingClientRect().bottom &&
          button.top >= el.getBoundingClientRect().top,
      };
    });
    expect(layout.inside).toBe(true);
    expect(await panel.evaluate((el) => el.scrollTop)).toBe(0);
    expect(layout.overflow).toBe(0);
    expect(layout.beside).toBe(width > 720);
    if (height >= 600 && width > 720) expect(layout.extraHeight).toBe(0);
  }
  await panel.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  expect(await panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await expect(next).toBeInViewport({ ratio: 1 });
  const stats = (await panel.locator(".accessDamageStats").boundingBox())!;
  expect(stats.y + stats.height).toBeLessThanOrEqual(
    (await next.boundingBox())!.y,
  );
  await next.click();
  await expect(page.getByTestId("done")).toHaveText("damage-confirmed");
});

test("reveal dialogs use the available width and keep confirmation reachable", async ({
  page,
}) => {
  await openCyberDeck(page);
  const panel = page.locator(".reviewPanel");
  const cards = panel.locator(".exposeReviewCard");
  const confirm = panel.locator(".reviewFooter button");
  for (const [width, height] of [
    [1440, 900],
    [1024, 600],
    [768, 1024],
    [390, 844],
    [844, 390],
    [320, 568],
  ] as const) {
    await page.setViewportSize({ width, height });
    await showDeck(page, {
      side: "runner",
      review: "archives",
      archiveOpen: 3,
    });
    await expect(cards).toHaveCount(3);
    await expect(panel).not.toContainText("Jetzt offen im Archiv");
    await expect(panel.locator(".windowEventIcon")).toHaveCount(1);
    await expect(confirm).toBeInViewport({ ratio: 1 });
    const layout = await panel.evaluate((el) => {
      const rect = (selector: string) =>
        el.querySelector(selector)!.getBoundingClientRect();
      return {
        iconLeft: rect(".windowEventIcon").right <= rect("h2").left,
        horizontal: el.scrollWidth - el.clientWidth,
        vertical: el.scrollHeight - el.clientHeight,
        rows: new Set(
          Array.from(
            el.querySelectorAll(".exposeReviewCard"),
            (card) => card.getBoundingClientRect().top,
          ),
        ).size,
      };
    });
    expect(layout.iconLeft).toBe(true);
    expect(layout.horizontal).toBe(0);
    if (width >= 768) expect(layout.rows).toBe(1);
    if (width >= 768 && height >= 600) expect(layout.vertical).toBe(0);
    if (width === 390) expect(layout.rows).toBe(2);
    await confirm.click();
    await expect(panel).toHaveCount(0);
    await showDeck(page, {
      side: "runner",
      review: "expose",
      archiveOpen: 12,
      locale: "fr",
    });
    await expect(cards).toHaveCount(12);
    await expect(cards.last()).toContainText("Remote 12");
    await expect(confirm).toBeInViewport({ ratio: 1 });
    await panel.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    const last = (await cards.last().boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual(
      (await confirm.boundingBox())!.y,
    );
    await expect(confirm).toBeInViewport({ ratio: 1 });
    await confirm.click();
    await expect(panel).toHaveCount(0);
  }
});
