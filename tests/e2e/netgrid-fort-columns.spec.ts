import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";

const web = new URL("../../apps/web/", import.meta.url);
const css = new URL("app/globals.css", web);
const stylesheet = readFileSync(css, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, src: string) => readFileSync(new URL(src, css), "utf8"),
);

test("Rig resizes across rows and stays in place during program selection", async ({
  page,
}) => {
  const result = await build({
    stdin: {
      resolveDir: fileURLToPath(web),
      loader: "tsx",
      contents: `
        import { createRoot } from "react-dom/client";
        import { IntlProvider } from "use-intl/react";
        import de from "./messages/de.json";
        import { RunnerRigStrip } from "./features/game-board/RunnerBoardStrips";
        import { CardScaleSettingsContext } from "./features/cards/card-display-settings";
        import { CatalogCardPresentationsProvider } from "./features/catalog/catalog-card-presentations";
        import { useState } from "react";
        const rig = Array.from({length:6}, (_, i) => ({
          instanceId: "program-" + i, definitionId: 597, title: "Simple Fracter",
          type: "program", known: true, rezzed: true,
        }));
        const noop = () => {};
        function Fixture() {
          const [choose, setChoose] = useState(false);
          return <IntlProvider locale="de" messages={de} timeZone="UTC">
            <CatalogCardPresentationsProvider value={{}}>
              <CardScaleSettingsContext.Provider value={{rigPercent:120, minimums:{rigPercent:70}}}>
                <button onClick={() => setChoose(!choose)}>Choose program</button>
                <section className="boardPanel"><div className="fortColumns"/>
                  <div className="opponentRunnerBoardStrip">
                    <RunnerRigStrip view={{side:"corp", opponent:{rig,scoreArea:[]}, own:{gripOrHq:[],heapOrArchives:[],scoreArea:[]}, servers:[],legalActions:[]}}
                      cardDetailsById={{}} displayMode="text-card" contextualActions={[]}
                      fieldChoiceCardProps={() => choose ? { choiceShortcut: {
                        label:"Select", selectedLabel:"Selected", selected:false, disabled:false, onToggle:noop,
                      }} : {}}
                      actionDisabled onFocus={noop} onActionContext={noop} onAction={noop} />
                  </div>
                </section>
              </CardScaleSettingsContext.Provider>
            </CatalogCardPresentationsProvider>
          </IntlProvider>;
        }
        createRoot(document.querySelector("#root")).render(<Fixture />);
      `,
    },
    bundle: true,
    outfile: "rig.js",
    write: false,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "silent",
  });
  await page.setContent('<div id="root"></div>');
  await page.addStyleTag({ content: stylesheet });
  for (const file of result.outputFiles) {
    if (file.path.endsWith(".css"))
      await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
  const cards = page.locator(".rigGroupCards .cardSlot");
  await expect(cards).toHaveCount(6);
  const rig = page.getByTestId("runner-rig");
  await expect(rig).not.toHaveAttribute("title");
  await expect(rig).toHaveAttribute("aria-label", /6/);
  const layout = () =>
    cards.evaluateAll((elements) => ({
      width: Math.round(elements[0]!.getBoundingClientRect().width),
      rows: new Set(elements.map((el) => el.getBoundingClientRect().top)).size,
    }));
  for (const [width, rows] of [
    [1200, 1],
    [680, 1],
    [550, 2],
    [1200, 1],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(layout)
      .toEqual({ rows, width: width === 680 ? 86 : 130 });
  }
  await page.addStyleTag({
    content: "body { padding-top: 750px; padding-bottom: 200px; }",
  });
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  const before = await cards.first().boundingBox();
  for (const count of [6, 0]) {
    await page.getByText("Choose program").dispatchEvent("click");
    await expect(rig.getByTestId("field-card-choice-shortcut")).toHaveCount(
      count,
    );
    expect(await cards.first().boundingBox()).toEqual(before);
  }
});

async function renderFortColumns(page: Page, minimum = 70) {
  const result = await build({
    stdin: {
      resolveDir: fileURLToPath(web),
      loader: "tsx",
      contents: `
        import { createRoot } from "react-dom/client";
        import { useRef, useState } from "react";
        import { IntlProvider } from "use-intl/react";
        import de from "./messages/de.json";
        import en from "./messages/en.json";
        import fr from "./messages/fr.json";
        import { PhoneBoardBar } from "./features/game-board/PhoneBoardBar";
        import { RunTimelineOverlay } from "./features/game-board/RunTimelineOverlay";
        import { ActiveServerGrid } from "./features/game-board/ActiveServerGrid";
        import { CardScaleSettingsContext } from "./features/cards/card-display-settings";
        import {
          BoardLayoutContext,
          BoardLayoutSettings,
          usePhoneBoard,
        } from "./features/game-board/BoardLayout";
        import { CatalogCardPresentationsProvider } from "./features/catalog/catalog-card-presentations";
        const noop = () => {};
        function Fixture() {
          const [side, setSide] = useState("runner");
          const [iceOverlap, setIceOverlap] = useState("auto");
          const runFortRef = useRef(null);
          const [floating, setFloating] = useState(false);
          const [atHq, setAtHq] = useState(false);
          const [selectedCard, setSelectedCard] = useState(null);
          const [iceIndex, setIceIndex] = useState(1);
          const phone = usePhoneBoard();
          const [locale, setLocale] = useState("de");
          const [choice, request] = useState(null);
          const [selected, select] = useState(false);
          const [log, setLog] = useState(false);
          const [submitted, setSubmitted] = useState(0);
          const [planning, setPlanning] = useState(false);
          const [overlay, setOverlay] = useState("");
          const [advancementCounters, setAdvancementCounters] = useState(3);
          const [adaptive, setAdaptive] = useState(false);
          const [runResult, setRunResult] = useState("");
          const offer = (id, serverId, bonus = false) => ({
            actionId: id, side: "runner", type: "start_run", source: "basic_action",
            label: "Run auf " + serverId, costs: bonus ? [] : [{clicks: 1}],
            targetRequirements: [], payload: {serverId, bonusRunNoClick: bonus}
          });
          const card = (id, known = true, type = "upgrade") =>
            known
              ? {
                  instanceId: id,
                  owner: "corp",
                  type,
                  title: id,
                  known: true,
                  rezzed: true,
                }
              : { instanceId: id, owner: "corp", known: false };
          const servers = [
            "hq",
            "rd",
            "archives",
            "r1",
            "r2",
            "r3",
            "r4",
            "r5",
            "r6",
          ].map((id) => ({
            id,
            label: id,
            root:
              id === "hq"
                ? [card("A"), card("B"), card("C")]
                : id === "r5"
                  ? Array.from({ length: 6 }, (_, i) =>
                      i === 4 ? {
                        ...card("Agenda im Root", side === "corp", "agenda"),
                        rezzed: false,
                        advancementCounters: 3,
                      } : card("U" + i))
                  : id === "r1"
                    ? [
                        card("a", false),
                        card("b", false),
                        card("Stellwerk"),
                        card("Lastregler"),
                      ]
                    : id === "archives"
                      ? [card("Ablagekarte")]
                      : [],
            archivesInstalledRoot:
              id === "archives" ? [card("Sicherheitszone")] : undefined,
            ice: Array.from({ length: id === "r5" ? 7 : id === "rd" ? 3 : 1 }, (_, i) =>
              card(id + "-" + i, i !== 0, "ice"),
            ),
          }));
          if (planning && side === "corp") {
            const remote = servers.find(server => server.id === "r1");
            remote.root = [{ ...card("Projekt", true, "agenda"), rezzed: false, advancementCounters }];
            remote.ice = [card("Innen", true, "ice"), card("Außen", true, "ice")];
          }
          if (overlay === "Status") {
            servers.find(server => server.id === "rd").statuses = [{
              id:"reduction", kind:"ice_strength_reduction_for_turn", scope:"target_server",
              targetServerId:"rd", amount:1, sourceTitle:"Test", sourceSide:"runner",
            }];
          }
          if (overlay === "Fort") servers.push({ id:"r7", label:"r7", root:[], ice:[] });
          const view = {
            side,
            servers,
            pendingChoice: choice
              ? { side, choiceId: choice, minSelections: 1 }
              : undefined,
            own: {
              gripOrHq: Array(12).fill({}),
              heapOrArchives: [{}],
              stackOrRdCount: 32,
              maxHandSize: 5,
            },
            opponent: { handCount: 5, maxHandSize: 5, deckCount: 32, discardCount: 1 },
            run: planning ? undefined : atHq ? {
              phase: "access",
              attackedServerId: "hq",
              position: { kind: "server", serverId: "hq" },
            } : {
              phase: "encounter_ice",
              attackedServerId: "rd",
              position: { kind: "ice", serverId: "rd", iceIndex },
            },
            legalActions: planning ? [
              offer("direct", "hq"), offer("free", "rd", true), offer("standard", "r1"),
              {...offer("wilson", "r1"), source: "wilson"},
            ] : [],
          };
          const timeline = (
            <RunTimelineOverlay
              inline={phone}
              view={view}
              legalActions={[]}
              runActions={[]}
              cardDetailsById={{}}
              onAction={noop}
              onChoiceOption={noop}
              onCorpRunAutoPassEnabled={noop}
            />
          );
          return (
            <IntlProvider
              locale={locale}
              messages={{ de, en, fr }[locale]}
              timeZone="UTC"
            >
              <CatalogCardPresentationsProvider value={{722: {displayTitle: "Linie Neun", title: "Line Nine"}}}>
                <CardScaleSettingsContext.Provider value={{
                  archivePercent: adaptive ? 120 : 100,
                  boardPercent: adaptive ? 120 : 100,
                  minimums: adaptive ? { archivePercent: ${minimum}, boardPercent: ${minimum} } : {},
                }}>
                <BoardLayoutContext.Provider
                  value={{ phone, columns: true, preferColumns: true, handInfo: false, runFortRef, iceOverlap, setIceOverlap }}
                >
                  <div className={phone ? "phoneBoard" : ""} style={{ padding: 8 }}>
                    <button onClick={() => request("stack")}>Stack choice</button>
                    <button onClick={() => request("hand")}>Hand choice</button>
                    <button onClick={() => setLocale("fr")}>FR</button>
                    <button onClick={() => setLocale("en")}>EN</button>
                    <output data-testid="submitted">{submitted}</output>
                    {["Choice", "Eye", "Status", "Fort"].map(name =>
                      <button key={name} onClick={() => setOverlay(overlay === name ? "" : name)}>{name}</button>
                    )}
                    <button onClick={() => setPlanning(!planning)}>Plan</button>
                    <button onClick={() => setAdaptive(!adaptive)}>Fit</button>
                    <output data-testid="run-result">{runResult}</output>
                    <button onClick={() => setSide("corp")}>Corp</button>
                    <button onClick={() => setFloating(!floating)}>Window</button>
                    <button onClick={() => setAtHq(!atHq)}>Change target</button>
                    <button onClick={() => setIceIndex(1 - iceIndex)}>Next ICE</button>
                    {!phone && floating && timeline}
                    <ActiveServerGrid
                      view={view}
                      actionDisabled={false}
                      activeHighlight={null}
                      selectedActionContext={selectedCard}
                      selectedDiscardOptionIdSet={new Set()}
                      zoneCardsStyle={{}}
                      boardLaneStyle={{ "--lane-card-scale": 1 }}
                      handCardsStyle={{}}
                      desktopHandEnabled
                      cardDisplayMode="text-card"
                      boardZoneCollapsedFor={() => false}
                      toggleBoardZoneCollapsed={noop}
                      cardActionsFor={card => card.known && card.type === "agenda" ?
                        [1,2].map(amount => ({
                          type:"advance_card", side:"corp", source:card.instanceId, actionId:amount,
                          costs:[{clicks:1, credits:amount}],
                          payload:{
                            normalAdvanceRewardSourceCount:1,
                            normalAdvanceCounterAmount:amount,
                            normalAdvanceSelectedSourceIds:amount===2?"U5":"",
                            normalAdvanceSelectedSourceDefinitionIds:amount===2?"722":"",
                            normalAdvanceSelectedSourcePositions:amount===2?"6":"",
                          }
                        })) : []}
                      enrichCard={(card) => card}
                      discardOptionForCard={() => null}
                      toggleDiscardOption={noop}
                      fieldChoiceCardProps={(card) =>
                        overlay === "Choice" && card.instanceId === "Projekt"
                          ? { choiceShortcut: {
                              label:"Select", selectedLabel:"Selected", selected:false, disabled:false, onToggle:noop,
                            }}
                          : choice === "stack" && card.instanceId === "Stellwerk"
                          ? { onSelect: () => request(null) }
                          : {}
                      }
                      onAction={a => {
                        if (a.type === "advance_card") {
                          setSelectedCard(null);
                          setAdvancementCounters(count => count + a.payload.normalAdvanceCounterAmount);
                        } else setRunResult(a.actionId);
                      }}
                      onFocus={noop}
                      onActionContextSelect={card => setSelectedCard(selectedCard ? null : {kind:"card",id:card.instanceId})}
                      activeRunTargetIds={view.run ? [view.run.attackedServerId] : []}
                      activeRunIceId={view.run?.position.kind === "ice" ? "rd-" + iceIndex : null}
                      viewedApproachIceId={overlay === "Eye" ? "r6-0" : "rd-1"}
                      viewedInstalledExposeCardId={null}
                      exposedCardHighlightIds={new Set()}
                      showRunActions
                      scoreAreaCardsBySide={() => []}
                      onSelectActionContext={context => setRunResult("select-" + context.id)}
                    />
                    {phone ? (
                      <PhoneBoardBar
                        view={view}
                        handRequired={choice === "hand"}
                        serverContext={null}
                        repairActive={false}
                        onLog={setLog}
                        logOpen={log}
                        log="Game log"
                        hand={
                          <div className="phoneHandCards">
                            {view.own.gripOrHq.map((_, i) => (
                              <button
                                key={i}
                                style={{ width: 95 }}
                                onClick={() => select(true)}
                              >
                                Card {i + 1}
                              </button>
                            ))}
                          </div>
                        }
                        decision={
                          choice === "hand" ? (
                            <button
                              disabled={!selected}
                              onClick={() => {
                                request(null);
                                setSubmitted((n) => n + 1);
                              }}
                            >
                              Confirm
                            </button>
                          ) : timeline
                        }
                      />
                    ) : null}
                  </div>
                  <details><summary>Layout</summary><BoardLayoutSettings /></details>
                </BoardLayoutContext.Provider>
                </CardScaleSettingsContext.Provider>
              </CatalogCardPresentationsProvider>
            </IntlProvider>
          );
        }
        createRoot(document.querySelector("#root")).render(<Fixture />);
      `,
    },
    bundle: true,
    outfile: "fixture.js",
    write: false,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "silent",
  });
  await page.setViewportSize({ width: 1100, height: 740 });
  await page.route("https://netgrid.test/", (route) =>
    route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' }),
  );
  await page.goto("https://netgrid.test/");
  await page.addStyleTag({ content: stylesheet });
  for (const file of result.outputFiles) {
    if (file.path.endsWith(".css"))
      await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
}

async function renderScrolledCorpBoard(page: Page) {
  await renderFortColumns(page);
  await page.setViewportSize({ width: 1920, height: 880 });
  // Leave the usual space below the board for the fixed hand.
  await page.addStyleTag({ content: "body { padding-bottom: 240px; }" });
  for (const name of ["Plan", "Corp", "Fit"])
    await page.getByRole("button", { name, exact: true }).click();
  const fort = page.locator('article[data-server-id="r1"]');
  const marker = fort.getByTestId("card-action-marker");
  await expect(marker).toBeVisible();
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  const outerIce = fort.locator(".iceCardSlot").nth(1);
  await expect(outerIce).toBeInViewport();
  expect((await outerIce.boundingBox())!.y).toBeLessThan(0);
  return { fort, marker };
}

test("Board overlays keep the playmat in place while new forts still resize it", async ({
  page,
}) => {
  const { fort } = await renderScrolledCorpBoard(page);
  const position = () =>
    fort.evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height, scrollY: window.scrollY };
    });
  const scroller = page.locator(".fortScroller");
  const before = await position();
  expect(before.scrollY).toBeGreaterThan(0);
  // Trigger state changes without scrolling the fixture controls into view.
  const toggle = (name: string) =>
    page.getByRole("button", { name, exact: true }).dispatchEvent("click");
  const indicators = {
    Choice: fort.getByTestId("field-card-choice-shortcut"),
    Eye: page.locator('article[data-server-id="r6"] .cardViewMarker'),
    Status: page.getByTestId("server-status-chip"),
  };
  const checkOverlays = async (overflow: boolean) => {
    const start = await position();
    for (const [name, indicator] of Object.entries(indicators)) {
      for (const count of [1, 0]) {
        await toggle(name);
        await expect(indicator).toHaveCount(count);
        await expect(page.locator(".fortNav")).toHaveCount(overflow ? 1 : 0);
        expect(
          await scroller.evaluate((el) => el.scrollWidth > el.clientWidth),
        ).toBe(overflow);
        expect(await position(), name + " " + count).toEqual(start);
      }
    }
  };
  await checkOverlays(false);
  await toggle("Fort");
  await expect
    .poll(async () => (await position()).width)
    .toBeLessThan(before.width);
  await toggle("Fort");
  await expect.poll(async () => (await position()).width).toBe(before.width);

  await page.setViewportSize({ width: 1100, height: 620 });
  await expect(page.locator(".fortNav")).toBeVisible();
  await scroller.evaluate((el) => {
    el.scrollLeft = el.scrollWidth;
  });
  expect(await scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await checkOverlays(true);
});

test("Corp agenda menu and advancement keep the playmat at the scroll limit", async ({
  page,
}) => {
  const { fort, marker } = await renderScrolledCorpBoard(page);
  const position = () =>
    marker.evaluate((button) => {
      const { x, y, width, height } = button.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2, scrollY: window.scrollY };
    });
  const before = await position();
  // Use pointer coordinates throughout so Playwright cannot scroll to a target.
  await page.mouse.click(before.x, before.y);
  await expect(marker).toHaveAttribute("aria-expanded", "true");
  expect(await position()).toEqual(before);
  const menu = fort.getByRole("menu");
  await expect(menu).toBeInViewport();
  const action = (await menu.getByRole("menuitem").last().boundingBox())!;
  await page.mouse.move(
    action.x + action.width / 2,
    action.y + action.height / 2,
  );
  await expect(menu.getByRole("tooltip")).toBeVisible();
  expect(await position()).toEqual(before);
  await page.mouse.click(before.x, before.y);
  await expect(menu).toHaveCount(0);
  expect(await position()).toEqual(before);

  const gems = fort.locator(".advancementGem");
  await expect(gems).toHaveCount(3);
  await page.mouse.click(before.x, before.y);
  const advance = (await menu
    .getByRole("menuitem", { name: /\+1 Entwicklungsmarker/ })
    .boundingBox())!;
  await page.mouse.click(
    advance.x + advance.width / 2,
    advance.y + advance.height / 2,
  );
  await expect(gems).toHaveCount(4);
  await expect(menu).toHaveCount(0);
  expect(await position()).toEqual(before);
});

