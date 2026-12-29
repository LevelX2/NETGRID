import { expect, test } from "@playwright/test";
import { createHumanVsAiGame, BASE_URL } from "./helpers/match-flow";
import { GAMEPLAY_SETTINGS_STORAGE_KEY } from "../../apps/web/lib/storage-keys";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "../../packages/engine/src/index";

test("Fensterhalt schaltet drei Stufen, erklärt sie und behält die Wahl nach Neuladen", async ({
  page,
}) => {
  await createHumanVsAiGame(page, "window-hold-browser", "corp");
  await expect(page.getByTestId("match-start-logo-overlay")).toBeHidden();
  const header = page.getByTestId("turn-decision-status");
  const hold = header.locator(".priorityHoldToggle");
  const checkPlacement = async () => {
    await expect(page.locator(".priorityHoldToggle")).toHaveCount(1);
    await expect(hold).toBeVisible();
    const text = (await header.locator(".turnDecisionText").boundingBox())!;
    const control = (await hold.boundingBox())!;
    expect(control.x).toBeGreaterThan(text.x + text.width);
    expect(control.y + control.height / 2).toBeCloseTo(
      text.y + text.height / 2,
      0,
    );
  };
  await checkPlacement();
  const cycle = async () => {
    await expect(hold).toHaveAttribute("aria-disabled", "false");
    await hold.click();
  };
  const storedMode = () =>
    page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).windowHoldMode,
      GAMEPLAY_SETTINGS_STORAGE_KEY,
    );
  await expect(hold).toHaveAttribute("data-window-hold-mode", "off");
  await expect(hold).toHaveAccessibleName(/Fensterhalt: Aus/);
  await cycle();
  await expect(hold).toHaveAttribute("data-window-hold-mode", "normal");
  await hold.hover();
  await expect(page.getByRole("tooltip")).toContainText(
    "Automatisches Weiterschalten des Bots anhalten",
  );
  await expect(page.getByRole("tooltip")).toBeInViewport({ ratio: 1 });
  await cycle();
  await expect(hold).toHaveAttribute("data-window-hold-mode", "reinforced");
  await expect(hold).toHaveAccessibleName(/Fensterhalt: Verstärkt/);
  await expect(hold).toHaveText("Ⅱ");
  await expect(page.getByRole("tooltip")).toContainText(
    "Automatisch passen für diesen Run ist gesperrt",
  );
  await expect.poll(storedMode).toBe("reinforced");
  await page.screenshot({
    path: test.info().outputPath("fensterhalt-verstaerkt.png"),
    fullPage: true,
  });
  await page.reload();
  await expect(hold).toHaveAttribute("data-window-hold-mode", "reinforced");
  await cycle();
  await expect(hold).toHaveAttribute("data-window-hold-mode", "off");
  await expect.poll(storedMode).toBe("off");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.locator(".phoneBoardBar .priorityHoldToggle"),
  ).toBeVisible();
  await checkPlacement();
  await expect(page.locator(".actionPanelModeToggle")).toHaveCount(0);
  await cycle();
  await cycle();
  await expect(hold).toHaveAttribute("data-window-hold-mode", "reinforced");
  await hold.hover();
  await expect(page.getByRole("tooltip")).toBeInViewport({ ratio: 1 });
  await page.screenshot({
    path: test.info().outputPath("fensterhalt-mobil.png"),
    fullPage: true,
  });
});

