import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };

const messages = { de, en, fr };
const labels = {
  de: {
    run: "Run starten",
    back: "Zurück",
    gain: "Erhalte",
    overload: "Quelle überlasten",
    servers: ["HQ", "R&D", "Archive", "Remote 1", "Remote 2"],
  },
  en: {
    run: "Start a run",
    back: "Back",
    gain: "Gain",
    overload: "Overload source",
    servers: ["HQ", "R&D", "Archives", "Remote 1", "Remote 2"],
  },
  fr: {
    run: "Lancer un piratage",
    back: "Retour",
    gain: "Gagner",
    overload: "Surcharger la source",
    servers: [
      "HQ",
      "R&D",
      "Archives",
      "Serveur distant 1",
      "Serveur distant 2",
    ],
  },
};
const repository = fileURLToPath(new URL("../../", import.meta.url));
const stylesheetUrl = new URL(
  "../../apps/web/app/globals.css",
  import.meta.url,
);
const stylesheet = readFileSync(stylesheetUrl, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, path: string) => readFileSync(new URL(path, stylesheetUrl), "utf8"),
);
const { source, views, presentations } = JSON.parse(
  execFileSync(
    process.execPath,
    [
      "--import",
      "tsx",
      "--input-type=module",
      "-e",
      `
    import { frontMoneyMenuFixture } from "./tests/fixtures/front-money-menu.ts";
    import { apply, sourceActions } from "./tests/maintenance-window/front-money/fixture.ts";
    import { getPlayerView, buildMatchPlayerOffer } from "./packages/engine/src/index.ts";
    import { listPublicCardViews } from "./packages/cards/src/server/index.ts";
    const { state, source } = frontMoneyMenuFixture();
    const next = apply(state, sourceActions(state, source).find(a => !a.payload?.runActionKind));
    const native = getPlayerView(state, "runner"), nextNative = getPlayerView(next, "runner");
    process.stdout.write(JSON.stringify({ source,
      views: { native: { view: native, nextView: nextNative }, numbered: { view: buildMatchPlayerOffer(native), nextView: buildMatchPlayerOffer(nextNative) } },
      presentations: Object.fromEntries(listPublicCardViews().filter(c => c.cardDefinitionId === 651).map(c => [c.cardDefinitionId, c])) }));
  `,
    ],
    { cwd: repository, encoding: "utf8", windowsHide: true },
  ),
);

// Standalone rendering of the actual popover and CSS; no application server or shared database.
const client = build({
  absWorkingDir: repository,
  stdin: {
    loader: "tsx",
    resolveDir: fileURLToPath(new URL("../../apps/web/", import.meta.url)),
    contents: `
    import { useRef, useState } from "react";
    import { createRoot } from "react-dom/client";
    import { IntlProvider } from "use-intl/react";
    import { CardActionsPopover } from "./features/cards/CardActionsPopover";
    import { CatalogCardPresentationsProvider } from "./features/catalog/catalog-card-presentations";
    import { boardCardActionLabel } from "./app/action-board-ui";
    const d = globalThis.runMenuFixture;
    globalThis.runMenuSubmissions = [];
    function App() {
      const anchor = useRef(null);
      const [view, setView] = useState(d.view);
      const [disabled, setDisabled] = useState(false);
      globalThis.nextRunMenuOffer = () => setView(d.nextView);
      globalThis.disableRunMenu = () => setDisabled(true);
      return <IntlProvider locale={d.locale} messages={d.messages} timeZone="Europe/Berlin">
        <CatalogCardPresentationsProvider value={d.presentations}>
          <button ref={anchor} style={{ position: "absolute", top: 500, left: "calc(50% - 100px)", width: 200, height: 280 }}>Vorschuss</button>
          <CardActionsPopover actions={view.legalActions.filter(a => a.source === d.source)} anchorRef={anchor} disabled={disabled}
            actionLabelForAction={action => boardCardActionLabel(view, action, d.presentations, d.locale)}
            onAction={action => { globalThis.runMenuSubmissions.push(action); document.body.dataset.actionReferenceIntact = String(view.legalActions.includes(action)); }} />
        </CatalogCardPresentationsProvider>
      </IntlProvider>;
    }
    createRoot(document.getElementById("root")).render(<App />);
  `,
  },
  outdir: "tmp/prepaid-run-browser",
  bundle: true,
  write: false,
  format: "iife",
  platform: "browser",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
});