test("Small forts fit together and keep usable run controls", async ({
  page,
}) => {
  await renderFortColumns(page, 25);
  const scroller = page.locator(".fortScroller");
  const chooser = page.locator(".fortNav select");
  await expect(chooser).toBeVisible();
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  const run = scroller.locator(
    '[data-server-id="hq"][data-testid="server-run-action"]',
  );
  await page.getByRole("button", { name: "Fit", exact: true }).click();
  await page.setViewportSize({ width: 1080, height: 740 });
  await expect(chooser).toHaveCount(0);
  const forts = scroller.locator("article.server");
  await expect(forts).toHaveCount(9);
  for (const id of ["rd", "archives"]) {
    const ice = scroller
      .locator('[data-server-id="' + id + '"] .iceCardSlot')
      .first();
    await expect
      .poll(async () => (await ice.boundingBox())!.width)
      .toBeCloseTo(151 * 0.25, 0);
  }
  const { width, height } = (await run.boundingBox())!;
  expect(height).toBeGreaterThanOrEqual(43);
  expect(width).toBeGreaterThanOrEqual(60);
  const overflowing = await forts.evaluateAll((items) =>
    items.flatMap((fort) => {
      const bounds = fort.getBoundingClientRect();
      return [...fort.querySelectorAll(".serverLead button, .fortExpand")]
        .filter((button) => {
          const rect = button.getBoundingClientRect();
          if (rect.left < bounds.left || rect.right > bounds.right) return true;
          // Only measure the label. Tooltips extend beyond their buttons.
          const label = document.createRange();
          label.selectNodeContents(button);
          const text = label.getBoundingClientRect();
          return text.top < rect.top - 1 || text.bottom > rect.bottom + 1;
        })
        .map((button) => button.outerHTML);
    }),
  );
  expect(overflowing).toEqual([]);
  await run.click();
  await expect(page.getByTestId("run-result")).toHaveText("direct");
});

