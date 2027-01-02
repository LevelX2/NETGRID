import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";

import { GAMEPLAY_SETTINGS_STORAGE_KEY } from "../../apps/web/lib/storage-keys";
import {
  createHumanVsHumanLobby,
  createHumanVsAiGame,
  joinHumanVsHumanLobby,
  readyAndWaitForActive,
} from "./helpers/match-flow";

const desktop = { width: 1440, height: 800 };

test("Runner starts a legal HQ run directly from the playmat", async ({
  page,
}) => {
  await page.setViewportSize(desktop);
  await createHumanVsAiGame(page, "v1-0-7-ai-desktop");
  const run = (id: string) =>
    page.locator(`article[data-server-id="${id}"] .fortRunButton`);
  for (const id of ["hq", "rd", "archives"]) {
    await expect(run(id)).toBeEnabled();
    await expect(run(id).locator(".fortRunIcon svg")).toBeVisible();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(run("hq")).toHaveAccessibleName(/Run auf HQ starten/);
  await run("hq").click();
  await expect(page.locator('article[data-server-id="hq"]')).toHaveClass(
    /activeRunTarget/,
  );
  await expect(page.locator(".fortNav button")).toHaveCount(0);
  await expect(page.locator(".runTimelineServerLabel")).toHaveText("HQ");
});

async function checkPinnedRails(page: Page) {
  // Give both scroll areas enough content without advancing either player's turn.
  const extra = await page.addStyleTag({
    content: `
    .boardPanel { min-height: 2200px }
    .chronicleList::after { content: ""; display: block; height: 1900px }
  `,
  });
  const list = page.locator(".rightRail .chronicleList");
  await expect(page.locator(".rightRail > .chroniclePanel")).toBeVisible();
  await expect(list).toBeVisible();
  await list.evaluate((el) => {
    el.scrollTop = 124;
  });
  for (const y of [400, 900]) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
    const header = (await page.locator(".activeMatchChrome").boundingBox())!;
    const footer = (await page.locator(".handValues").boundingBox())!;
    for (const selector of [".main > .sidePanel", ".main > .rightRail"]) {
      const box = (await page.locator(selector).boundingBox())!;
      expect(box.y - header.y - header.height).toBeCloseTo(10, 0);
    }
    const rail = (await page.locator(".main > .rightRail").boundingBox())!;
    expect(rail.y + rail.height).toBeLessThanOrEqual(footer.y);
    expect(await list.evaluate((el) => el.scrollTop)).toBe(124);
  }
  const before = (await list.boundingBox())!.height;
  const toggle = page.locator(".rightRail .previewToggle");
  if ((await toggle.getAttribute("aria-expanded")) === "true") {
    await toggle.click();
    expect((await list.boundingBox())!.height).toBeGreaterThan(before);
    await toggle.click();
  }
  await extra.evaluate((el) => (el as HTMLStyleElement).remove());
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function openHandOptions(page: Page) {
  await page.getByRole("button", { name: "Optionen öffnen" }).click();
  await page.getByRole("tab", { name: "Darstellung" }).click();
  return page.getByRole("group", { name: "Handkarten", exact: true });
}

async function returnToGame(page: Page) {
  await page.getByRole("button", { name: "Zurück zum aktiven Spiel" }).click();
}

async function expectBoardClearsHand(page: Page) {
  const panel = page.locator(".desktopHandPanel");
  const board = page.getByTestId("active-board");
  await page.evaluate(() => window.scrollTo(0, 0));
  const initial = await panel.boundingBox();
  expect(initial).not.toBeNull();
  expect(initial!.y + initial!.height).toBeCloseTo(
    page.viewportSize()!.height,
    0,
  );

  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight),
  );
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
  await expect.poll(() => panel.boundingBox()).toEqual(initial);
  await expect
    .poll(async () => {
      const bottom = await board.boundingBox();
      return bottom ? initial!.y - (bottom.y + bottom.height) : -1;
    })
    .toBeGreaterThan(0);
}

