import { listPublicCardViews } from "@netgrid/cards/server";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { markupElementTexts } from "../../test-utils/markup";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  installRunnerProgramForTest,
  keepOnlyCorpHqCards,
  moveCorpCardToHq,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  actionButtonLabel,
  isCorpEncounterPassAction,
  runAwareActionButtonLabel,
} from "../../app/action-board-ui";
import type { AppLocale } from "../../i18n/locale";
import type { PlayerView } from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../cards/card-display-settings";
import { RunTimelineOverlay } from "./RunTimelineOverlay";
import { WindowHoldControls } from "../settings/WindowHoldControls";

vi.mock("react-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-dom")>()),
  createPortal: (children: unknown) => children,
}));

const messages = { de, en, fr };
const presentations = Object.fromEntries(
  listPublicCardViews()
    .filter((card) => [491, 624].includes(card.cardDefinitionId))
    .map((card) => [card.cardDefinitionId, card]),
);

function encounter(approach = false) {
  let state = createGameAfterSetup({
    seed: "corp-encounter-pass-presentation",
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        { id: 624, quantity: 1 },
        { id: 491, quantity: 1 },
        ...ONR_V1_1_2K_CORP_DECK.cards.filter((card) => card.id !== 491),
      ],
    },
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [
        { id: 248, quantity: 1 },
        ...ONR_V1_1_2K_RUNNER_DECK.cards.filter((card) => card.id !== 248),
      ],
    },
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  state.corp.credits = 100;
  state.runner.credits = 100;
  const ice = putCorpIceOnServer(state, "hq", 491);
  state.cardInstances[ice]!.strengthModifier = 3;
  installRunnerProgramForTest(state, 248);
  const regulator = moveCorpCardToHq(state, 624);
  state = apply(
    state,
    "corp",
    (action) =>
      action.type === "install_card" &&
      action.payload?.cardId === regulator &&
      action.payload.serverId === "hq",
  );
  state = apply(
    state,
    "corp",
    (action) => action.type === "rez_card" && action.source === regulator,
  );
  keepOnlyCorpHqCards(state, []);
  state = toRunnerTurnFromCorpMain(state);
  state = apply(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "hq",
  );
  if (approach) return { state, ice, regulator };
  state = apply(state, "corp", (action) => action.type === "rez_ice");
  if (state.timingPoint === "run.approach_ice")
    state = apply(state, "corp", (action) => action.type === "decline_rez");
  return { state, ice, regulator };
}

