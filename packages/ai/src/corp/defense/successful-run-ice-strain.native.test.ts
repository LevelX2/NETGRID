import { afterEach, expect, it } from "vitest";
import { applyAction } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import { setupNemesis, successfulNemesisRun } from "../../../../engine/src/test-fixtures/nemesis-defense-center-fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";

const ids = new Set<string>();
afterEach(() => {
  for (const id of ids) releaseAiMatchRuntime(id);
  ids.clear();
});

it.each([[4, "credit"], [2, "trace"]] as const)(
  "binds the Defense choice to current opposing credits %i (%s)",
  (runnerCredits, mode) => {
    const f = setupNemesis(2, 1, runnerCredits);
    const state = successfulNemesisRun(f.state, f.event);
    ids.add(state.matchId);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        side: "corp",
        deckSnapshotId: "nemesis-current",
        cards: [...DEMO_DECKS.demo_corp_001.cards.map((c) => ({cardId: c.id, quantity: c.quantity})), {cardId: 695, quantity: 1}],
      },
      eventTail: state.eventLog,
    });
    Object.assign(input, buildAiDecisionInputDto(input));
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([`${mode}:${f.ice}`]);
    const applied = applyAction(state, {
      side: "corp", matchId: state.matchId, clientKnownStateVersion: state.stateVersion,
      actionId: decision.actionId!,
      selectedChoices: decision.selectedChoices!,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) throw Error(applied.error.code);
    expect(applied.state.cardInstances[f.ice]!.counters?.strain).toBe(1);
    expect(applied.state.cardInstances[f.outside]!.counters?.strain).toBeUndefined();
    if (mode === "credit") expect(applied.state.runner.credits).toBe(0);
    else expect(applied.state.trace?.traceLimit).toBe(3);
  },
);
