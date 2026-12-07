import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  hashState,
  replayEvents,
} from "../../../engine/src/index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { currentRunStartIceMoveTarget } from "../actions/run-start-ice-move-facts";
import { buildAiDecisionInputDto } from "../input-dto";
import {
  corpStartRunRedirectDefenseChoiceSignal,
  planBoundStartRunRedirectSelection,
} from "../corp/defense/start-run-redirect-choice";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import type { GameState } from "../../../shared/src/index";
import {
  corpDeck,
  install,
  main,
  start,
} from "../../../../tests/maintenance-window/switchyard/fixture";

afterEach(() => resetResidentPlanPortfolioMemory());

function decide(state: GameState) {
  expect(
    state.pendingChoice?.options.some((o) => o.id.startsWith("ice_move_")),
  ).toBe(true);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    decisionId: "switchyard-current-choice",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const move = input.playerView.pendingChoice!.options.find((o) =>
    o.id.startsWith("ice_move_"),
  )!;
  expect(
    currentRunStartIceMoveTarget(
      input.playerView.servers,
      state.run!.attackedServerId,
      move,
    ),
  ).toBeDefined();
  expect(buildAiDecisionInputDto(input).playerView.pendingChoice).toEqual(
    input.playerView.pendingChoice,
  );
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: decision.selectedChoices!,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error("Current Defense choice rejected");
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  return { input, decision, next: result.state };
}

it("declines a redundant paid layer when the current active ICE already prevents access", () => {
  const setup = main({ localIce: [491] });
  Object.assign(setup.state.cardInstances[setup.localIceIds[0]!]!, {
    rezzed: true,
    faceup: true,
  });
  const { state } = start(setup);
  const { decision, next } = decide(state);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
  expect(next.corp.credits).toBe(state.corp.credits);
});

it("moves a paid defender from an empty remote to the attacked agenda without changing the chosen action or run", () => {
  const f = main();
  f.state = install(f.state, 588, f.targetId).state;
  const { state } = start(f);
  const { input, decision, next } = decide(state);
  expect(
    (decision.selectedChoices?.selectedOptionIds as string[] | undefined)?.[0],
  ).toMatch(/^ice_move_/);
  expect(next.corp.credits).toBe(state.corp.credits - 2);
  expect(next.cardInstances[f.iceId]!.zone).toMatchObject({
    zone: "serverIce",
    serverId: f.targetId,
  });
  expect(next.run?.attackedServerId).toBe(state.run!.attackedServerId);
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
  expect(
    planBoundStartRunRedirectSelection(input, action, bound)?.selectedOptionIds,
  ).toEqual(decision.selectedChoices?.selectedOptionIds);
  const move = input.playerView.pendingChoice!.options.find((o) =>
    o.id.startsWith("ice_move_"),
  )!;
  move.metadata!.creditCost = 3;
  expect(
    planBoundStartRunRedirectSelection(input, action, bound),
  ).toBeUndefined();
  expect(() => buildAiDecisionInputDto(input)).toThrow(
    "invalid_run_start_ice_move_metadata",
  );
});

it("keeps the only defender at an equally exposed agenda instead of emptying the donor fort", () => {
  const f = main();
  f.state = install(f.state, 588, f.targetId).state;
  f.state = install(f.state, 588, f.originId).state;
  const { state } = start(f);
  const { decision, next } = decide(state);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
  expect(next.cardInstances[f.iceId]!.zone).toMatchObject({
    serverId: f.originId,
  });
});
