import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };

const stylesheetUrl = new URL(
  "../../apps/web/app/globals.css",
  import.meta.url,
);
const stylesheet = readFileSync(stylesheetUrl, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, path: string) => readFileSync(new URL(path, stylesheetUrl), "utf8"),
);
// The native fixture uses the same tsx JSON loader as the engine's own tools.
const { card, presentations, view } = JSON.parse(
  execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "--input-type=module",
      "-e",
      `
  import { createRuntimeCardsById } from "./packages/catalog/src/index.ts";
  import { listPublicCardViews } from "./packages/cards/src/server/index.ts";
  import { getPlayerView, buildMatchPlayerOffer } from "./packages/engine/src/index.ts";
  import { fixture } from "./tests/maintenance-window/sheet-pile/fixture.ts";
  process.stdout.write(JSON.stringify({ card: createRuntimeCardsById()[703],
    presentations: Object.fromEntries(listPublicCardViews().filter(card => card.cardDefinitionId === 703).map(card => [card.cardDefinitionId, card])),
    view: buildMatchPlayerOffer(getPlayerView(fixture().state, "corp")) }));
`,
    ],
    {
      cwd: fileURLToPath(new URL("../../", import.meta.url)),
      encoding: "utf8",
      windowsHide: true,
    },
  ),
);
const client = build({
  absWorkingDir: fileURLToPath(new URL("../../", import.meta.url)),
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(new URL("../../apps/web/", import.meta.url)),
    contents: `
    import { createRoot } from "react-dom/client";
    import { IntlProvider } from "use-intl/react";
    import { LegalActionsPanel } from "./features/actions/LegalActionsPanel";
    import { CatalogCardPresentationsProvider } from "./features/catalog/catalog-card-presentations";
    import { CardImagePreferenceContext, CardTooltipSettingsContext } from "./features/cards/card-display-settings";
    const d = globalThis.decisionFixture;
    const noop = () => {};
    createRoot(document.getElementById("root")).render(
      <IntlProvider locale="de" messages={d.messages} timeZone="Europe/Berlin">
        <CatalogCardPresentationsProvider value={d.presentations}>
          <CardImagePreferenceContext.Provider value={{ cardImageSourcePreference: "netgrid", cardLanguage: "de", showSetBadges: true }}>
            <CardTooltipSettingsContext.Provider value={{ mode: d.mode, language: "en", hoverOpenDelayMs: 300 }}>
              <LegalActionsPanel view={d.view} primaryActions={d.view.legalActions} contextualActions={[]}
                selectedContext={null} hasHiddenContextActions={false} actionCapacities={{ corp: 3, runner: 4 }}
                priorityWindowHoldEnabled={false} disabled={false} selectedDiscardOptionIds={[]} selectedFieldCardChoiceOptionIds={[]}
                cardPreview={{ cardDetailsById: d.ready ? { 703: d.card } : {}, displayMode: "placeholder",
                  cardDetailRequests: { failedDetailIds: new Set(d.failed ? [703] : []), requestCardDetail: id => { document.body.dataset.requestedCard = String(id); } },
                  onFocusCard: card => { document.body.dataset.focusedCard = String(card.definitionId); } }}
                onAction={noop} onChoiceOption={() => { document.body.dataset.choiceSubmitted = "true"; }} onChoiceOptions={noop}
                onDiscardChoiceToggle={noop} onFieldCardChoiceClear={noop} onPriorityWindowHoldEnabled={noop}
                enrichCard={card => card} connection="online" onClearContext={noop}
              />
            </CardTooltipSettingsContext.Provider>
          </CardImagePreferenceContext.Provider>
        </CatalogCardPresentationsProvider>
      </IntlProvider>
    );
  `,
  },
  outdir: "tmp/decision-source-browser",
  bundle: true,
  write: false,
  format: "iife",
  platform: "browser",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
});

