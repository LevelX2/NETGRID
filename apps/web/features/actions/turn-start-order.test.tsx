import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
import {
  CARD,
  CLIENTS,
  PAWNSHOP,
  paidTurn,
  choose,
  assertReplay,
  apply,
  offer,
  fixture,
  endTurn,
  install,
} from "../../../../tests/maintenance-window/lena-pays-on-time/fixture";
import {
  MECHANIC_SMOKE_GAMES,
  scoreCorpAgendaForTest,
  setCardCounterForTest,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { PlayerView } from "../../lib/presented-player-view";
import { fieldCardChoiceInfo } from "../../app/action-board-ui";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CardView } from "../cards/CardView";
import { LegalActionsPanel } from "./LegalActionsPanel";
import {
  automaticTurnStartOrderSelection,
  parseTurnStartOrderPreferences,
  turnStartOrderSourceId,
  turnStartOrderStorageKey,
} from "./turn-start-order";
import {
  TurnStartOrderPreferencesContext,
  type TurnStartOrderSettings,
} from "./TurnStartOrderPreferences";

const languages = [
  {
    locale: "de",
    messages: de,
    title: "Effekte am Zugbeginn",
    first: "Vorher",
    any: "Egal",
    last: "Nachher",
    ask: "Jedes Mal fragen",
    resolve: "Effekt auslösen",
    source: "Lena Pays on Time",
  },
  {
    locale: "en",
    messages: en,
    title: "Start-of-turn effects",
    first: "Before",
    any: "Any order",
    last: "After",
    ask: "Ask each time",
    resolve: "Resolve effect",
    source: "Lena Pays on Time",
  },
  {
    locale: "fr",
    messages: fr,
    title: "Effets de début de tour",
    first: "Avant",
    any: "Peu importe",
    last: "Après",
    ask: "Demander à chaque fois",
    resolve: "Résoudre l’effet",
    source: "Lena Pays on Time",
  },
] as const;
const presentations = Object.fromEntries(
  listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
);
function nativeView(cards = [CARD, CLIENTS]) {
  return getPlayerView(paidTurn(cards).state, "runner");
}
function settings(
  preferences: TurnStartOrderSettings["preferences"] = {},
): TurnStartOrderSettings {
  return {
    side: "runner",
    preferences,
    ready: true,
    error: false,
    setPreference: vi.fn(),
    reset: vi.fn(),
  };
}
function render(
  view: PlayerView,
  language: (typeof languages)[number],
  menu = false,
) {
  const noop = vi.fn();
  const card = view.own.rig!.find(
    (candidate) => candidate.definitionId === CARD,
  )!;
  const props: ComponentProps<typeof LegalActionsPanel> = {
    cardPreview: {
      cardDetailsById: {},
      cardDetailRequests: { failedDetailIds: new Set(), requestCardDetail: () => {} },
      displayMode: "placeholder",
      onFocusCard: () => {},
    },
    view,
    primaryActions: view.legalActions,
    contextualActions: [],
    selectedContext: null,
    hasHiddenContextActions: false,
    actionCapacities: { corp: 3, runner: 4 },
    priorityWindowHoldEnabled: false,
    disabled: false,
    selectedDiscardOptionIds: [],
    selectedFieldCardChoiceOptionIds: [],
    onAction: noop,
    onChoiceOption: noop,
    onChoiceOptions: noop,
    onDiscardChoiceToggle: noop,
    onFieldCardChoiceClear: noop,
    onPriorityWindowHoldEnabled: noop,
    enrichCard: (c) => c,
    connection: "online",
    onClearContext: noop,
  };
  return renderToStaticMarkup(
    <IntlProvider
      locale={language.locale}
      messages={language.messages}
      timeZone="Europe/Berlin"
    >
      <CatalogCardPresentationsProvider value={presentations}>
        <TurnStartOrderPreferencesContext.Provider
          value={settings({ [card.instanceId]: "last" })}
        >
          {menu ? (
            <CardView
              card={card}
              displayMode="text-card"
              selected
              actions={[]}
              onAction={noop}
              onActionContextSelect={noop}
            />
          ) : (
            <LegalActionsPanel {...props} />
          )}
        </TurnStartOrderPreferencesContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

describe("remembered turn-start order", () => {
  it("uses the same preference contract for Corp sources and stops at their follow-up choice", () => {
    let state = MECHANIC_SMOKE_GAMES.counterRecurring(
      "corp-preferred-start-order",
    );
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    state.corp.maxHandSize = 100;
    const employee = scoreCorpAgendaForTest(state, 411);
    const detroit = scoreCorpAgendaForTest(state, 410);
    setCardCounterForTest(state, detroit, "bit", 2);
    const initial = structuredClone(state);
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "end_turn"),
    );
    for (const numbered of [false, true]) {
      const native = getPlayerView(state, "corp");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      expect(view.pendingChoice?.presentationKey).toBe("turn_start_order");
      expect(
        view.own.scoreArea.find((c) => c.instanceId === employee)
          ?.turnStartOrderSide,
      ).toBe("corp");
      const next = automaticTurnStartOrderSelection(view, "corp", {
        [employee]: "first",
      });
      expect(next?.optionId).toBe(
        view.pendingChoice!.options.find((o) => o.value === employee)!.id,
      );
    }
    const next = automaticTurnStartOrderSelection(
      getPlayerView(state, "corp"),
      "corp",
      { [employee]: "first" },
    )!;
    state = choose(state, String(next.optionId));
    expect(state.pendingChoice?.source).toContain(
      "scored_agenda.start_draw_choice",
    );
    expect(
      automaticTurnStartOrderSelection(getPlayerView(state, "corp"), "corp", {
        [employee]: "first",
      }),
    ).toBeUndefined();
    assertReplay(initial, state);
  });

  it("scopes storage by match and player and rejects malformed preferences", () => {
    expect(turnStartOrderStorageKey("match:one", "runner")).not.toBe(
      turnStartOrderStorageKey("match:one", "corp"),
    );
    expect(turnStartOrderStorageKey("match:one", "runner")).not.toBe(
      turnStartOrderStorageKey("match:two", "runner"),
    );
    expect(parseTurnStartOrderPreferences(null)).toEqual({});
    expect(
      parseTurnStartOrderPreferences(
        '{"copy-a":"first","copy-b":"last","copy-c":"any"}',
      ),
    ).toEqual({ "copy-a": "first", "copy-b": "last", "copy-c": "any" });
    for (const value of [
      "null",
      "[]",
      "1",
      '{"a":"ask"}',
      '{"":"first"}',
      '{"a":true}',
      '{"a":["first"]}',
      "invalid",
    ])
      expect(() => parseTurnStartOrderPreferences(value)).toThrow();
  });

  it.each([false, true])(
    "uses current legal actions and bound option IDs (numbered: %s)",
    (numbered) => {
      const f = paidTurn([CARD, CLIENTS]);
      const native = getPlayerView(f.state, "runner");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const source = f.sources[0]!;
      expect(
        automaticTurnStartOrderSelection(view, "runner", {}),
      ).toBeUndefined();
      const first = automaticTurnStartOrderSelection(view, "runner", {
        [source]: "first",
      })!;
      expect(first.action).toBe(
        view.legalActions.find((a) => a.type === "resolve_choice"),
      );
      expect(first.optionId).toBe(
        view.pendingChoice!.options.find((o) => o.value === source)!.id,
      );
      const last = automaticTurnStartOrderSelection(view, "runner", {
        [source]: "last",
      });
      expect(last).toBeUndefined();
      expect(
        automaticTurnStartOrderSelection(view, "corp", { [source]: "first" }),
      ).toBeUndefined();
      expect(
        automaticTurnStartOrderSelection(
          { ...view, stateVersion: view.stateVersion + 1 },
          "runner",
          { [source]: "first" },
        ),
      ).toBeUndefined();
      expect(
        automaticTurnStartOrderSelection(
          { ...view, legalActions: [] },
          "runner",
          { [source]: "first" },
        ),
      ).toBeUndefined();
      if (numbered) {
        const result = applyMatchActionOffer(f.state, {
          matchId: f.state.matchId,
          side: "runner",
          clientKnownStateVersion: view.stateVersion,
          clientKnownMatchVersion: 1,
          idempotencyKey: "remembered-order",
          actionId: Number(first.action.actionId),
          selectedChoices: {
            choiceId: Number(first.choiceId),
            selectedOptionIds: [Number(first.optionId)],
          },
        });
        expect(result.ok).toBe(true);
        if (!result.ok) throw Error(JSON.stringify(result.error));
        expect(result.state.pendingChoice).toBeUndefined();
        expect(result.state.runner.credits).toBe(f.state.runner.credits + 2);
        assertReplay(f.before, result.state);
        const stale = applyMatchActionOffer(result.state, {
          matchId: f.state.matchId,
          side: "runner",
          clientKnownStateVersion: view.stateVersion,
          clientKnownMatchVersion: 1,
          idempotencyKey: "stale-order",
          actionId: Number(first.action.actionId),
          selectedChoices: {
            choiceId: Number(first.choiceId),
            selectedOptionIds: [Number(first.optionId)],
          },
        });
        expect(stale.ok).toBe(false);
      }
    },
  );

  it("resolves tied automatic priorities in a stable source order and ignores unrelated or unavailable sources", () => {
    const view = nativeView([CARD, CARD, CLIENTS]);
    const [a, b, c] = view.pendingChoice!.options;
    const sourceA = turnStartOrderSourceId(a!);
    const sourceB = turnStartOrderSourceId(b!);
    const sourceC = turnStartOrderSourceId(c!);
    expect(
      automaticTurnStartOrderSelection(view, "runner", {
        [sourceA]: "first",
        [sourceB]: "first",
      })?.optionId,
    ).toBe(
      [a!, b!].sort((left, right) =>
        turnStartOrderSourceId(left) < turnStartOrderSourceId(right) ? -1 : 1,
      )[0]!.id,
    );
    expect(
      automaticTurnStartOrderSelection(view, "runner", { [sourceC]: "last" }),
    ).toBeUndefined();
    expect(
      automaticTurnStartOrderSelection(view, "runner", {
        uninstalled: "first",
      }),
    ).toBeUndefined();
    const preference = { [sourceA]: "first" } as const;
    expect(
      automaticTurnStartOrderSelection(view, "runner", preference)?.optionId,
    ).toBe(a!.id);
    a!.selectable = false;
    expect(
      automaticTurnStartOrderSelection(view, "runner", preference),
    ).toBeUndefined();
    expect(() => turnStartOrderSourceId({ ...b!, value: 1 })).toThrow(
      "turn_start_order_source_binding_invalid",
    );
  });

  it("uses Before, Any order, Ask, After and keeps even a single offered Ask manual", () => {
    const view = nativeView([CARD, CARD, CLIENTS]);
    const [a, b, c] = view.pendingChoice!.options;
    const sourceA = turnStartOrderSourceId(a!);
    const sourceB = turnStartOrderSourceId(b!);
    const sourceC = turnStartOrderSourceId(c!);
    expect(
      automaticTurnStartOrderSelection(view, "runner", {
        [sourceA]: "last",
        [sourceB]: "any",
        [sourceC]: "first",
      })?.optionId,
    ).toBe(c!.id);
    expect(
      automaticTurnStartOrderSelection(view, "runner", {
        [sourceA]: "last",
        [sourceB]: "any",
      })?.optionId,
    ).toBe(b!.id);
    expect(
      automaticTurnStartOrderSelection(view, "runner", {
        [sourceA]: "last",
        [sourceB]: "last",
      }),
    ).toBeUndefined();
    for (const preference of ["first", "any", "last"] as const) {
      const preferences = {
        [sourceA]: preference,
        [sourceB]: preference,
        [sourceC]: preference,
      };
      const next = automaticTurnStartOrderSelection(
        view,
        "runner",
        preferences,
      )!;
      const reversed = {
        ...view,
        pendingChoice: {
          ...view.pendingChoice!,
          options: [...view.pendingChoice!.options].reverse(),
        },
      };
      expect(
        automaticTurnStartOrderSelection(reversed, "runner", preferences)
          ?.optionId,
      ).toBe(next.optionId);
    }
  });

  it("stops at a subsequent target or decline choice instead of deciding it", () => {
    const f = paidTurn([CARD, PAWNSHOP]);
    const pawnshop = f.state.runner.rig.resources.find(
      (id) => f.state.cardInstances[id]!.definitionId === PAWNSHOP,
    )!;
    const view = getPlayerView(f.state, "runner");
    const next = automaticTurnStartOrderSelection(view, "runner", {
      [pawnshop]: "first",
    })!;
    const state = choose(f.state, String(next.optionId));
    expect(state.pendingChoice).toBeDefined();
    expect(state.pendingChoice!.presentationKey).not.toBe("turn_start_order");
    expect(
      automaticTurnStartOrderSelection(
        getPlayerView(state, "runner"),
        "runner",
        { [pawnshop]: "first" },
      ),
    ).toBeUndefined();
  });

  it("projects capability before income is due and does not expose it on hidden or uninstalled cards", () => {
    const f = fixture();
    const source = f.sources[0]!;
    let view = getPlayerView(f.state, "runner");
    expect(
      view.own.gripOrHq.find((c) => c.instanceId === source)
        ?.turnStartOrderSide,
    ).toBeUndefined();
    const state = install(endTurn(f.state, "corp"), source);
    view = getPlayerView(state, "runner");
    expect(
      view.own.rig!.find((c) => c.instanceId === source)?.turnStartOrderSide,
    ).toBe("runner");
    expect(view.pendingChoice).toBeUndefined();
    expect(render(view, languages[0]!, true)).toContain(
      'data-testid="card-action-marker"',
    );
  });

  it.each(languages)(
    "renders the real selection and a no-action card menu in $locale for native and numbered views",
    (language) => {
      for (const numbered of [false, true]) {
        const native = nativeView();
        const view = numbered ? buildMatchPlayerOffer(native) : native;
        const panel = render(view, language);
        expect(panel).toContain('data-testid="turn-start-order-panel"');
        for (const text of [
          language.title,
          language.first,
          language.any,
          language.last,
          language.ask,
          language.resolve,
          language.source,
        ])
          expect(panel).toContain(text);
        expect(panel).not.toContain("Feldkarte auswählen");
        expect(panel).not.toContain("Auswahl übernehmen");
        const info = fieldCardChoiceInfo(
          view.pendingChoice!,
          [],
          language.locale,
        );
        expect(info.title).toBe(language.title);
        expect(info.submitLabel).toBe(language.resolve);
        const menu = render(view, language, true);
        expect(menu).toContain('data-testid="card-action-marker"');
        expect(menu).toContain('role="menuitemradio"');
        expect(menu).toContain('aria-checked="true"');
        for (const text of [
          language.first,
          language.any,
          language.last,
          language.ask,
        ])
          expect(menu).toContain(text);
      }
    },
  );
});
