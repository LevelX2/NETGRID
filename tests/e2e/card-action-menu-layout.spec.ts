import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import {
  devices,
  expect,
  test,
  webkit,
  firefox,
  type Page,
} from "@playwright/test";

const repository = fileURLToPath(new URL("../../", import.meta.url));
const web = new URL("../../apps/web/", import.meta.url);
const css = new URL("app/globals.css", web);
const stylesheet = readFileSync(css, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, src: string) => readFileSync(new URL(src, css), "utf8"),
);
const { fixture, agenda, nativeAgenda } = JSON.parse(
  execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "--input-type=module",
      "-e",
      `
        import { apply, MECHANIC_SMOKE_DECKS, originalsetReorderCounterRunlockGame, putCorpRootInRemote } from "./packages/engine/src/test-fixtures/mechanic-smoke-fixtures.ts";
        import { createGameAfterSetup, getPlayerView, buildMatchPlayerOffer, validateGameState } from "./packages/engine/src/index.ts";
        import { listPublicCardViews } from "./packages/cards/src/server/index.ts";
        function menuFixture(state, source, numbered = true) {
          const validation = validateGameState(state);
          if (!validation.ok) throw Error(validation.errors.join("|"));
          const native = getPlayerView(state, "corp");
          const view = numbered ? buildMatchPlayerOffer(native) : native;
          const card = view.servers.flatMap(s => s.root).find(c => c.instanceId === source);
          const presentation = listPublicCardViews().find(c => c.cardDefinitionId === card.definitionId);
          return { source, view, card, presentations: { [card.definitionId]: presentation } };
        }
        let state = apply(originalsetReorderCounterRunlockGame("iphone-vapor-menu"), "corp", a => a.type === "mandatory_draw");
        const source = putCorpRootInRemote(state, 559);
        state.cardInstances[source].advancementCounters = 1;
        state = apply(state, "corp", a => a.type === "rez_card" && a.source === source);
        const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
        const marine = apply(createGameAfterSetup({
          seed: "marine-arcology-menu", runnerDeck: runner,
          corpDeck: { ...corp, cards: [{ id: 418, quantity: 1 }, ...corp.cards] },
        }), "corp", a => a.type === "mandatory_draw");
        const agenda = putCorpRootInRemote(marine, 418);
        marine.cardInstances[agenda].advancementCounters = 3;
        process.stdout.write(JSON.stringify({
          fixture: menuFixture(state, source),
          agenda: menuFixture(marine, agenda),
          nativeAgenda: menuFixture(marine, agenda, false),
        }));
      `,
    ],
    { cwd: repository, encoding: "utf8", windowsHide: true },
  ),
);
const client = build({
  absWorkingDir: repository,
  stdin: {
    resolveDir: fileURLToPath(web),
    loader: "tsx",
    contents: `
      import { useState } from "react";
      import { createRoot } from "react-dom/client";
      import { IntlProvider } from "use-intl/react";
      import de from "./messages/de.json";
      import en from "./messages/en.json";
      import fr from "./messages/fr.json";
      import { CardView } from "./features/cards/CardView";
      import { CatalogCardPresentationsProvider } from "./features/catalog/catalog-card-presentations";
      import { boardCardActionLabel } from "./app/action-board-ui";
      const { locale, card, source, view, presentations } = globalThis.menuFixture;
      globalThis.menuSubmissions = [];
      function App() {
        const [selected, setSelected] = useState(false);
        return <IntlProvider locale={locale} messages={{ de, en, fr }[locale]} timeZone="UTC">
          <CatalogCardPresentationsProvider value={presentations}>
            <div className="phoneBoard">
              <div className="fortColumns" data-viewer="corp" style={{ "--lane-card-scale": 1 }}>
                <article className="server" style={{ position: "absolute", top: 480, right: 0, width: 90 }}>
                  <div className="rootLane lane">
                    <CardView card={card} actions={view.legalActions.filter(a => a.source === source)} selected={selected}
                      displayMode="text-card" installedCorpCard
                      actionLabelForAction={action => boardCardActionLabel(view, action, presentations, locale)}
                      onActionContextSelect={() => setSelected(!selected)}
                      onAction={action => globalThis.menuSubmissions.push(action)} />
                  </div>
                </article>
              </div>
            </div>
          </CatalogCardPresentationsProvider>
        </IntlProvider>;
      }
      createRoot(document.querySelector("#root")).render(<App />);
    `,
  },
  bundle: true,
  write: false,
  outdir: "output/playwright/card-action-menu-layout",
  platform: "browser",
  format: "iife",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
});

