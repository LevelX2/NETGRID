import type { DeckSnapshot } from "@netgrid/decks";
import type { GameState } from "@netgrid/shared";
import { expect } from "vitest";
import { actions } from "./corp-fort.test-support";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { isMaestroWindow, maestroDecisionOptions } from "../runtime/maestro";
import { createMaestroQuote } from "../runtime/maestro-forecast";
import type { ObservedCorpProbe } from "../plans/corp-decision-observation";
import { simulationEngineRuntimeOptions } from "./engine-selection";

export type CorpBot = "Oldboy" | "H";

export function decideCorp(
  scene: { game: { state: GameState }; deck: DeckSnapshot },
  player: CorpBot,
  probe?: ObservedCorpProbe,
  referenceComparison = false,
) {
  const { game, deck } = scene;
  const state = game.state;
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: deck,
    actionNumber: state.stateVersion,
    decisionId: state.matchId + ":" + state.stateVersion + ":corp",
  });
  const options = simulationEngineRuntimeOptions(state, "corp");
  const quote = createMaestroQuote(state, input, deck);
  const mode =
    player === "H" && isMaestroWindow(input)
      ? maestroDecisionOptions(input, quote, (corpAgendaProbe) =>
          chooseAiAction(input, {
            ...options,
            persistTacticalPlanMemory: false,
            corpAgendaProbe,
          }),
        )
      : undefined;
  const context = referenceComparison ? quote({ kind: "context" }) : undefined;
  if (referenceComparison && context?.kind !== "context")
    throw Error("missing agenda search comparison");
  const decision = chooseAiAction(input, {
    ...options,
    ...mode,
    ...(probe && { corpAgendaProbe: { strategy: probe } }),
    ...(context?.kind === "context" && { corpStrategyRequest: context.value }),
  });
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const plan = decision.decisionDebug!.planFirstDecision!;
  const offered = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  if (
    offered.type === "mandatory_draw" ||
    (offered.type === "resolve_choice" &&
      plan.leafExecutorInstanceId === "rules.window_resolution")
  ) {
    if (offered.type === "resolve_choice")
      expect(decision.selectedChoices?.choiceId).toBe(
        input.playerView.pendingChoice!.choiceId,
      );
    expect(plan.leafExecutorInstanceId).toBe("rules.window_resolution");
    expect(input.legalActions).toHaveLength(1);
  } else if (
    offered.type === "resolve_choice" &&
    plan.lane === "engine_window"
  ) {
    const source = residentPlanPortfolioSnapshot(input)!;
    expect(plan.engineWindowAction?.actionId).toBe(offered.actionId);
    expect(decision.selectedChoices?.choiceId).toBe(
      input.playerView.pendingChoice!.choiceId,
    );
    expect(plan.executionOrigin).toMatchObject({
      rootPlanInstanceId: source.rootForegroundInstanceId,
      leafPlanInstanceId: source.executorInstanceId,
      stateVersion: state.stateVersion,
      timingPoint: input.playerView.timingPoint,
      side: "corp",
    });
    expect(plan.selectedStep).toEqual({
      planInstanceId: source.executorInstanceId,
      stepId: plan.executionOrigin.windowId,
    });
  } else {
    expect(plan.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
      planInstanceId: plan.leafExecutorInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
  }
  // A Runner resource has a position handle in the Corp view. The
  // unique Engine action ID remains identical on both sides of the DTO.
  const matches = actions(state, "corp", offered.type).filter(
    (a) => a.actionId === decision.actionId,
  );
  expect(matches).toHaveLength(1);
  const action = matches[0]!;
  if (
    !input.playerView.opponent.rig?.some((c) => c.instanceId === offered.source)
  )
    expect(action.source).toBe(offered.source);
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  return { input, action, plan, choices: decision.selectedChoices };
}
