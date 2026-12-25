import type {
  GameState,
  LegalAction,
  PlayerView,
  RunnerInstalledAgendaScoreQuote,
} from "@netgrid/shared";
import { activatedAbilityBindingForPersistedIdentity } from "../../ability-engine/card-capability-binding";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionTransitionForQuote,
} from "../action-quote-projection";
import { getLegalActions } from "../legal-actions";
import { concealedReferenceProjection } from "./concealed-references";
import { definitionFor } from "../state/card-server-lookup";
import { scoredAgendaPointValue } from "../state/corp-agenda-point-cost";

export function quoteRunnerInstalledAgendaScores(
  state: GameState,
  view: PlayerView,
): RunnerInstalledAgendaScoreQuote[] {
  if (view.side !== "runner" || state.timingPoint !== "runner_action.main")
    return [];
  const offers = view.legalActions.filter(
    (a) => a.payload?.cardImplementationScoresSourceAsAgenda === true,
  );
  if (!offers.length) return [];
  if (view.stateVersion !== state.stateVersion)
    throw Error("stale_installed_agenda_score_view");
  // An installed program can be controlled by the Runner while still owned
  // by the Corp. The current action ID is shared by the native and visible
  // offer; its source and ability identity must use the current view reference.
  const project = concealedReferenceProjection(state, view.side, view.servers);
  const visible = view.own.rig?.filter(
    (card) => card.known && card.controller === "runner",
  ) ?? [];
  const current = new Map(
    getLegalActions(state, "runner").map((action) => [action.actionId, action]),
  );
  const actions = offers.map((offer) => {
    const action = current.get(offer.actionId);
    const visibleSources = visible.filter((card) => card.instanceId === offer.source);
    if (
      !action ||
      action.payload?.cardImplementationScoresSourceAsAgenda !== true ||
      action.side !== offer.side ||
      action.timingPoint !== offer.timingPoint ||
      action.type !== offer.type ||
      action.expiresAtStateVersion !== offer.expiresAtStateVersion ||
      offer.expiresAtStateVersion !== state.stateVersion ||
      project(action.source) !== offer.source ||
      action.abilityRef?.sourceCardInstanceId !== action.source ||
      offer.abilityRef?.sourceCardInstanceId !== offer.source ||
      action.abilityRef?.sourceAbilityId !== offer.abilityRef?.sourceAbilityId ||
      visibleSources.length !== 1 ||
      visibleSources[0]?.definitionId !== state.cardInstances[action.source]?.definitionId ||
      state.cardInstances[action.source]?.controller !== "runner" ||
      !state.runner.rig.programs.includes(action.source)
    )
      throw Error("invalid_installed_agenda_score_source");
    return action;
  });
  const points = new Map(
    actions.map((a) => [a.source, scoredAgendaPointValue(state, a.source)]),
  );
  const sources = [...points.keys()].sort(
    (a, b) => points.get(b)! - points.get(a)! || a.localeCompare(b),
  );
  const canReachThreshold =
    [...points.values()].reduce((sum, p) => sum + p, view.own.agendaPoints) >=
    view.agendaPointsToWin;
  return actions.map((action) => ({
    stateVersion: state.stateVersion,
    actionId: action.actionId,
    sourceCardInstanceId: project(action.source),
    agendaPoints: points.get(action.source)!,
    winningSources: canReachThreshold
      ? scoreThroughCheckpoint(state, action, sources).map((id) => project(id))
      : [],
  }));
}

/** Re-offer and pay each distinct source after the preceding native
 * checkpoint. Only deterministic, click-paid score conversions are proven. */
function scoreThroughCheckpoint(
  state: GameState,
  head: LegalAction,
  sources: readonly string[],
): string[] {
  let current = state;
  const scored: string[] = [];
  for (const id of [
    head.source,
    ...sources.filter((source) => source !== head.source),
  ]) {
    const action =
      id === head.source
        ? head
        : getLegalActions(current, "runner").find(
            (a) =>
              a.source === id &&
              a.payload?.cardImplementationScoresSourceAsAgenda === true,
          );
    if (
      !action?.abilityRef ||
      action.type !== "activated_card_ability" ||
      action.payload?.cardImplementationScoresSourceAsAgenda !== true
    ) {
      if (id === head.source) return [];
      continue;
    }
    const { ability } = activatedAbilityBindingForPersistedIdentity(
      definitionFor(current, id),
      action.abilityRef,
    );
    if (
      ability.effects.length !== 1 ||
      ability.effects[0]?.kind !== "score_source_as_agenda" ||
      !ability.costs.every((c) => c.kind === "action") ||
      action.choiceRequirements?.length
    ) {
      if (current === state) return [];
      continue;
    }
    const after = projectLegalActionTransitionForQuote(current, action).state;
    if (
      installationQuotePrivateBoundaryCrossed(current, after, id) ||
      after.pendingChoice ||
      !after.runner.scoreArea.includes(id)
    )
      return [];
    scored.push(id);
    if (after.winner === "runner") return scored;
    if (
      after.winner ||
      after.activeSide !== "runner" ||
      after.timingPoint !== "runner_action.main" ||
      after.turnSerial !== state.turnSerial
    )
      return [];
    current = after;
  }
  return [];
}
