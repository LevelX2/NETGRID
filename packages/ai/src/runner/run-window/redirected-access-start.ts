import type { AiDecisionInput } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

/**
 * The physical run retains its own server. At the native access-start
 * checkpoint, the current Rules continuation and offered installed-card
 * abilities are instead scoped to the explicit, visible access destination.
 * Do not infer this destination from a card name or from a future run route.
 */
export function currentRedirectedAccessStart(input: AiDecisionInput) {
  const { run, timingPoint } = input.playerView;
  const serverId = run?.accessServerOverride;
  if (
    input.side !== "runner" ||
    timingPoint !== "game.checkpoint" ||
    !run ||
    !serverId ||
    serverId === run.attackedServerId ||
    !input.legalActions.some(
      (action) =>
        action.payload?.cardImplementationAbilityTiming === "access_start",
    )
  )
    return undefined;
  const continuations = input.legalActions.filter(
    (action) => action.type === "continue_run",
  );
  const continuation = continuations[0];
  const abilities = input.legalActions.filter(
    (action) =>
      action.payload?.cardImplementationAbilityTiming === "access_start",
  );
  if (
    input.playerView.side !== "runner" ||
    run.runId === undefined ||
    (run.phase !== "movement" && run.phase !== "approach_ice") ||
    run.position?.kind !== "server" ||
    run.position.serverId !== run.attackedServerId ||
    input.playerView.pendingChoice !== undefined ||
    !input.playerView.servers.some((s) => s.id === serverId) ||
    !input.playerView.servers.some((s) => s.id === run.attackedServerId) ||
    continuations.length !== 1 ||
    abilities.length + 1 !== input.legalActions.length ||
    !actionMatchesCurrentDecision(input, continuation) ||
    continuation.source !== "game_rule" ||
    continuation.payload?.serverId !== serverId ||
    continuation.payload?.encounterContinue === true ||
    continuation.costs.length !== 0 ||
    continuation.targetRequirements.length !== 0 ||
    continuation.choiceRequirements?.length ||
    abilities.some(
      (action) =>
        !actionMatchesCurrentDecision(input, action) ||
        action.type !== "activated_card_ability" ||
        action.payload?.cardId !== action.source ||
        action.abilityRef?.sourceCardInstanceId !== action.source ||
        typeof action.abilityRef?.sourceAbilityId !== "number" ||
        action.abilityRef?.sourceAbilityId !==
          action.payload?.cardImplementationAbilityId ||
        !input.playerView.own.rig?.some(
          (card) => card.known && card.instanceId === action.source,
        ),
    )
  )
    throw new PlanResolutionFailure("step_target_mismatch", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: [...continuations, ...abilities].map(
        (action) => action.actionId,
      ),
      owner: "plan_module",
      removalCondition:
        "Bind the redirected access-start destination to the current native Rules continuation and installed access-start offers, without changing the physical run.",
    });
  return { serverId, continuation, abilities };
}
