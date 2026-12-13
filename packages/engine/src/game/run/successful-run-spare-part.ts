import type {
  GameState,
  LegalAction,
  PlayerAction,
  ServerId,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { applyCreditGain } from "../economy/credit-gain";
import { definitionFor } from "../state/card-server-lookup";
import {
  removeFromAllZones,
  moveCorpCardToArchivesFaceup,
} from "../state/zone-mutation";

export const HARDWARE_RETURN_CHOICE = "successful_run.return_heap_hardware";
function recoverableHardware(state: GameState, serverId: ServerId) {
  const fort = state.corp.servers.find((s) => s.id === serverId);
  if (
    fort?.kind !== "remote" ||
    !fort.ice.some((id) => (state.cardInstances[id]?.counters?.strain ?? 0) > 0)
  )
    return [];
  return state.runner.heap
    .filter((id) => {
      const card = state.cardInstances[id];
      return (
        card?.owner === "runner" &&
        card.faceup &&
        card.zone.side === "runner" &&
        card.zone.zone === "heap" &&
        definitionFor(state, id).type === "hardware"
      );
    })
    .sort();
}
export const SPARE_PART_RETURN_CHOICE = "successful_run.return_spare_part";

/** Current public reserve membership, not ICE type or an active host ability. */
export function faceupCorpSparePartsAtServer(
  state: GameState,
  serverId: ServerId,
) {
  const server = state.corp.servers.find((s) => s.id === serverId);
  if (!server) throw Error("spare_part_fort_missing");
  return Object.values(state.cardInstances)
    .filter((card) => {
      const hostId = card.iceReserve?.sourceCardId;
      const host = hostId && state.cardInstances[hostId];
      return (
        !!host &&
        host.owner === "corp" &&
        host.controller === "corp" &&
        (server.root.includes(host.instanceId) ||
          server.ice.includes(host.instanceId)) &&
        card.owner === "corp" &&
        card.controller === "corp" &&
        card.faceup &&
        card.zone.side === "special" &&
        card.zone.zone === "set_aside" &&
        card.zone.visibility === "public" &&
        state.specialZones?.setAside.includes(card.instanceId)
      );
    })
    .map((c) => c.instanceId)
    .sort();
}

/** Independent reward and optional movement, before any breach snapshot is made. */
export function openSuccessfulRunSparePart(
  state: GameState,
  action?: LegalAction,
): boolean {
  const run = state.run;
  if (
    !run ||
    (run.successfulRunBeforeAccessCreditGain === undefined &&
      !run.successfulRunReturnHeapHardwareIfStrained &&
      !run.successfulRunReturnSparePart &&
      !run.lockedSparePart)
  )
    return false;
  const sourceId = run.successfulRunSourceCardId;
  if (
    !action ||
    !sourceId ||
    !run.successfulRunSourceDefinitionId ||
    definitionFor(state, sourceId).id !== run.successfulRunSourceDefinitionId ||
    state.pendingChoice ||
    run.breach ||
    run.accessedCardId
  )
    throw Error("successful_run_before_access_binding_invalid");
  const amount = run.successfulRunBeforeAccessCreditGain;
  if (amount !== undefined) {
    if (!Number.isSafeInteger(amount) || amount < 0)
      throw Error("successful_run_before_access_amount_invalid");
    delete run.successfulRunBeforeAccessCreditGain;
    const gain = applyCreditGain(state, {
      side: "runner",
      baseAmount: amount,
      source: {
        kind: "run_effect",
        sourceCardId: sourceId,
        sourceDefinitionId: run.successfulRunSourceDefinitionId,
        reason: "successful_run_before_access",
      },
    });
    action.payload = {
      ...action.payload,
      beforeAccessRewardSourceId: sourceId,
      beforeAccessRewardCredits: gain.creditedAmount,
      beforeAccessRewardServerId: run.attackedServerId,
    };
  }

  const lock = run.lockedSparePart;
  if (
    lock &&
    lock.serverId === run.attackedServerId &&
    state.cardInstances[lock.id]?.iceReserve?.sourceCardId === lock.hostId &&
    faceupCorpSparePartsAtServer(state, lock.serverId).includes(lock.id)
  ) {
    action.payload = {
      ...action.payload,
      sparePartReturnSourceId: sourceId,
      sparePartReturnServerId: lock.serverId,
      sparePartReturnStatus: "sabotaged",
      sparePartReturnTargetId: lock.id,
    };
    moveCorpCardToArchivesFaceup(state, lock.id);
  }
  delete run.lockedSparePart;
  if (run.successfulRunReturnHeapHardwareIfStrained) {
    delete run.successfulRunReturnHeapHardwareIfStrained;
    return openSparePartChoice(state, false, true);
  }
  if (!run.successfulRunReturnSparePart) return false;
  delete run.successfulRunReturnSparePart;
  return openSparePartChoice(state, false);
}
export function openSparePartChoice(
  state: GameState,
  atStart: boolean,
  hardware = false,
): boolean {
  const run = state.run;
  if (
    !run ||
    !run.successfulRunSourceCardId ||
    !run.successfulRunSourceDefinitionId ||
    state.pendingChoice
  )
    throw Error("spare_part_choice_source_missing");
  const sourceId = run.successfulRunSourceCardId;
  const source = hardware ? HARDWARE_RETURN_CHOICE : SPARE_PART_RETURN_CHOICE;
  const ids = hardware
    ? recoverableHardware(state, run.attackedServerId)
    : faceupCorpSparePartsAtServer(state, run.attackedServerId);
  if (!ids.length) return false;
  if (!atStart) {
    run.successful = true;
    run.phase = "access";
  } else state.timingPoint = "run.approach_ice";
  state.activeSide = "runner";
  state.pendingChoice = {
    choiceId: `${source}:${run.runId}:${state.stateVersion + 1}`,
    source,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: run.successfulRunSourceDefinitionId,
    side: "runner",
    kind: "select_option",
    presentationKey: hardware
      ? "heap_hardware_return"
      : atStart
        ? "spare_part_lock"
        : "spare_part_return",
    prompt: hardware
      ? "Offene Hardware aus der Ablage auf die Hand nehmen?"
      : atStart
        ? "Ein Ersatzteil für diesen Run sperren?"
        : "Ein offenes Ersatzteil ins Archiv legen?",
    options: [
      ...ids.map((id) => ({
        id,
        value: id,
        label: definitionFor(state, id).title,
        metadata: {
          targetCardInstanceId: id,
          targetDefinitionId: definitionFor(state, id).id,
          targetServerId: run.attackedServerId,
        },
      })),
      { id: "decline", value: "decline", label: "Verzichten" },
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
  };
  return true;
}

export function resolveSuccessfulRunSparePart(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  resume: (atStart: boolean) => void,
): void {
  const choice = state.pendingChoice,
    run = state.run;
  const atStart = run?.lockSparePartOnRun === true;
  const hardware = choice?.source === HARDWARE_RETURN_CHOICE;
  const source = hardware ? HARDWARE_RETURN_CHOICE : SPARE_PART_RETURN_CHOICE;
  const ids = selectedChoiceIds(player.selectedChoices);
  if (
    !choice ||
    !run ||
    choice.source !== source ||
    choice.choiceId !== `${source}:${run.runId}:${state.stateVersion}` ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.sourceCardInstanceId !== run.successfulRunSourceCardId ||
    choice.sourceCardDefinitionId !== run.successfulRunSourceDefinitionId ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    choice.side !== "runner" ||
    (atStart
      ? run.successful || run.phase !== "approach_ice"
      : !run.successful || run.phase !== "access") ||
    choice.presentationKey !==
      (hardware
        ? "heap_hardware_return"
        : atStart
          ? "spare_part_lock"
          : "spare_part_return") ||
    run.breach ||
    run.accessedCardId ||
    ids.length !== 1 ||
    !choice.options.some((o) => o.id === ids[0] && o.value === ids[0])
  )
    throw Error("spare_part_return_choice_binding_invalid");
  const current = hardware
    ? recoverableHardware(state, run.attackedServerId)
    : faceupCorpSparePartsAtServer(state, run.attackedServerId);
  if (
    choice.options.length !== current.length + 1 ||
    current.some(
      (id) =>
        !choice.options.some(
          (o) =>
            o.id === id &&
            o.metadata?.targetDefinitionId === definitionFor(state, id).id &&
            o.metadata.targetServerId === run.attackedServerId,
        ),
    ) ||
    (ids[0] !== "decline" && !current.includes(ids[0]!))
  )
    throw Error("spare_part_return_target_changed");
  const targetId = ids[0]!;
  if (hardware) {
    action.payload = {
      ...action.payload,
      hardwareReturnSourceId: run.successfulRunSourceCardId!,
      hardwareReturnTargetId: targetId,
      hardwareReturnServerId: run.attackedServerId,
    };
    if (targetId !== "decline") {
      removeFromAllZones(state, targetId);
      state.runner.grip.push(targetId);
      state.cardInstances[targetId]!.zone = { side: "runner", zone: "grip" };
    }
    delete state.pendingChoice;
    resume(false);
    return;
  }
  if (atStart) {
    delete run.lockSparePartOnRun;
    if (targetId !== "decline")
      run.lockedSparePart = {
        id: targetId,
        hostId: state.cardInstances[targetId]!.iceReserve!.sourceCardId,
        serverId: run.attackedServerId,
      };
    action.payload = {
      ...action.payload,
      sparePartLockSourceId: run.successfulRunSourceCardId!,
      sparePartLockServerId: run.attackedServerId,
      sparePartLockTargetId: targetId,
    };
    delete state.pendingChoice;
    resume(true);
    return;
  }
  action.payload = {
    ...action.payload,
    sparePartReturnSourceId: run.successfulRunSourceCardId!,
    sparePartReturnServerId: run.attackedServerId,
    sparePartReturnStatus:
      targetId === "decline" ? "sabotage_declined" : "sabotaged",
    ...(targetId !== "decline" ? { sparePartReturnTargetId: targetId } : {}),
  };
  if (targetId !== "decline") moveCorpCardToArchivesFaceup(state, targetId);
  delete state.pendingChoice;
  resume(false);
}
