import { visibleInstalledServerCards } from "./visible-server-cards";
import {
  currentRunnerProgramSwapFacts,
  validateRunnerProgramSwapQuote,
} from "../actions/runner-program-swap-facts";
import {
  type AiDecisionInput,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
export function runnerCandidateSourceDefinitionId(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): number | undefined {
  const legalAction = input.legalActions.find(
    (action) => action.actionId === candidate.actionId,
  );
  const payloadDefinitionId = legalAction?.payload?.sourceDefinitionId;
  const sourceInstanceId =
    candidate.sourceCardInstanceId ?? legalAction?.source;
  return (
    candidate.sourceDefinitionId ??
    (typeof payloadDefinitionId === "number"
      ? payloadDefinitionId
      : undefined) ??
    (sourceInstanceId
      ? visibleOwnCardByInstanceId(input, sourceInstanceId)?.definitionId
      : undefined)
  );
}

export function visibleOwnCardByInstanceId(
  input: AiDecisionInput,
  instanceId: string,
): VisibleCard | undefined {
  return [
    ...input.playerView.own.gripOrHq,
    ...input.playerView.own.scoreArea,
    ...(input.playerView.specialZones?.setAside ?? []).filter(
      (c) => c.controller === input.side,
    ),
    ...(input.playerView.own.rig ?? []),
    ...input.playerView.servers.flatMap((server) =>
      visibleInstalledServerCards(server).filter(
        (card) => card.controller === input.side,
      ),
    ),
  ].find((card) => card.instanceId === instanceId);
}

export function runnerInstallSourceInstanceId(
  candidate: ActionSemanticCandidate,
  action: LegalAction | undefined,
): string | undefined {
  if (action?.runnerProgramSwapQuote !== undefined)
    return validateRunnerProgramSwapQuote(action)?.programCardId;
  if (candidate.sourceCardInstanceId) return candidate.sourceCardInstanceId;
  const cardId = action?.payload?.cardId;
  if (typeof cardId === "string" && cardId.length > 0) return cardId;
  return typeof action?.source === "string" &&
    action.source.length > 0 &&
    action.source !== "basic_action"
    ? action.source
    : undefined;
}

/** Optional trash is redundant only beside the same direct install variant. */
export function sameRunnerInstallVariant(
  action: LegalAction,
  other: LegalAction | undefined,
): boolean {
  return (
    other !== undefined &&
    action.type === "install_card" &&
    other.type === "install_card" &&
    action.source === other.source &&
    action.payload?.cardId === other.payload?.cardId &&
    action.payload?.selectedSubtype === other.payload?.selectedSubtype &&
    action.payload?.hostOnCardId === other.payload?.hostOnCardId &&
    action.payload?.hostCardId === other.payload?.hostCardId &&
    other.payload?.runnerProgramTrashBeforeInstall !== true
  );
}

/** Installation target identity is distinct from an event/grant source. */
export function runnerInstallTargetDefinitionId(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): number | undefined {
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (action?.runnerProgramSwapQuote !== undefined)
    return currentRunnerProgramSwapFacts(input, action)?.target.definitionId;
  return runnerCandidateSourceDefinitionId(input, candidate);
}
