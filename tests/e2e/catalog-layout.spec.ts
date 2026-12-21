import { build } from "esbuild";
import { resolve } from "node:path";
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

for (const width of [640, 900]) {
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

test("phone catalog keeps the list usable and pages through matching cards", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await showCatalog(page);
  await page.route("https://netgrid.test/**", async (route) => {
    const file = new URL(route.request().url()).pathname;
    if (
      file !== "/set-covers/proteus.webp" &&
      file !== "/set-covers/classic.webp"
    )
      return route.abort();
    await route.fulfill({
      contentType: "image/webp",
      body: readFileSync(resolve("apps/web/public" + file)),
    });
  });
  await page.evaluate(() => {
    const base = document.createElement("base");
    base.href = "https://netgrid.test/";
    document.head.append(base);
  });
  const bundle = await build({
    stdin: {
      resolveDir: resolve("apps/web"),
      loader: "tsx",
      contents: `
      import {createRoot} from "react-dom/client";
      import {useState} from "react";
      import {IntlProvider} from "use-intl/react";
      import de from "./messages/de.json";
      import {CatalogPanel} from "./features/catalog/CatalogPanel";
      import {allCatalogProductSets} from "./features/catalog/catalog-model";
      const cards=Array.from({length:24},(_,i)=>({catalogCardId:i*3+1,title:"Test "+i,side:"runner",type:"program",subtypes:[],setId:i%2?"classic":"proteus",setName:i%2?"Classic":"Proteus",collectorNumber:String(i),text:"Regeltext ".repeat(120),numeric:{strength:i},blockReasons:[]}));
      cards[2]={...cards[2],catalogCardId:139,title:"Boring Bit",subtypes:["icebreaker","worm"],collectorNumber:"P081"};
      function App(){
        const [id,select]=useState(1);
        return <IntlProvider locale="de" messages={de} timeZone="UTC"><CatalogPanel
          cards={cards} selectedId={id} detail={cards.find(c=>c.catalogCardId===id)}
          search="" side="all" setAddons={allCatalogProductSets()} typeFilters={{}} rarityFilter="all"
          resultStatus="ready" onSelect={select}/></IntlProvider>
      }
      createRoot(document.querySelector(".entryContent")).render(<App/>);
    `,
    },
    outfile: "catalog.js",
    bundle: true,
    write: false,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
  });

  await page.addScriptTag({ content: bundle.outputFiles[0]!.text });
  const list = page.locator(".catalogItem");
  const sheet = page.locator(".catalogSheet");
  await expect(list).toHaveCount(24);
  await expect(page.locator(".catalogDetail")).toHaveCount(0);
  await list.nth(12).click();
  await expect(sheet).toHaveAttribute("data-size", "peek");
  const toggle = page.locator(".catalogSetToggle");
  await expect(toggle).toHaveAccessibleName("Proteus – Set-Namen anzeigen");
  await expect(toggle.locator("img")).toHaveJSProperty("naturalWidth", 384);
  await expect(sheet.locator(".catalogDetailHead .meta")).toContainText("#12");
  await toggle.click();
  await expect(toggle).toHaveAccessibleName("Proteus – Set-Hülle anzeigen");
  await expect(sheet.locator(".catalogDetailHead .meta")).toContainText(
    "Proteus #12",
  );
  const peek = await sheet.evaluate((node) => ({
    detail: node.getBoundingClientRect().toJSON(),
    documentWidth: document.documentElement.scrollWidth,
  }));
  expect(peek.detail.bottom).toBeCloseTo(844, 0);
  expect(peek.detail.height).toBeCloseTo(844 * 0.45, 0);
  expect(peek.documentWidth).toBe(
    await page.evaluate(() => document.documentElement.clientWidth),
  );
  await list.nth(11).click();
  await expect(sheet.locator("h3")).toContainText("Test 11");
  await expect(sheet.locator(".catalogDetailHead .meta")).toContainText(
    "Classic #11",
  );
  await toggle.press("Enter");
  await expect(toggle.locator("[data-pack]")).toHaveAttribute(
    "data-pack",
    "classic",
  );
  const position = await page.evaluate(() => scrollY);
  await page.locator(".catalogPreviewExpand").click();
  await expect(sheet).toHaveAttribute("data-size", "full");
  await expect(sheet.locator(".catalogText")).toBeVisible();
  await page.getByRole("button", { name: "Nächste Karte" }).click();
  await expect(sheet.locator("h3")).toContainText("Test 12");
  await expect(toggle.locator("[data-pack]")).toHaveAttribute(
    "data-pack",
    "proteus",
  );
  await page.locator(".catalogSheetContent").evaluate((node) => {
    for (const [type, clientX] of [
      ["touchstart", 50],
      ["touchend", 240],
    ] as const) {
      const event = new Event(type, { bubbles: true });
      const points = [{ clientX, clientY: 130 }];
      Object.assign(event, { touches: points, changedTouches: points });
      node.dispatchEvent(event);
    }
  });
  await expect(sheet.locator("h3")).toContainText("Test 11");
  await page.locator(".catalogSheetGrip").click();
  await expect(sheet).toHaveAttribute("data-size", "peek");
  async function dragGrip(distance: number) {
    const grip = await page.locator(".catalogSheetGrip").boundingBox();
    const x = grip!.x + grip!.width / 2;
    const y = grip!.y + grip!.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + distance, { steps: 5 });
    await page.mouse.up();
  }
  await dragGrip(-120);
  await expect(sheet).toHaveAttribute("data-size", "full");
  await dragGrip(100);
  await expect(sheet).toHaveAttribute("data-size", "peek");
  await page.getByRole("button", { name: "Kartendetails schließen" }).click();
  await expect(sheet).toHaveCount(0);
  expect(await page.evaluate(() => scrollY)).toBe(position);
  await page.setViewportSize({ width: 320, height: 568 });
  await list.last().click();
  await expect(sheet).toHaveAttribute("data-size", "peek");
  await expect(
    page.getByRole("button", { name: "Nächste Karte" }),
  ).toBeDisabled();
  expect(
    await list.last().evaluate((node) => node.getBoundingClientRect().bottom),
  ).toBeLessThanOrEqual(
    await sheet.evaluate((node) => node.getBoundingClientRect().top),
  );
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator("article.catalogDetail")).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await list.nth(2).click();
  await expect(toggle.locator("img")).toHaveJSProperty("naturalWidth", 384);
  const heading = page.locator(".catalogDetailHead");
  await expect(heading.locator("h3")).toContainText("Boring Bit");
  const coverHeight = await toggle.evaluate(
    (node) => node.getBoundingClientRect().height,
  );
  await heading.screenshot({ path: info.outputPath("cover.png") });
  await toggle.hover();
  const preview = page.getByRole("tooltip", { name: "Proteus" });
  await expect(preview.locator('[data-pack-title="PROTEUS"]')).toBeVisible();
  await expect(preview).toHaveCSS("width", "224px");
  await expect(preview).toBeInViewport({ ratio: 1 });
  expect(
    await preview.evaluate((node) => node.getBoundingClientRect().right),
  ).toBeLessThan(
    await toggle.evaluate((node) => node.getBoundingClientRect().left),
  );
  await page.screenshot({ path: info.outputPath("set-preview.png") });
  await page.keyboard.press("Escape");
  await expect(preview).toBeHidden();
  await expect(toggle.locator("img")).toBeVisible();
  await toggle.press("Space");
  await expect(toggle).toBeFocused();
  await expect(heading.locator(".meta")).toContainText("Proteus #P081");
  expect(
    await toggle.evaluate((node) => node.getBoundingClientRect().height),
  ).toBe(coverHeight);
  await heading.screenshot({ path: info.outputPath("name.png") });
});
