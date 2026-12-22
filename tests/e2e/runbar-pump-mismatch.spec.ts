import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type Page } from "@playwright/test";
import { build } from "esbuild";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
} from "../../packages/engine/src/index";
import {
  apply,
  installRunnerProgramForTest,
  putCorpIceOnServer,
  setCardCounterForTest,
  toRunnerTurnFromCorpMain,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS } from "../../packages/shared/src/index";

const web = new URL("../../apps/web/", import.meta.url);
const css = ["tokens", "base", "shell", "run-timeline", "theme"]
  .map((file) => readFileSync(new URL(`app/styles/${file}.css`, web), "utf8"))
  .join("\n");

let script: string;
let fixtureCss: string;
test.beforeAll(async () => {
  const bundle = await build({
    stdin: {
      resolveDir: fileURLToPath(web),
      loader: "tsx",
      contents: `
        import {createRoot} from "react-dom/client";
        import {useState} from "react";
        import {IntlProvider} from "use-intl/react";
        import messages from "./messages/de.json";
        import {runWindowActions} from "./app/action-board-ui";
        import {RunTimelineOverlay} from "./features/game-board/RunTimelineOverlay";
        function Fixture() {
          const [submitted,setSubmitted]=useState(null);
          const view=window.fixture;
          return <IntlProvider locale="de" messages={messages} timeZone="UTC">
            <RunTimelineOverlay inline portal={false} view={view}
              legalActions={view.legalActions} runActions={runWindowActions(view, view.legalActions)}
              cardDetailsById={{}} actionDisabled={false} corpRunAutoPassActive={false}
              onAction={action=>setSubmitted({actionId:action.actionId,costs:action.costs})}
              onChoiceOption={()=>{}} onCorpRunAutoPassEnabled={()=>{}} />
            <output data-testid="submitted-action">{submitted && JSON.stringify(submitted)}</output>
          </IntlProvider>;
        }
        createRoot(document.querySelector("main")).render(<Fixture />);
      `,
    },
    bundle: true,
    outfile: "runbar.js",
    write: false,
    format: "iife",
    platform: "browser",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
  });
  script = bundle.outputFiles.find((file) => file.path.endsWith(".js"))!.text;
  fixtureCss = bundle.outputFiles.find((file) =>
    file.path.endsWith(".css"),
  )!.text;
});

function encounter(
  programs: number[],
  iceDefinitionId: number,
  stealthBits?: number,
) {
  const programIds = stealthBits === undefined ? programs : [...programs, 223];
  let state = createGameAfterSetup({
    seed: `runbar-pump-${programs.join("-")}-${iceDefinitionId}-${stealthBits}`,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        ...programIds.map((id) => ({ id, quantity: 1 })),
      ],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: iceDefinitionId, quantity: 1 },
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 8;
  state.corp.credits = 15;
  const installed = programs.map((id) =>
    installRunnerProgramForTest(state, id),
  );
  if (stealthBits !== undefined) {
    const stealth = installRunnerProgramForTest(state, 223);
    setCardCounterForTest(state, stealth, "bit", stealthBits);
  }
  const ice = putCorpIceOnServer(state, "rd", iceDefinitionId);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  state = apply(state, "corp", (a) => a.type === "rez_ice" && a.source === ice);
  return { state, installed };
}

async function mount(
  page: Page,
  view: ReturnType<typeof buildMatchPlayerOffer>,
) {
  const origin = "https://netgrid-runbar.test";
  await page.route(origin + "/**", (route) =>
    new URL(route.request().url()).pathname === "/"
      ? route.fulfill({
          contentType: "text/html",
          body: '<!doctype html><html data-theme="white"><body><main></main></body></html>',
        })
      : route.abort(),
  );
  await page.goto(origin);
  await page.addStyleTag({ content: css + fixtureCss });
  await page.addScriptTag({
    content: `window.fixture=${JSON.stringify(view)};\n${script}`,
  });
  return page.getByTestId("run-action-bar");
}

