import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
import { isMatchOfferId, type VisibleCard } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";

import { moveCorpCardToHq } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  assertReplay,
  corpFixture,
  offer,
} from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import {
  fieldCardChoiceOptionsForCard,
  shouldUseFieldCardChoice,
} from "../../app/action-board-ui";
import type { PlayerView, SelectionId } from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import { FieldCardChoicePanel } from "../actions/ChoicePanels";
import { ActiveServerGrid } from "./ActiveServerGrid";

function coldStorageChoice(largeArchive = false) {
  const f = corpFixture([675]);
  const source = f.installed[675]![0]!;
  const target = moveCorpCardToHq(f.state, 596);
  const agenda = moveCorpCardToHq(f.state, 599);
  const concealed = moveCorpCardToHq(f.state, 635);
  const cards = [
    ...(largeArchive ? f.state.corp.rd.slice(0, 19) : []),
    target,
    agenda,
    concealed,
  ];
  for (const id of cards) {
    f.state.corp.hq = f.state.corp.hq.filter((card) => card !== id);
    f.state.corp.rd = f.state.corp.rd.filter((card) => card !== id);
    f.state.corp.archives.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: id !== concealed,
      rezzed: false,
    });
  }
  const state = apply(
    f.state,
    offer(
      f.state,
      "corp",
      (action) =>
        action.source === source && action.type === "activated_card_ability",
    ),
  );
  return { state, target, agenda, concealed };
}

function renderChoice(
  view: PlayerView,
  selected: SelectionId[] = [],
  disabled = false,
) {
  const choice = view.pendingChoice!;
  const action = view.legalActions.find((a) => a.type === "resolve_choice")!;
  const noop = vi.fn();
  return renderToStaticMarkup(
    <IntlProvider locale="de" messages={de} timeZone="Europe/Berlin">
      <ActiveServerGrid
        view={view}
        actionDisabled={disabled}
        activeHighlight={null}
        activeRunTargetIds={[]}
        activeRunIceId={null}
        viewedApproachIceId={null}
        viewedInstalledExposeCardId={null}
        exposedCardHighlightIds={new Set()}
        selectedActionContext={null}
        selectedDiscardOptionIdSet={new Set()}
        boardLaneStyle={{}}
        handCardsStyle={{}}
        zoneCardsStyle={{}}
        cardDisplayMode="text-card"
        boardZoneCollapsedFor={() => false}
        toggleBoardZoneCollapsed={noop}
        runActionForServer={() => null}
        cardActionsFor={() => []}
        enrichCard={(card) => card}
        scoreAreaCardsBySide={() => []}
        discardOptionForCard={() => null}
        toggleDiscardOption={noop}
        fieldChoiceCardProps={(card: VisibleCard) => {
          const option = fieldCardChoiceOptionsForCard(choice, view, card)[0];
          if (!option) return {};
          const active = selected.includes(option.id);
          return {
            choiceSelected: active,
            choiceShortcut: {
              selected: active,
              disabled,
              onToggle: noop,
              label: "Zur Auswahl markieren",
              selectedLabel: "Ausgewählt",
            },
            onSelect: noop,
          };
        }}
        onAction={noop}
        onFocus={noop}
        onActionContextSelect={noop}
        onSelectActionContext={noop}
      />
      <FieldCardChoicePanel
        choice={choice}
        action={action}
        selected={selected}
        disabled={disabled}
        highlighted={false}
        onClear={noop}
        onChoiceOptions={noop}
      />
    </IntlProvider>,
  );
}

describe("Archives field-card choices", () => {
  it.each([false, true])(
    "renders Cold Storage's selectable Consumable and confirmation (match offers: %s)",
    (matchOffers) => {
      const { state, target, agenda, concealed } = coldStorageChoice();
      const nativeView = getPlayerView(state, "corp");
      const view = matchOffers ? buildMatchPlayerOffer(nativeView) : nativeView;
      const choice = view.pendingChoice!;
      expect(shouldUseFieldCardChoice(choice, view)).toBe(true);
      const card = view.own.heapOrArchives.find(
        (c) => c.instanceId === target,
      )!;
      expect(card.type).toBe("operation");
      const options = fieldCardChoiceOptionsForCard(choice, view, card);
      expect(options).toHaveLength(1);
      for (const instanceId of [agenda, concealed]) {
        expect(
          fieldCardChoiceOptionsForCard(choice, view, { instanceId }),
        ).toEqual([]);
      }

      const unselected = renderChoice(view);
      expect(
        unselected.match(/data-testid="field-card-choice-shortcut"/g),
      ).toHaveLength(1);
      expect(unselected).toMatch(
        /disabled=""[^>]*data-testid="field-card-choice-submit"/,
      );
      const selected = renderChoice(view, [options[0]!.id]);
      expect(selected).toContain('class="cardChoiceShortcut active"');
      expect(selected).toMatch(/aria-pressed="true"/);
      expect(selected).toMatch(
        /<button(?![^>]*disabled)[^>]*data-testid="field-card-choice-submit"/,
      );
      const blocked = renderChoice(view, [options[0]!.id], true);
      expect(blocked).toMatch(
        /data-testid="field-card-choice-shortcut" disabled=""/,
      );

      const nativeChoice = nativeView.pendingChoice!;
      const nativeOption = nativeChoice.options.find(
        (o) => o.value === target,
      )!;
      let after;
      if (matchOffers) {
        const action = view.legalActions.find(
          (a) => a.type === "resolve_choice",
        )!;
        const optionId = options[0]!.id;
        if (
          !isMatchOfferId(action.actionId) ||
          !isMatchOfferId(choice.choiceId) ||
          !isMatchOfferId(optionId)
        )
          throw new Error("Expected numbered match offers");
        const result = applyMatchActionOffer(state, {
          matchId: state.matchId,
          side: "corp",
          actionId: action.actionId,
          clientKnownStateVersion: state.stateVersion,
          clientKnownMatchVersion: 1,
          idempotencyKey: "archives-field-choice",
          selectedChoices: {
            choiceId: choice.choiceId,
            selectedOptionIds: [optionId],
          },
        });
        expect(result.ok).toBe(true);
        if (!result.ok) throw new Error(result.error.code);
        after = result.state;
      } else {
        after = apply(
          state,
          offer(state, "corp", (a) => a.type === "resolve_choice"),
          {
            choiceId: nativeChoice.choiceId,
            selectedOptionIds: [nativeOption.id],
          },
        );
      }
      expect(after.corp.rd).toEqual([...state.corp.rd, target]);
      expect(after.corp.archives).not.toContain(target);
      expect(after.pendingChoice).toBeUndefined();
      assertReplay(state, after);
    },
  );

  it("keeps all offered targets reachable beyond the normal Archives preview", () => {
    const { state } = coldStorageChoice(true);
    const view = buildMatchPlayerOffer(getPlayerView(state, "corp"));
    expect(view.own.heapOrArchives.length).toBeGreaterThan(18);
    const markup = renderChoice(view);
    expect(
      markup.match(/data-testid="field-card-choice-shortcut"/g),
    ).toHaveLength(view.pendingChoice!.options.length);
    expect(markup).not.toContain('class="archivesOverflowBadge"');
  });
});
