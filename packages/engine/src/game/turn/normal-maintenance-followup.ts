import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import {
  addInstalledIceCounters,
  iceCounterTargetPayload,
} from "../../ability-engine/installed-ice-counters";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { selectedChoiceIds } from "../choices/choice-validation";
import {
  ensureRunnerTurnFlags,
  trashRunnerInstalledCardToHeap,
} from "../damage/damage-runtime-context";

export const MAINTENANCE_WEAR_SOURCE =
  "maintenance.normal_completion_optional_ice_wear";

function sourceKind(state: GameState, id: CardInstanceId) {
  const card = state.cardInstances[id];
  return card &&
    card.controller === "runner" &&
    card.rezzed &&
    card.faceup &&
    !card.maintenance &&
    state.runner.rig.resources.includes(id)
    ? cardImplementationForDefinitionId(card.definitionId)?.lifecycle
        ?.on_runner_normal_maintenance?.kind
    : undefined;
}

function targets(state: GameState) {
  return state.corp.servers
    .flatMap((server) => server.ice)
    .filter((id) => {
      const card = state.cardInstances[id];
      return (
        card?.rezzed &&
        card.controller === "corp" &&
        card.zone.zone === "serverIce"
      );
    })
    .sort();
}

export function captureNormalMaintenanceFollowup(
  state: GameState,
  turnSerial: number,
  first: boolean,
): void {
  if (state.pendingNormalMaintenanceFollowup)
    throw Error("normal_maintenance_followup_already_pending");
  const sources = [...state.runner.rig.resources].sort();
  const wearSources = sources.filter(
    (id) => sourceKind(state, id) === "trash_source_strain_rezzed_ice",
  );
  const bonusRunSource = first
    ? sources.find((id) => sourceKind(state, id) === "optional_run_after_first")
    : undefined;
  if (wearSources.length || bonusRunSource)
    state.pendingNormalMaintenanceFollowup = {
      turnSerial,
      wearSources,
      ...(bonusRunSource ? { bonusRunSource } : {}),
    };
}

export function resumeNormalMaintenanceFollowup(
  state: GameState,
  action: LegalAction,
): void {
  const frame = state.pendingNormalMaintenanceFollowup;
  if (!frame) return;
  if (state.winner) {
    delete state.pendingNormalMaintenanceFollowup;
    return;
  }
  if (
    state.pendingChoice ||
    state.pendingNormalMaintenanceRewards ||
    state.pendingRunnerInstallationRewards ||
    state.runnerDrawSequence ||
    state.pendingAddTagContinuation ||
    state.pendingRunnerDepartureReactions?.length ||
    state.pendingRunnerHardwareTrashCollateral?.length ||
    state.pendingRunnerOwnDepartureDamage?.length ||
    state.pendingRunnerDeparturePayments ||
    state.pendingRunnerSale ||
    state.eventModificationWindow ||
    state.imminentEvent ||
    state.pendingFirstDamageRewards
  )
    return;
  if (
    frame.turnSerial !== state.turnSerial ||
    state.run ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "runner_action.main"
  )
    throw Error("normal_maintenance_followup_context_drift");
  while (
    frame.wearSources[0] &&
    sourceKind(state, frame.wearSources[0]) !== "trash_source_strain_rezzed_ice"
  )
    frame.wearSources.shift();
  const id = frame.wearSources[0];
  const options = id ? targets(state) : [];
  if (id && options.length > 0) {
    state.pendingChoice = {
      choiceId: `normal_maintenance_ice_wear_${frame.turnSerial}_${id}_${state.stateVersion + 1}`,
      source: MAINTENANCE_WEAR_SOURCE,
      presentationKey: "normal_maintenance_ice_wear",
      sourceCardInstanceId: id,
      sourceCardDefinitionId: state.cardInstances[id]!.definitionId,
      side: "runner",
      kind: "select_option",
      prompt:
        "Diese Ressource trashen und 2 Verschleißmarker auf ein gerezztes ICE legen?",
      options: [
        ...options.map((targetId) => ({
          id: targetId,
          value: targetId,
          label: "2 Verschleißmarker auf dieses ICE legen",
          metadata: {
            targetCardInstanceId: targetId,
            targetDefinitionId: state.cardInstances[targetId]!.definitionId,
          },
        })),
        { id: "decline", value: "decline", label: "Nicht verwenden" },
      ],
      minSelections: 1,
      maxSelections: 1,
      visibility: "public",
      stateVersion: state.stateVersion + 1,
    };
    return;
  }
  delete state.pendingNormalMaintenanceFollowup;
  const bonus = frame.bonusRunSource;
  if (bonus && sourceKind(state, bonus) === "optional_run_after_first") {
    const flags = ensureRunnerTurnFlags(state);
    if (flags.bonusRunPending)
      throw Error("normal_maintenance_run_offer_occupied");
    flags.bonusRunPending = true;
    flags.maintenanceBonusRunSource = state.cardInstances[bonus]!.definitionId;
    action.payload = {
      ...action.payload,
      normalMaintenanceRunSourceDefinitionId: flags.maintenanceBonusRunSource,
    };
  }
}

export function resolveMaintenanceWearChoice(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
): void {
  const frame = state.pendingNormalMaintenanceFollowup,
    choice = state.pendingChoice;
  const id = frame?.wearSources[0],
    selected = selectedChoiceIds(playerAction.selectedChoices);
  if (
    !frame ||
    !choice ||
    choice.source !== MAINTENANCE_WEAR_SOURCE ||
    frame.turnSerial !== state.turnSerial ||
    state.run ||
    !id ||
    sourceKind(state, id) !== "trash_source_strain_rezzed_ice" ||
    choice.sourceCardInstanceId !== id ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    playerAction.side !== "runner" ||
    action.side !== "runner" ||
    selected.length !== 1 ||
    (selected[0] !== "decline" && !targets(state).includes(selected[0]!))
  )
    throw Error("maintenance_ice_wear_choice_invalid");
  delete state.pendingChoice;
  frame.wearSources.shift();
  const targetId = selected[0]!;
  if (targetId !== "decline") {
    trashRunnerInstalledCardToHeap(state, id, action, "runner");
    action.payload = {
      ...action.payload,
      ...iceCounterTargetPayload(state, [targetId]),
      normalMaintenanceWearTargetDefinitionId:
        state.cardInstances[targetId]!.definitionId,
    };
    action.counterMutations = [
      ...(action.counterMutations ?? []),
      addInstalledIceCounters(state, targetId, "strain", 2),
    ];
  }
  action.payload = {
    ...action.payload,
    normalMaintenanceWearSourceDefinitionId:
      state.cardInstances[id]!.definitionId,
    normalMaintenanceWearAccepted: targetId !== "decline",
  };
}
