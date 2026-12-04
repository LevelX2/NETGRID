import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { buildAiDecisionInputDto } from "../../../packages/ai/src/input-dto";
import {
  corpStartRunRedirectDefenseChoiceSignal,
  planBoundStartRunRedirectSelection,
} from "../../../packages/ai/src/corp/defense/start-run-redirect-choice";
import type { ActionSemanticCandidate } from "../../../packages/ai/src/action-semantic-candidate-types";
import { corpDeck, install, main, start, fort } from "./fixture";

afterEach(() => resetResidentPlanPortfolioMemory());

it.each([true, false])(
  "natively resolves the paid pair through the same Defense plan, step and route; useful=%s",
  (useful) => {
    const setup = main({ local: [658] });
    setup.state = install(setup.state, 588, setup.targetId).state;
    if (useful)
      setup.state.cardInstances[setup.localIds[0]!]!.maintenance = true;
    const { state } = start(setup);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      decisionId: "cross-coupling-native",
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    expect(buildAiDecisionInputDto(input).playerView.pendingChoice).toEqual(
      input.playerView.pendingChoice,
    );
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    const selected = decision.selectedChoices!.selectedOptionIds[0]!;
    if (useful) expect(selected).toMatch(/^ice_move_/u);
    else expect(selected).toBe("pass");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(result.state.corp.credits).toBe(
      state.corp.credits - (useful ? 2 : 0),
    );
    expect(fort(result.state, setup.targetId).ice).toEqual(
      useful ? setup.otherIds : setup.localIds,
    );
    const replay = replayEvents(
      state,
      result.state.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result.state));
    if (!useful) return;
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    const candidate = {
      actionId: action.actionId,
      actorSide: "corp",
      stateVersion: state.stateVersion,
      semanticActionType: "choice.resolve",
    } as ActionSemanticCandidate;
    const signal = corpStartRunRedirectDefenseChoiceSignal(
      input,
      [candidate],
      undefined,
      0,
    )!;
    expect(signal.choiceResolution?.kind).toBe("start_run_ice_move");
    const bound = { kind: "defense", signals: [signal] };
    expect(planBoundStartRunRedirectSelection(input, action, bound)).toEqual(
      decision.selectedChoices,
    );
    const option = input.playerView.pendingChoice!.options.find(
      (o) => o.id === selected,
    )!;
    option.metadata!.targetIcePosition = 3;
    expect(
      planBoundStartRunRedirectSelection(input, action, bound),
    ).toBeUndefined();
    expect(() => buildAiDecisionInputDto(input)).toThrow(
      "invalid_run_start_ice_move_metadata",
    );
  },
);
