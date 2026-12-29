import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { hashState, replayEvents } from "../../../packages/engine/src/index";
import { fixture, nativeInput, apply, openNextCorpTurn } from "./fixture";

afterEach(resetResidentPlanPortfolioMemory);
it.each([true, false])(
  "owns the exact native start offer (profitable closeout: %s)",
  (closeout) => {
    const f = fixture();
    f.state.cardInstances[f.agenda]!.advancementCounters = closeout ? 2 : 0;
    let state = openNextCorpTurn(f.state);
    const before = structuredClone(state);
    const choice = state.pendingChoice!;
    expect(choice.source).toBe("corp_start.overload_advance");
    const input = nativeInput(state, "corp");
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(decision).toMatchObject({
      fallbackUsed: false,
      timeoutUsed: false,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [closeout ? f.agenda : "decline"],
      },
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.score_agenda");
    state = apply(state, action, decision.selectedChoices);
    expect(state.cardInstances[f.agenda]!.advancementCounters).toBe(
      before.cardInstances[f.agenda]!.advancementCounters! + (closeout ? 2 : 0),
    );
    expect(state.corp.credits).toBe(before.corp.credits - (closeout ? 2 : 0));
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
  },
);
