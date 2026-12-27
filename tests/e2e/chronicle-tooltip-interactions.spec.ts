import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { expect, test, type Page } from "@playwright/test";
import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
} from "../../packages/engine/src/index";

const webDirectory = new URL("../../apps/web/", import.meta.url);
const stylesheetUrl = new URL("app/globals.css", webDirectory);
const stylesheet = readFileSync(stylesheetUrl, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, relative: string) =>
    readFileSync(new URL(relative, stylesheetUrl), "utf8"),
);
let script: string;
test.beforeAll(async () => {
  const bundle = await build({
    stdin: {
      resolveDir: fileURLToPath(webDirectory),
      loader: "tsx",
      contents: `
        import {createRoot} from "react-dom/client";
        import {useState} from "react";
        import {IntlProvider} from "use-intl/react";
        import de from "./messages/de.json";
        import en from "./messages/en.json";
        import fr from "./messages/fr.json";
        import {ChroniclePanel} from "./features/chronicle/ChroniclePanel";
        import {useMatchWindows} from "./features/match-rail/useMatchWindows";
        import {defaultLayout} from "./features/match-rail/layout";
        import {DEFAULT_REPLAY_BOARD_SETTINGS} from "./features/replay/replay-board-settings";
        import {ReplayBoard} from "./features/replay/ReplayBoard";
        import {CardTooltipSettingsContext} from "./features/cards/card-display-settings";
        const config = window.fixtureConfig;
        const card = {catalogCardId:688,engineCardId:688,title:"The Next Big Contract",
          side:"corp",type:"agenda",subtypes:[],faction:"neutral_demo",
          setId:"maintenance-window",setName:"Maintenance Window",collectorNumber:"MW-C33",
          text:"Independent loaded rules for the tooltip.",numeric:{advancementRequirement:3,agendaPoints:1},
          statuses:{},blockReasons:[]};
        const event = {eventId:158,type:"steal_agenda",stateVersionBefore:157,stateVersionAfter:158,
          stateHashAfter:"fnv1a:fixture",publicPayload:{actor:"runner",actionType:"steal_agenda",
          serverLabel:"R&D",serverId:"rd",agendaPoints:1,cardDefinitionId:688,title:card.title}};
        const redacted = {...event,eventId:159,type:"install_card",publicPayload:{
          actor:"corp",actionType:"install_card",hiddenZoneBarrier:true,redactedKind:"installed_card",
          cardDefinitionId:688,title:"Private identity must stay hidden"}};
        function ReplayFixture(props) {
          const rail=useMatchWindows("example",false,"black",defaultLayout,()=>true,()=>{});
          return <ReplayBoard {...props} openHands rail={rail} matchId="example" mode="human_vs_human"
            playerBars inlineRun={false} topbarHeight={0} chronicleWidth="wide"
            gameplay={{handPlacement:"desktop",resourceStripMode:"auto"}}
            settings={{...DEFAULT_REPLAY_BOARD_SETTINGS,cardDisplayMode:"text-card",chronicleDetailMode:"simple"}}/>;
        }
        function Fixture() {
          const [loaded,setLoaded]=useState(config.state==="loaded");
          const [requests,setRequests]=useState(0);
          const props={events:[config.state==="redacted"?redacted:event],side:config.side,
            cardDetailsById:loaded||config.state==="redacted"?{688:card}:{},
            cardPresentationsById:{688:{title:card.title,type:"agenda"}},
            cardDetailRequests:{failedDetailIds:new Set(config.state==="error"?[688]:[]),
              requestCardDetail:()=>setRequests(n=>n+1)},
            displayMode:"text-card",detailMode:"simple",cardLanguage:"en",onFocusCard:()=>{}};
          return <IntlProvider locale={config.locale} messages={{de,en,fr}[config.locale]} timeZone="UTC">
            <CardTooltipSettingsContext.Provider value={{language:"en",mode:"simple",hoverOpenDelayMs:100}}>
              <button onClick={()=>setLoaded(true)}>Load details</button>
              <output data-testid="requests">{requests}</output>
              {config.replay?<ReplayFixture frame={config.frame} perspective={config.side} displayNames={{}}
                publicEvents={props.events}
                cardPresentationsById={props.cardPresentationsById} cardPresentationStatus="ready"
                cardDetailsById={props.cardDetailsById}
              />:<ChroniclePanel {...props}/>}
              <button>After chronicle</button>
            </CardTooltipSettingsContext.Provider>
          </IntlProvider>;
        }
        const doc=config.frameDocument?document.querySelector("iframe").contentDocument:document;
        doc.head.innerHTML="<style>"+config.css+"</style>";
        doc.body.innerHTML='<div id="fixture-root"></div>';
        createRoot(doc.getElementById("fixture-root")).render(<Fixture/>);
      `,
    },
    bundle: true,
    write: false,
    outfile: "chronicle-tooltip.js",
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "silent",
  });
  script = bundle.outputFiles.find((file) => file.path.endsWith(".js"))!.text;
});

