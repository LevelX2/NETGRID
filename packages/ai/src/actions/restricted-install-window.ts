import {
  isCardDefinitionId,
  type LegalAction,
  type AiDecisionInput,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { currentLegalActionsById } from "./current-legal-action";

/** Engine-issued pass in the restricted installation interleave, not a run-rez decline. */
export function isRestrictedInstallWindowPass(action: LegalAction): boolean {
  const payload = action.payload;
  return (
    action.type === "trigger_ability" &&
    action.source === "game_rule" &&
    action.timingPoint === "corp_action.main" &&
    payload?.actionEconomyAbility === "pass_restricted_install_window" &&
    payload.restrictedActionGrantActionType === "install_card" &&
    payload.restrictedActionGrantCostProfile === "extra_click" &&
    typeof payload.restrictedActionGrantRemainingActions === "number" &&
    Number.isSafeInteger(payload.restrictedActionGrantRemainingActions) &&
    payload.restrictedActionGrantRemainingActions > 0 &&
    action.costs.length === 0 &&
    action.targetRequirements.length === 0 &&
    (action.choiceRequirements?.length ?? 0) === 0
  );
}

/** The current consecutive extra-click grant, not a future capacity quote.
 * Source instance and definition are actual own-side LegalAction bindings. */
export function readCorpRestrictedInstallGrant(
  action: LegalAction | undefined,
) {
  const p = action?.payload;
  const sourceCardId = p?.restrictedActionGrantSourceInstanceId;
  const sourceDefinitionId = p?.restrictedActionGrantSourceDefinitionId;
  const remainingActions = p?.restrictedActionGrantRemainingActions;
  if (
    action?.side !== "corp" ||
    action.timingPoint !== "corp_action.main" ||
    p?.restrictedActionGrantActionType !== "install_card" ||
    p.restrictedActionGrantCostProfile !== "extra_click" ||
    typeof sourceCardId !== "string" ||
    sourceCardId.length === 0 ||
    !isCardDefinitionId(sourceDefinitionId) ||
    typeof remainingActions !== "number" ||
    !Number.isSafeInteger(remainingActions) ||
    remainingActions <= 0
  )
    return;
  return { sourceCardId, sourceDefinitionId, remainingActions };
}

/** This is the native optional grant-stop receipt. It is not the paid
 * priority pass above: the latter preserves every unspent grant click. */
export function readCorpRestrictedInstallStop(action: LegalAction | undefined) {
  if (
    action?.type !== "trigger_ability" ||
    action.source !== "game_rule" ||
    action.payload?.actionEconomyAbility !== "decline_edgerunner_temps_install_actions"
  )
    return;
  const grant = readCorpRestrictedInstallGrant(action);
  if (
    !grant ||
    action.payload.sourceDefinitionId !== grant.sourceDefinitionId ||
    action.costs.length !== 0 ||
    action.targetRequirements.length !== 0 ||
    (action.choiceRequirements?.length ?? 0) !== 0
  )
    return;
  return grant;
}

/** All current voluntary alternatives must belong to this same live grant.
 * A mismatched offer/version, interleave or unowned action cannot authorize
 * forfeiture. End-turn remains a separate legal but capacity-bearing option. */
export function currentCorpRestrictedInstallSequence(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
) {
  if (
    input.side !== "corp" ||
    input.playerView.activeSide !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    input.playerView.pendingChoice ||
    input.playerView.run ||
    input.legalActions.length < 2
  )
    return;
  const stop = candidates.find(
    (c) => c.semanticActionType === "turn_flow.stop_restricted_action_sequence",
  );
  if (!stop) return;
  const actions = currentLegalActionsById(input);
  if (
    actions.size !== input.legalActions.length ||
    candidates.length !== actions.size
  )
    return;
  const grant = readCorpRestrictedInstallStop(actions.get(stop.actionId));
  if (!grant || grant.remainingActions > input.playerView.own.clicks) return;
  const ids = new Set(actions.keys());
  const alternatives: ActionSemanticCandidate[] = [];
  let endTurnSeen = false;
  for (const candidate of candidates) {
    if (
      !ids.delete(candidate.actionId) ||
      candidate.actorSide !== input.side ||
      candidate.stateVersion !== input.playerView.stateVersion
    )
      return;
    const action = actions.get(candidate.actionId)!;
    if (candidate === stop) {
      if (
        candidate.actionType !== action.type ||
        candidate.sourceKind !== "game_rule"
      )
        return;
      continue;
    }
    if (
      candidate.actionType === "end_turn" &&
      candidate.semanticActionType === "turn_flow.end_turn" &&
      candidate.sourceKind === "game_rule" &&
      action.type === "end_turn" &&
      action.source === "game_rule"
    ) {
      if (endTurnSeen) return;
      endTurnSeen = true;
      continue;
    }
    const bound = readCorpRestrictedInstallGrant(action);
    if (
      !bound ||
      bound.sourceCardId !== grant.sourceCardId ||
      bound.sourceDefinitionId !== grant.sourceDefinitionId ||
      bound.remainingActions !== grant.remainingActions ||
      candidate.actionType !== action.type ||
      !(
        (action.type === "install_card" &&
          candidate.semanticActionType === "install.card") ||
        (action.type === "purge_virus_counters" &&
          candidate.semanticActionType === "counter.purge_virus" &&
          action.payload?.actionCapacityConversionRequiredActions ===
            grant.remainingActions)
      )
    )
      return;
    alternatives.push(candidate);
  }
  if (endTurnSeen) return { stop, grant, alternatives };
}