test("Verstärkter Fensterhalt sperrt Run-Autopass auch bei einem echten reinen Passangebot", async ({
  page,
}) => {
  // Authored current board; the following offers and both passes are native Engine output.
  let state = createGameAfterSetup({ seed: "window-hold-autopass-ui" });
  state.phase = "runner_action_phase";
  state.activeSide = "runner";
  state.timingPoint = "runner_action.main";
  state.corp.clicks = 0;
  state.runner.clicks = 4;
  const start = getLegalActions(state, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  )!;
  const started = applyAction(
    state,
    {
      matchId: state.matchId,
      side: "runner",
      actionId: start.actionId,
      clientKnownStateVersion: state.stateVersion,
    },
    { reinforcedWindowHold: { corp: true } },
  );
  if (!started.ok) throw Error(started.error.message);
  state = started.state;
  const pass = getLegalActions(state, "corp").find(
    (a) => a.type === "resolve_choice",
  )!;
  const passed = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: pass.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: ["pass"],
    },
  });
  if (!passed.ok) throw Error(passed.error.message);
  const view = getPlayerView(passed.state, "corp");
  expect(view.legalActions.map((a) => a.type)).toEqual(["decline_rez"]);
  const cssUrl = new URL("../../apps/web/app/globals.css", import.meta.url);
  const css = readFileSync(cssUrl, "utf8").replace(
    /@import "([^"]+)";/g,
    (_, path: string) => readFileSync(new URL(path, cssUrl), "utf8"),
  );
  const bundle = await build({
    stdin: {
      resolveDir: fileURLToPath(new URL("../../apps/web/", import.meta.url)),
      loader: "tsx",
      contents: `
      import {createRoot} from "react-dom/client";
      import {useState} from "react";
      import {IntlProvider} from "use-intl/react";
      import messages from "./messages/de.json";
      import {RunTimelineOverlay} from "./features/game-board/RunTimelineOverlay";
      import {WindowHoldControls} from "./features/settings/WindowHoldControls";
      import {CatalogCardPresentationsProvider} from "./features/catalog/catalog-card-presentations";
      import {CardImagePreferenceContext} from "./features/cards/card-display-settings";
      const view = JSON.parse(document.getElementById("fixture").textContent);
      function App() {
        const [mode, setMode] = useState("reinforced");
        return <IntlProvider locale="de" messages={messages} timeZone="UTC">
          <WindowHoldControls mode={mode} setMode={setMode}>
            <button onClick={() => setMode("normal")}>Fensterhalt reduzieren</button>
            <CatalogCardPresentationsProvider value={{}}>
              <CardImagePreferenceContext.Provider value={{cardLanguage:"de",cardImageSourcePreference:"netgrid",showSetBadges:false}}>
                <RunTimelineOverlay portal={false} view={view} legalActions={view.legalActions} runActions={view.legalActions}
                  cardDetailsById={{}} actionDisabled={false} corpRunAutoPassActive={false}
                  onAction={() => {}} onChoiceOption={() => {}}
                  onCorpRunAutoPassEnabled={(enabled) => document.body.dataset.autoPassEnabled = String(enabled)} />
              </CardImagePreferenceContext.Provider>
            </CatalogCardPresentationsProvider>
          </WindowHoldControls>
        </IntlProvider>;
      }
      createRoot(document.getElementById("root")).render(<App/>);
    `,
    },
    bundle: true,
    write: false,
    platform: "browser",
    format: "iife",
    define: { "process.env.NODE_ENV": '"test"' },
    outfile: "window-hold.js",
    jsx: "automatic",
  });
  const bundleCss = bundle.outputFiles.find((file) =>
    file.path.endsWith(".css"),
  )!.text;
  const bundleScript = bundle.outputFiles.find((file) =>
    file.path.endsWith(".js"),
  )!.text;
  await page.route(BASE_URL, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<html><head><style>${css}</style></head><body><div id="root"></div><script id="fixture" type="application/json">${JSON.stringify(view).replaceAll("<", "\\u003c")}</script></body></html>`,
    }),
  );
  await page.goto(BASE_URL);
  await page.addStyleTag({ content: bundleCss });
  await page.addScriptTag({ content: bundleScript });
  const autoPass = page.getByRole("button", {
    name: "Restlichen Run automatisch passen",
    exact: true,
  });
  await expect(autoPass).toBeVisible();
  await expect(autoPass).toBeDisabled();
  await expect(autoPass).toHaveAttribute(
    "title",
    /verstärktem Fensterhalt gesperrt/,
  );
  await page
    .getByRole("button", { name: "Fensterhalt reduzieren", exact: true })
    .click();
  await expect(autoPass).toBeEnabled();
  await autoPass.click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-auto-pass-enabled",
    "true",
  );
});