test("Corp and Runner can pin their own hand and scroll every board card clear", async ({
  browser,
  page: corp,
}) => {
  const runnerContext = await browser.newContext({ viewport: desktop });
  try {
    const runner = await runnerContext.newPage();
    for (const page of [corp, runner]) {
      await page.addInitScript((key) => {
        if (!localStorage.getItem(key))
          localStorage.setItem(
            key,
            JSON.stringify({ handPlacement: "board" }),
          );
      }, GAMEPLAY_SETTINGS_STORAGE_KEY);
    }
    await corp.setViewportSize(desktop);
    const joinUrl = await createHumanVsHumanLobby(corp, "corp");
    await joinHumanVsHumanLobby(runner, joinUrl);
    await readyAndWaitForActive(corp, runner);

    const corpHq = corp
      .getByTestId("server")
      .and(corp.locator('[data-server-id="hq"]'));
    const corpInlineHand = corp.locator(".fortBoardHand");
    const runnerInlineHand = runner.locator(".runnerGripZone");
    for (const [page, inlineHand] of [
      [corp, corpInlineHand],
      [runner, runnerInlineHand],
    ] as const) {
      const inlineCount = await inlineHand.getByTestId("known-card").count();
      expect(inlineCount).toBeGreaterThan(0);
      const options = await openHandOptions(page);
      await expect(
        options.getByRole("button", { name: "Im Spielfeld" }),
      ).toHaveAttribute("aria-pressed", "true");
      await options
        .getByRole("button", { name: "Am unteren Fensterrand" })
        .click();
      await returnToGame(page);
      await expect(inlineHand).toHaveCount(0);
      const panel = page.locator(".desktopHandPanel");
      await expect(panel.getByTestId("known-card")).toHaveCount(inlineCount);
      await expect(panel.getByTestId("hidden-card")).toHaveCount(0);
      await expect(panel).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      const handCount = panel.locator(".desktopHandCount");
      await expect(handCount).toHaveText(`${inlineCount} von 5 Karten`);
      const hand = (await panel.boundingBox())!;
      const count = (await handCount.boundingBox())!;
      const cards = (await panel.locator(".desktopHandCards").boundingBox())!;
      expect(count.x + count.width / 2).toBeCloseTo(hand.x + hand.width / 2, 0);
      expect(count.y).toBeGreaterThanOrEqual(cards.y + cards.height);
      expect(count.y + count.height).toBeLessThanOrEqual(hand.y + hand.height);
      const fan = panel.locator(".desktopHandFanCard");
      await expect(fan).toHaveCount(inlineCount);
      await expect(fan.first()).toHaveCSS("--desktop-hand-angle", "-6deg");
      await expect(fan.last()).toHaveCSS("--desktop-hand-angle", "6deg");
      await expectBoardClearsHand(page);
    }

    await expect(corpHq.locator(".iceLane")).toBeVisible();

    const corpHand = corp.locator(".desktopHandPanel");
    const marker = corpHand.getByTestId("card-action-marker").first();
    await marker.click();
    const menu = corp.getByRole("menu");
    await expect(menu).toBeVisible();
    await expect(menu).toHaveClass(/\babove\b/);
    await expect
      .poll(async () => {
        const trigger = (await marker.boundingBox())!;
        const popup = (await menu.boundingBox())!;
        const gap = trigger.y - (popup.y + popup.height);
        const centerOffset = Math.abs(
          trigger.x + trigger.width / 2 - popup.x - popup.width / 2,
        );
        return gap >= 0 && gap <= trigger.height && centerOffset <= 1;
      })
      .toBe(true);
    await corp.keyboard.press("Escape");

    const runnerHand = runner.locator(".desktopHandPanel");
    await openHandOptions(runner);
    await runner.getByRole("tab", { name: "Karten", exact: true }).click();
    const handSize = runner.getByRole("slider", { name: "Handkarten" });
    await handSize.fill("70");
    await returnToGame(runner);
    await expect
      .poll(() =>
        runner.evaluate(() =>
          JSON.parse(
            localStorage.getItem("netgrid.cardSizeSettings.v1") ?? "{}",
          ),
        ),
      )
      .toMatchObject({ handPercent: 70 });
    const smallerHeight = (await runnerHand.boundingBox())!.height;
    await openHandOptions(runner);
    await runner.getByRole("tab", { name: "Karten", exact: true }).click();
    await expect(handSize).toHaveValue("70");
    await handSize.fill("170");
    await returnToGame(runner);
    await expect
      .poll(async () => (await runnerHand.boundingBox())?.height ?? 0)
      .toBeGreaterThan(smallerHeight);
    await expectBoardClearsHand(runner);
    await runner.setViewportSize({ width: 1440, height: 640 });
    await expectBoardClearsHand(runner);

    for (const viewport of [
      { width: 900, height: 800 },
      { width: 1440, height: 600 },
      desktop,
    ]) {
      await runner.setViewportSize(viewport);
      if (viewport === desktop) await expect(runnerHand).toBeVisible();
      else await expect(runnerInlineHand).toBeVisible();
    }
    await runner.reload();
    await expect(runnerHand).toBeVisible();
    const options = await openHandOptions(runner);
    await options.getByRole("button", { name: "Im Spielfeld" }).click();
    await returnToGame(runner);
    await expect(runnerHand.locator(".desktopHandFanCard")).toHaveCount(0);
    await expect(runnerInlineHand).toBeVisible();
  } finally {
    await runnerContext.close();
  }
});

