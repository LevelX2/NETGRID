import { dueCorpStartSubtypeStrainRepair } from "../turn/corp-start-subtype-strain-repair";
import type { CardInstanceId, GameState } from "@netgrid/shared";
import { dueTurnIceReserve } from "../install/corp-ice-reserve-lifecycle";
import {
  hasCopyOrderIndependentDueCardImplementationStartOfTurnAbilities,
  hasDueCardImplementationStartOfCorpTurnAbility,
} from "../../ability-engine/card-implementation-runtime";
import { definitionFor } from "../state/card-server-lookup";
import { cardCounter } from "../state/turn-flags-counters";
import type { RuntimeDeps } from "./runtime-shared";
import type { StartOrderingCandidate } from "./turn-start-copy-ordering";

export function hasAdditionalCorpStartOfTurnPath(
  deps: RuntimeDeps,
  state: GameState,
  sourceId: CardInstanceId,
): boolean {
  const agenda = state.corp.scoreArea.includes(sourceId)
    ? deps.scoredAgendaImplementationForDefinition(
        definitionFor(state, sourceId),
      )
    : undefined;
  return (
    (agenda?.kind === "corp_start_turn_spend_counter_to_skip_base_draw" &&
      !state.corpTurnFlags?.corpMandatoryBaseDrawSkipped &&
      cardCounter(state, sourceId, agenda.counterType) > 0) ||
    dueTurnIceReserve(state, sourceId) ||
    dueCorpStartSubtypeStrainRepair(state, sourceId) ||
    (deps.isCorpInstalledEconomyCreditSource(state, sourceId) &&
      cardCounter(state, sourceId, "recurring_credit") > 0) ||
    (state.corp.scoreArea.includes(sourceId) &&
      deps.scoredAgendaImplementationForDefinition(
        definitionFor(state, sourceId),
      )?.kind === "corp_start_turn_optional_draw")
  );
}

export function corpStartOrderingCandidate(
  deps: RuntimeDeps,
  state: GameState,
  sourceId: CardInstanceId,
): StartOrderingCandidate {
  const definition = definitionFor(state, sourceId);
  return {
    sourceId,
    sourceDefinitionId: definition.id,
    lifecycleOnly:
      hasDueCardImplementationStartOfCorpTurnAbility(
        deps.cardImplementationRuntimeDeps,
        state,
        sourceId,
      ) && !hasAdditionalCorpStartOfTurnPath(deps, state, sourceId),
    orderIndependentBetweenCopies:
      hasCopyOrderIndependentDueCardImplementationStartOfTurnAbilities(
        deps.cardImplementationRuntimeDeps,
        state,
        sourceId,
        "corp",
      ),
  };
}