async function showChoice(
  page: Page,
  mode: string,
  ready = true,
  failed = false,
) {
  await page.route("**/api/card-images/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="140"><rect width="100" height="140" fill="#224466"/></svg>',
    }),
  );
  // Render the actual panel and shared tooltip with a side-safe native engine offer.
  await page.setContent(
    '<base href="http://netgrid.test"><main id="root" style="width:calc(100% - 32px);max-width:380px;margin:16px auto"></main>',
  );
  await page.addStyleTag({ content: stylesheet });
  const data = { view, card, presentations, messages: de, mode, ready, failed };
  const artifacts = (await client).outputFiles;
  const script = artifacts.find((file) => file.path.endsWith(".js"))!;
  const css = artifacts.find((file) => file.path.endsWith(".css"))!;
  await page.addStyleTag({ content: css.text });
  await page.addScriptTag({
    content:
      `globalThis.decisionFixture = ${JSON.stringify(data)};` + script.text,
  });
  await expect(page.getByTestId("generic-choice-panel")).toBeVisible();
}

for (const [mode, width] of [
  ["image", 375],
  ["enhanced", 375],
  ["simple", 320],
] as const) {
  test(`Spundwand-Entscheidung: Abstand, ${mode}-Tooltip und Kartenlink bei ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 800 });
    await showChoice(page, mode);
    const source = page.getByTestId("choice-source-card");
    const link = source.getByRole("button", { name: "Spundwand", exact: true });
    const prompt = page.locator(".genericChoicePrompt");
    await expect(source).not.toContainText("Ausgelöst durch");
    await expect(prompt).toContainText("+4 Stärke");
    const spacing = await page.evaluate(() => {
      const source = document
        .querySelector('[data-testid="choice-source-card"]')!
        .getBoundingClientRect();
      const prompt = document
        .querySelector(".genericChoicePrompt")!
        .getBoundingClientRect();
      const answer = document
        .querySelector('[data-testid="generic-choice-button"]')!
        .getBoundingClientRect();
      return {
        above: prompt.top - source.bottom,
        below: answer.top - prompt.bottom,
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    expect(spacing.above).toBeGreaterThanOrEqual(12);
    expect(spacing.below).toBeGreaterThanOrEqual(12);
    expect(spacing.overflow).toBe(false);
    await expect(page.getByTestId("generic-choice-button")).toHaveCount(2);
    if (mode === "simple")
      await page.screenshot({
        path: testInfo.outputPath("decision-source-layout.png"),
      });
    await link.hover();
    const tooltip = page.getByRole("tooltip");
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveClass(new RegExp(`mode-${mode}`));
    if (mode === "image")
      await expect(tooltip.locator("img")).toHaveAttribute(
        "src",
        /703.*variant=preview/,
      );
    else {
      await expect(tooltip).toContainText("Sheet Pile");
      await expect(tooltip).toContainText("strength");
    }
    await page.mouse.move(0, 0);
    await expect(tooltip).toHaveCount(0);
    await page.keyboard.press("Tab");
    await link.focus();
    await expect(tooltip).toBeVisible();
    await link.click();
    await expect(page.locator("body")).toHaveAttribute(
      "data-focused-card",
      "703",
    );
    await expect(page.locator("body")).not.toHaveAttribute(
      "data-choice-submitted",
    );
  });
}

for (const failed of [false, true]) {
  test(`Der Quelllink zeigt ${failed ? "fehlgeschlagene" : "laufende"} Kartendetails ausdrücklich`, async ({
    page,
  }) => {
    await showChoice(page, "enhanced", false, failed);
    const link = page.getByRole("button", { name: "Spundwand", exact: true });
    await link.hover();
    await expect(page.getByRole("tooltip")).toBeVisible();
    await expect(page.locator("body")).toHaveAttribute(
      "data-requested-card",
      "703",
    );
    await expect(page.getByRole(failed ? "alert" : "status")).toHaveText(
      failed
        ? de.Chronicle.entry.detailsLoadFailed
        : de.Chronicle.entry.detailsLoading,
    );
    await link.click();
    await expect(page.locator("body")).not.toHaveAttribute(
      "data-choice-submitted",
    );
  });
}