async function showActionPanels(page: Page) {
  const web = new URL("../../apps/web/", import.meta.url);
  const css = new URL("app/globals.css", web);
  const stylesheet = readFileSync(css, "utf8").replace(
    /@import "([^"]+)";/g,
    (_, path: string) => readFileSync(new URL(path, css), "utf8"),
  );
  const bundle = await build({
    stdin: {
      resolveDir: fileURLToPath(web),
      loader: "tsx",
      contents: `
        import {createRoot} from "react-dom/client";
        import {useState} from "react";
        import {IntlProvider} from "use-intl/react";
        import messages from "./messages/de.json";
        import {ActiveMatchChrome} from "./features/app-shell/ActiveMatchChrome";
        import {PlayerWindowControls, OverflowAwareActionButton} from "./features/actions/ActionControls";
        import {FloatingActionPanelOverlay, useFloatingActionAnchor} from "./features/actions/FloatingActionPanelOverlay";
        import {DesktopHand} from "./features/game-board/DesktopHand";
        import {GameScreen} from "./features/game-board/GameScreen";
        import {WindowHoldControls} from "./features/settings/WindowHoldControls";
        import {TurnDecisionHeader} from "./features/game-board/TurnDecisionHeader";
        import {RunTimelineOverlay} from "./features/game-board/RunTimelineOverlay";
        import {parseOverlayPositionPreference, serializeOverlayPositionPreference} from "./lib/overlay-position";
        const view = {
          side: "corp", phase: "run", turnSerial: 2, own: {identity: {}},
          servers: [{id:"hq", ice:[], root:[]}],
          run: {phase:"movement", attackedServerId:"hq", position:{kind:"server",serverId:"hq"}},
        };
        function Fixture() {
          const [collapsed, setCollapsed] = useState(false);
          const [zones, setZones] = useState(false);
          const [mode, setMode] = useState("docked");
          const [position, setPosition] = useState({kind:"default"});
          const save = next => setPosition(parseOverlayPositionPreference(serializeOverlayPositionPreference(next)));
          const [rows, setRows] = useState(2);
          const [bot, setBot] = useState(false);
          // A preference reload can provide the same coordinates in a new object.
          const anchor = useFloatingActionAnchor({...position});
          const [handWidth, setHandWidth] = useState(0);
          const [notice, setNotice] = useState(true);
          const [sticky, setSticky] = useState(true);
          const [hold, setHold] = useState("off");
          const controls = <PlayerWindowControls phoneBoard={false} mode={mode} onMode={setMode} />;
          const actions = <section className="section"><div className="actions">
            {Array.from({length:rows}, (_, i) =>
              <OverflowAwareActionButton key={i} className="button actionButton primary"
                data-preferred-action={i === rows - 1 || undefined}
                action={{type:"resolve_choice",side:"corp",costs:[],payload:{}}}
                label={i === 1 ? "Lege 1 Verschleißmarker auf das ausgewählte ICE." : "Option " + i}
                tooltipLabel={"Lege 1 Verschleißmarker auf dieses ICE. ".repeat(6) + "Wähle die Auflösung dieser Subroutine."} />
            )}
          </div></section>;
          const header = <TurnDecisionHeader audience="human" modeControl={controls} view={{
            side:"runner", phase:"runner_action_phase", activeSide:"runner",
            turnSerial:1, own:{clicks:4}, legalActions:[{type:"gain_credit",side:"runner"}]
          }} />;
          const run = !rows && <RunTimelineOverlay inline modeControl={controls} turnStatusAudience="human"
            botControl={bot && <button>Bot fortsetzen</button>}
            view={{...view,legalActions:[],activeSide:"runner"}} legalActions={[]} runActions={[]} cardDetailsById={{}} />;
          return <IntlProvider locale="de" messages={messages} timeZone="UTC">
            <WindowHoldControls mode={hold} setMode={setHold}>
            <main className={sticky ? "app activeMatch" : "app activeMatch topbarStickyDisabled"}>
              <ActiveMatchChrome topbarHeight={50}>
                <div style={{height:50}}>
                  <button onClick={()=>setRows(3)}>Weniger</button>
                  <button onClick={()=>setRows(5)}>Mehr</button>
                  <button onClick={()=>setRows(9)}>Mittel</button>
                  <button onClick={()=>setRows(40)}>Lang</button>
                  <button onClick={()=>setCollapsed(!collapsed)}>Chronik</button>
                  <button onClick={()=>setZones(!zones)}>Sonderzonen</button>
                  <button onClick={()=>setRows(0)}>Run</button>
                  <button onClick={()=>setBot(!bot)}>Bot</button>
                  <button onClick={()=>setHandWidth(handWidth === 1100 ? 350 : 1100)}>Handbreite</button>
                  <button onClick={()=>setNotice(!notice)}>Hinweis</button>
                  <button onClick={()=>setSticky(!sticky)}>Kopfzeile</button>
                </div>
              </ActiveMatchChrome>
              {notice && <div className="matchNotice" role="status">Über die Starthand entscheiden</div>}
              <GameScreen chronicleWidth={collapsed ? "off" : "wide"} rightRailCollapsed={collapsed}
                inlineRun={mode==="docked"}
                specialZones={zones && <div className="specialZoneStrip">Zone</div>}
                runWindow={run}
                actionStatus={rows && mode==="docked" ? header : null}
                actions={rows && mode==="docked" ? actions : null}
                desktopHand={<DesktopHand side="corp" count={1} limit={5} statusOnly={!handWidth} status={<span>Spieler</span>}>
                  <div style={{height:155,width:handWidth}} />
                </DesktopHand>}>
                <div style={{height:1700}} />
              </GameScreen>
              {mode==="floating" && <FloatingActionPanelOverlay {...anchor} onPosition={save}>
                {rows ? <>{header}{actions}</> : run}
              </FloatingActionPanelOverlay>}
            </main>
            </WindowHoldControls>
          </IntlProvider>;
        }
        createRoot(document.getElementById("root")).render(<Fixture />);
      `,
    },
    bundle: true,
    outfile: "dock.js",
    write: false,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  await page.setViewportSize(desktop);
  await page.route("https://netgrid.test/", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><div id="root"></div>',
    }),
  );
  await page.goto("https://netgrid.test/");
  await page.addStyleTag({ content: stylesheet });
  for (const file of bundle.outputFiles) {
    if (file.path.endsWith(".css"))
      await page.addStyleTag({ content: file.text });
    else await page.addScriptTag({ content: file.text });
  }
}

