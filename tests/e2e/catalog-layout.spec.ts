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

// Production workspace hierarchy and CSS, independent of card data and artwork.
async function showCatalog(page: Page, activeMatch = false) {
  const navigation = `<nav class="entryTabs">${Array.from(
    { length: 7 },
    (_, index) => `<button class="entryTab">Ansicht ${index + 1}</button>`,
  ).join("")}</nav>`;
  const catalog = `
    <section class="catalogPanel panel">
      <div class="catalogHeader">
        <div><h2>Katalog</h2><p class="meta">100 Karten</p></div>
        <div class="catalogQuickTools">
          <div class="searchBox catalogQuickSearch"><input aria-label="Suche"></div>
          <button class="catalogFilterToggle">Filter</button>
        </div>
      </div>
      <div class="catalogLayout">
        <div class="catalogList">${Array.from(
          { length: 100 },
          (_, index) =>
            `<button class="catalogItem"><strong>Karte ${index + 1}</strong><span>Korp · Agenda</span></button>`,
        ).join("")}</div>
        <article class="catalogDetail"><div class="catalogDetailBody">
          <div class="catalogDetailHead"><div><h3>Kartendetails</h3><p class="meta">Korp · Agenda</p></div></div>
          <div class="catalogImagePreview hasImage"><img width="500" height="700" alt="Karte" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='500' height='700'%3E%3Crect width='500' height='700' fill='teal'/%3E%3C/svg%3E"></div><div class="catalogDetailInfo">
          <p class="catalogText">${"<span>Ausführlicher Kartentext mit zusätzlichen Fähigkeiten und Erklärungen.</span>".repeat(60)}</p>
          <div class="catalogMetaGrid"><span><strong>3</strong>Agendapunkte</span></div>
        </div></div></article>
      </div>
    </section>`;
  await page.setContent(
    activeMatch
      ? `<main class="app activeMatch"><div class="activeMatchChrome"><header class="topbar">NETGRID</header>${navigation}</div><div class="activeMatchWorkspace workspaceSurface">${catalog}</div></main>`
      : `<main class="app"><header class="topbar">NETGRID</header><div class="setup v07Entry">${navigation}<div class="entryContent workspaceSurface">${catalog}</div></div></main>`,
  );
  await page.addStyleTag({ content: stylesheet });
  await page.addStyleTag({
    content: readFileSync(new URL("./styles/entry.css", stylesheetUrl), "utf8"),
  });
}

async function geometry(page: Page) {
  return page.evaluate(() => {
    const bounds = (selector: string) => {
      const rect = document.querySelector(selector)!.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      };
    };
    return {
      panel: bounds(".catalogPanel"),
      list: bounds(".catalogList"),
      detail: bounds(".catalogDetail"),
      image: bounds(".catalogImagePreview"),
      information: bounds(".catalogDetailInfo"),
      heading: bounds(".catalogDetailHead"),
      cardImage: bounds(".catalogImagePreview img"),
      documentHeight: document.documentElement.scrollHeight,
      documentWidth: document.documentElement.scrollWidth,
    };
  });
}

for (const activeMatch of [false, true]) {
  test(`catalog fills the desktop viewport ${activeMatch ? "during a match" : "from the start screen"}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await showCatalog(page, activeMatch);
    const initial = await geometry(page);
    expect(initial.panel.width).toBe(1640);
    expect(initial.panel.bottom).toBeCloseTo(1064, 0);
    expect(initial.list.height).toBeGreaterThan(800);
    expect(initial.list.bottom).toBeCloseTo(initial.detail.bottom, 0);
    expect(initial.documentHeight).toBe(1080);
    expect(initial.image.right).toBeLessThan(initial.information.left);
    expect(initial.heading.left).toBeGreaterThan(initial.image.right);
    expect(initial.cardImage.bottom).toBeCloseTo(initial.image.bottom, 0);

    await page.setViewportSize({ width: 2560, height: 1440 });
    const enlarged = await geometry(page);
    expect(enlarged.list.height - initial.list.height).toBeCloseTo(360, 0);
    expect(enlarged.panel.bottom).toBeCloseTo(1424, 0);
    expect(enlarged.image.width).toBeGreaterThan(initial.image.width);
    expect(enlarged.image.width).toBeLessThanOrEqual(360);

    await page.locator(".catalogList").evaluate((list) => {
      list.scrollTop = list.scrollHeight;
    });
    await expect(page.locator(".catalogItem").last()).toBeInViewport();
    expect(
      await page
        .locator(".catalogDetail")
        .evaluate((detail) => detail.scrollTop),
    ).toBe(0);
    await page.locator(".catalogDetail").evaluate((detail) => {
      detail.scrollTop = detail.scrollHeight;
    });
    await expect(page.locator(".catalogMetaGrid")).toBeInViewport();
    await expect(page.locator(".catalogItem").last()).toBeInViewport();

    await page.setViewportSize({ width: 1280, height: 720 });
    const compact = await geometry(page);
    expect(compact.panel.width).toBe(activeMatch ? 1248 : 1252);
    expect(compact.documentHeight).toBe(720);
    await page.locator(".catalogLayout").evaluate((layout) => {
      layout.insertAdjacentHTML(
        "beforebegin",
        `<div class="catalogControls"><div class="catalogAdvancedHeader"><span>Spezialfilter</span><button class="button">Zurücksetzen</button></div><label>Seite<select><option>Alle</option></select></label><label>Rarität<select><option>Alle</option></select></label></div>`,
      );
    });
    const filtered = await geometry(page);
    expect(filtered.list.height).toBeLessThan(compact.list.height);
    expect(filtered.panel.bottom).toBeCloseTo(704, 0);
    expect(filtered.list.bottom).toBeCloseTo(filtered.detail.bottom, 0);
    expect(filtered.documentHeight).toBe(720);
  });
}

for (const width of [390, 900]) {
  test(`catalog remains stacked and reachable at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await showCatalog(page);
    const stacked = await geometry(page);
    expect(stacked.list.height).toBeLessThanOrEqual(300);
    expect(stacked.detail.top).toBeGreaterThan(stacked.list.bottom);
    expect(stacked.documentWidth).toBe(width);
    expect(stacked.documentHeight).toBeGreaterThan(800);
    if (width === 390) {
      expect(stacked.information.top).toBeGreaterThan(stacked.image.bottom);
      expect(stacked.cardImage.bottom).toBeCloseTo(stacked.image.bottom, 0);
    }
    await page.locator(".catalogMetaGrid").scrollIntoViewIfNeeded();
    await expect(page.locator(".catalogMetaGrid")).toBeInViewport();
  });
}

test("short desktop windows keep the catalog reachable through page scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 480 });
  await showCatalog(page);
  expect((await geometry(page)).documentHeight).toBe(640);
  await page.locator(".catalogMetaGrid").scrollIntoViewIfNeeded();
  await expect(page.locator(".catalogMetaGrid")).toBeInViewport();
});
