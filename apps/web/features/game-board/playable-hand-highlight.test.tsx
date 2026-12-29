import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import type { Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import { markupAttributes } from "../../test-utils/markup";
import {
  initial,
  installCorp,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  runnerInitial,
} from "../../../../tests/maintenance-window/basic-native-batch/fixture";
import { actionMatchesContext } from "../../app/action-board-ui";
import type { AppLocale } from "../../i18n/locale";
import type { PlayerView, SelectionId } from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CardView } from "../cards/CardView";
import { CardImagePreferenceContext } from "../cards/card-display-settings";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import type { CardDisplayMode } from "../settings/settings-model";
import { ActiveRunnerZoneBoard } from "./ActiveRunnerZoneBoard";
import { ActiveServerGrid } from "./ActiveServerGrid";

const messages = { de, en, fr };
const noop = () => {};

function handState(side: Side) {
  const state = side === "corp" ? initial() : runnerInitial(false);
  if (side === "corp") {
    moveCorpCardToHq(state, 596); // Simple Economy Operation
    moveCorpCardToHq(state, 594); // Simple Economy Asset
  } else {
    moveRunnerCardToGrip(state, 595); // Simple Economy Event
    moveRunnerCardToGrip(state, 597); // Simple Fracter (2 credits)
  }
  return state;
}

function renderHand(
  view: PlayerView,
  {
    enabled = true,
    disabled = false,
    mode = "text-card",
    locale = "de",
  }: {
    enabled?: boolean;
    disabled?: boolean;
    mode?: CardDisplayMode;
    locale?: AppLocale;
  } = {},
) {
  const shared = {
    view,
    actionDisabled: disabled,
    playableHandHighlightEnabled: enabled,
    activeHighlight: null,
    selectedActionContext: null,
    selectedDiscardOptionIdSet: new Set<SelectionId>(),
    handCardsStyle: {},
    zoneCardsStyle: {},
    cardDisplayMode: mode,
    boardZoneCollapsedFor: () => false,
    toggleBoardZoneCollapsed: noop,
    cardActionsFor: (card: { instanceId: string }) =>
      view.legalActions.filter((action) =>
        actionMatchesContext(action, {
          kind: "card",
          id: card.instanceId,
          label: "Card",
        }),
      ),
    enrichCard: (card: PlayerView["own"]["gripOrHq"][number]) => card,
    discardOptionForCard: () => null,
    toggleDiscardOption: noop,
    fieldChoiceCardProps: () => ({}),
    onAction: noop,
    onFocus: noop,
    onActionContextSelect: noop,
  };
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <CatalogCardPresentationsProvider value={{}}>
        <CardImagePreferenceContext.Provider
          value={{
            cardLanguage: "en",
            cardImageSourcePreference: "netgrid",
            showSetBadges: false,
          }}
        >
          {view.side === "corp" ? (
            <ActiveServerGrid
              {...shared}
              boardLaneStyle={{}}
              activeRunTargetIds={[]}
              activeRunIceId={null}
              viewedApproachIceId={null}
              viewedInstalledExposeCardId={null}
              exposedCardHighlightIds={new Set<string>()}
              scoreAreaCardsBySide={() => []}
              onSelectActionContext={noop}
            />
          ) : (
            <ActiveRunnerZoneBoard
              {...shared}
              ownRigGroups={[]}
              ownRigCardsStyle={{}}
              paymentSupportPreselection={null}
              onTogglePaymentSupportAbility={noop}
            />
          )}
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

function highlightCount(html: string) {
  return [...html.matchAll(/class="card\b[^"]*\bplayableHandCard\b/g)].length;
}