test("docked actions keep keyboard focus between the sticky status and player bar", async ({
  page,
}) => {
  await showActionPanels(page);
  await page.getByRole("button", { name: "Lang", exact: true }).click();
  await page.setViewportSize({ width: 844, height: 390 });
  const actions = page.locator(".actionDock .actionButton");
  const checkFocus = async (index: number) => {
    const action = actions.nth(index);
    await expect(action).toBeFocused();
    await expect
      .poll(() =>
        action.evaluate((el) => {
          const header = document.querySelector(".turnDecisionHeader")!;
          const footer = document.querySelector(".handValues")!;
          const rect = el.getBoundingClientRect();
          const style = getComputedStyle(el);
          const ring =
            parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
          return (
            rect.top - ring >= header.getBoundingClientRect().bottom &&
            rect.bottom + ring <= footer.getBoundingClientRect().top
          );
        }),
      )
      .toBe(true);
  };
  await actions.first().focus();
  for (let i = 1; i <= 5; i++) {
    await page.keyboard.press("Tab");
    await checkFocus(i);
  }
  await page.evaluate(() => window.scrollBy(0, 80));
  for (let i = 4; i >= 0; i--) {
    await page.keyboard.press("Shift+Tab");
    await checkFocus(i);
  }
});

test("the hand follows the playing field and the floating run shares the action window", async ({
  page,
}) => {
  await showActionPanels(page);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const toggle = page.locator(".priorityHoldToggle + .actionPanelModeToggle");
  const checkControls = async () => {
    await expect(page.locator(".actionPanelModeToggle")).toHaveCount(1);
    await expect(toggle).toBeInViewport({ ratio: 1 });
    const hold = (await page.locator(".priorityHoldToggle").boundingBox())!;
    const mode = (await toggle.boundingBox())!;
    expect(mode.x).toBeGreaterThan(hold.x + hold.width);
    expect(mode.y + mode.height / 2).toBeCloseTo(hold.y + hold.height / 2, 0);
  };
  const checkCenter = async () => {
    await expect.poll(() => page.evaluate(() => {
      const field = document.querySelector(".boardPanel")!.getBoundingClientRect();
      const hand = document.querySelector(".desktopHandCards")!.getBoundingClientRect();
      return Math.abs((hand.left + hand.right - field.left - field.right) / 2);
    })).toBeLessThan(1);
  };
  await button("Handbreite").click();
  await checkCenter();
  await checkControls();
  await toggle.click();
  await checkCenter();
  await checkControls();
  await button("Chronik").click();
  await checkCenter();
  await button("Sonderzonen").click();
  await checkCenter();
  await button("Chronik").click();
  await checkCenter();
  await page.setViewportSize({ width: 2016, height: 1100 });
  await button("Handbreite").click();
  await checkCenter();
  const panel = page.getByTestId("floating-legal-actions");
  const handle = (await panel.locator(".actionPanelFloatingDragHandle").boundingBox())!;
  const grabOffset = handle.x + 20 - (await panel.boundingBox())!.x;
  await page.mouse.move(handle.x + 20, handle.y + 16);
  await page.mouse.down();
  await page.mouse.move(86, 700, { steps: 4 });
  await page.mouse.up();
  const corner = () => panel.evaluate((el) => {
    const { left, bottom, width } = el.getBoundingClientRect();
    return [left, bottom, width].map(Math.round);
  });
  const initial = await corner();
  expect(initial[0]).toBe(Math.round(86 - grabOffset));
  await button("Run").click();
  const run = panel.getByTestId("run-timeline");
  await expect(run).toBeVisible();
  expect(await corner()).toEqual(initial);
  await checkControls();
  const before = (await run.boundingBox())!;
  await button("Bot").click();
  await expect(button("Bot fortsetzen")).toBeVisible();
  expect((await run.boundingBox())!.y).toBeLessThan(before.y);
  expect(await corner()).toEqual(initial);
  await toggle.click();
  await expect(page.locator(".actionDock .runTimeline")).toBeVisible();
  await checkControls();
  await toggle.click();
  await expect(run).toBeVisible();
  expect(await corner()).toEqual(initial);
  await button("Weniger").click();
  await expect(run).toHaveCount(0);
  expect(await corner()).toEqual(initial);
});

