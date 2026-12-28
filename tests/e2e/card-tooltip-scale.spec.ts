import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";

const webDirectory = new URL("../../apps/web/", import.meta.url);
const stylesheetUrl = new URL("app/globals.css", webDirectory);
const stylesheet = readFileSync(stylesheetUrl, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, path: string) => readFileSync(new URL(path, stylesheetUrl), "utf8"),
);

let fixtureFiles: import("esbuild").OutputFile[];
test.beforeAll(async () => {
  // Mount the production triggers without starting a match or loading private art.
  const bundle = await build({
    stdin: {
      resolveDir: fileURLToPath(webDirectory),
      loader: "tsx",
      contents: `
        import {createRoot} from "react-dom/client";
        import {useState} from "react";
        import {IntlProvider} from "use-intl/react";
        import messages from "./messages/de.json";
        import {DesktopHandFan} from "./features/game-board/DesktopHand";
        import {useBoardCardStyles} from "./features/game-board/useBoardCardStyles";
        import {CardView} from "./features/cards/CardView";
        import {ChronicleCardTrigger} from "./features/chronicle/ChronicleCardTrigger";
        import {DeckCardTooltipTrigger} from "./features/decks/DeckCardTooltipTrigger";
        import {CardScaleSettingsContext, CardTooltipSettingsContext} from "./features/cards/card-display-settings";
        import {CatalogCardPresentationsProvider} from "./features/catalog/catalog-card-presentations";
        const card = {catalogCardId: 645, title: "Mongoose", type: "ice", subtypes: [], text: "End the run.", numeric: {}};
        function Fixture() {
          const [percent, setPercent] = useState(100);
          const {handCardsStyle, ownRigCardsStyle} = useBoardCardStyles({
            cardHandScalePercent: 40, cardRigScalePercent: 25, cardBoardScalePercent: 25, cardZoneScalePercent: 25,
          });
          return <IntlProvider locale="de" messages={messages} timeZone="UTC">
            <CatalogCardPresentationsProvider value={{}}>
              <CardScaleSettingsContext.Provider value={{tooltipPercent: percent, handPercent: 40, archivePercent: 25, zonePercent: 25, boardPercent: 25, rigPercent: 25, specialZonePercent: 100}}>
                <CardTooltipSettingsContext.Provider value={{mode: "image", language: "en", hoverOpenDelayMs: 300}}>
                  {[50, 100, 170].map(value => <button key={value} onClick={() => setPercent(value)}>{value}%</button>)}
                  <div className="rigGroupCards rigGroupCardsFull" style={{...ownRigCardsStyle, marginTop: 20}}>
                    <CardView card={{...card, instanceId: "sized-ice", definitionId: 645, known: true, rezzed: true}} displayMode="placeholder" />
                  </div>
                  <DesktopHandFan style={handCardsStyle}>
                    <CardView card={{...card, instanceId: "hand-ice", definitionId: 645, known: true}} displayMode="placeholder" />
                  </DesktopHandFan>
                  <ChronicleCardTrigger className="scaleChronicle" card={card} item={{id: "sized-entry", cardDetailLines: []}} displayMode="placeholder" disabled={false} title="Chronik" onClick={() => {}}>Chronik</ChronicleCardTrigger>
                  <DeckCardTooltipTrigger className="scaleDeck" card={card} detail={{...card, side: "corp", setId: "maintenance-window", setName: "Maintenance Window", collectorNumber: "645"}} cardId={645} onSelect={() => {}}>Deck</DeckCardTooltipTrigger>
                  <DeckCardTooltipTrigger className="sealedScaleDeck" card={card} detail={{...card, side: "corp", setId: "maintenance-window", setName: "Maintenance Window", collectorNumber: "645"}} poolOrigin={{booster: 2, vital: 0}} cardId={645} onSelect={() => {}}>Sealed</DeckCardTooltipTrigger>
                </CardTooltipSettingsContext.Provider>
              </CardScaleSettingsContext.Provider>
            </CatalogCardPresentationsProvider>
          </IntlProvider>;
        }
        createRoot(document.getElementById("root")).render(<Fixture />);
      `,
    },
    bundle: true,
    outfile: "tooltip.js",
    write: false,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "silent",
  });
  fixtureFiles = bundle.outputFiles;
});

async function mountFixture(page: Page) {
  await page.route("**/api/card-images/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="700"><rect width="500" height="700" fill="#224466"/></svg>',
    }),
  );
  await page.setContent(
    '<base href="http://netgrid.test/"><div id="root"></div>',
  );
  await page.addStyleTag({ content: stylesheet });
  for (const file of fixtureFiles) {
    if (file.path.endsWith(".css")) await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
}

