import type {
  CardInstanceId,
  GameState,
  VisibleCard,
  VisibleCorpIceRezResourceExchangeQuote,
  VisibleEffectiveIceRunQuote,
} from "@netgrid/shared";
import { visibleEffectiveIceRunQuote } from "./visible-run-quote";
import { projectFixedCorpIcePostRezState } from "./fixed-ice-post-rez-state";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { projectCorpIcePostRezRunState } from "./visible-post-rez-run-quote";
import { visibleCorpCard } from "./card-view";
import { visibleCurrentIceBreakExchange } from "./visible-runner-break-exchange";

/**
 * Projects one deterministic, direct current-run breaker exchange from the
 * Engine's card-implementation descriptors. The projection is intentionally
 * conservative: it is available only for the exact currently approached ICE
 * and it fails closed as soon as an unsupported ability effect or incomplete
 * visible card would affect that encounter. Other layers are deliberately not
 * folded into this quote; after the encounter the Engine projects the then
 * current layer again from the mutated state.
 */
export function visibleCorpIceRezResourceExchangeQuote(
  state: GameState,
  iceId: CardInstanceId,
  visibleIce: VisibleCard,
  options: {
    hardEndTheRunSubroutineCountAfterRez?: number;
    subtypesAfterRez?: readonly string[];
  } = {},
): VisibleCorpIceRezResourceExchangeQuote | undefined {
  const server = state.corp.servers.find((candidate) =>
    candidate.ice.includes(iceId),
  );
  if (!server || !visibleIce.known || !visibleIce.definitionId) {
    return undefined;
  }
  const binding = {
    context: "installed" as const,
    cardId: iceId,
    targetServerId: server.id,
    projectedServerId: server.id,
    expiresAtStateVersion: state.stateVersion,
  };
  const source = state.cardInstances[iceId];
  const run = state.run;
  if (
    !source ||
    source.rezzed ||
    !run ||
    run.attackedServerId !== server.id ||
    run.position.kind !== "ice" ||
    run.position.serverId !== server.id ||
    run.approachedIceId !== iceId ||
    server.ice[run.position.iceIndex] !== iceId
  ) {
    return {
      ...binding,
      complete: false,
      reason: "not_current_approached_ice",
    };
  }
  if (
    run.bypassFirstIceRemaining === true ||
    run.secretSpendGuessRunAutoPassIceId === iceId
  )
    return {
      ...binding,
      complete: false,
      reason: "current_encounter_bypassed",
    };
  if (
    cardImplementationForDefinitionId(source.definitionId)?.lifecycle?.on_rez
      ?.length
  ) {
    const projected = projectCorpIcePostRezRunState(state, iceId, visibleIce);
    if (!projected?.complete)
      return {
        ...binding,
        complete: false,
        reason: "effective_run_projection_unavailable",
      };
    const card: VisibleCard = {
      ...visibleCorpCard(projected.state, iceId, "corp", "ice"),
      ...(options.subtypesAfterRez
        ? { subtypes: [...options.subtypesAfterRez] }
        : {}),
    };
    const count =
      options.hardEndTheRunSubroutineCountAfterRez ??
      hardEndTheRunSubroutineCount(projected.quote.effectiveRunQuote);
    if (count <= 0)
      return {
        ...binding,
        complete: false,
        reason: "no_hard_end_the_run_subroutine",
      };
    if (!hasOnlyDirectBreakCosts(projected.quote.effectiveRunQuote))
      return {
        ...binding,
        complete: false,
        reason: "unsupported_encounter_cost_projection",
      };
    return visibleCurrentIceBreakExchange(
      projected.state,
      iceId,
      card,
      projected.quote.effectiveRunQuote,
      count,
    );
  }
  // Strength modifiers can start applying only once the ICE is active.
  // Use the same receiver and state for the encounter and the breaker.
  const projectedState = projectFixedCorpIcePostRezState(state, iceId);
  if (!projectedState)
    return {
      ...binding,
      complete: false,
      reason: "effective_run_projection_unavailable",
    };
  const projectedVisibleIce: VisibleCard = {
    ...visibleCorpCard(projectedState, iceId, "corp", "ice"),
    ...(options.subtypesAfterRez
      ? { subtypes: [...options.subtypesAfterRez] }
      : {}),
  };
  const projectedRunQuote = visibleEffectiveIceRunQuote(
    projectedState,
    iceId,
    projectedVisibleIce,
  );
  if (!projectedRunQuote)
    return {
      ...binding,
      complete: false,
      reason: "effective_run_projection_unavailable",
    };
  const endTheRunCount =
    options.hardEndTheRunSubroutineCountAfterRez ??
    hardEndTheRunSubroutineCount(projectedRunQuote);
  if (endTheRunCount <= 0) {
    return {
      ...binding,
      complete: false,
      reason: "no_hard_end_the_run_subroutine",
    };
  }
  if (!hasOnlyDirectBreakCosts(projectedRunQuote)) {
    return {
      ...binding,
      complete: false,
      reason: "unsupported_encounter_cost_projection",
    };
  }
  return visibleCurrentIceBreakExchange(
    projectedState,
    iceId,
    projectedVisibleIce,
    projectedRunQuote,
    endTheRunCount,
  );
}

function hardEndTheRunSubroutineCount(
  quote: VisibleEffectiveIceRunQuote,
): number {
  return quote.subroutines.filter(
    (subroutine) =>
      subroutine.type === "end_the_run" ||
      subroutine.type === "end_the_run_and_trash_source_at_end_of_turn" ||
      subroutine.type === "end_the_run_and_runner_forgoes_next_action",
  ).length;
}

function hasOnlyDirectBreakCosts(quote: VisibleEffectiveIceRunQuote): boolean {
  return (
    Number.isSafeInteger(
      quote.breakSubroutineAdditionalCostPerSubroutine ?? 0,
    ) &&
    (quote.breakSubroutineAdditionalCostPerSubroutine ?? 0) >= 0 &&
    quote.conditionalEncounterEffects === undefined &&
    quote.encounterTemporaryTraceCredits === undefined
  );
}