function renderRun(
  view: PlayerView,
  locale: AppLocale,
  disabled = false,
  hold: "off" | "normal" | "reinforced" = "off",
) {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <CatalogCardPresentationsProvider value={presentations}>
        <CardImagePreferenceContext.Provider
          value={{
            cardLanguage: "en",
            cardImageSourcePreference: "netgrid",
            showSetBadges: false,
          }}
        >
          <WindowHoldControls mode={hold} setMode={() => undefined}>
            <RunTimelineOverlay
              view={view}
              legalActions={view.legalActions}
              runActions={view.legalActions}
              cardDetailsById={{}}
              actionDisabled={disabled}
              corpRunAutoPassActive={false}
              onAction={() => undefined}
              onChoiceOption={() => undefined}
              onCorpRunAutoPassEnabled={() => undefined}
            />
          </WindowHoldControls>
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

describe("Corp encounter pass presentation", () => {
  beforeEach(() => vi.stubGlobal("document", { body: {} }));
  afterEach(() => vi.unstubAllGlobals());

  it("disables run auto-pass during reinforced window hold in every language", () => {
    const { state } = encounter(true);
    const view = getPlayerView(state, "corp");
    for (const locale of ["de", "en", "fr"] as const) {
      const markup = renderRun(view, locale, false, "reinforced");
      const button = markup.match(
        /<button[^>]*class="button runAutoPassButton"[^>]*>/,
      )?.[0];
      expect(button).toContain('disabled=""');
      expect(button).toContain("title=");
      const normal = renderRun(view, locale, false, "normal").match(
        /<button[^>]*class="button runAutoPassButton"[^>]*>/,
      )?.[0];
      expect(normal).not.toContain('disabled=""');
    }
  });

  it.each([
    [
      "de",
      "Weiter zum Runner",
      "Jetzt keine weitere Begegnungsfähigkeit nutzen.",
    ],
    ["en", "Let Runner act", "Use no further encounter abilities for now."],
    [
      "fr",
      "Laisser agir le Runner",
      "Ne plus utiliser de capacités de rencontre pour le moment.",
    ],
  ] as const)(
    "separates the pass from card abilities in native and numbered %s views",
    (locale, label, hint) => {
      const { state } = encounter();
      const native = getPlayerView(state, "corp");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const before = structuredClone(view);
        const pass = view.legalActions.find(isCorpEncounterPassAction)!;
        expect(pass).toBeDefined();
        expect(actionButtonLabel(pass, undefined, locale)).toBe(label);
        expect(runAwareActionButtonLabel(view, pass, undefined, locale)).toBe(
          label,
        );
        const markup = renderRun(view, locale);
        const footerIndex = markup.indexOf(
          'data-testid="run-continuation-bar"',
        );
        expect(footerIndex).toBeGreaterThan(
          markup.indexOf('data-testid="run-action-bar"'),
        );

        expect(markup.slice(0, footerIndex)).toContain(
          'data-action-type="activated_card_ability"',
        );
        expect(markup.slice(0, footerIndex)).not.toContain(
          'data-action-type="continue_run"',
        );
        expect(markupElementTexts(markup.slice(footerIndex), "button", {
          name: "data-action-type",
          value: "continue_run",
        })).toEqual([expect.stringContaining(label)]);
        expect(markup.slice(footerIndex)).toContain(`data-tooltip="${hint}`);
        expect(markup).not.toContain("Bezahlte Begegnung");
        expect(renderRun(view, locale, true)).toMatch(
          /<button(?=[^>]*data-action-type="continue_run")(?=[^>]*disabled(?:=""|[\s>]))[^>]*>/,
        );
        expect(view).toEqual(before);
      }
    },
  );

  it("only yields the encounter and leaves the unused regulator available after the next Runner action", () => {
    const { state, ice, regulator } = encounter();
    const before = getPlayerView(state, "corp");
    const passed = apply(state, "corp", isCorpEncounterPassAction);
    const after = getPlayerView(passed, "corp");
    expect(after.run).toMatchObject({
      runId: before.run!.runId,
      attackedServerId: before.run!.attackedServerId,
      phase: before.run!.phase,
      position: before.run!.position,
      encounteredIce: { instanceId: ice },
    });
    expect(before.run!.encounteredIce!.currentEncounterDefenseQuotes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sourceCardInstanceId: regulator }),
      ]),
    );
    expect(after.run!.encounteredIce!.currentEncounterDefenseQuotes).toEqual(
      [],
    );
    expect(passed.corp.servers).toEqual(state.corp.servers);
    expect(passed.cardInstances[ice]).toEqual(state.cardInstances[ice]);
    expect(passed.cardInstances[regulator]).toEqual(
      state.cardInstances[regulator],
    );
    expect(passed.cardInstances[ice]!.counters?.strain).toBeUndefined();
    expect(passed.corp.credits).toBe(state.corp.credits);
    expect(after.legalActions).toEqual([]);
    expect(renderRun(getPlayerView(passed, "runner"), "de")).not.toContain(
      'data-testid="run-continuation-bar"',
    );
    const pumped = apply(
      passed,
      "runner",
      (action) => action.type === "pump_breaker",
    );
    expect(getLegalActions(pumped, "corp")).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "activated_card_ability",
          source: regulator,
        }),
        expect.objectContaining({ type: "continue_run", source: "game_rule" }),
      ]),
    );
  });
});
