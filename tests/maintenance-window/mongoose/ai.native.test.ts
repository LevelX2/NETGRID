import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { afterEach, expect, it } from "vitest";
import {
  chooseRunnerAction,
  chooseCorpAction,
} from "../../../packages/ai/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import {
  actionClickCost,
  actionCreditCost,
} from "../../../packages/ai/src/runtime/action-cost";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import {
  hashState,
  validateGameState,
} from "../../../packages/engine/src/index";
import { apply, encounter, refuse, runnerDeck, corpDeck } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);

it.each([
  { programs: [224], credits: 2 },
  { programs: [], credits: 0 },
])(
  "uses a native Runner plan for rig $programs at $credits credits",
  ({ programs, credits }) => {
    const state = encounter(programs);
    state.runner.credits = credits;
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: runnerDeck.id,
        side: "runner",
        cards: runnerDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    const before = hashState(state);
    const decision = chooseRunnerAction(input);
    const selected = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(hashState(state)).toBe(before);
    expect(selected).toBeDefined();
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const pf = decision.decisionDebug!.planFirstDecision!;
    if (programs.length) {
      expect(pf.selectedPlan?.moduleId).toBe("runner.convert_run_window");
      expect(pf.route).toMatchObject({
        actionId: decision.actionId,
        stateVersion: state.stateVersion,
        planInstanceId: pf.selectedStep!.planInstanceId,
        stepId: pf.selectedStep!.stepId,
      });
      expect(selected.payOrTrashProgramSubroutineIndexes).toEqual([0]);
      expect(actionClickCost(selected)).toBe(0);
      expect(actionCreditCost(selected)).toBe(2);
      expect(
        selected.costs.some(
          (cost) =>
            cost.trashInstalledCardId !== undefined ||
            cost.derezCardId !== undefined ||
            cost.maintenanceSourceCardId !== undefined ||
            cost.returnProgramToGripCardId !== undefined,
        ),
      ).toBe(false);
    } else {
      expect(input.legalActions).toHaveLength(1);
      expect(pf.selectionAuthority).toBe("engine_window");
      expect(pf.leafExecutorInstanceId).toBe("rules.window_resolution");
      expect(pf.engineWindowAction).toMatchObject({
        actionId: decision.actionId,
        actionType: "continue_run",
        reasonCode: "engine_window_single_legal_resolution",
      });
      expect(pf.executionOrigin).toMatchObject({
        leafPlanInstanceId: "rules.window_resolution",
        stateVersion: state.stateVersion,
        timingPoint: state.timingPoint,
      });
      expect(selected.costs).toEqual([]);
    }
    const after = apply(state, selected);
    expect(after.runner.rig.programs).toEqual(state.runner.rig.programs);
    expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  },
);

it("binds the existing Corp choice owner to the actual offered program-trash choice", () => {
  let state = encounter([266, 224]);
  state.runner.credits = 0;
  state = apply(state, refuse(state));
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const before = hashState(state);
  const decision = chooseCorpAction(input);
  const selected = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(hashState(state)).toBe(before);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(selected.type).toBe("resolve_choice");
  expect(decision.selectedChoices?.choiceId).toBe(
    state.pendingChoice!.choiceId,
  );
  expect(decision.selectedChoices?.selectedOptionIds).toHaveLength(1);
  const pf = decision.decisionDebug!.planFirstDecision!;
  expect(pf.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(pf.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: pf.selectedStep!.planInstanceId,
    stepId: pf.selectedStep!.stepId,
  });
  const selectedIds = decision.selectedChoices?.selectedOptionIds;
  const publicTarget = input.playerView.pendingChoice!.options.find(
    (option) => Array.isArray(selectedIds) && option.id === selectedIds[0],
  )?.value;
  const target = state.runner.rig.programs.find(
    (id) => publicInstallationOf(state, id) === publicTarget,
  );
  if (typeof target !== "string") throw Error("Missing offered program target");
  const after = apply(state, selected, decision.selectedChoices);
  expect([...after.runner.rig.programs].sort()).toEqual(
    state.runner.rig.programs.filter((id) => id !== target).sort(),
  );
  expect([...after.runner.heap].sort()).toEqual(
    [...state.runner.heap, target].sort(),
  );
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
});