test("Fort columns preserve positions, focus and separate installed Archives cards", async ({
  page,
}) => {
  await renderFortColumns(page);
  const row = page.locator(".fortScroller");
  await expect(row.locator("article")).toHaveCount(9);
  expect(
    await row
      .locator("article")
      .evaluateAll((forts) => forts.map((fort) => fort.dataset.serverId)),
  ).toEqual(["archives", "rd", "hq", "r1", "r2", "r3", "r4", "r5", "r6"]);
  const checkOverlap = async (fixed?: number) => {
    for (const [id, ratio] of [
      ["rd", 0],
      ["r5", 0.6],
    ] as const) {
      const cards = row.locator(
        'article[data-server-id="' + id + '"] .iceCardSlot',
      );
      const first = (await cards.first().boundingBox())!;
      const second = (await cards.nth(1).boundingBox())!;
      expect(
        Math.max(0, 1 - Math.abs(first.y - second.y) / first.height),
      ).toBeCloseTo(fixed ?? ratio, 2);
    }
  };
  await checkOverlap();
  const layout = page.locator("summary").filter({ hasText: "Layout" });
  await layout.click();
  await page.getByRole("button", { name: "Fest", exact: true }).click();
  const slider = page.getByRole("slider", { name: "ICE-Überdeckung" });
  await slider.press("Home");
  await checkOverlap(0);
  await slider.press("End");
  await checkOverlap(0.6);
  await page.getByRole("button", { name: "Automatisch", exact: true }).click();
  await checkOverlap();
  await layout.click();
  await page.evaluate(() => window.scrollTo(0, 0));
  const checkIceNumbers = async (scale = 1) => {
    const positions = await row.locator(".iceCardSlot").evaluateAll((slots) =>
      slots.map((slot) => {
        const card = slot.querySelector(".card")!.getBoundingClientRect();
        const badge = slot
          .querySelector(".cardPositionBadge")!
          .getBoundingClientRect();
        const eye = slot
          .querySelector(".cardViewMarker")
          ?.getBoundingClientRect();
        return {
          top: card.top - badge.top,
          right: badge.right - card.right,
          eyeGap: eye && eye.top - badge.bottom,
        };
      }),
    );
    expect(positions.filter((p) => p.eyeGap !== undefined)).toHaveLength(1);
    for (const position of positions) {
      expect(position.top).toBeCloseTo(5 * scale, 0);
      expect(position.right).toBeCloseTo(5 * scale, 0);
      if (position.eyeGap !== undefined)
        expect(position.eyeGap).toBeGreaterThan(0);
    }
  };
  const checkFortAlignment = async (side: "runner" | "corp") => {
    // Firefox rounds adjacent DOMRect edges independently at fractional pixels.
    const tolerance = 0.01;
    const forts = await row.locator("article.server").evaluateAll((servers) =>
      servers.map((server) => {
        const { top, bottom } = server
          .querySelector(".fortBox")!
          .getBoundingClientRect();
        const ice = server.querySelector(".iceLane")!.getBoundingClientRect();
        const lead = server
          .querySelector(".serverLead")!
          .getBoundingClientRect();
        const body = server
          .querySelector(".serverBody")!
          .getBoundingClientRect();
        return {
          id: server.dataset.serverId,
          top,
          bottom,
          leadAbove: body.top - lead.bottom,
          leadBelow: lead.top - body.bottom,
          iceAbove: top - ice.bottom,
          iceBelow: ice.top - bottom,
        };
      }),
    );
    expect(forts).toHaveLength(9);
    // The walls facing the ICE are level, whatever a fort holds behind them.
    const edge = side === "corp" ? "top" : "bottom";
    const edges = forts.map((fort) => fort[edge]);
    expect(Math.max(...edges) - Math.min(...edges)).toBeLessThan(tolerance);
    for (const fort of forts) {
      const leadGap = side === "corp" ? fort.leadBelow : fort.leadAbove;
      const iceGap = side === "corp" ? fort.iceAbove : fort.iceBelow;
      const label = `${side} ${fort.id}`;
      expect(leadGap, `${label} header`).toBeGreaterThanOrEqual(-tolerance);
      expect(iceGap, `${label} ICE`).toBeGreaterThanOrEqual(-tolerance);
    }
  };
  const chooser = page.locator(".fortNav select");
  await expect(chooser).toBeVisible();
  const fit = page.getByRole("button", { name: "Fit", exact: true });
  await fit.click();
  for (const [width, scale] of [
    [2300, 1.2],
    [1600, 0.9],
    [1100, 0.7],
  ] as const) {
    await page.setViewportSize({ width, height: 740 });
    await expect
      .poll(() =>
        row
          .locator("article")
          .first()
          .evaluate((el) =>
            Number(getComputedStyle(el).getPropertyValue("--lane-card-scale")),
          ),
      )
      .toBe(scale);
    await checkIceNumbers(scale);
    await expect(chooser).toHaveCount(width === 1100 ? 1 : 0);
  }
  await fit.click();
  await expect(row.locator("article").first()).toHaveCSS(
    "--lane-card-scale",
    "1",
  );
  await expect(
    row.locator(".serverContextButton > .zoneIdentityIcon"),
  ).toHaveCount(3);
  await expect(row.locator(".fortNumber")).toHaveText([
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
  ]);
  await expect(row.locator(".fortPile.hq .cardSlot")).toHaveCount(5);
  await expect(row.locator(".fortPile.rd .cardSlot")).toHaveCount(5);
  for (const [server, icon] of [
    ["hq", "building-2"],
    ["rd", "flask-conical"],
    ["archives", "clipboard"],
  ]) {
    await expect(
      row.locator(
        `[data-server-id="${server}"] .serverContextButton .lucide-${icon}`,
      ),
    ).toBeVisible();
  }
  await page.setViewportSize({ width: 2400, height: 900 });
  await expect(chooser).toHaveCount(0);
  await expect(page.locator(".fortNav")).toHaveCount(0);
  await expect(row.getByTestId("server-run-action")).toHaveCount(0);
  const plan = page.getByRole("button", { name: "Plan", exact: true });
  await plan.click();
  const start = (id: string) =>
    row.locator(`[data-server-id="${id}"] .fortHeader`);
  const resultLabel = page.getByTestId("run-result");
  await expect(row.getByTestId("server-run-action")).toHaveCount(3);
  await expect(start("archives").locator(".fortRunIcon")).toHaveCount(0);
  await start("archives").click();
  await expect(page.getByTestId("run-result")).toHaveText("select-archives");
  await expect(start("hq").locator(".costActionIcon")).toBeVisible();
  await start("hq").click();
  await expect(resultLabel).toHaveText("direct");
  await expect(start("rd").locator(".costActionIcon")).toHaveCount(0);
  await start("rd").click();
  await expect(resultLabel).toHaveText("free");
  await start("r1").click();
  await expect(resultLabel).toHaveText("select-r1");
  await plan.click();
  await page.setViewportSize({ width: 1100, height: 740 });
  await expect(chooser).toBeVisible();
  const ice = row.locator('article[data-server-id="rd"] .iceCardSlot');
  await expect(ice.locator(".cardPositionBadge")).toHaveText(["1", "2", "3"]);
  await expect(ice.nth(1).locator(".runPositionFrame")).toBeVisible();
  const rotation = await ice
    .first()
    .locator(".cardBackImage")
    .evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).b);
  expect(rotation).toBeCloseTo(-1);
  const firstIce = (await ice.first().boundingBox())!;
  expect(firstIce.width).toBeGreaterThan(firstIce.height);
  expect((await ice.last().boundingBox())!.y).toBeGreaterThan(firstIce.y);
  await checkFortAlignment("runner");
  const previewFront = row.locator(
    '[data-server-id="r5"] .fortPreview .cardSlot:last-child',
  );
  await expect(previewFront.getByTestId("hidden-card")).toHaveCount(1);
  await expect(previewFront.locator(".advancementGemCountAmount")).toHaveText(
    "3",
  );
  await expect(previewFront).not.toContainText("Agenda im Root");
  await expect(page.locator(".fortNav button")).toHaveCount(0);
  const jump = page.getByTestId("run-timeline").getByRole("button", {
    name: "Zur Run-Position bei F&E springen",
  });
  const toggleWindow = page.getByRole("button", { name: "Window" });
  await toggleWindow.click();
  await expect(jump).toHaveText("F&E");
  const handle = page.locator(".runTimelineDragHandle");
  const before = (await handle.boundingBox())!;
  await page.mouse.move(before.x + 8, before.y + 8);
  await page.mouse.down();
  await page.mouse.move(before.x + 88, before.y + 8, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(async () => (await handle.boundingBox())!.x)
    .toBeGreaterThan(before.x + 50);
  await chooser.selectOption("r6");
  await expect(ice.nth(1)).not.toBeInViewport();
  await jump.click();
  await expect(ice.nth(1)).toBeInViewport();
  await expect(
    row.locator('[data-server-id="rd"] .serverContextButton'),
  ).toBeFocused();
  const changeTarget = page.getByRole("button", { name: "Change target" });
  const hqRoot = row.locator('article[data-server-id="hq"] .rootLane');
  await chooser.selectOption("r6");
  await expect(hqRoot).not.toBeInViewport();
  await changeTarget.click();
  await expect(hqRoot).toBeInViewport();
  await chooser.selectOption("r6");
  await expect(hqRoot).not.toBeInViewport();
  await page
    .getByRole("button", { name: "Zur Run-Position bei HQ springen" })
    .click();
  await expect(hqRoot).toBeInViewport();
  await changeTarget.click();
  await toggleWindow.click();

  const open = row.locator('[data-server-id="r1"] .fortExpand');
  await open.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByTestId("hidden-card")).toHaveCount(2);
  await expect(dialog.getByTestId("known-card")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await page.getByText("Stack choice").click();
  await expect(dialog).toBeVisible();
  await dialog.getByTestId("card-choice-card").click();
  await expect(dialog).toHaveCount(0);
  await row.locator('[data-server-id="hq"] .fortExpand').click();
  await expect(dialog.getByTestId("known-card")).toHaveCount(3);
  await page.keyboard.press("Escape");
  const archive = row.locator('article[data-server-id="archives"]');
  await expect(
    archive.getByText("Sicherheitszone", { exact: true }),
  ).toBeVisible();
  await archive.locator(".fortExpand").click();
  await expect(dialog.getByText("Ablagekarte", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Corp", exact: true }).click();
  await expect(previewFront.getByTestId("known-card")).toHaveAttribute(
    "aria-label",
    /Agenda im Root.*3 Entwicklungen/,
  );
  await expect(previewFront.locator(".advancementGemCountAmount")).toHaveText(
    "3",
  );
  await checkFortAlignment("corp");
  await checkIceNumbers();
  await checkOverlap();
  expect((await ice.first().boundingBox())!.y).toBeGreaterThan(
    (await ice.last().boundingBox())!.y,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await checkFortAlignment("corp");
  await checkIceNumbers();
  await page.getByRole("combobox").selectOption("r5");
  await expect(row.locator('article[data-server-id="r5"]')).toBeInViewport();
  const remote = row.locator('article[data-server-id="r5"]');
  await expect(remote.locator(".fortPreview .cardSlot")).toHaveCount(3);
  await expect(
    previewFront.locator(".advancementGemCountAmount"),
  ).toBeInViewport({ ratio: 1 });
  await expect(remote.locator(".fortExpand")).toBeInViewport();
  await remote.locator(".fortExpand").click();
  await expect(dialog.getByTestId("known-card")).toHaveCount(6);
  await expect(dialog.getByTestId("known-card").first()).toHaveAccessibleName(
    /Agenda im Root/,
  );
  await expect(
    dialog.locator(".advancementGems.iconsOnly .advancementGem"),
  ).toHaveCount(3);
  const marker = dialog.getByTestId("card-action-marker");
  await marker.click();
  const advance = dialog.getByTestId("card-action-button");
  const captions = advance.locator(".actionButtonLabel");
  await expect(captions).toHaveText([
    "Entwickeln +1",
    "Entwickeln +2 Linie Neun",
  ]);
  for (const caption of await captions.all()) {
    expect(
      await caption.evaluate(
        (el) =>
          el.scrollWidth <= el.clientWidth &&
          el.scrollHeight <= el.clientHeight &&
          el.clientHeight <=
            2 * parseFloat(getComputedStyle(el).lineHeight) + 1,
      ),
    ).toBe(true);
  }
  // Locator.hover() can scroll the menu by one pixel and dismiss the tooltip.
  await dialog.getByRole("menu").evaluate(async (menu) => {
    await Promise.all(
      menu.getAnimations().map((animation) => animation.finished),
    );
  });
  const action = (await advance.last().boundingBox())!;
  await page.mouse.move(
    action.x + action.width / 2,
    action.y + action.height / 2,
  );
  await expect(dialog.getByRole("tooltip")).toContainText(
    "Mit Linie Neun insgesamt 2 Entwicklungsmarker legen.",
  );
  await marker.click();
  await page.keyboard.press("Escape");
  await expect(ice.nth(1)).not.toBeInViewport();
  await page.getByRole("button", { name: "Next ICE" }).click();
  await expect(ice.first()).toBeInViewport();
  await chooser.selectOption("r5");
  await expect(ice.first()).not.toBeInViewport();
  await page.getByRole("button", { name: "Next ICE" }).click();
  await expect(ice.nth(1)).toBeInViewport();
  await chooser.selectOption("r5");
  await page
    .locator(".phoneBoardBar")
    .getByText("Run", { exact: true })
    .click();
  await jump.press("Enter");
  await expect(ice.nth(1)).toBeInViewport();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);

  const bar = page.locator(".phoneBoardBar");
  await expect(bar.locator(".phoneHand")).toBeHidden();
  await page.getByText("Hand choice").click();
  await expect(bar.locator(".phoneHand")).toBeVisible();
  await bar.getByText("Card 12").click();
  await page.setViewportSize({ width: 740, height: 360 });
  await expect(bar).toHaveCount(0);
  await page.setViewportSize({ width: 360, height: 740 });
  await bar.getByText("Auswahl").click();
  await expect(page.getByTestId("submitted")).toHaveText("0");
  await bar.getByText("Confirm").click();
  await expect(page.getByTestId("submitted")).toHaveText("1");
  await expect(bar.locator(".phoneHand")).toBeHidden();
  for (const locale of ["FR", "EN"]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: locale, exact: true }).click();
    await bar
      .getByRole("button", {
        name: locale === "FR" ? "Piratage" : "Run",
        exact: true,
      })
      .click();
    await expect(page.locator(".runTimelineServerLabel")).toHaveAccessibleName(
      locale === "FR" ? /Revenir .*R&D/ : /Jump .*R&D/,
    );
    for (const width of [320, 349, 350, 390, 600, 601, 1024, 1366, 1920]) {
      await page.setViewportSize({
        width,
        height: width === 320 ? 640 : width === 1920 ? 1080 : 768,
      });
      await expect(bar).toHaveCount(width <= 600 ? 1 : 0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  }
});

test("Touch screens confirm a direct Run with a second tap", async ({
  browser,
}) => {
  const context = await browser.newContext({ hasTouch: true });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const matchMedia = window.matchMedia.bind(window);
    window.matchMedia = (query) =>
      query === "(pointer: coarse)"
        ? ({ matches: true } as MediaQueryList)
        : matchMedia(query);
  });
  await renderFortColumns(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  const header = (id: string) =>
    page.locator(`article[data-server-id="${id}"] .fortHeader`);
  const result = page.getByTestId("run-result");
  await header("rd").click();
  await expect(header("rd")).toHaveAccessibleName(/Zum Starten erneut tippen/);
  await expect(result).toHaveText("");
  await header("hq").click();
  await expect(header("rd")).not.toHaveAccessibleName(/erneut tippen/);
  await expect(result).toHaveText("");
  await header("hq").click();
  await expect(result).toHaveText("direct");
  await context.close();
});