test("warns on the incompatible AutoGrynd pump without blocking pointer or keyboard submission", async ({
  page,
}) => {
  const {
    state,
    installed: [cyph, grynd],
  } = encounter([1178, 1179], 704);
  const native = getPlayerView(state, "runner");
  expect(native.run?.encounteredIce).toMatchObject({
    definitionId: 704,
    strength: 1,
  });
  for (const id of [cyph, grynd]) {
    expect(
      native.own.rig?.find((card) => card.instanceId === id)?.strength,
    ).toBe(0);
    expect(
      native.legalActions.some(
        (a) => a.source === id && a.type === "break_subroutine",
      ),
    ).toBe(false);
  }
  expect(
    getPlayerView(state, "corp").run?.mismatchedPumpBreakerIds,
  ).toBeUndefined();
  const offer = buildMatchPlayerOffer(native);
  const wallPump = offer.legalActions.find(
    (a) => a.source === grynd && a.type === "pump_breaker",
  );
  const gatePump = offer.legalActions.find(
    (a) => a.source === cyph && a.type === "pump_breaker",
  );
  expect(wallPump?.costs).toEqual([{ credits: 1 }]);
  expect(gatePump?.costs).toEqual(wallPump?.costs);
  const bar = await mount(page, offer);
  const wall = bar
    .locator('button[data-action-type="pump_breaker"]')
    .filter({ hasText: /AutoGrynd.*\+1/i });
  const gate = bar
    .locator('button[data-action-type="pump_breaker"]')
    .filter({ hasText: /AutoCyph.*\+1/i });
  await expect(wall).toBeEnabled();
  await expect(gate).toBeEnabled();
  await expect(wall).toHaveAttribute("data-action-tone", "warning");
  await expect(gate).not.toHaveAttribute("data-action-tone", "warning");
  const background = (button: typeof wall) =>
    button.evaluate((element) => getComputedStyle(element).backgroundColor);
  expect(await background(wall)).not.toBe(await background(gate));
  await page
    .locator("html")
    .evaluate((root) => root.removeAttribute("data-theme"));
  expect(await background(wall)).not.toBe(await background(gate));
  const submitted = page.getByTestId("submitted-action");
  await wall.click();
  await expect(submitted).toHaveText(
    JSON.stringify({ actionId: wallPump!.actionId, costs: wallPump!.costs }),
  );
  await gate.click();
  await expect(submitted).toHaveText(
    JSON.stringify({ actionId: gatePump!.actionId, costs: gatePump!.costs }),
  );
  await wall.focus();
  await expect(wall).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(submitted).toHaveText(
    JSON.stringify({ actionId: wallPump!.actionId, costs: wallPump!.costs }),
  );

  const pumped = apply(
    state,
    "runner",
    (a) => a.type === "pump_breaker" && a.source === cyph,
  );
  const nextBar = await mount(
    page,
    buildMatchPlayerOffer(getPlayerView(pumped, "runner")),
  );
  const stillOffered = nextBar
    .locator('button[data-action-type="pump_breaker"]')
    .filter({ hasText: /AutoCyph.*\+1/i });
  await expect(stillOffered).toHaveAttribute("data-action-tone", "warning");
  const wrongFamily = nextBar
    .locator('button[data-action-type="pump_breaker"]')
    .filter({ hasText: /AutoGrynd.*\+1/i });
  await expect(wrongFamily).toBeEnabled();
  await expect(wrongFamily).toHaveAttribute("data-action-tone", "warning");
  expect(await background(wrongFamily)).toBe(await background(stillOffered));
  await page
    .locator("html")
    .evaluate((root) => root.removeAttribute("data-theme"));
  expect(await background(wrongFamily)).toBe(await background(stillOffered));
});

test("Redirector cannot pump without Stealth credit and keeps the normal tone with one", async ({
  page,
}) => {
  const empty = encounter([1192], 704, 0);
  const funded = encounter([1192], 704, 1);
  const emptyOffer = buildMatchPlayerOffer(
    getPlayerView(empty.state, "runner"),
  );
  const fundedOffer = buildMatchPlayerOffer(
    getPlayerView(funded.state, "runner"),
  );
  expect(emptyOffer.legalActions.some((a) => a.type === "pump_breaker")).toBe(
    false,
  );
  const fundedPump = fundedOffer.legalActions.find(
    (a) => a.type === "pump_breaker",
  );
  expect(fundedPump?.costs).toEqual([{ credits: 1 }]);
  const emptyBar = await mount(page, emptyOffer);
  await expect(emptyBar).toBeVisible();
  await expect(
    emptyBar
      .locator('button[data-action-type="pump_breaker"]')
      .filter({ hasText: /(Redirector|Umleiter).*\+1/i }),
  ).toHaveCount(0);
  const bar = await mount(page, fundedOffer);
  const button = bar
    .locator('button[data-action-type="pump_breaker"]')
    .filter({ hasText: /(Redirector|Umleiter).*\+1/i });
  await expect(button).toBeEnabled();
  await expect(button).not.toHaveAttribute("data-action-tone", "warning");
  await button.click();
  await expect(page.getByTestId("submitted-action")).toHaveText(
    JSON.stringify({
      actionId: fundedPump!.actionId,
      costs: fundedPump!.costs,
    }),
  );
});
