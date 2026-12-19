import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { selectedHqUpgradeChoice } from "../../../packages/ai/src/corp/hand-management/hq-upgrade-install";
import {
  moveCorpCardToHq,
  putCorpIceCopyOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  activation,
  apply,
  offered,
  nativeInput,
  assertReplay,
} from "./fixture";
afterEach(resetResidentPlanPortfolioMemory);

it.each([false, true])(
  "selects the native activation, both private installs and draw replacement (%s) with Hand ownership",
  (replacement) => {
    const f = fixture([672, 624], replacement);
    // Three unpaid sentries make the 4-credit Calibration Station worthwhile
    // and give Load Regulator an encounter to support in the same fort.
    moveCorpCardToHq(f.state, 588);
    for (let i = 0; i < 3; i++) putCorpIceCopyOnServer(f.state, "hq", 601);
    const before = structuredClone(f.state);
    let state = before;
    const firstAction = activation(state, f.source);
    const initial = nativeInput(state, "corp");
    // One genuine initial route isolates the execution contract from strategic comparisons.
    initial.legalActions = initial.legalActions.filter(
      (a) => a.actionId === firstAction.actionId,
    );
    let decision = chooseAiAction(initial);
    expect(decision).toMatchObject({
      actionId: firstAction.actionId,
      fallbackUsed: false,
      timeoutUsed: false,
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.hand_and_agenda_management");
    const planId =
      decision.decisionDebug!.planFirstDecision!.selectedStep.planInstanceId;
    state = apply(state, firstAction, decision.selectedChoices);
    let installs = 0;
    while (state.pendingChoice) {
      const input = nativeInput(state, "corp");
      const c = input.playerView.pendingChoice!;
      decision = chooseAiAction(input);
      const debug = decision.decisionDebug!.planFirstDecision!;
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      expect(debug.selectedPlan?.moduleId).toBe(
        "corp.hand_and_agenda_management",
      );
      expect(debug.route).toMatchObject({
        actionId: decision.actionId,
        stepId: debug.selectedStep.stepId,
        planInstanceId: debug.selectedStep.planInstanceId,
      });
      expect(decision.selectedChoices?.choiceId).toBe(c.choiceId);
      const action = offered(
        state,
        "corp",
        (a) => a.actionId === decision.actionId,
      );
      if (c.source === "corp.install_hq_upgrades_same_fort") {
        expect(debug.selectedStep.planInstanceId).toBe(planId);
        installs++;
        expect(decision.selectedChoices!.selectedOptionIds).toHaveLength(1);
        expect(() => selectedHqUpgradeChoice(input, action)).toThrow();
      }
      state = apply(state, action, decision.selectedChoices);
      if (installs > 2) throw Error("Repeated installation");
    }
    expect(installs).toBe(2);
    expect(state.corp.clicks).toBe(2);
    expect(state.corp.hq).toHaveLength(2);
    expect(state.hqUpgradeInstallSequence).toBeUndefined();
    expect(f.targets.map((id) => state.cardInstances[id]!.zone)).toEqual([
      expect.objectContaining({ zone: "serverRoot" }),
      expect.objectContaining({ zone: "serverRoot" }),
    ]);
    expect(state.cardInstances[f.targets[0]!]!.zone).toEqual(
      state.cardInstances[f.targets[1]!]!.zone,
    );
    assertReplay(before, state);
  },
);
