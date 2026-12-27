import { publicInstallationOf } from "../../../engine/src/game/state/public-installation";
import { afterEach, expect, it } from "vitest";
import {
  apply,
  fixture,
  isOverload,
  pump,
  replay,
} from "../../../../tests/maintenance-window/crowbar/fixture";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { currentTurnPlanningInvocationVariants } from "../plans/corp-turn-planner-shadow";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);

it("binds the whole native Crowbar break once and preserves the exact ICE and payments", () => {
  const f = fixture("Toughonium™ Wall", [710], 1, 10);
  let state = f.state;
  for (let n = 0; n < 3; n++) state = pump(state, f.breaker);
  expect(state.runner.credits).toBe(1);
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: {
      deckSnapshotId: "crowbar-grouped-break-coverage",
      side: "runner",
      cards: f.runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const action = input.legalActions.find(isOverload)!;
  expect(action).toBeDefined();
  const indexes = action.subroutineIndexes!;
  expect(indexes.length).toBeGreaterThanOrEqual(3);
  const [candidate] = buildActionSemanticCandidates({
    legalActions: [action],
    observerSide: "runner",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: { [f.breaker]: 710 },
  });
  const args = {
    action,
    candidate: candidate!,
    stateIdentity: input.planningStateIdentity!,
    selectedChoices: undefined,
  };
  const invocations = currentTurnPlanningInvocationVariants(args);
  expect(invocations).toHaveLength(1);
  expect(state.run?.encounteredIceId).toBe(f.ice);
  const iceRef = publicInstallationOf(state, f.ice);
  expect(invocations[0]!.boundTargets).toEqual([
    {
      slotId: "encounteredIce",
      ordering: "single",
      values: [{ kind: "card", id: iceRef }],
    },
    {
      slotId: "subroutine",
      ordering: "unordered",
      values: indexes
        .map((index) => ({
          kind: "capability",
          id: `${iceRef}:subroutine:${index}`,
        }))
        .sort((left, right) => left.id.localeCompare(right.id)),
    },
  ]);
  expect(
    currentTurnPlanningInvocationVariants({
      ...args,
      action: { ...action, subroutineIndexes: [...indexes, indexes[0]!] },
    }),
  ).toEqual([]);
  expect(
    currentTurnPlanningInvocationVariants({
      ...args,
      action: { ...action, expiresAtStateVersion: state.stateVersion + 1 },
    }),
  ).toEqual([]);
  const ai = chooseAiAction(input);
  const plan = ai.decisionDebug?.planFirstDecision;
  expect(ai).toMatchObject({
    actionId: action.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(plan?.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  expect(plan?.route?.actionId).toBe(action.actionId);
  const after = apply(state, action);
  expect(after.run?.brokenSubroutineIndexes).toEqual(
    [...indexes].sort((a, b) => a - b),
  );
  expect(after.runner.credits).toBe(0);
  expect(after.cardInstances[f.breaker]?.maintenance).toBe(true);
  replay(f.initial, after);
});