test("floating actions keep the bottom left corner across content and viewport changes", async ({
  page,
}) => {
  await showActionPanels(page);
  await expect(page.locator(".actionDock")).toHaveCSS("width", "300px");
  await page.locator(".turnDecisionHeader > .actionPanelModeToggle").click();
  const panel = page.getByTestId("floating-legal-actions");
  await expect(panel).toHaveCSS("width", "300px");
  const label = panel.locator(".actionButtonLabel").filter({ hasText: "Verschleißmarker" });
  expect(
    await label.evaluate((el) =>
      el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight,
    ),
  ).toBe(true);
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const bounds = () =>
    panel.evaluate((element) => {
      const { left, right, top, bottom } = element.getBoundingClientRect();
      return { left, right, top, bottom };
    });
  const initial = await bounds();
  await button("Weniger").click();
  expect(Math.abs((await bounds()).bottom - initial.bottom)).toBeLessThan(1);
  await button("Mittel").press("Enter");
  const expanded = await bounds();
  expect(Math.abs(expanded.top - 8)).toBeLessThan(1);
  expect(expanded.bottom).toBeGreaterThan(initial.bottom);
  expect(expanded.bottom).toBeLessThan(desktop.height - 8);
  expect(await panel.locator(".actionPanelFloatingBody").evaluate(
    el => el.scrollHeight - el.clientHeight,
  )).toBe(0);
  await button("Weniger").press("Enter");
  expect(Math.abs((await bounds()).bottom - initial.bottom)).toBeLessThan(1);
  for (const x of ["left", "right"] as const) {
    for (const y of ["top", "bottom"] as const) {
      const start = await bounds();
      const left =
        x === "left" ? 64 : desktop.width - (start.right - start.left) - 64;
      const top =
        y === "top" ? 150 : desktop.height - (start.bottom - start.top) - 92;
      await page.mouse.move(start.left + 20, start.top + 16);
      await page.mouse.down();
      await page.mouse.move(left + 20, top + 16, { steps: 4 });
      await page.mouse.up();
      const dropped = await bounds();
      expect(Math.abs(dropped.left - left)).toBeLessThan(1);
      expect(Math.abs(dropped.top - top)).toBeLessThan(1);
      const checkAnchor = async () => {
        const now = await bounds();
        expect(Math.abs(now.left - dropped.left)).toBeLessThan(1);
        expect(Math.abs(now.bottom - dropped.bottom)).toBeLessThan(1);
        await expect(panel).toBeInViewport({ ratio: 1 });
      };
      const lastBottom = () => panel.locator(".actionButton").last()
        .evaluate(el => el.getBoundingClientRect().bottom);
      const before = await lastBottom();
      await button("Mehr").press("Enter");
      await checkAnchor();
      expect(Math.abs(await lastBottom() - before)).toBeLessThan(1);
      await button("Weniger").press("Enter");
      await checkAnchor();
      await button("Mittel").press("Enter");
      const medium = await bounds();
      const expectedBottom = Math.max(dropped.bottom, 8 + expanded.bottom - expanded.top);
      expect(Math.abs(medium.bottom - expectedBottom)).toBeLessThan(1);
      expect(Math.abs(medium.left - dropped.left)).toBeLessThan(1);
      await button("Weniger").press("Enter");
      await checkAnchor();
      const checkFullHeight = async () => {
        const now = await bounds();
        expect(Math.abs(now.left - dropped.left)).toBeLessThan(1);
        expect(Math.abs(now.top - 8)).toBeLessThan(1);
        expect(Math.abs(now.bottom - (desktop.height - 8))).toBeLessThan(1);
        await expect(panel.locator(".actionButton").last()).toBeInViewport({ ratio: 1 });
      };
      await button("Lang").press("Enter");
      await checkFullHeight();
      expect(
        await panel
          .locator(".actionPanelFloatingBody")
          .evaluate((el) => el.scrollHeight > el.clientHeight),
      ).toBe(true);
      // The expanded panel can cover the fixture controls.
      await button("Run").press("Enter");
      await expect(panel.getByTestId("run-timeline")).toBeVisible();
      await button("Lang").press("Enter");
      await checkFullHeight();
      await page.setViewportSize({ width: 580, height: 390 });
      await expect(panel).toHaveCSS("width", "300px");
      await expect(panel).toBeInViewport({ ratio: 1 });
      await page.setViewportSize({ width: 300, height: 390 });
      await expect(panel).toHaveCSS("width", "284px");
      await expect(panel).toBeInViewport({ ratio: 1 });
      await page.setViewportSize(desktop);
      await button("Weniger").press("Enter");
      await checkAnchor();
    }
  }
  await panel.getByRole("button", { name: "Aktionsfenster andocken" }).click();
  await expect(page.locator(".actionDock")).toBeVisible();
});

