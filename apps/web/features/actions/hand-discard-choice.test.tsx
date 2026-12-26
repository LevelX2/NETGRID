import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  apply,
  assertReplay,
  corpFixture,
  offer,
  toRunner,
} from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { moveCorpCardToHq } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { cardSpec as exchange } from "../../../../packages/cards/src/specs/maintenance-window/mw_c83_clearance-exchange.card-spec";
import {
  corpDrawDiscardFixture,
  activateCorpDrawDiscard,
  exactCorpHand,
} from "../../../../packages/engine/src/test-fixtures/corp-draw-discard-fixture";
import {
  isHandDiscardChoice,
  shouldUseCardChoicePanel,
  shouldUseFieldCardChoice,
} from "../../app/action-board-ui";
import type { PlayerView, SelectionId } from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ActiveServerGrid } from "../game-board/ActiveServerGrid";
import { useBoardChoices } from "../game-board/useBoardChoices";
import { LegalActionsPanel } from "./LegalActionsPanel";

const noop = () => {};

function exchangeDiscard() {
  const { state, sourceId } = corpDrawDiscardFixture({
    source: exchange.identity.cardDefinitionId,
  });
  exactCorpHand(state, [635, 622, 628]);
  return activateCorpDrawDiscard(state, sourceId);
}

function renderDiscard(
  view: PlayerView,
  locale: "de" | "en" | "fr",
  selected: SelectionId[] = [],
  disabled = false,
) {
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={{ de, en, fr }[locale]}
      timeZone="Europe/Berlin"
    >
      <LegalActionsPanel
        cardPreview={{
          cardDetailsById: {},
          cardDetailRequests: {
            failedDetailIds: new Set(),
            requestCardDetail: () => {},
          },
          displayMode: "placeholder",
          onFocusCard: () => {},
        }}
        view={view}
        primaryActions={view.legalActions}
        contextualActions={[]}
        selectedContext={null}
        hasHiddenContextActions={false}
        actionCapacities={{ corp: 3, runner: 4 }}
        priorityWindowHoldEnabled={false}
        disabled={disabled}
        selectedDiscardOptionIds={selected}
        selectedFieldCardChoiceOptionIds={[]}
        onAction={noop}
        onChoiceOption={noop}
        onChoiceOptions={noop}
        onDiscardChoiceToggle={noop}
        onFieldCardChoiceClear={noop}
        onPriorityWindowHoldEnabled={noop}
        enrichCard={(card) => card}
        connection="online"
        onClearContext={noop}
      />
    </IntlProvider>,
  );
}

