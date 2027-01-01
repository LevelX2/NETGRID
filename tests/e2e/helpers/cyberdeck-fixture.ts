import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import type { Page } from "@playwright/test";

const web = new URL("../../../apps/web/", import.meta.url);
const css = new URL("app/globals.css", web);
const stylesheet = readFileSync(css, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, src: string) => readFileSync(new URL(src, css), "utf8"),
);

export type DeckState = {
  side: "runner" | "corp";
  programs?: number;
  hardware?: number;
  resources?: number;
  modules?: boolean;
  acting?: string[];
  heapActing?: boolean;
  emptyHeap?: boolean;
  heapCount?: number;
  accessDamage?: boolean;
  review?: "archives" | "expose";
  archiveOpen?: number;
  archiveHidden?: number;
  locale?: "de" | "en" | "fr";
  boardView?: "tall" | "wide";
  runAvailable?: boolean;
  ice?: number;
};

let bundle: Promise<string> | undefined;

// The production board with invented cards, driven by window.showDeck.
function script() {
  bundle ??= build({
    stdin: {
      resolveDir: fileURLToPath(web),
      loader: "tsx",
      contents: `
        import { createRoot } from "react-dom/client";
        import { flushSync } from "react-dom";
        import { useState } from "react";
        import { IntlProvider } from "use-intl/react";
        import de from "./messages/de.json";
        import en from "./messages/en.json";
        import fr from "./messages/fr.json";
        import { AccessRevealModal, ExposeReviewModal } from "./features/actions/AccessReviewModals";
        import { BoardField } from "./features/game-board/BoardField";
        import { BoardViewToggle } from "./features/game-board/BoardViewToggle";
        import { BoardLayoutContext, usePhoneBoard } from "./features/game-board/BoardLayout";
        import { groupRunnerRigCards } from "./app/action-board-ui";
        import { CardScaleSettingsContext } from "./features/cards/card-display-settings";
        import { CatalogCardPresentationsProvider } from "./features/catalog/catalog-card-presentations";
        const noop = () => {};
        const NAMES = {
          program: ["Ramme", "Nachschlüssel", "Klinge", "Köder", "Wurm", "Spürhund", "Störsender", "Bohrkopf"],
          hardware: ["Tragbares Deck", "Speicherchip", "Kühlkörper", "Funkmodul", "Zweitdeck"],
          resource: ["Kontakt", "Schwarzes Konto", "Unterschlupf", "Kurier", "Werkstatt"],
        };
        function Fixture() {
          const [state, setState] = useState({ side: "runner" });
          const [selected, select] = useState(null);
          const [done, setDone] = useState("");
          const [boardView, setBoardView] = useState("tall");
          window.showDeck = (next) => flushSync(() => { select(null); setState(next); setBoardView(next.boardView ?? "tall"); });
          const phone = usePhoneBoard();
          const { side, programs = 3, hardware = 2, resources = 2, modules = false,
            acting = [], heapActing = false, locale = "de", ice = 1 } = state;
          const card = (id, type, title, more = {}) => ({
            instanceId: id, type, title, known: true, rezzed: true, owner: "runner", definitionId: 597, ...more });
          const row = (type, count) => Array.from({ length: count }, (_, i) =>
            card(type + "-" + i, type, NAMES[type][i % NAMES[type].length]));
          const rig = [
            ...row("program", programs), ...row("hardware", hardware), ...row("resource", resources),
            ...(modules ? [
              card("daemon", "program", "Daemon"),
              card("guest", "program", "Köder im Daemon", { hostedOn: "daemon" }),
              card("subdaemon", "program", "Subdaemon", { hostedOn: "daemon" }),
              card("nested", "program", "Wurm im Subdaemon", { hostedOn: "subdaemon" }),
              card("collector", "resource", "Rückholfaden"),
            ] : []),
          ];
          const spare = modules ? [card("spare", "program", "Ersatzklinge",
            { programReserve: { sourceCardId: "collector" } })] : [];
          const heap = Array.from({ length: state.emptyHeap ? 0 : (state.heapCount ?? 2) },
            (_, i) => card("heap-" + i, "event", i ? "Schnellzugriff" : "Kaltstart"));
          const action = (id) => ({ actionId: "use-" + id, side, type: "use_ability", source: id,
            label: "Fähigkeit nutzen", costs: [], targetRequirements: [], payload: { cardId: id, cardInstanceId: id } });
          const ids = [...acting, ...(heapActing ? ["heap-0"] : [])];
          const actions = ids.map(action);
          const runner = { gripOrHq: [], heapOrArchives: heap, stackOrRdCount: 28, maxHandSize: 5,
            handCount: 4, deckCount: 28, discardCards: heap, discardCount: heap.length, rig, scoreArea: [],
            memoryUsed: 5, memoryLimit: 7 };
          const archive = Array.from({ length: state.archiveOpen ?? 0 }, (_, i) =>
            card("open-" + i, "operation", "Offen " + i, { owner: "corp" }));
          const discardCount = archive.length + (state.archiveHidden ?? 0);
          if (side === "corp") for (let i = 0; i < state.archiveHidden; i++)
            archive.push(card("secret-" + i, "operation", "Intern " + i, { owner: "corp", rezzed: false }));
          const corp = { gripOrHq: [], heapOrArchives: archive, stackOrRdCount: 30, maxHandSize: 5,
            handCount: 5, deckCount: 30, discardCount, scoreArea: [] };
          const serverIds = ["hq", "rd", "archives", "r1", "r2"];
          if (state.runAvailable) actions.push(...serverIds.map(serverId => ({
            actionId: "run-" + serverId, side, type: "start_run", source: "basic_action",
            label: "Run auf " + serverId, costs: [{clicks: 1}], targetRequirements: [], payload: {serverId}
          })));
          const view = { side, servers: serverIds.map((id) => ({
              id, label: id, root: id === "archives" ? archive : [], ice: Array.from({ length: ice }, (_, i) => ({
                instanceId: "ice-" + id + (i || ""), owner: "corp", known: false })) })),
            own: side === "runner" ? runner : corp, opponent: side === "runner" ? corp : runner,
            specialZones: { setAside: spare, removed: [], removedFromGame: [] }, legalActions: actions };
          const shared = {
            view, desktopHandEnabled: true, actionDisabled: false, playableHandHighlightEnabled: false,
            activeHighlight: null, selectedActionContext: selected, selectedDiscardOptionIdSet: new Set(),
            handCardsStyle: {}, zoneCardsStyle: {}, cardDisplayMode: "text-card",
            boardZoneCollapsedFor: () => false, toggleBoardZoneCollapsed: noop,
            cardActionsFor: (c) => actions.filter((a) => a.source === c.instanceId),
            enrichCard: (c) => c, discardOptionForCard: () => null, toggleDiscardOption: noop,
            fieldChoiceCardProps: () => ({}), onAction: (a) => setDone(a.actionId), onFocus: noop,
            onActionContextSelect: (c) => select((old) => old?.id === c.instanceId ? null
              : { kind: "card", id: c.instanceId, label: c.title }),
          };
          return (
            <IntlProvider locale={locale} messages={{ de, en, fr }[locale]} timeZone="UTC">
              <CatalogCardPresentationsProvider value={{}}>
                <CardScaleSettingsContext.Provider value={{ boardPercent: 100, handPercent: 100, tooltipPercent: 100 }}>
                  <BoardLayoutContext.Provider value={{ phone, boardView, setBoardView }}>
                    <output data-testid="done" style={{ position: "fixed", bottom: 0, left: 0 }}>{done}</output>
                    {state.review === "archives" && <AccessRevealModal
                      reveal={{ eventId: 2, kind: "archives_reveal", actorSide: "runner", viewerSide: side,
                        serverLabel: "Archiv", actions: [], revealedCards: archive, archivesRevealCount: archive.length,
                        status: { kind: "archive", count: archive.length } }}
                      displayMode="text-card" disabled={false} onAction={noop}
                      onDismiss={() => setState({side})} />}
                    {state.review === "expose" && <ExposeReviewModal
                      review={{ eventId: 3, actorSide: "runner", viewerSide: side, cards: archive,
                        title: "Cartes révélées", description: "Cartes des serveurs distants",
                        serverLabels: archive.map((_, i) => "Remote " + (i + 1)) }}
                      displayMode="text-card" onDismiss={() => setState({side})} />}
                    {state.accessDamage && <AccessRevealModal
                      reveal={{ eventId: 1, kind: "access", actorSide: "runner", viewerSide: side,
                        serverLabel: "HQ", accessOrigin: "hq", actions: [],
                        card: card("trap", "node", "Virustestgelände", { owner: "corp", definitionId: undefined }),
                        accessProgress: { serverCardOrigin: "hq", currentAccessGroup: "server_cards",
                          serverCardsAccessed: 2, serverCardsTotal: 2, installedUpgradesAccessed: 1, installedUpgradesTotal: 1 } }}
                      damageImpact={{ eventId: 1, historyRevision: 0, cueId: "hit", sourceLabel: "Virustestgelände",
                        viewerSide: side, damageType: "net", amount: 1, flatline: false, runnerGripBefore: 4, runnerGripAfter: 3 }}
                      displayMode="text-card" disabled={false} onAction={noop} onDismiss={noop}
                      onDamageDismiss={() => setDone("damage-confirmed")} />}
                    <BoardViewToggle />
                    <div className={phone ? "phoneBoard" : ""}><section className="boardPanel">
                      <BoardField
                        shared={shared}
                        winner={null}
                        cardDetailsById={{}}
                        contextualActions={actions}
                        servers={{ showRunActions: true, boardLaneStyle: { "--lane-card-scale": 1 }, activeRunTargetIds: [],
                          activeRunIceId: null, viewedApproachIceId: null, viewedInstalledExposeCardId: null,
                          exposedCardHighlightIds: new Set(), scoreAreaCardsBySide: () => [],
                          onSelectActionContext: noop }}
                        runner={{ ownRigGroups: groupRunnerRigCards(rig, { includeEmptyProgramGroup: true }),
                          ownRigCardsStyle: {}, paymentSupportPreselection: null, onTogglePaymentSupportAbility: noop }}
                      />
                    </section></div>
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
    outfile: "deck.js",
    write: false,
    platform: "browser",
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"development"' },
    logLevel: "silent",
  }).then(
    (result) =>
      result.outputFiles.find((file) => file.path.endsWith(".js"))!.text,
  );
  return bundle;
}

export async function openCyberDeck(
  page: Page,
  size = { width: 1400, height: 900 },
) {
  await page.setViewportSize(size);
  await page.route("https://netgrid.test/", (route) =>
    route.fulfill({ contentType: "text/html", body: '<div id="root"></div>' }),
  );
  await page.goto("https://netgrid.test/");
  await page.addStyleTag({ content: stylesheet });
  await page.addScriptTag({ content: await script() });
}

export function showDeck(page: Page, state: DeckState) {
  return page.evaluate(
    (next) =>
      (window as unknown as { showDeck(state: unknown): void }).showDeck(next),
    state,
  );
}
