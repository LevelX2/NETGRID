import { activeRunnerStartGripInstallRule } from "../install/runner-start-grip-install";
import { connectionProgrammeRule } from "../turn/runner-connection-programme";
import { runnerHardwareReserveRollRule } from "../turn/runner-hardware-reserve-roll";
import { territoryUpkeepDue } from "../turn/runner-territory";
import { runnerStartInspectionRepresentative } from "../turn/runner-start-private-inspection";
import { orderedProgramUpkeepDue } from "../turn/runner-ordered-program-host";
import type { CardInstanceId, GameState } from "@netgrid/shared";
import { reserveTradeDueTarget } from "../install/reserve-trade-state";
import { definitionFor } from "../state/card-server-lookup";
import { delayedInstallPreparedTargetIds } from "../abilities/runner-special-trigger-execution";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  hasCopyOrderIndependentDueCardImplementationStartOfTurnAbilities,
  hasDueCardImplementationStartOfRunnerTurnAbility,
} from "../../ability-engine/card-implementation-runtime";
import type { RuntimeDeps } from "./runtime-shared";
import type { StartOrderingCandidate } from "./turn-start-copy-ordering";

export function runnerStartOrderingCandidate(
  deps: RuntimeDeps,
  state: GameState,
  sourceId: CardInstanceId,
  isDelayedAgendaSource: boolean,
): StartOrderingCandidate {
  return {
    sourceId,
    sourceDefinitionId: definitionFor(state, sourceId).id,
    lifecycleOnly:
      hasDueCardImplementationStartOfRunnerTurnAbility(
        deps.cardImplementationRuntimeDeps,
        state,
        sourceId,
      ) &&
      !hasAdditionalRunnerStartOfTurnPath(
        deps,
        state,
        sourceId,
        isDelayedAgendaSource,
      ),
    orderIndependentBetweenCopies:
      hasCopyOrderIndependentDueCardImplementationStartOfTurnAbilities(
        deps.cardImplementationRuntimeDeps,
        state,
        sourceId,
        "runner",
      ),
  };
}

export function hasAdditionalRunnerStartOfTurnPath(
  deps: RuntimeDeps,
  state: GameState,
  sourceId: CardInstanceId,
  isDelayedAgendaSource: boolean,
): boolean {
  if (
    isDelayedAgendaSource ||
    orderedProgramUpkeepDue(state, sourceId) ||
    reserveTradeDueTarget(state, sourceId) ||
    territoryUpkeepDue(state, sourceId) ||
    activeRunnerStartGripInstallRule(state, sourceId)
  )
    return true;
  const runnerUtility = deps.runnerUtilityLongtailImplementationForCard(
    state,
    sourceId,
  );
  if (
    runnerUtility?.kind === "start_turn_random_effect_table" ||
    runnerHardwareReserveRollRule(state, sourceId)
  )
    return true;
  const implementation = cardImplementationForDefinitionId(
    definitionFor(state, sourceId).id,
  );
  if (
    connectionProgrammeRule(state, sourceId) ||
    implementation?.runnerStartBoardIncome ||
    runnerStartInspectionRepresentative(state, sourceId)
  )
    return true;
  if (
    implementation?.uniqueDirectLongtail?.kind ===
      "runner_start_turn_drip_counter_action_or_core_damage" ||
    implementation?.uniqueDirectLongtail?.kind ===
      "runner_start_turn_forced_random_action" ||
    implementation?.uniqueDirectLongtail?.kind ===
      "start_turn_trash_for_credits"
  )
    return true;
  return (
    implementation?.hiddenReplacementLongtail?.kind ===
      "delayed_install_with_counter_countdown" &&
    delayedInstallPreparedTargetIds(
      deps.runnerSpecialTriggerExecutionHost(state),
    ).length > 0
  );
}