test("Chronik: Vergrößertes Kartenbild bleibt am rechten Rand vollständig sichtbar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 1024 });
  await mountFixture(page);
  await page.addStyleTag({
    content: ".scaleChronicle { position: fixed; top: 62%; right: 12px; }",
  });
  await page.getByRole("button", { name: "170%" }).click();
  const link = page.locator(".scaleChronicle");
  await link.hover();
  const tooltip = page.locator(".chronicleCardTooltip.visible");
  const image = tooltip.locator("img.chronicleCardImage");
  await expect(image).toBeVisible();
  await image.evaluate((img: HTMLImageElement) => img.decode());
  await expect(tooltip).toBeInViewport({ ratio: 1 });
  await expect(image).toBeInViewport({ ratio: 1 });
  await expect.poll(async () => {
    const box = await tooltip.boundingBox();
    return box!.y + box!.height;
  }).toBeLessThan((await link.boundingBox())!.y);

  for (const height of [800, 360]) {
    await page.setViewportSize({ width: 1280, height });
    await link.hover();
    await expect(image).toBeVisible();
    await image.evaluate((img: HTMLImageElement) => img.decode());
    await expect(tooltip).toBeInViewport({ ratio: 1 });
    await expect(image).toBeInViewport({ ratio: 1 });
    await expect.poll(async () => {
      const box = await tooltip.boundingBox();
      return box!.x + box!.width;
    }).toBeLessThan((await link.boundingBox())!.x);
  }
});

test("Deck: Große Sealed-Vorschau weicht seitlich aus und behält die Herkunft im Fenster", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await mountFixture(page);
  await page.addStyleTag({
    content: "body { min-height: 200vh; } .sealedScaleDeck { position: absolute; top: 40vh; right: 12%; width: 120px; height: 165px; }",
  });
  await page.getByRole("button", { name: "170%" }).click();
  const card = page.locator(".sealedScaleDeck");
  await card.hover();
  const tooltip = page.locator("body > .cardTooltip.visible");
  const image = tooltip.locator("img");
  await expect(image).toBeVisible();
  await image.evaluate((img: HTMLImageElement) => img.decode());
  await expect(tooltip).toBeInViewport({ ratio: 1 });
  await expect.poll(async () => {
    const box = (await tooltip.boundingBox())!;
    return box.x + box.width;
  }).toBeLessThan((await card.boundingBox())!.x);
  await expect(tooltip).toHaveCSS("width", "374px");
  await card.dblclick();
  await expect(tooltip).toHaveClass(/pinned/);
  await page.evaluate(() => window.scrollBy(0, 300));
  await expect.poll(async () => (await tooltip.boundingBox())!.y)
    .toBeGreaterThan(await card.evaluate((el) => el.getBoundingClientRect().bottom));
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.addStyleTag({ content: ".sealedScaleDeck { left: 12%; right: auto; }" });
  for (const height of [360, 800]) {
    await page.setViewportSize({ width: 1280, height });
    await expect.poll(async () => (await tooltip.boundingBox())!.x)
      .toBeGreaterThan(await card.evaluate((el) => el.getBoundingClientRect().right));
    await expect(tooltip).toBeInViewport({ ratio: 1 });
    await expect(image).toBeInViewport({ ratio: 1 });
    await expect(tooltip.locator(".sealedOriginDetails")).toBeInViewport({ ratio: 1 });
  }
  await page.keyboard.press("Escape");
  await expect(tooltip).toBeHidden();
});

for (const width of [390, 1280]) {
  for (const [name, triggerSelector, tooltipSelector] of [
    ["Spielbrett", '.rigGroupCards [data-testid="known-card"]', ".cardTooltip.visible"],
    ["Hand", '.desktopHandFan [data-testid="known-card"]', ".cardTooltip.visible"],
    ["Chronik", ".scaleChronicle", ".chronicleCardTooltip.visible"],
    ["Deck", ".scaleDeck", ".cardTooltip.visible"],
  ]) {
    test(`${name}: Bild-Tooltip folgt der Größe bis 170 Prozent bei ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await mountFixture(page);
      const tooltip = page.locator(tooltipSelector!);
      const trigger = page.locator(triggerSelector!);
      const image = tooltip.locator("img");
      for (const percent of [50, 100, 170]) {
        await page
          .getByRole("button", { name: `${percent}%`, exact: true })
          .click();
        await trigger.hover();
        await expect(image).toBeVisible();
        await image.evaluate((img: HTMLImageElement) => img.decode());
        await expect(tooltip).toBeInViewport({ ratio: 1 });
        await expect(image).toBeInViewport({ ratio: 1 });
        await expect
          .poll(() =>
            tooltip.evaluate((element) =>
              Math.round(element.getBoundingClientRect().width),
            ),
          )
          .toBe(Math.min(Math.round((220 * percent) / 100), width - 32));
        // The tooltip preference must not resize either card surface.
        if (name === "Spielbrett" || name === "Hand") {
          await expect(trigger).toHaveCSS(
            "width",
            name === "Hand" ? "43px" : "27px",
          );
        }
        await page.mouse.move(width - 1, 0);
        await expect(tooltip).toBeHidden();
      }
    });
  }
}
