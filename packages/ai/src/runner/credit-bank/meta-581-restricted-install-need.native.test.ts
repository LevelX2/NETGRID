import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { applyAction, getPlayerView, hashGameState } from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import {
  buildAiDecisionInput,
  selectAiDecisionSideForState,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildRunnerEconomyPosture } from "../../runner-economy-posture";
import { evaluateRunnerHandDevelopment } from "../hand-development/hand-development-evaluation";

type Checkpoint = {
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
  stateHash: string;
  validation: Record<string, boolean>;
};
function fixture() {
  return JSON.parse(
    readFileSync(
      new URL(
        "../../runtime/test-fixtures/meta581-r4-g24-d65-broker.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    state: GameState;
    runner: Checkpoint;
    corp: Checkpoint;
    provenance: { checkedStates: number };
  };
}
afterEach(resetResidentPlanPortfolioMemory);

function chooseDirect(input: AiDecisionInputWithDeckCapabilities) {
  const decision = chooseAiAction(input);
  if (
    decision.selectionKind !== undefined &&
    decision.selectionKind !== "direct"
  )
    throw Error(
      "This recorded bank/credit/run sequence contains only direct decisions.",
    );
  return decision;
}

it("executes the profitable bank load without inventing acute income from the unavailable install bundle", () => {
  const f = fixture();
  const initial = f.state;
  expect(hashGameState(initial)).toBe(f.runner.stateHash);
  resetResidentPlanPortfolioMemory();
  const input = buildAiDecisionInput(initial, "runner", {
    ownDeckSnapshot: f.runner.input.ownDeckSnapshot!, difficulty: f.runner.input.difficulty,
    profileId: f.runner.input.profileId,
  });
  restoreAiRuntimeCheckpoint(input, input.ownDeckSnapshot!.deckSnapshotId, f.runner.runtime);
  const decision = chooseDirect(input);
  const action = input.legalActions.find(a => a.actionId === decision.actionId)!;
  expect(action.payload?.cardImplementationAbilityKey).toBe("store_credits");
  expect(decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("runner.credit_bank");
  const withdraw = input.legalActions.find(a => a.source === action.source &&
    a.payload?.cardImplementationAbilityKey === "withdraw_credits")!;
  expect(withdraw).toBeDefined();
  const execute = (actionId: string) => {
    const result = applyAction(initial, { matchId: initial.matchId, side: "runner", actionId,
      clientKnownStateVersion: initial.stateVersion });
    if (!result.ok) throw Error(result.error.message);
    expect(hashGameState(result.state)).toBe(hashGameState(applyAgain(actionId)));
    return result.state;
  };
  const applyAgain = (actionId: string) => {
    const replay = applyAction(initial, { matchId: initial.matchId, side: "runner", actionId,
      clientKnownStateVersion: initial.stateVersion });
    if (!replay.ok) throw Error(replay.error.message);
    return replay.state;
  };
  const stored = (state: typeof initial) => state.cardInstances[action.source]!.counters?.bit ?? 0;
  const loaded = execute(action.actionId), liquidated = execute(withdraw.actionId);
  expect(stored(loaded)).toBe(stored(initial) + 3);
  expect(loaded.runner.credits).toBe(initial.runner.credits);
  expect(stored(liquidated)).toBe(0);
  expect(liquidated.runner.credits).toBe(initial.runner.credits + stored(initial));
  expect(loaded.runner.credits + stored(loaded) - liquidated.runner.credits).toBe(3);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
});
it("reports no acute economy need for a pure unavailable program-install bundle", () => {
  const input = fixture().runner.input;
  const evaluations = evaluateRunnerHandDevelopment({
    input,
    actionCandidates: buildActionSemanticCandidates(input),
    deckCapabilities: input.ownDeckCapabilities!,
    strategicIntent: input.ownRunnerStrategicIntent!,
  });
  const bundle = evaluations.find(
    (e) => e.definitionId === 329,
  );
  expect(bundle).toMatchObject({
    availability: "timing_blocked",
    currentNeed: "none",
  });
  expect(
    input.legalActions.some((a) => a.source === bundle!.cardInstanceId),
  ).toBe(false);
});