describe.each(["corp", "runner"] as const)("%s playable hand cards", (side) => {
  it.each(["placeholder", "text-card", "compact"] as const)(
    "marks offered plays and installs in %s, including numbered offers",
    (mode) => {
      const nativeView = getPlayerView(handState(side), side);
      for (const view of [nativeView, buildMatchPlayerOffer(nativeView)]) {
        const before = structuredClone(view);
        const html = renderHand(view, { mode });
        expect(highlightCount(html)).toBe(2);
        const playable = markupAttributes(html, "button", "aria-label").filter(label =>
          label.includes(de.Cards.playableNow),
        );
        const offered = view.own.gripOrHq.filter(card => view.legalActions.some(action =>
          action.source === card.instanceId &&
          ["play_operation", "play_event", "install_card"].includes(action.type),
        ));
        expect(playable).toHaveLength(offered.length);
        for (const card of offered)
          expect(playable.some(label => label.includes(card.title!))).toBe(true);
        expect(view).toEqual(before);
      }
    },
  );

  it("renders the same hand without a human controller or action menu", () => {
    const active = buildMatchPlayerOffer(getPlayerView(handState(side), side));
    const passive = { ...active, legalActions: [] };
    const html = renderHand(passive);
    const cards = (markup: string) => [...markup.matchAll(/class="card\b/g)].length;
    expect(cards(html)).toBeGreaterThan(0);
    expect(cards(html)).toBe(cards(renderHand(active)));
    expect(highlightCount(html)).toBe(0);
    expect(html).not.toMatch(/class="card\b[^"]*\bhasActions\b/);
  });

  it("removes the outline when disabled without removing card actions", () => {
    const view = getPlayerView(handState(side), side);
    for (const options of [{ enabled: false }, { disabled: true }]) {
      const html = renderHand(view, options);
      expect(highlightCount(html)).toBe(0);
      expect([
        ...html.matchAll(/class="card\b[^"]*\bhasActions\b/g),
      ]).toHaveLength(2);
    }
  });

  it("updates from the engine when no clicks remain or it is the other side's turn", () => {
    const state = handState(side);
    expect(highlightCount(renderHand(getPlayerView(state, side)))).toBe(2);
    state[side].clicks = 0;
    expect(highlightCount(renderHand(getPlayerView(state, side)))).toBe(0);
    const opponent = side === "corp" ? "runner" : "corp";
    const waitingState = handState(opponent);
    if (side === "corp") moveCorpCardToHq(waitingState, 596);
    else moveRunnerCardToGrip(waitingState, 595);
    expect(highlightCount(renderHand(getPlayerView(waitingState, side)))).toBe(
      0,
    );
  });
});

it("updates affordability from the current engine offer", () => {
  const state = handState("runner");
  expect(highlightCount(renderHand(getPlayerView(state, "runner")))).toBe(2);
  state.runner.credits = 0;
  expect(highlightCount(renderHand(getPlayerView(state, "runner")))).toBe(1);
});

it("keeps installed cards and opposing hidden cards unmarked", () => {
  const state = installCorp(handState("corp"), 588, "new_remote");
  const html = renderHand(getPlayerView(state, "corp"));
  expect(highlightCount(html)).toBe(2);
  expect(
    [...html.matchAll(/class="card\b[^"]*\bhasActions\b/g)].length,
  ).toBeGreaterThan(2);
  expect(highlightCount(renderHand(getPlayerView(state, "runner")))).toBe(0);
});

it.each(["de", "en", "fr"] as const)(
  "provides the localized playable status in the accessible card name in %s",
  (locale) => {
    const html = renderHand(getPlayerView(handState("runner"), "runner"), {
      locale,
    });
    expect(html).toContain(`, ${messages[locale].Cards.playableNow}`);
  },
);

it("does not mistake target references, repairs, previews or card backs for playable cards", () => {
  const view = getPlayerView(handState("runner"), "runner");
  const card = view.own.gripOrHq.find((entry) => entry.definitionId === 595)!;
  const play = view.legalActions.find(
    (action) => action.source === card.instanceId,
  )!;
  const variants = [
    {
      actions: [
        {
          ...play,
          source: "another-card",
          payload: { cardId: card.instanceId },
        },
      ],
    },
    { actions: [{ ...play, type: "repair_card" as const }] },
    { actions: [play], preview: true },
    { actions: [play], forceCardBack: "runner" as const },
  ];
  for (const props of variants) {
    const html = renderToStaticMarkup(
      <IntlProvider locale="en" messages={en} timeZone="UTC">
        <CardView
          card={card}
          displayMode="text-card"
          highlightPlayableHandCard
          {...props}
        />
      </IntlProvider>,
    );
    expect(highlightCount(html)).toBe(0);
    expect(html).not.toContain(en.Cards.playableNow);
  }
});
