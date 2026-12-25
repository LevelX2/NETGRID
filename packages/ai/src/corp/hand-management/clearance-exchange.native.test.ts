import { expect, it } from "vitest";
import { applyAction } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import {
  activateCorpDrawDiscard,
  assertCorpDiscardReplay,
  corpDrawDiscardFixture,
  exactCorpHand,
  topCorpDraws,
} from "../../../../engine/src/test-fixtures/corp-draw-discard-fixture";

it("resolves the hand owner's bound discard, then the economy owner's gain allocation before drawing", () => {
  const f = corpDrawDiscardFixture({ source: 1321, investmentFirm: true });
  const targets = exactCorpHand(f.state, [635, 628]);
  topCorpDraws(f.state, [684]);
  const before = f.state,
    drawn = before.corp.rd[0]!;
  const choose = (state: GameState, moduleId: string) => {
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        side: "corp",
        deckSnapshotId: "clearance-exchange-native",
        cards: f.deck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe(moduleId);
    expect(decision.actionId).toBeDefined();
    const choice = state.pendingChoice!;
    expect(decision.selectedChoices).toMatchObject({
      choiceId: choice.choiceId,
    });
    const selectedIds = decision.selectedChoices?.selectedOptionIds;
    if (!Array.isArray(selectedIds)) throw Error("missing selected option");
    const selected = choice.options.find(
      (option) => option.id === selectedIds[0],
    )!;
    expect(selected).toBeDefined();
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      clientKnownStateVersion: state.stateVersion,
      actionId: decision.actionId!,
      selectedChoices: decision.selectedChoices!,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(result.error.code);
    if (moduleId === "corp.hand_and_agenda_management") {
      expect(result.state.corp.archives).toContain(selected.value);
      expect(result.state.corp.hq).not.toContain(selected.value);
    } else {
      const gain = state.pendingCorpCreditGainReplacement!;
      const redirected = Number(selected.metadata?.amount);
      expect(gain.requestedAmount).toBe(2);
      expect(redirected).toBeGreaterThanOrEqual(0);
      expect(redirected).toBeLessThanOrEqual(2);
      const source = gain.investmentFirmSourceIds[0]!;
      expect(state.cardInstances[source]!.definitionId).toBe(541);
      expect(result.state.corp.credits).toBe(state.corp.credits + 2 - redirected);
      expect(result.state.cardInstances[source]!.counters?.recurring_credit ?? 0)
        .toBe((state.cardInstances[source]!.counters?.recurring_credit ?? 0) + 2 * redirected);
    }
    return result.state;
  };
  try {
    let state = activateCorpDrawDiscard(before, f.sourceId);
    expect(state.corp.clicks).toBe(before.corp.clicks - 1);
    expect(state.corp.credits).toBe(before.corp.credits);
    state = choose(state, "corp.hand_and_agenda_management");
    expect(
      state.corp.archives.filter((id) => targets.includes(id)),
    ).toHaveLength(1);
    expect(state.corp.rd[0]).toBe(drawn);
    expect(state.corp.hq).not.toContain(drawn);
    expect(state.corp.credits).toBe(before.corp.credits);
    expect(state.pendingCorpCreditGainReplacement?.continuation?.kind).toBe(
      "corp_discard_gain_draw",
    );
    state = choose(state, "corp.economy");
    expect(state.corp.hq).toContain(drawn);
    expect(state.corp.rd).not.toContain(drawn);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.pendingCorpCreditGainReplacement).toBeUndefined();
    assertCorpDiscardReplay(before, state);
  } finally {
    releaseAiMatchRuntime(before.matchId);
  }
});