describe("hand discard presentation", () => {
  it.each(["de", "en", "fr"] as const)(
    "routes Clearance Exchange through the turn-end discard list in %s",
    (locale) => {
      const state = exchangeDiscard();
      const nativeView = getPlayerView(state, "corp");
      for (const view of [nativeView, buildMatchPlayerOffer(nativeView)]) {
        const choice = view.pendingChoice!;
        expect(choice.presentationKey).toBe("corp_hand_archive_discard");
        expect(isHandDiscardChoice(choice)).toBe(true);
        expect(shouldUseCardChoicePanel(choice)).toBe(false);
        expect(shouldUseFieldCardChoice(choice, view)).toBe(false);
        const markup = renderDiscard(view, locale);
        expect(markup).toContain('data-testid="discard-choice-panel"');
        expect(markup).not.toContain('role="dialog"');
        expect(
          markup.match(/data-testid="discard-choice-option"/g),
        ).toHaveLength(view.own.gripOrHq.length);
        expect(markup).toContain("0/1");
        expect(markup).not.toContain("[missing choice");
        expect(renderDiscard(view, locale, [choice.options[0]!.id])).toContain(
          "1/1",
        );
      }
    },
  );

  it("binds discard shortcuts to offered answers even when a passive view displays the question", () => {
    const view = buildMatchPlayerOffer(getPlayerView(exchangeDiscard(), "corp"));
    function Hand({ board }: { board: PlayerView }) {
      const { discardOptionForCard, activeDiscardChoice } = useBoardChoices(board, "offer");
      const count = board.own.gripOrHq.filter(card => discardOptionForCard(card)).length;
      return <span>{activeDiscardChoice ? count : 0}</span>;
    }
    expect(renderToStaticMarkup(<Hand board={view} />)).toBe(
      `<span>${view.own.gripOrHq.length}</span>`,
    );
    const passive = { ...view, legalActions: [] };
    expect(passive.pendingChoice).toBeDefined();
    expect(renderToStaticMarkup(<Hand board={passive} />)).toBe("<span>0</span>");
  });

  it("offers the existing Trash shortcut on every HQ card", () => {
    const view = buildMatchPlayerOffer(
      getPlayerView(exchangeDiscard(), "corp"),
    );
    const choice = view.pendingChoice!;
    const selected = choice.options[0]!;
    const markup = renderToStaticMarkup(
      <IntlProvider locale="de" messages={de} timeZone="Europe/Berlin">
        <ActiveServerGrid
          view={view}
          actionDisabled={false}
          activeHighlight={null}
          activeRunTargetIds={[]}
          activeRunIceId={null}
          viewedApproachIceId={null}
          viewedInstalledExposeCardId={null}
          exposedCardHighlightIds={new Set<string>()}
          selectedActionContext={null}
          selectedDiscardOptionIdSet={new Set([selected.id])}
          boardLaneStyle={{}}
          handCardsStyle={{}}
          zoneCardsStyle={{}}
          cardDisplayMode="text-card"
          boardZoneCollapsedFor={() => false}
          toggleBoardZoneCollapsed={noop}
          cardActionsFor={() => []}
          enrichCard={(card) => card}
          scoreAreaCardsBySide={() => []}
          discardOptionForCard={(card) =>
            choice.options.find((option) => option.value === card.instanceId) ??
            null
          }
          toggleDiscardOption={noop}
          fieldChoiceCardProps={() => ({})}
          onAction={noop}
          onFocus={noop}
          onActionContextSelect={noop}
          onSelectActionContext={noop}
        />
      </IntlProvider>,
    );
    expect(markup.match(/data-testid="hand-discard-shortcut"/g)).toHaveLength(
      view.own.gripOrHq.length,
    );
    expect(markup).toContain('class="cardDiscardShortcut active"');
    expect(markup).toContain("lucide-trash");
  });

  it("discards exactly the offered HQ card and preserves replay", () => {
    const state = exchangeDiscard();
    const view = buildMatchPlayerOffer(getPlayerView(state, "corp"));
    const choice = view.pendingChoice!;
    const selected = choice.options[1]!;
    const action = view.legalActions.find((a) => a.type === "resolve_choice")!;
    const result = applyMatchActionOffer(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      clientKnownMatchVersion: 1,
      idempotencyKey: "exchange-hand-discard",
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [selected.id],
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.code);
    expect(result.state.corp.hq).not.toContain(selected.value);
    expect(result.state.corp.archives).toContain(selected.value);
    const payout = exchange.engine.abilities[0]!.effects[0]!;
    expect(result.state.corp.hq).toEqual([
      ...state.corp.hq.filter((id) => id !== selected.value),
      ...state.corp.rd.slice(0, payout.drawCount),
    ]);
    expect(result.state.corp.credits).toBe(
      state.corp.credits + payout.gainCredits,
    );
    expect(result.state.pendingChoice).toBeUndefined();
    assertReplay(state, result.state);
  });

  it("keeps multi-card turn-end discards in the same list", () => {
    let { state } = corpFixture([]);
    moveCorpCardToHq(state, 674);
    state.corp.clicks = 0;
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "end_turn"),
    );
    const view = buildMatchPlayerOffer(getPlayerView(state, "corp"));
    const choice = view.pendingChoice!;
    expect(choice.source).toBe("discard_phase");
    expect(isHandDiscardChoice(choice)).toBe(true);
    expect(choice.maxSelections).toBeGreaterThan(1);
    expect(renderDiscard(view, "de")).toContain(`0/${choice.maxSelections}`);
    expect(renderDiscard(view, "de")).toContain(
      'data-testid="discard-choice-panel"',
    );
  });

  it("keeps the ordered HQ reaction and Archives selection separate", () => {
    let { state } = corpFixture([674]);
    state = toRunner(state);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    const view = buildMatchPlayerOffer(getPlayerView(state, "corp"));
    expect(view.pendingChoice!.selectionOrdering).toBe("ordered");
    expect(isHandDiscardChoice(view.pendingChoice)).toBe(false);
    expect(shouldUseCardChoicePanel(view.pendingChoice!)).toBe(true);
    expect(renderDiscard(view, "de")).not.toContain(
      'data-testid="discard-choice-panel"',
    );
    expect(
      renderDiscard(
        {
          ...view,
          pendingChoice: {
            ...view.pendingChoice!,
            presentationKey: "corp_hand_archive_bottom",
          },
        },
        "de",
      ),
    ).not.toContain('data-testid="discard-choice-panel"');
  });
});
