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
    expect(decision.selectedChoices).toBeDefined();
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      clientKnownStateVersion: state.stateVersion,
      actionId: decision.actionId!,
      selectedChoices: decision.selectedChoices!,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(result.error.code);
    return result.state;
  };
  try {
    let state = activateCorpDrawDiscard(before, f.sourceId);
    state = choose(state, "corp.hand_and_agenda_management");
    expect(
      state.corp.archives.filter((id) => targets.includes(id)),
    ).toHaveLength(1);
    expect(state.corp.rd[0]).toBe(drawn);
    state = choose(state, "corp.economy");
    expect(state.corp.hq).toContain(drawn);
    expect(state.pendingChoice).toBeUndefined();
    assertCorpDiscardReplay(before, state);
  } finally {
    releaseAiMatchRuntime(before.matchId);
  }
});
