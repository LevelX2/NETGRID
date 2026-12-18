import type {
  GameState,
  LegalAction,
  PlayerAction,
  ServerId,
} from "@netgrid/shared";
import { cardReserveBinding } from "../../ability-engine/card-reserve-facts";
import { moveProgramReserveToHeap } from "../../mechanics/program-reserve-departure";
import { selectedChoiceIds } from "../choices/choice-validation";
import { applyCreditGain } from "../economy/credit-gain";
import { definitionFor } from "../state/card-server-lookup";
import { moveCorpCardToArchivesFaceup } from "../state/zone-mutation";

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

/** Public inactive reserve membership, including across forts and scored hosts. */
function faceupSparePartsAnywhere(state: GameState): string[] {
  return (state.specialZones?.setAside ?? [])
    .filter((id) => {
      const part = state.cardInstances[id];
      if (
        !part?.faceup ||
        part.zone.side !== "special" ||
        part.zone.zone !== "set_aside" ||
        part.zone.visibility !== "public"
      )
        return false;
      if (part.programReserve) return Boolean(cardReserveBinding(state, id));
      if (
        !part.iceReserve ||
        part.owner !== "corp" ||
        part.controller !== "corp"
      )
        return false;
      const hostId = part.iceReserve.sourceCardId;
      const host = state.cardInstances[hostId];
      return (
        !!host &&
        host.owner === "corp" &&
        host.controller === "corp" &&
        (state.corp.scoreArea.includes(hostId) ||
          state.corp.servers.some(
            (server) =>
              server.root.includes(hostId) || server.ice.includes(hostId),
          ))
      );
    })
    .sort();
}

function salvageCredits(
  run: NonNullable<GameState["run"]>,
): number | undefined {
  const rule = run.successfulRunReturnSparePart;
  if (rule === true || rule === undefined) return;
  if (
    rule.kind !== "salvage_public_spare_part" ||
    !Number.isSafeInteger(rule.credits) ||
    rule.credits < 0 ||
    run.lockSparePartOnRun ||
    run.lockedSparePart
  )
    throw Error("spare_part_salvage_rule_invalid");
  return rule.credits;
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
  if (!run.successfulRunReturnSparePart) return false;
  if (run.successfulRunReturnSparePart === true)
    delete run.successfulRunReturnSparePart;
  const opened = openSparePartChoice(state, false);
  if (!opened) delete run.successfulRunReturnSparePart;
  return opened;
}
export function openSparePartChoice(
  state: GameState,
  atStart: boolean,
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
  const source = SPARE_PART_RETURN_CHOICE;
  const credits = salvageCredits(run);
  const ids =
    credits !== undefined
      ? faceupSparePartsAnywhere(state)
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
    presentationKey: atStart
      ? "spare_part_lock"
      : credits !== undefined
        ? "spare_part_salvage"
        : "spare_part_return",
    prompt: atStart
      ? "Ein Ersatzteil für diesen Run sperren?"
      : credits !== undefined
        ? "Ein offenes Ersatzteil verwerten?"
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
  const source = SPARE_PART_RETURN_CHOICE;
  const ids = selectedChoiceIds(player.selectedChoices);
  const credits = run && salvageCredits(run);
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
      (atStart
        ? "spare_part_lock"
        : credits !== undefined
          ? "spare_part_salvage"
          : "spare_part_return") ||
    run.breach ||
    run.accessedCardId ||
    ids.length !== 1 ||
    !choice.options.some((o) => o.id === ids[0] && o.value === ids[0])
  )
    throw Error("spare_part_return_choice_binding_invalid");
  const current =
    credits !== undefined
      ? faceupSparePartsAnywhere(state)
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
  if (credits !== undefined) {
    delete run.successfulRunReturnSparePart;
    const part =
      targetId === "decline" ? undefined : state.cardInstances[targetId];
    let actualCredits = 0;
    if (part) {
      if (part.owner === "corp") moveCorpCardToArchivesFaceup(state, targetId);
      else moveProgramReserveToHeap(state, targetId);
      actualCredits = applyCreditGain(state, {
        side: "runner",
        baseAmount: credits,
        source: {
          kind: "run_effect",
          sourceCardId: run.successfulRunSourceCardId!,
          sourceDefinitionId: run.successfulRunSourceDefinitionId!,
          reason: "successful_run_spare_part_salvage",
        },
      }).creditedAmount;
    }
    action.payload = {
      ...action.payload,
      sparePartReturnSourceId: run.successfulRunSourceCardId!,
      sparePartReturnServerId: run.attackedServerId,
      sparePartReturnStatus: part ? "salvaged" : "salvage_declined",
      ...(part
        ? {
            sparePartReturnTargetId: targetId,
            sparePartSalvageCredits: actualCredits,
          }
        : {}),
    };
    delete state.pendingChoice;
    resume(false);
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