test("docked actions and runs grow upward, scroll locally and keep their tooltips in view", async ({
  page,
}) => {
  await showActionPanels(page);
  const dock = page.locator(".actionDock");
  const toggle = page.locator(".turnDecisionHeader > .actionPanelModeToggle");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const bottom = () => dock.evaluate((el) => el.getBoundingClientRect().bottom);
  const checkDockWhileScrolling = async (edge = ".handValues") => {
    const end = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    expect(end).toBeGreaterThan(400);
    for (const y of [0, 15, 400, end, 15, 0]) {
      await page.evaluate((top) => window.scrollTo(0, top), y);
      await expect.poll(() =>
        dock.evaluate((el, edge) => {
          const { top } = document.querySelector(edge)!.getBoundingClientRect();
          const gap = top - el.getBoundingClientRect().bottom;
          return { y: window.scrollY, gap: Math.round(gap) };
        }, edge),
      ).toEqual({ y, gap: 10 });
    }
  };
  await expect(
    page.locator(".handValues .actionPanelModeToggle"),
  ).toHaveCount(0);
  await expect(toggle).toHaveText("");
  await expect(toggle).toHaveAccessibleName("Aktionsfenster schweben lassen");
  await toggle.hover();
  await expect(page.getByRole("tooltip")).toBeInViewport({ ratio: 1 });
  const field = page.getByTestId("active-board");
  const sidebar = page.locator(".main > .sidePanel");
  const docked = (await field.boundingBox())!;
  const left = (await sidebar.boundingBox())!.x;
  await toggle.click();
  await expect(dock).toBeHidden();
  await expect(sidebar).toBeHidden();
  const expanded = (await field.boundingBox())!;
  expect(expanded.x).toBe(left);
  expect(expanded.width).toBeGreaterThan(docked.width);
  expect(expanded.x + expanded.width).toBe(docked.x + docked.width);
  await button("Chronik").click();
  const full = (await field.boundingBox())!;
  expect(full.x).toBe(left);
  expect(full.width).toBeGreaterThan(expanded.width);
  await button("Chronik").click();
  await button("Sonderzonen").click();
  await expect(sidebar.locator(".specialZoneStrip")).toBeVisible();
  expect((await field.boundingBox())!.x).toBe(docked.x);
  await button("Sonderzonen").click();
  await expect(sidebar).toBeHidden();
  await expect(page.getByTestId("floating-legal-actions")).toBeVisible();
  await expect(toggle).toHaveAccessibleName("Aktionsfenster andocken");
  await button("Option 0").hover();
  await expect(page.getByRole("tooltip")).toBeInViewport({ ratio: 1 });
  await page.mouse.move(700, 500);
  await expect(page.locator(".priorityHoldToggle")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await button("Handbreite").click();
  await toggle.press("Enter");
  await expect(dock).toBeVisible();
  expect((await field.boundingBox())!.width).toBe(docked.width);
  await checkDockWhileScrolling(".desktopHandCards");
  await button("Handbreite").click();
  await checkDockWhileScrolling();
  await page.setViewportSize({ width: 1181, height: 560 });
  await button("Kopfzeile").click();
  await checkDockWhileScrolling();
  await button("Kopfzeile").click();
  await page.setViewportSize(desktop);
  const start = (await dock.boundingBox())!;
  await button("Hinweis").click();
  await expect(page.locator(".matchNotice")).toHaveCount(0);
  await checkDockWhileScrolling();
  await button("Mehr").click();
  expect((await dock.boundingBox())!.y).toBeLessThan(start.y);
  expect(await bottom()).toBeCloseTo(start.y + start.height, 0);
  await button("Handbreite").click();
  await checkDockWhileScrolling(".desktopHandCards");
  await button("Handbreite").click();
  await button("Lang").click();
  await button("Hinweis").click();
  const notice = (await page.locator(".matchNotice").boundingBox())!;
  const board = (await page.getByTestId("active-board").boundingBox())!;
  const long = (await dock.boundingBox())!;
  expect(long.y).toBeGreaterThanOrEqual(notice.y + notice.height);
  expect(long.x + long.width).toBeLessThan(board.x);
  await checkDockWhileScrolling();
  await expect
    .poll(() => dock.evaluate((el) => el.scrollHeight > el.clientHeight))
    .toBe(true);
  const tip = page.getByRole("tooltip");
  await button("Option 0").hover();
  await expect(tip).toContainText("Wähle die Auflösung dieser Subroutine.");
  await expect(tip).toBeInViewport({ ratio: 1 });
  expect(
    await tip.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight,
    ),
  ).toBe(true);
  expect((await tip.boundingBox())!.width).toBeGreaterThan(start.width);
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  await page.mouse.move(700, 500);
  await dock.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect(button("Option 39")).toBeInViewport({ ratio: 1 });
  await button("Option 38").focus();
  await page.keyboard.press("Tab");
  await expect(button("Option 39")).toBeFocused();
  await expect(tip).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  await button("Run").click();
  await expect(dock.getByTestId("run-timeline")).toBeVisible();
  await checkDockWhileScrolling();
  await page.evaluate(() => window.scrollTo(0, 400));
  await toggle.click();
  await expect(dock).toBeHidden();
  await toggle.click();
  await expect(dock.getByTestId("run-timeline")).toBeVisible();
  await button("Mehr").click();
  await expect(dock.getByRole("button", { name: "Option 4" })).toBeInViewport();
  await expect(page.locator(".priorityHoldToggle")).toHaveCount(1);
  await expect(page.locator(".actionPanelModeToggle")).toHaveCount(1);
});

