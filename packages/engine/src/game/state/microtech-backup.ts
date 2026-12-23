import { noteTrashedProgramForReserve } from "../install/trashed-program-reserve";
import type { CardInstanceId, GameState } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor, mustInstance } from "./card-server-lookup";
import { moveCard } from "./move-card";

const MICROTECH_BACKUP_KIND =
  "replace_installed_program_trash_with_host_on_source";

export function isMicrotechBackupDrive(
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  return (
    state.runner.rig.hardware.includes(cardId) &&
    cardImplementationForDefinitionId(definitionFor(state, cardId).id)
      ?.runnerUtilityLongtail?.kind === MICROTECH_BACKUP_KIND
  );
}

export function installedMicrotechBackupDriveIds(
  state: GameState,
): CardInstanceId[] {
  return state.runner.rig.hardware
    .filter((cardId) => isMicrotechBackupDrive(state, cardId))
    .sort();
}

export function simultaneousInstalledProgramTrashIds(
  state: GameState,
  rootIds: CardInstanceId[],
): CardInstanceId[] {
  const result: CardInstanceId[] = [];
  const visit = (cardId: CardInstanceId): void => {
    if (result.includes(cardId)) return;
    if (
      state.runner.rig.programs.includes(cardId) &&
      definitionFor(state, cardId).type === "program"
    )
      result.push(cardId);
    Object.entries(state.cardInstances)
      .filter(([, instance]) => instance.hostedOn === cardId)
      .map(([hostedId]) => hostedId)
      .sort()
      .forEach(visit);
  };
  rootIds.forEach(visit);
  return result;
}

export function placeProgramsOnMicrotechBackupDrive(
  state: GameState,
  sourceCardId: CardInstanceId,
  programIdsBottomToTop: CardInstanceId[],
): void {
  if (!isMicrotechBackupDrive(state, sourceCardId))
    throw new Error("Microtech Backup Drive ist nicht mehr installiert.");
  const currentTopOrder = microtechHostedProgramIds(state, sourceCardId).reduce(
    (maximum, cardId) =>
      Math.max(
        maximum,
        Math.floor(state.cardInstances[cardId]?.microtechBackupOrder ?? 0),
      ),
    0,
  );
  programIdsBottomToTop.forEach((cardId, index) => {
    if (
      !state.runner.rig.programs.includes(cardId) ||
      definitionFor(state, cardId).type !== "program"
    )
      throw new Error(
        "Das gewählte Backup-Programm ist nicht mehr installiert.",
      );
    if (runnerProgramUsesMemory(state, cardId))
      state.runner.memoryUsed = Math.max(
        0,
        state.runner.memoryUsed - runnerProgramMemoryCost(state, cardId),
      );
    const stored = moveCard(
      state,
      cardId,
      {
        side: "special",
        zone: "set_aside",
        visibility: "public",
        returnZone: { side: "runner", zone: "heap" },
      },
      { faceup: true, rezzed: true },
    );
    stored.hostedOn = sourceCardId;
    stored.microtechBackupOrder = currentTopOrder + index + 1;
  });
}

export function microtechHostedProgramIds(
  state: GameState,
  sourceCardId: CardInstanceId,
): CardInstanceId[] {
  if (!isMicrotechBackupDrive(state, sourceCardId)) return [];
  return orderedHostedProgramIds(
    state,
    sourceCardId,
    (cardId) => definitionFor(state, cardId).type === "program",
  );
}

export function orderedHostedProgramIds(
  state: Pick<GameState, "cardInstances">,
  sourceCardId: CardInstanceId,
  isProgram: (cardId: CardInstanceId) => boolean,
): CardInstanceId[] {
  return Object.entries(state.cardInstances)
    .filter(
      ([cardId, instance]) =>
        instance.hostedOn === sourceCardId && isProgram(cardId),
    )
    .map(([cardId]) => cardId)
    .sort(
      (left, right) =>
        Math.floor(state.cardInstances[left]?.microtechBackupOrder ?? 0) -
          Math.floor(state.cardInstances[right]?.microtechBackupOrder ?? 0) ||
        left.localeCompare(right),
    );
}

export function trashMicrotechBackedProgram(
  state: GameState,
  cardId: CardInstanceId,
): void {
  moveCard(
    state,
    cardId,
    { side: "runner", zone: "heap" },
    { faceup: true, rezzed: true },
  );
  noteTrashedProgramForReserve(state, cardId);
}

function runnerProgramUsesMemory(
  state: GameState,
  cardId: CardInstanceId,
): boolean {
  const hostId = mustInstance(state.cardInstances, cardId).hostedOn;
  if (!hostId) return true;
  const hostDefinition = definitionFor(state, hostId);
  return !(
    (hostDefinition.type === "program" &&
      hostDefinition.subtypes.some(
        (subtype) => subtype.toLowerCase() === "daemon",
      )) ||
    cardImplementationForDefinitionId(hostDefinition.id)?.runnerUtilityLongtail
      ?.kind === MICROTECH_BACKUP_KIND
  );
}

function runnerProgramMemoryCost(
  state: GameState,
  cardId: CardInstanceId,
): number {
  const instance = mustInstance(state.cardInstances, cardId);
  return Math.max(
    0,
    Math.floor(
      instance.installedAsRunnerProgram?.memoryCost ??
        definitionFor(state, cardId).memoryCost ??
        0,
    ),
  );
}
