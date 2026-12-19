import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };

const web = new URL("../../apps/web/", import.meta.url);
const cssUrl = new URL("app/globals.css", web);
const css = readFileSync(cssUrl, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, p: string) => readFileSync(new URL(p, cssUrl), "utf8"),
);
const client = build({
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(web),
    contents: `
      import {createRoot} from "react-dom/client";
      import {IntlProvider} from "use-intl/react";
      import {useState} from "react";
      import {CardSetPicker} from "./features/cards/CardSetPicker";
      const {locale,messages}=window.fixture;
      function Demo(){
        const [selection,change]=useState({"originalset-v1":true,proteus:true,"chrysalid-matrix":true});
        const props={selection,onSelectionChange:change};
        return <IntlProvider locale={locale} messages={messages} timeZone="Europe/Berlin">
          <div className="catalogControls">
            <CardSetPicker {...props} className="catalogSetPicker" testIdPrefix="filter"
              counts={{"originalset-v1":37,proteus:18,classic:8,"maintenance-window":16,"chrysalid-matrix":12,"repeat-intrusion-patterns":15}} />
          </div>
          <div className="matchStartConsole">
            <div className="formGrid matchStartSettings">
              <section className="matchStartCardPool">
                <CardSetPicker {...props} variant="compact" testIdPrefix="pool" />
              </section>
            </div>
          </div>
          <section className="deckLibraryPanel deckTableLibraryPanel" style={{maxWidth:"500px"}}>
            <div className="deckBuilderTypes">
              <CardSetPicker {...props} testIdPrefix="deck" counts={{classic:0}} />
            </div>
          </section>
        </IntlProvider>
      }
      createRoot(document.querySelector("main")).render(<Demo/>);
    `,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  platform: "browser",
  define: { "process.env.NODE_ENV": '"production"' },
});

for (const [locale, messages, width] of [
  ["de", de, 1280],
  ["en", en, 375],
  ["fr", fr, 320],
] as const) {
  test(`set covers in filters and match setup, ${locale}, ${width}px`, async ({
    page,
  }, info) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("https://netgrid.test/set-covers/*", async (route) => {
      const file = new URL(route.request().url()).pathname.split("/").pop();
      if (!file || !/^[a-z0-9-]+\.webp$/.test(file)) return route.abort();
      await route.fulfill({
        contentType: "image/webp",
        body: readFileSync(new URL("public/set-covers/" + file, web)),
      });
    });
    await page.setContent(
      '<!doctype html><html><head><base href="https://netgrid.test/"></head><body><main class="app" data-theme="black" style="display:block;height:auto;overflow:visible"></main></body></html>',
    );
    await page.addStyleTag({ content: css });
    await page.addScriptTag({
      content:
        "window.fixture=" +
        JSON.stringify({ locale, messages }) +
        ";" +
        (await client).outputFiles[0]!.text,
    });
    const catalog = page.locator(".catalogControls");
    const covers = catalog.locator(".cardSetCover");
    await expect(covers).toHaveCount(6);
    await expect
      .poll(() =>
        covers.evaluateAll((items) =>
          items.every(
            (item) =>
              item instanceof HTMLImageElement &&
              item.naturalWidth === 384 &&
              item.naturalHeight === 624,
          ),
        ),
      )
      .toBe(true);
    await catalog.screenshot({ path: info.outputPath("sets.png") });
    const classic = page.getByTestId("filter-classic");
    await expect(classic).not.toBeChecked();
    const box = await catalog
      .locator("label")
      .filter({ has: classic })
      .locator("img")
      .boundingBox();
    if (!box) throw new Error("Missing Classic cover");
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(classic).toBeChecked();
    await expect(page.getByTestId("deck-classic")).toBeDisabled();
    await catalog
      .getByRole("button", { name: messages.CardSets.none, exact: true })
      .click();
    await expect(catalog.locator(":checked")).toHaveCount(0);
    await catalog
      .getByRole("button", { name: messages.CardSets.all, exact: true })
      .click();
    await expect(catalog.locator(":checked")).toHaveCount(6);
    const summary = page.locator("summary");
    await summary.click();
    const panel = page.locator(".matchStartCardPool");
    await panel
      .getByRole("button", { name: messages.CardSets.baseOnly })
      .click();
    const base = page.getByTestId("pool-originalset-v1");
    await expect(base).toBeDisabled();
    await page.getByTestId("pool-proteus").check();
    await base.uncheck();
    await expect(page.getByTestId("pool-proteus")).toBeDisabled();
    await expect(
      page
        .locator(".cardSetPickerOptions,.cardSetOption")
        .evaluateAll((items) =>
          items.every((item) => item.scrollWidth <= item.clientWidth + 1),
        ),
    ).resolves.toBe(true);
    await panel.screenshot({ path: info.outputPath("pool.png") });
    await base.press("Escape");
    await expect(summary).toBeFocused();
    await expect(base).toBeHidden();
    const last = page.getByTestId("deck-repeat-intrusion-patterns");
    await last.check();
    await expect(last).toBeInViewport();
    await expect(last).toBeChecked();
    const overlap = await page
      .locator(".cardSetOption:visible")
      .evaluateAll((labels) =>
        labels.some((label) => {
          const image = label.querySelector("img")!.getBoundingClientRect();
          const tick = label
            .querySelector(".cardSetOptionCheck")!
            .getBoundingClientRect();
          return image.left < tick.right && tick.left < image.right;
        }),
      );
    expect(overlap).toBe(false);
  });
}