test("every card and shortcut remains reachable in a densely overlapped hand", async ({
  page,
}) => {
  const count = 36;
  const webDirectory = new URL("../../apps/web/", import.meta.url);
  const stylesheetUrl = new URL("app/globals.css", webDirectory);
  const stylesheet = readFileSync(stylesheetUrl, "utf8").replace(
    /@import "([^"]+)";/g,
    (_, path: string) => readFileSync(new URL(path, stylesheetUrl), "utf8"),
  );
  const bundle = await build({
    stdin: {
      resolveDir: fileURLToPath(webDirectory),
      loader: "tsx",
      contents: `
        import {createRoot} from "react-dom/client";
        import {useState} from "react";
        import {Play} from "lucide-react";
        import {IntlProvider} from "use-intl/react";
        import messages from "./messages/de.json";
        import {DesktopHand, DesktopHandFan} from "./features/game-board/DesktopHand";

        function Fixture() {
          const [selected, setSelected] = useState("");
          const [count, setCount] = useState(${count});
          return <IntlProvider locale="de" messages={messages} timeZone="UTC">
            <main className="main">
              <div data-testid="active-board" style={{gridColumn: "1 / -1", height: 1100}}>
                <button onClick={() => setCount(5)}>Hand verkleinern</button>
                <output data-testid="fan-selection">{selected}</output>
              </div>
              <DesktopHand side="runner" count={count} limit={5} highlighted={false}>
                <DesktopHandFan style={{"--cards-min-width": "184px"}}>
                  {Array.from({ length: count }, (_, index) =>
                    <div className="cardSlot" key={index}>
                      <button className="card textCard" onClick={() => setSelected("card " + index)}>Card {index}</button>
                      <button className="cardActionMarker" aria-label={"Action " + index} onClick={() => setSelected("action " + index)}>
                        <Play size={10} strokeWidth={2.35} />
                      </button>
                    </div>
                  )}
                </DesktopHandFan>
              </DesktopHand>
            </main>
          </IntlProvider>;
        }
        createRoot(document.getElementById("root")).render(<Fixture />);
      `,
    },
    bundle: true,
    write: false,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "silent",
  });
  await page.setViewportSize(desktop);
  await page.setContent('<div id="root"></div>');
  await page.addStyleTag({ content: stylesheet });
  await page.addScriptTag({ content: bundle.outputFiles[0]!.text });

  const fan = page.locator(".desktopHandFanCard");
  await expect(fan).toHaveCount(count);
  const first = await fan.first().boundingBox();
  const middle = await fan.nth(count / 2).boundingBox();
  expect(middle!.y).toBeLessThan(first!.y);

  const scrollport = page.locator(".desktopHandCards");
  const withinViewport = () =>
    scrollport.evaluate(
      (element) => element.scrollWidth === element.clientWidth,
    );
  await expect.poll(withinViewport).toBe(false);
  await expectBoardClearsHand(page);

  const selected = page.getByTestId("fan-selection");
  for (const theme of ["white", "black"]) {
    await page.evaluate((name) => {
      document.documentElement.dataset.theme = name;
    }, theme);
    const marker = fan.first().locator(".cardActionMarker");
    await expect(marker).toHaveCSS(
      "background-color",
      theme === "white" ? "rgb(21, 101, 216)" : "rgb(82, 214, 184)",
    );
    await expect(marker.locator("svg")).toHaveCSS("opacity", "1");
    await expect(marker.locator("svg")).toHaveCSS(
      "fill",
      theme === "white" ? "rgb(255, 255, 255)" : "rgb(6, 17, 15)",
    );
  }
  for (let index = 0; index < count; index++) {
    const marker = page.getByRole("button", {
      name: `Action ${index}`,
      exact: true,
    });
    const placement = await marker.evaluate((element) => {
      const button = element as HTMLButtonElement;
      const slot = button.offsetParent as HTMLElement;
      const shift = new DOMMatrixReadOnly(getComputedStyle(button).transform)
        .m41;
      return {
        centerOffset:
          button.offsetLeft +
          shift +
          (button.offsetWidth - slot.clientWidth) / 2,
        gap: -(button.offsetTop + button.offsetHeight),
        markerHeight: button.offsetHeight,
      };
    });
    expect(placement.gap).toBeGreaterThanOrEqual(0);
    expect(placement.gap).toBeLessThanOrEqual(placement.markerHeight);
    // offsetLeft rounds half pixels when the widths differ by an odd number.
    expect(Math.abs(placement.centerOffset)).toBeLessThanOrEqual(0.5);
    await marker.click({ timeout: 2_000 });
    await expect(selected).toHaveText(`action ${index}`);
    const face = page.getByRole("button", {
      name: `Card ${index}`,
      exact: true,
    });
    await face.click({ position: { x: 16, y: 40 }, timeout: 2_000 });
    await expect(selected).toHaveText(`card ${index}`);
  }
  expect(
    await scrollport.evaluate((element) => element.scrollLeft),
  ).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Hand verkleinern" }).click();
  await expect(fan).toHaveCount(5);
  await expect.poll(withinViewport).toBe(true);
  await expectBoardClearsHand(page);
});

