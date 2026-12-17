import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";

function engineFacts(card: VisibleCard) {
  return card.known && card.definitionId !== undefined
    ? planningCardByDefinitionId(card.definitionId)?.engine
    : undefined;
}

export function installsUsefulProgramRipCounterShield(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): string | undefined {
  const view = input.playerView;
  if (
    input.side !== "runner" ||
    view.pendingChoice ||
    view.run ||
    view.own.clicks < 2
  )
    return;
  const rig = (view.own.rig ?? []).filter(
    (card) =>
      card.known &&
      card.controller === "runner" &&
      card.faceup &&
      !card.maintenance,
  );
  if (
    !rig.some((card) => card.subtypes?.includes("icebreaker")) ||
    rig.some((card) => engineFacts(card)?.runnerProgramRipCounterSink)
  )
    return;
  // Do not infer a marking ability from unrevealed ICE or a historical identity.
  const exposedMarkerThreat = view.servers.some(({ ice }) =>
    ice.some((card) => {
      if (!card.known || !card.rezzed || card.maintenance) return false;
      const engine = engineFacts(card);
      return engine?.fortRunWindows?.some(
        (window) =>
          window.kind === "mark_used_icebreakers_after_encounter" &&
          window.counterType === "rip",
      );
    }),
  );
  if (!exposedMarkerThreat) return;
  for (const candidate of candidates) {
    const action = input.legalActions.find(
      (row) => row.actionId === candidate.actionId,
    );
    if (
      !action ||
      action.type !== "install_card" ||
      !actionMatchesCurrentDecision(input, action) ||
      action.costs.some((cost) => (cost.credits ?? 0) > 0)
    )
      continue;
    const source = view.own.gripOrHq.find(
      (card) => card.instanceId === action.source,
    );
    const freeMemory = (view.own.memoryLimit ?? 0) - (view.own.memoryUsed ?? 0);
    if (
      source &&
      (source.memoryCost ?? Infinity) <= freeMemory &&
      engineFacts(source)?.runnerProgramRipCounterSink
    )
      return action.actionId;
  }
}