async function mount(
  page: Page,
  options: {
    locale?: "de" | "en" | "fr";
    side?: "corp" | "runner";
    state?: "loaded" | "loading" | "error" | "redacted";
    replay?: boolean;
    frameDocument?: boolean;
  } = {},
) {
  const state = createGameAfterSetup({ seed: "chronicle-browser-replay" });
  const frame = {
    index: 0,
    stateVersion: state.stateVersion,
    stateHash: hashState(state),
    stateHashVerified: true,
    activeSide: state.activeSide,
    phase: state.phase,
    timingPoint: state.timingPoint,
    playerViews: {
      corp: getPlayerView(state, "corp"),
      runner: getPlayerView(state, "runner"),
    },
  };
  await page.setContent(
    options.frameDocument
      ? '<iframe title="Separate chronicle" style="width:100%;height:800px"></iframe>'
      : '<div id="fixture-root"></div>',
  );
  if (options.frameDocument)
    await expect(page.frameLocator("iframe").locator("body")).toBeAttached();
  await page.evaluate(
    (config) => {
      Object.assign(window, {
        fixtureConfig: { ...config, frame: JSON.parse(config.frameJson) },
      });
    },
    {
      locale: "en",
      side: "runner",
      state: "loaded",
      ...options,
      frameJson: JSON.stringify(frame),
      css: stylesheet,
    },
  );
  await page.addScriptTag({ content: script });
  const surface = options.frameDocument ? page.frameLocator("iframe") : page;
  await expect(
    surface.getByRole("button", { name: "After chronicle" }),
  ).toBeVisible();
  return surface;
}

async function expectLinked(
  trigger: ReturnType<Page["getByRole"]>,
  tooltip: ReturnType<Page["getByRole"]>,
) {
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveAttribute(
    "id",
    (await trigger.getAttribute("aria-describedby"))!,
  );
  await expect(trigger).not.toHaveAttribute("title");
  await expect(tooltip).toContainText(
    "Independent loaded rules for the tooltip.",
  );
}

for (const locale of ["de", "en", "fr"] as const) {
  for (const side of ["corp", "runner"] as const) {
    test(`Chronik: Hover, Portal, Tastaturfokus und Schließen in ${locale} für ${side}`, async ({
      page,
    }) => {
      const surface = await mount(page, { locale, side });
      const trigger = surface
        .getByRole("button", { name: /The Next Big Contract/ })
        .first();
      const tooltip = surface.getByRole("tooltip");
      await expect(tooltip).toHaveCount(0);
      await trigger.hover();
      await expectLinked(trigger, tooltip);
      if (locale === "en" && side === "runner")
        await page.screenshot({
          path: test.info().outputPath("chronicle-tooltip.png"),
        });
      expect(
        await tooltip.evaluate(
          (element) => element.parentElement === element.ownerDocument.body,
        ),
      ).toBe(true);
      await tooltip.hover();
      await expect(tooltip).toBeVisible();
      await page.mouse.move(1, 1);
      await expect(tooltip).toHaveCount(0);
      await surface.getByRole("button", { name: "Load details" }).focus();
      for (
        let step = 0;
        step < 12 &&
        !(await trigger.evaluate(
          (el) => el === el.ownerDocument.activeElement,
        ));
        step++
      )
        await page.keyboard.press("Tab");
      await expect(trigger).toBeFocused();
      await expectLinked(trigger, tooltip);
      await page.keyboard.press("Tab");
      await expect(tooltip).toHaveCount(0);
    });
  }
}

for (const state of ["loading", "error"] as const) {
  test(`Chronik: ${state} bleibt bedienbar und lädt die richtige Karte nach`, async ({
    page,
  }) => {
    const surface = await mount(page, { state });
    const trigger = surface
      .getByRole("button", { name: /The Next Big Contract/ })
      .first();
    await trigger.hover();
    const tooltip = surface.getByRole("tooltip");
    await expect(
      tooltip.getByRole(state === "error" ? "alert" : "status"),
    ).toBeVisible();
    await expect(trigger).toBeEnabled();
    await expect(surface.getByTestId("requests")).not.toHaveText("0");
    await surface.getByRole("button", { name: "Load details" }).click();
    await trigger.hover();
    await expectLinked(trigger, tooltip);
    await expect(tooltip.getByRole("status")).toHaveCount(0);
    await expect(tooltip.getByRole("alert")).toHaveCount(0);
  });
}

test("Chronik: Portal bleibt im Dokument seines Auslösers", async ({
  page,
}) => {
  const surface = await mount(page, { frameDocument: true });
  const trigger = surface
    .getByRole("button", { name: /The Next Big Contract/ })
    .first();
  await trigger.hover();
  await expectLinked(trigger, surface.getByRole("tooltip"));
  await expect(page.locator("body > [role=tooltip]")).toHaveCount(0);
  expect(
    await surface
      .getByRole("tooltip")
      .evaluate(
        (element) => element.parentElement === element.ownerDocument.body,
      ),
  ).toBe(true);
});

test("Replay: geladene Kartendetails erreichen den echten Hover- und Fokus-Tooltip", async ({
  page,
}) => {
  const surface = await mount(page, { replay: true });
  await expect(surface.locator(".opponentBar.side-corp")).toBeVisible();
  await expect(surface.locator(".handValues.side-runner")).toBeVisible();
  await expect(surface.locator(".matchRail .chroniclePanel")).toBeVisible();
  await expect(surface.locator(".replayStatePanel")).toBeVisible();
  const trigger = surface
    .getByRole("button", { name: /The Next Big Contract/ })
    .first();
  await trigger.hover();
  await expectLinked(trigger, surface.getByRole("tooltip"));
  await page.mouse.move(1, 1);
  await expect(surface.getByRole("tooltip")).toHaveCount(0);
  await trigger.focus();
  await expectLinked(trigger, surface.getByRole("tooltip"));
});

for (const replay of [false, true]) {
  test(`${replay ? "Replay" : "Chronik"}: redigierte Identität öffnet trotz Detailcache keinen Tooltip`, async ({
    page,
  }) => {
    const surface = await mount(page, { state: "redacted", replay });
    await expect(
      surface.getByText("Private identity must stay hidden"),
    ).toHaveCount(0);
    await expect(
      surface.locator('[aria-describedby^="chronicle-card-tooltip-"]'),
    ).toHaveCount(0);
    await expect(surface.getByRole("tooltip")).toHaveCount(0);
  });
}