test("portrait phone uses its own hand and decision bar without changing desktop preferences", async ({
  browser,
  page: corp,
}) => {
  const ctx = await browser.newContext({ viewport: desktop });
  try {
    const runner = await ctx.newPage();
    await corp.setViewportSize(desktop);
    const join = await createHumanVsHumanLobby(corp, "corp");
    await joinHumanVsHumanLobby(runner, join);
    await readyAndWaitForActive(corp, runner);
    for (const page of [corp, runner]) {
      await openHandOptions(page);
      // The pinned-rails check needs an occupied action column.
      await page.getByTestId("floating-action-panel-toggle").uncheck();
      await page
        .getByRole("button", { name: "Am unteren Fensterrand" })
        .click();
      await returnToGame(page);
      await expect(page.locator(".fortColumns")).toBeVisible();
      await expect(page.locator(".handValues")).toBeVisible();
      const mine = page === corp ? "corp" : "runner";
      const theirs = page === corp ? "runner" : "corp";
      const lower = page.locator(".handValues");
      const upper = page.locator(".opponentBar");
      await expect(
        lower
          .locator(".side-" + mine + ".sideStatusPanel")
          .getByTestId("credit-badge"),
      ).toBeVisible();
      await expect(
        upper
          .locator(".side-" + theirs + ".sideStatusPanel")
          .getByTestId("credit-badge"),
      ).toBeVisible();
      await expect(
        page.locator(
          ".sidePanel .turnActionHeader, .sidePanel .sideStatusPanel, .handContext",
        ),
      ).toHaveCount(0);
      await expect(page.locator(".playerBar .turnActionHeader")).toHaveCount(1);
      await expect(page.locator(".sidePanel .turnActionTools")).toHaveCount(0);
      await expect(
        lower.locator(".actionPanelModeToggle"),
      ).toHaveCount(0);
      await expect(
        page.locator(".priorityHoldToggle[aria-pressed]"),
      ).toHaveCount(1);
      await expect(
        page.locator(
          ".actionDock .turnDecisionHeader .priorityHoldToggle[aria-pressed]",
        ),
      ).toBeVisible();
      await expect(
        page.locator(".actionDock .priorityHoldToggle + .actionPanelModeToggle"),
      ).toBeVisible();
      await expect(upper.getByTestId("match-clock")).toHaveCount(0);
      const center = await upper.evaluate((bar) => {
        const items = Array.from(
          bar.querySelectorAll(".sideStatusPanel > *, .turnActionHeader"),
        )
          .map((item) => item.getBoundingClientRect())
          .filter((rect) => rect.width > 0);
        return (
          (Math.min(...items.map((r) => r.left)) +
            Math.max(...items.map((r) => r.right))) /
          2
        );
      });
      expect(center).toBeCloseTo(desktop.width / 2, 0);
      for (const bar of [upper, lower]) {
        const clock = bar.locator(".barClock");
        await clock.hover();
        const tip = page.locator(".clockDetails");
        await expect(tip).toContainText("Partiedauer");
        await expect(tip).toContainText("Verbraucht");
        await expect(tip).toBeInViewport({ ratio: 1 });
        await clock.focus();
        await clock.press("Escape");
        await expect(tip).toBeHidden();
      }
      await expect(
        page.locator(".boardPanel .clockCluster, .fortNav select"),
      ).toHaveCount(0);
      const balance = lower.getByTestId("credit-badge");
      await expect(balance.locator(".cardCreditCounterIcon")).toBeVisible();
      await expect(balance.locator(".statValue")).toHaveText(/^\d+$/);
      await expect(balance.locator("[data-credit-amount]")).toHaveCount(0);
      await balance.hover();
      const help = page.locator(".statHelpTooltipFloating");
      await expect(help).toBeVisible();
      expect(
        await help.evaluate((el) => Number(getComputedStyle(el).zIndex)),
      ).toBeGreaterThan(
        await page
          .locator(".desktopHandPanel")
          .evaluate((el) => Number(getComputedStyle(el).zIndex)),
      );
      await page.locator(".turnDecisionHeader .priorityHoldToggle").hover();
      await expect(page.locator(".priorityHoldTooltip")).toBeVisible();
      await page.mouse.move(1, 1);
      await expect(lower.locator(".desktopHandCount")).toHaveCount(1);
      const handSize = (await lower
        .locator(".desktopHandCount")
        .boundingBox())!;
      expect(handSize.x + handSize.width / 2).toBeCloseTo(desktop.width / 2, 0);
      await expect(lower.locator(".playerClockSide." + mine)).toBeVisible();
      await expect(upper.locator(".playerClockSide." + theirs)).toBeVisible();
      expect((await lower.boundingBox())!.width).toBe(desktop.width);
      expect((await lower.boundingBox())!.height).toBeLessThan(62);
      const cards = (await page.locator(".desktopHandCards").boundingBox())!;
      expect(cards.y + cards.height).toBeLessThanOrEqual(
        (await lower.boundingBox())!.y + 1,
      );
      const row = page.locator(".fortScroller");
      const left = (await row.locator("article").first().boundingBox())!;
      const right = (await row.locator("article").last().boundingBox())!;
      const area = (await row.boundingBox())!;
      expect(left.x - area.x).toBeCloseTo(
        area.x + area.width - right.x - right.width,
        0,
      );
      await expect(page.locator(".desktopHandPanel")).toBeVisible();
      const count = await page
        .locator(".desktopHandPanel")
        .getByTestId("known-card")
        .count();
      expect(count).toBeGreaterThan(0);
      await checkPinnedRails(page);
      const key = "netgrid.gameplaySettings.v1";
      const initial = await page.evaluate(
        (key) => localStorage.getItem(key),
        key,
      );
      for (const width of [600, 390, 360, 320]) {
        await page.setViewportSize({ width, height: 844 });
        const bar = page.locator(".phoneBoardBar");
        await expect(bar).toBeVisible();
        await expect(
          bar.locator(".handValues .playerClockSide." + mine),
        ).toBeVisible();
        await expect(upper.locator(".playerClockSide." + theirs)).toBeVisible();
        await expect(page.locator(".fortColumns")).toBeVisible();
        await expect(
          page.locator(".desktopHandPanel,.runnerGripZone,.fortBoardHand"),
        ).toHaveCount(0);
        const hand = bar.getByRole("button", { name: /^Hand / });
        if ((await hand.getAttribute("aria-expanded")) === "false")
          await hand.click();
        await expect(bar.getByTestId("known-card")).toHaveCount(count);
        await expect(bar.getByTestId("known-card").first()).toBeVisible();
        await expect(
          bar.getByRole("button", { name: "Aktionen", exact: true }),
        ).toBeVisible();
        await bar
          .getByRole("button", { name: "Aktionen", exact: true })
          .click();
        await expect(bar.locator(".phoneDecision")).toBeVisible();
        await expect(bar.locator(".phoneHand")).toBeHidden();
        await bar.getByRole("button", { name: "Chronik", exact: true }).click();
        await expect(bar.locator(".phoneLog")).toBeVisible();
        await bar.getByRole("button", { name: "Rig", exact: true }).click();
        await expect(bar.locator(".phoneLog")).toHaveCount(0);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
      }
      for (const [width, height] of [
        [601, 844],
        [740, 360],
        [1024, 768],
        [1180, 640],
        [1181, 639],
        [1181, 640],
        [1366, 768],
        [1920, 1080],
      ] as const) {
        await page.setViewportSize({ width, height });
        await expect(page.locator(".phoneBoardBar")).toHaveCount(0);
        await expect(page.locator(".desktopHandCards")).toHaveCount(
          width >= 1181 && height >= 640 ? 1 : 0,
        );
        await expect(lower).toBeVisible();
        await expect(upper).toBeVisible();
      }
      await page.setViewportSize(desktop);
      await expect(page.locator(".desktopHandPanel")).toBeVisible();
      expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(
        initial,
      );
    }
  } finally {
    await ctx.close();
  }
});