async function showMenu(
  page: Page,
  locale: keyof typeof labels = "de",
  mode: keyof typeof views = "numbered",
  width = 375,
) {
  await page.setViewportSize({ width, height: 900 });
  await page.setContent(
    '<base href="http://netgrid.test"><main id="root"></main>',
  );
  await page.addStyleTag({ content: stylesheet });
  const artifacts = (await client).outputFiles;
  await page.addStyleTag({
    content: artifacts.find((file) => file.path.endsWith(".css"))!.text,
  });
  await page.addScriptTag({
    content:
      `globalThis.runMenuFixture = ${JSON.stringify({ ...views[mode], source, presentations, locale, messages: messages[locale] })};` +
      artifacts.find((file) => file.path.endsWith(".js"))!.text,
  });
  await expect(page.getByTestId("card-action-run-menu")).toBeVisible();
}
async function submissions(page: Page) {
  return page.evaluate(() => (globalThis as any).runMenuSubmissions);
}

for (const locale of ["de", "en", "fr"] as const)
  for (const mode of ["native", "numbered"] as const) {
    test(`Vorschuss: two menu stages and original ${mode} actions in ${locale}`, async ({
      page,
    }, testInfo) => {
      await showMenu(page, locale, mode);
      const branch = page.getByTestId("card-action-run-menu");
      await expect(branch).toHaveText(labels[locale].run);
      await expect(branch.getByTestId("cost-chips")).toHaveCount(0);
      await expect(
        branch.locator(
          ".costActionIcon,.costChip.maintenance,.actionTargetServerIcon",
        ),
      ).toHaveCount(0);
      await expect(page.getByTestId("card-action-button")).toHaveCount(1);
      await branch.click();
      expect(await submissions(page)).toEqual([]);
      const targets = page.getByTestId("card-action-button");
      await expect(targets.locator(".actionButtonLabel")).toHaveText(
        labels[locale].servers,
      );
      await expect(page.getByTestId("card-action-run-effect")).toContainText(
        labels[locale].gain,
      );
      await expect(page.getByTestId("card-action-run-effect")).toContainText(
        "4",
      );
      await expect(
        targets.first().locator(".costChip.maintenance"),
      ).toBeVisible();
      await expect(targets.first().locator(".costActionIcon")).toBeVisible();
      await expect(
        targets.first().locator(".actionTargetServerIcon"),
      ).toBeVisible();
      await targets.first().hover();
      await expect(page.getByRole("tooltip")).toContainText(
        labels[locale].overload,
      );
      await page.mouse.move(0, 0);
      await page.getByTestId("card-action-menu-back").click();
      expect(await submissions(page)).toEqual([]);
      await expect(branch).toBeFocused();
      const actions = views[mode].view.legalActions.filter(
        (a: any) =>
          a.source === source && a.payload?.runActionKind === "make_run",
      );
      for (let index = 0; index < actions.length; index++) {
        await branch.click();
        if (locale === "de" && mode === "numbered" && index === 0) {
          await expect(targets.last()).toBeVisible();
          await page.screenshot({
            animations: "disabled",
            path: testInfo.outputPath("front-money-targets.png"),
          });
          const box = await page.getByRole("menu").boundingBox();
          expect(box!.x).toBeGreaterThanOrEqual(8);
          expect(box!.x + box!.width).toBeLessThanOrEqual(375 - 8);
        }
        await targets.nth(index).click();
        expect((await submissions(page)).at(-1)).toEqual(actions[index]);
        await expect(page.locator("body")).toHaveAttribute(
          "data-action-reference-intact",
          "true",
        );
        await page.getByTestId("card-action-menu-back").click();
      }
      await page.getByTestId("card-action-button").click();
      expect((await submissions(page)).at(-1)).toEqual(
        views[mode].view.legalActions.find(
          (a: any) => a.source === source && !a.payload?.runActionKind,
        ),
      );
    });
  }

test("Run navigation supports keyboard and dismisses no action", async ({
  page,
}) => {
  await showMenu(page);
  const branch = page.getByTestId("card-action-run-menu");
  await branch.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("card-action-button").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(branch).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("card-action-menu-back")).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(branch).toBeFocused();
  expect(await submissions(page)).toEqual([]);
});

test("New state discards the old run submenu", async ({ page }) => {
  await showMenu(page);
  await page.getByTestId("card-action-run-menu").click();
  await expect(page.getByTestId("card-action-menu-back")).toBeVisible();
  await page.evaluate(() => (globalThis as any).nextRunMenuOffer());
  await expect(page.getByTestId("card-action-run-menu")).toBeVisible();
  await expect(page.getByTestId("card-action-run-effect")).toHaveCount(0);
  expect(await submissions(page)).toEqual([]);
});

test("Compact run navigation and disabled targets work at 320px", async ({
  page,
}) => {
  await showMenu(page, "de", "numbered", 320);
  await page.getByTestId("card-action-run-menu").click();
  await expect(page.getByTestId("card-action-button").last()).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.evaluate(() => (globalThis as any).disableRunMenu());
  for (const target of await page.getByTestId("card-action-button").all())
    await expect(target).toBeDisabled();
  await page.getByTestId("card-action-menu-back").click();
  await expect(page.getByTestId("card-action-run-menu")).toBeDisabled();
  expect(await submissions(page)).toEqual([]);
});
