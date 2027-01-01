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
const { card, presentations, view, serverViews, traces, traceCard, searchView, orderView, rdView, recallView, wuView, wuCard } =
  JSON.parse(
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
  import { bypassCodeFixture } from "./tests/cards/bypass-code/fixture.ts";
  const { state: board, source } = bypassCodeFixture({ duplicate: true });
  for (const id of ["inside-a", "inside-b"]) {
    board.runner.grip.push(id);
    board.cardInstances[id] = { ...board.cardInstances[source], instanceId: id, definitionId: 306 };
  }
  const serverView = getPlayerView(board, "runner");
  import { wu, beginWu, wuFixture } from "./tests/cards/wu/fixture.ts";
  import { applyChoice as resolveChoice } from "./packages/engine/src/test-fixtures/mechanic-smoke-fixtures.ts";
  const wuResponse = resolveChoice(beginWu(wuFixture({ copies: 1 })), "runner", "done");
  import { materialSampleFixture, reachSampleOffer, applyChoice } from "./packages/engine/src/test-fixtures/material-sample-fixture.ts";
  const search = applyChoice(reachSampleOffer(materialSampleFixture(), "archives"), "runner", "search");
  import { setupCritical, activateCritical } from "./tests/chrysalid-matrix/critical-path-maintenance/fixture.ts";
  import { toRunnerTurnFromCorpMain, putCorpIceOnServer, apply as act } from "./packages/engine/src/test-fixtures/mechanic-smoke-fixtures.ts";
  const start = toRunnerTurnFromCorpMain(setupCritical(6, "rd-choice").state);
  putCorpIceOnServer(start, "hq", 456);
  const approach = act(start, "runner", a => a.type === "start_run" && a.payload?.serverId === "hq");
  const rd = activateCritical(approach, "credits");
  import { makeStackRecallFixture, playSelectiveRecall } from "./tests/cards/negotiated-exchange/stack-recall-fixture.ts";
  const recall = makeStackRecallFixture();
  import { fixture as planner, apply, activation } from "./tests/maintenance-window/shift-planner/fixture.ts";
  const plan = planner();
  const order = apply(plan.state, activation(plan.state, plan.source));
  import { manhuntTraceChoice, chooseTraceAmount } from "./tests/fixtures/trace-choice.ts";
  const profiles = ["modern_open", "classic_blind", "classic_blind_corp_ties"];
  const traces = profiles.map(profile => {
    const state = manhuntTraceChoice(profile);
    return { profile, corp: buildMatchPlayerOffer(getPlayerView(state, "corp")), runner: buildMatchPlayerOffer(getPlayerView(chooseTraceAmount(state, 2), "runner")) };
  });
  process.stdout.write(JSON.stringify({ card: createRuntimeCardsById()[703],
    serverViews: [serverView, buildMatchPlayerOffer(serverView)],
    searchView: buildMatchPlayerOffer(getPlayerView(search, "runner")),
    rdView: buildMatchPlayerOffer(getPlayerView(rd, "corp")),
    recallView: buildMatchPlayerOffer(getPlayerView(playSelectiveRecall(recall.state, recall.source), "corp")),
    orderView: buildMatchPlayerOffer(getPlayerView(order, "corp")),
    wuView: buildMatchPlayerOffer(getPlayerView(wuResponse, "corp")),
    wuCard: createRuntimeCardsById()[wu],
    presentations: Object.fromEntries(listPublicCardViews().filter(card => [108, 306, 683, 703, 1002, 1196, 1256, 1294, wu].includes(card.cardDefinitionId)).map(card => [card.cardDefinitionId, card])),
    view: buildMatchPlayerOffer(getPlayerView(fixture().state, "corp")), traces,
    traceCard: createRuntimeCardsById()[108] }));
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
    import { FloatingActionPanelOverlay, useFloatingActionAnchor } from "./features/actions/FloatingActionPanelOverlay";
    import { actionMatchesContext, runWindowActions, splitLegalActions } from "./app/action-board-ui";
    import { enrichVisibleCard } from "./features/cards/card-view-model";
    import { PhoneBoardBar } from "./features/game-board/PhoneBoardBar";
    import { CatalogCardPresentationsProvider } from "./features/catalog/catalog-card-presentations";
    import { CardImagePreferenceContext, CardTooltipSettingsContext } from "./features/cards/card-display-settings";
    const d = globalThis.decisionFixture;
    // The classic dock keeps the full primary list. Only the floating panel
    // and phone layout leave run decisions to the run window.
    const run = d.floating || d.inspect ? runWindowActions(d.view, d.view.legalActions) : [];
    const groups = splitLegalActions(d.view.legalActions);
    const context = d.server ? { kind: "server", id: "r1", label: "Remote 1" } : null;
    const contextual = context ? groups.contextualActions.filter(a => actionMatchesContext(a, context)) : [];
    const primary = groups.primaryActions
      .filter(a => !run.some(r => r.actionId === a.actionId));
    const noop = () => {};
    const savedPosition = { kind: "custom", xPercent: 55, yPercent: 12 };
    const Panel = ({ children }) => {
      const anchor = useFloatingActionAnchor(savedPosition);
      return d.floating ? (
      <FloatingActionPanelOverlay {...anchor}
        onPosition={noop} onDock={noop}>
        {children}
      </FloatingActionPanelOverlay>
    ) : d.inspect ? children : <div className="actionDock">{children}</div>;
    };
    createRoot(document.getElementById("root")).render(
      <IntlProvider locale="de" messages={d.messages} timeZone="Europe/Berlin">
        <CatalogCardPresentationsProvider value={d.presentations}>
          <CardImagePreferenceContext.Provider value={{ cardImageSourcePreference: "netgrid", cardLanguage: "de", showSetBadges: true }}>
            <CardTooltipSettingsContext.Provider value={{ mode: d.mode, language: "en", hoverOpenDelayMs: 300 }}>
              {d.inspect && <>
                <div style={{height: "50vh", overflowY: "auto"}} data-testid="board">
                  <div style={{height: "160vh", paddingTop: 120}}>
                    <button onClick={() => document.body.dataset.otherAction = "click"}
                      onDoubleClick={() => document.body.dataset.otherAction = "double"}>Andere Aktion</button>
                  </div>
                </div>
                <PhoneBoardBar view={d.view} hand={<span>Eigene Hand</span>} decision={null}
                  handRequired={false} log={null} logOpen={false} onLog={noop} serverContext={null} repairActive={false} />
              </>}
              <Panel>
              <LegalActionsPanel view={d.view} primaryActions={primary} contextualActions={contextual}
                selectedContext={context} hasHiddenContextActions={false} actionCapacities={{ corp: 3, runner: 4 }}
                disabled={false} selectedDiscardOptionIds={[]} selectedFieldCardChoiceOptionIds={[]}
                cardPreview={{ cardDetailsById: d.ready ? { [d.card.catalogCardId]: d.card } : {}, displayMode: "placeholder",
                  cardDetailRequests: { failedDetailIds: new Set(d.failed ? [703] : []), requestCardDetail: id => { document.body.dataset.requestedCard = String(id); } },
                  onFocusCard: card => { document.body.dataset.focusedCard = String(card.definitionId); } }}
                onAction={action => { document.body.dataset.actionId = String(action.actionId); }} onChoiceOption={(action, choiceId, optionId) => { document.body.dataset.choiceSubmitted = "true"; document.body.dataset.submittedOption = String(optionId); }}
                onChoiceOptions={(action, choiceId, ids) => { document.body.dataset.selection = JSON.stringify([choiceId, ids]); }}
                onDiscardChoiceToggle={noop} onFieldCardChoiceClear={noop}
                enrichCard={card => enrichVisibleCard(card, {}, d.view)} connection="online" onClearContext={noop}
              />
              </Panel>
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
  fixture?: { view: unknown; card: unknown; inspect?: boolean; floating?: boolean; server?: boolean },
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
  const data = {
    view,
    card,
    presentations,
    messages: de,
    mode,
    ready,
    failed,
    ...fixture,
  };
  const artifacts = (await client).outputFiles;
  const script = artifacts.find((file) => file.path.endsWith(".js"))!;
  const css = artifacts.find((file) => file.path.endsWith(".css"))!;
  await page.addStyleTag({ content: css.text });
  await page.addScriptTag({
    content:
      `globalThis.decisionFixture = ${JSON.stringify(data)};` + script.text,
  });
  await expect(
    page.getByTestId(
      fixture?.server ? "legal-actions" : fixture?.inspect ? "card-choice-panel" : "generic-choice-panel",
    ),
  ).toBeVisible();
}

test("Fortaktionen zeigen Karten, Exemplare und ICE-Varianten vor dem Spielen", async ({ page }) => {
  await page.setViewportSize({ width: 340, height: 800 });
  for (const offer of serverViews) {
    await showChoice(page, "enhanced", true, false, { view: offer, card, server: true });
    const panel = page.locator(".selectedActionGroup");
    const events = panel.locator('[data-action-type="play_event"]');
    await expect(events).toHaveCount(4);
    for (const n of [1, 2]) {
      await expect(events.filter({ hasText: "Hilfe von innen #" + n })).toHaveCount(1);
      const variant = events.filter({ hasText: "ICE " + n });
      await expect(variant).toContainText("Umgehungscode");
      const label = (await variant.getAttribute("aria-label"))!;
      await expect(variant).toHaveAttribute("data-tooltip", label);
      await variant.hover();
      await expect(page.getByRole("tooltip")).toHaveText(label);
      await variant.click();
      const action = offer.legalActions.find((a: { payload?: { runRezLockTargetPosition?: number } }) =>
        a.payload?.runRezLockTargetPosition === n);
      await expect(page.locator("body")).toHaveAttribute("data-action-id", String(action.actionId));
    }
    await expect(panel.locator('[data-action-type="start_run"]')).toHaveText("Run auf Remote 1");
  }
});

test.describe("Fortaktionen auf Touchscreens", () => {
  test.use({ hasTouch: true, viewport: { width: 340, height: 800 } });
  test("lange Varianten sind vor dem Antippen vollständig lesbar", async ({ page }) => {
    await showChoice(page, "enhanced", true, false, { view: serverViews[1], card, server: true });
    const text = page.locator('.selectedActionGroup [data-action-type="play_event"] .actionButtonLabel');
    await expect(text).toHaveCount(4);
    expect(await text.evaluateAll(items => items.every(el =>
      el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1,
    ))).toBe(true);
    await expect(page.locator("body")).not.toHaveAttribute("data-action-id");
  });
});

for (const width of [375, 840, 1280]) {
  test(`Stack-Suche bleibt beim Blick aufs Spielfeld erhalten (${width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 840 ? 1280 : 812 });
    await showChoice(page, "simple", true, false, {
      view: searchView,
      card,
      inspect: true,
    });
    const filter = page.getByRole("button", {
      name: "Auswählbar",
      exact: true,
    });
    const rows = page.locator(".cardChoiceRows");
    await rows.locator(".cardChoiceOptionSlot").last().scrollIntoViewIfNeeded();
    expect(await rows.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await expect(rows.locator(".displayOnly .cardChoiceSelectButton").first()).toBeDisabled();
    await filter.click();
    const options = page.getByTestId("card-choice-option");
    await expect(options).toHaveCount(2);
    const cards = page.getByTestId("card-choice-card");
    await expect(cards.first().locator("img.cardImage")).toBeVisible();
    await cards.last().click();
    await expect(options.last()).toHaveAttribute("aria-pressed", "true");
    await options.first().click();
    await expect(options.last()).toHaveAttribute("aria-pressed", "false");
    const minimize = page.getByRole("button", { name: /Auswahl einklappen/ });
    await minimize.click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const resume = page.getByRole("button", {
      name: /Auswahl fortsetzen.*Stack durchsuchen/,
    });
    await expect(resume).toBeFocused();
    const other = page.getByRole("button", { name: "Andere Aktion" });
    await other.click();
    await other.dblclick();
    await other.press("Enter");
    await expect(page.locator("body")).not.toHaveAttribute("data-other-action");
    await page.mouse.wheel(0, 400);
    await expect
      .poll(() => page.getByTestId("board").evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0);
    await page.locator(".phoneBoardBar nav button").first().click();
    await expect(page.getByText("Eigene Hand")).toBeVisible();
    await expect(page.locator("body")).not.toHaveAttribute("data-selection");
    await resume.click();
    await expect(minimize).toBeFocused();
    await expect(filter).toHaveAttribute("aria-pressed", "true");
    await expect(options.first()).toHaveAttribute("aria-pressed", "true");
    await minimize.press("Enter");
    await resume.press("Escape");
    await page.getByTestId("card-choice-submit").click();
    const choice = searchView.pendingChoice;
    const first = choice.options.find(
      (o: { selectable?: boolean; card?: unknown }) =>
        o.card && o.selectable !== false,
    );
    await expect(page.locator("body")).toHaveAttribute(
      "data-selection",
      JSON.stringify([choice.choiceId, [first.id]]),
    );
  });
}

for (const [title, offered] of [
  ["F&E durchsuchen", rdView],
  ["Stack durchsuchen", recallView],
] as const) {
  test(`Korp-Suche im Kartenfenster – ${title}`, async ({ page }) => {
    await page.setViewportSize({ width: 840, height: 1100 });
    await showChoice(page, "simple", true, false, {
      view: offered,
      card,
      inspect: true,
    });
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    const choice = offered.pendingChoice;
    const slots = page.locator(".readableCards .cardChoiceOptionSlot");
    await expect(slots.locator("button.card")).toHaveCount(choice.options.length);
    const index = offered === recallView
      ? choice.options.findIndex((o: { value: number }) => o.value === 668)
      : choice.options.length - 1;
    const slot = slots.nth(index);
    if (offered === recallView)
      await expect(slot).toContainText("im Stack: 2, bekannt installiert: 2");
    else await expect(slot).toContainText("ins HQ nehmen");
    await slot.getByTestId("card-choice-card").click();
    await expect(slot.locator("button.card")).toHaveClass(/choiceSelected/);
    await page.getByTestId("card-choice-submit").click();
    await expect(page.locator("body")).toHaveAttribute(
      "data-selection",
      JSON.stringify([choice.choiceId, [choice.options[index].id]]),
    );
  });
}

test("F&E-Reihenfolge bleibt beim Einklappen und Weiterwählen erhalten", async ({
  page,
}) => {
  await showChoice(page, "simple", true, false, {
    view: orderView,
    card,
    inspect: true,
  });
  const options = page.getByTestId("card-choice-option");
  await expect(options).toHaveCount(3);
  await options.nth(1).click();
  await options.nth(0).click();
  await page.getByRole("button", { name: /Auswahl einklappen/ }).click();
  await page.getByRole("button", { name: /Auswahl fortsetzen/ }).click();
  await options.nth(2).click();
  await page.getByTestId("card-choice-submit").click();
  const choice = orderView.pendingChoice;
  const ids = [1, 0, 2].map((index) => choice.options[index].id);
  await expect(page.locator("body")).toHaveAttribute(
    "data-selection",
    JSON.stringify([choice.choiceId, ids]),
  );
});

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
    const link = source.getByRole("button").filter({ hasText: /^Spundwand$/ });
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

test("Wu im verschobenen Aktionspanel zeigt die ganze Karte über den Fensterrand hinaus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await showChoice(page, "image", true, false, {
    view: wuView,
    card: wuCard,
    floating: true,
  });
  const panel = page.getByTestId("floating-legal-actions");
  const link = panel.getByRole("button", { name: "Wu, Redaktionsreporter" });
  await link.hover();
  const tooltip = page.getByRole("tooltip");
  const image = tooltip.locator("img");
  await expect(image).toHaveAttribute("src", /1275.*variant=preview/);
  await expect(image).toBeInViewport({ ratio: 0.99 });
  await expect(tooltip).toBeInViewport({ ratio: 0.99 });
  await image.hover();
  await expect(tooltip).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(tooltip).toBeHidden();
  await link.click();
  await expect(page.locator("body")).toHaveAttribute("data-focused-card", "1275");
  await expect(page.locator("body")).not.toHaveAttribute("data-choice-submitted");
});

for (const failed of [false, true]) {
  test(`Der Quelllink zeigt ${failed ? "fehlgeschlagene" : "laufende"} Kartendetails ausdrücklich`, async ({
    page,
  }) => {
    await showChoice(page, "enhanced", false, failed);
    const link = page.getByTestId("choice-source-card")
      .getByRole("button").filter({ hasText: /^Spundwand$/ });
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

for (const profile of [
  "modern_open",
  "classic_blind",
  "classic_blind_corp_ties",
] as const) {
  test(`Menschenjagd: Quelle, Trace 6, Modell und drei Zahlen pro Zeile für ${profile}`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 375, height: 900 });
    const fixture = traces.find(
      (trace: { profile: string }) => trace.profile === profile,
    )!;
    await showChoice(page, "simple", true, false, {
      view: fixture.corp,
      card: traceCard,
    });
    const source = page.getByTestId("choice-source-card")
      .getByRole("button").filter({ hasText: /^Menschenjagd$/ });
    await expect(source).toBeVisible();
    const context = page.getByTestId("trace-choice-context");
    await expect(context).toContainText(
      de.Actions.traceContext.profile[profile],
    );
    await expect(context).toContainText(
      profile === "modern_open" ? "Grundstärke: 6" : "Gebotslimit: 6",
    );
    await expect(context).toContainText(de.Actions.traceContext.help[profile]);
    const buttons = page.getByTestId("generic-choice-button");
    await expect(buttons).toHaveCount(profile === "modern_open" ? 18 : 7);
    const rects = await buttons.evaluateAll((elements) =>
      elements.map((element) => {
        const r = element.getBoundingClientRect();
        return { x: r.x, y: r.y, h: r.height, w: r.width };
      }),
    );
    expect(rects[0]!.y).toBe(rects[1]!.y);
    expect(rects[1]!.y).toBe(rects[2]!.y);
    expect(rects[3]!.y).toBeGreaterThan(rects[2]!.y);
    expect(rects.every((r) => r.h >= 40)).toBe(true);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (profile === "modern_open")
      await page.screenshot({
        path: testInfo.outputPath("manhunt-trace-context.png"),
      });
    await source.hover();
    await expect(page.getByRole("tooltip")).toContainText("Manhunt");
    await page.mouse.move(0, 0);
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    await buttons.first().click();
    await expect(page.locator("body")).toHaveAttribute(
      "data-submitted-option",
      String(fixture.corp.pendingChoice.options[0].id),
    );
    await buttons.last().click();
    await expect(page.locator("body")).toHaveAttribute(
      "data-submitted-option",
      String(fixture.corp.pendingChoice.options.at(-1).id),
    );
    await expect(page.locator("body")).toHaveAttribute(
      "data-choice-submitted",
      "true",
    );
  });

  test(`Runner-Trace zeigt im Modell ${profile} nur sichtbare Gebotsinformationen`, async ({
    page,
  }) => {
    const fixture = traces.find(
      (trace: { profile: string }) => trace.profile === profile,
    )!;
    await showChoice(page, "simple", true, false, {
      view: fixture.runner,
      card: traceCard,
    });
    await expect(
      page.getByTestId("choice-source-card")
        .getByRole("button").filter({ hasText: /^Menschenjagd$/ }),
    ).toBeVisible();
    await expect(page.getByTestId("trace-corp-strength")).toHaveCount(
      profile === "modern_open" ? 1 : 0,
    );
  });
}
