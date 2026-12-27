import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { applyAction, getLegalActions, hashGameState } from "@netgrid/engine";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../input-dto";
import { restoreAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { assertReplayFacts } from "../test-fixtures/compact-input.test-support";
const captures = () => JSON.parse(readFileSync(new URL("./test-fixtures/meta-527-causes.json", import.meta.url), "utf8"));
afterEach(resetResidentPlanPortfolioMemory);
describe("meta 527 original Engine checkpoints", () => {
  it.each(["region", "boon27", "boon31", "boon39"])("chooses and applies a native action at %s without fallback", key => {
    const { checkpoint: cp, state, provenance } = captures().find((f: { key: string }) => f.key === key);
    expect(provenance.eachPrefixHashMatches).toBe(true);
    expect(provenance.checkpointHashMatches).toBe(true);
    assertReplayFacts(cp.validation);
    expect(hashGameState(state)).toBe(cp.stateHash);
    const input = key === "region"
      ? { ...cp.input, ...buildAiDecisionInputDto(cp.input) }
      : buildAiDecisionInput(state, "runner", {
          difficulty: cp.input.difficulty,
          decisionId: cp.input.decisionId,
          actionNumber: cp.input.actionNumber,
          profileId: cp.input.profileId,
          ownDeckSnapshot: cp.input.ownDeckSnapshot,
        });
    restoreAiRuntimeCheckpoint(input, input.ownDeckSnapshot.deckSnapshotId, cp.runtime);
    const result = chooseAiAction(input);
    expect(result.fallbackUsed).toBe(false);
    if (!result.actionId) throw new Error("Expected a direct native action");
    const native = input.legalActions.find((a: { actionId: string }) => a.actionId === result.actionId);
    const currentOffers = getLegalActions(state, input.side).filter((a) => a.actionId === result.actionId);
    expect(currentOffers).toHaveLength(1);
    expect(native).toBeDefined();
    if (key === "region") {
      expect(native.source).not.toBe("cu5");
    } else {
      expect(["pump_breaker", "break_subroutine", "continue_run", "jack_out"]).toContain(native.type);
      const current = currentOffers[0]!;
      const historical = cp.input.legalActions.filter((a: import("@netgrid/shared").LegalAction) =>
        a.type === current.type && a.source === current.source &&
        a.abilityRef?.sourceAbilityId === current.abilityRef?.sourceAbilityId &&
        a.payload?.subroutineIndex === current.payload?.subroutineIndex,
      );
      expect(historical).toHaveLength(1);
      expect(current.costs).toEqual(historical[0].costs);
      expect(current.expiresAtStateVersion).toBe(state.stateVersion);
      if (current.type === "pump_breaker" || current.type === "break_subroutine") {
        expect(current.payload?.iceId).toBe(state.run.encounteredIceId);
        expect(historical[0].payload.iceId).toBe(state.run.encounteredIceId);
      }
      expect(
        result.decisionDebug?.planFirstDecision?.portfolio.find(
          (instance) => instance.instanceId === result.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
        )?.moduleId,
      ).toBe("runner.convert_run_window");
    }
    const applied = applyAction(state, { matchId: state.matchId, side: input.side,
      actionId: result.actionId, clientKnownStateVersion: state.stateVersion,
      ...(result.selectedChoices ? { selectedChoices: result.selectedChoices } : {}) });
    expect(applied.ok).toBe(true);
    expect(hashGameState(state)).toBe(cp.stateHash);
  });
});