async function showMenu(page: Page, locale: string, scenario = fixture) {
  await page.route("**/*", (route) => route.abort());
  await page.setContent(
    '<meta name="viewport" content="width=device-width, initial-scale=1"><div id="root"></div>',
  );
  await page.addStyleTag({ content: stylesheet });
  await page.addStyleTag({
    content: ".cardActionsPopover { animation: none; }",
  });
  await page.addScriptTag({
    content: `
      globalThis.menuFixture = ${JSON.stringify({ ...scenario, locale })};
      globalThis.firstMenuLayout = [];
      const show = HTMLElement.prototype.showPopover;
      HTMLElement.prototype.showPopover = function() {
        show.call(this);
        // Force the opening layout before any later positioning. WebKit can
        // retain grid row heights from this initial narrow layout after widening.
        globalThis.firstMenuLayout.push({
          width: this.getBoundingClientRect().width,
          height: this.querySelector('[data-action-type="advance_card"]').getBoundingClientRect().height,
        });
      };
    `,
  });
  for (const file of (await client).outputFiles) {
    if (file.path.endsWith(".css"))
      await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
  await page.getByTestId("card-action-marker").click();
  await expect(page.getByRole("menu")).toBeVisible();
}

for (const [mode, scenario] of [
  ["numbered", agenda],
  ["native", nativeAgenda],
] as const) {
  test(`scoring stays closest to the card when the open menu flips (${mode})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await showMenu(page, "de", scenario);
    const buttons = page
      .getByTestId("card-action-marker")
      .or(page.getByTestId("card-action-button"));
    const visualOrder = () =>
      buttons.evaluateAll((elements) =>
        elements
          .sort(
            (a, b) =>
              a.getBoundingClientRect().top - b.getBoundingClientRect().top,
          )
          .map((el) => el.getAttribute("data-action-type") ?? "marker"),
      );
    const below = ["marker", "score_agenda", "advance_card"];
    await expect.poll(visualOrder).toEqual(below);
    await page.setViewportSize({ width: 390, height: 640 });
    await expect
      .poll(visualOrder)
      .toEqual(["advance_card", "score_agenda", "marker"]);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(visualOrder).toEqual(below);
    await page.getByRole("menuitem", { name: "Scoren" }).click();
    expect(
      await page.evaluate(() => (globalThis as any).menuSubmissions),
    ).toEqual([
      scenario.view.legalActions.find(
        (a: any) => a.source === scenario.source && a.type === "score_agenda",
      ),
    ]);
  });
}

for (const browserName of ["webkit", "firefox"] as const) {
  test.describe(
    browserName === "webkit" ? "WebKit iPhone" : "Firefox touch",
    () => {
      for (const [locale, label] of [
        ["de", "Ausbauen"],
        ["en", "Advance"],
        ["fr", "Avancer"],
      ]) {
        test(`right-edge card menu has compact rows from its first layout (${locale})`, async ({}, testInfo) => {
          const browser = await (
            browserName === "webkit" ? webkit : firefox
          ).launch({
            headless: true,
            ...(browserName === "firefox"
              ? { firefoxUserPrefs: { "media.volume_scale": "0.0" } }
              : {}),
          });
          try {
            const page = await browser.newPage(
              browserName === "webkit"
                ? devices["iPhone 13"]
                : { viewport: { width: 390, height: 844 }, hasTouch: true },
            );
            await showMenu(page, locale!);
            const advance = page.locator(
              '[data-testid="card-action-button"][data-action-type="advance_card"]',
            );
            await expect(advance.locator(".actionButtonLabel")).toHaveText(
              label!,
            );
            await expect(page.getByTestId("card-action-button")).toHaveCount(2);
            const opening = await page.evaluate(
              () => (globalThis as any).firstMenuLayout[0],
            );
            const minHeight = await advance.evaluate((el) =>
              parseFloat(getComputedStyle(el).minHeight),
            );
            // The short label fits on one line. Both opening and final row heights
            // must therefore use the existing touch target, without stale blank space.
            expect(opening.height).toBeLessThanOrEqual(minHeight + 1);
            const checkLayout = async () => {
              const menu = (await page.getByRole("menu").boundingBox())!;
              const row = (await advance.boundingBox())!;
              expect(row.height).toBeLessThanOrEqual(minHeight + 1);
              expect(menu.x).toBeGreaterThanOrEqual(8);
              expect(menu.x + menu.width).toBeLessThanOrEqual(
                (await page.viewportSize())!.width - 8,
              );
              const caption = advance.locator(".actionButtonLabel");
              expect(
                await caption.evaluate(
                  (el) => el.scrollWidth <= el.clientWidth + 1,
                ),
              ).toBe(true);
            };
            await checkLayout();
            for (const width of [320, 844, 390]) {
              await page.setViewportSize({ width, height: 844 });
              await expect
                .poll(() =>
                  page
                    .getByRole("menu")
                    .evaluate((el) => el.getBoundingClientRect().width),
                )
                .toBeGreaterThanOrEqual(224);
              await checkLayout();
            }
            await page.getByTestId("card-action-marker").click();
            await expect(page.getByRole("menu")).toHaveCount(0);
            await page.getByTestId("card-action-marker").click();
            await checkLayout();
            if (locale === "de")
              await page.screenshot({
                path: testInfo.outputPath("compact-advance-menu.png"),
                animations: "disabled",
              });
            await advance.click();
            expect(
              await page.evaluate(() => (globalThis as any).menuSubmissions),
            ).toEqual([
              fixture.view.legalActions.find(
                (a: any) =>
                  a.source === fixture.source && a.type === "advance_card",
              ),
            ]);
          } finally {
            await browser.close();
          }
        });
      }
    },
  );
}
