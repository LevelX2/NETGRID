import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import {
  activeCardReserveRule,
  cardReserveBinding,
} from "../../ability-engine/card-reserve-facts";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";
import { ensureSpecialZones, removeFromAllZones } from "../state/zone-mutation";

export const TRASHED_PROGRAM_RESERVE_CHOICE = "runner.trashed_program_reserve";
type Candidate = NonNullable<GameState["pendingTrashedProgramReserve"]>[number];
const activeJournals = new WeakSet<GameState>();

export function beginTrashedProgramReserveJournal(state: GameState) {
  activeJournals.add(state);
}

export function endTrashedProgramReserveJournal(state: GameState) {
  activeJournals.delete(state);
}

function activeRule(state: GameState, id: CardInstanceId) {
  const rule = activeCardReserveRule(state, id);
  if (
    !rule ||
    !("saleCredits" in rule) ||
    rule.timing !== "after_own_installed_program_trash"
  )
    return;
  return rule;
}

function sourceHasCapacity(
  state: GameState,
  id: CardInstanceId,
  capacity: number,
) {
  const held = (state.specialZones?.setAside ?? []).filter(
    (part) => state.cardInstances[part]?.programReserve?.sourceCardId === id,
  );
  for (const part of held) cardReserveBinding(state, part);
  return held.length < capacity;
}

function validCandidate(state: GameState, candidate: Candidate) {
  const {
    sourceId,
    sourceDefinitionId,
    targetId,
    targetDefinitionId,
    turnSerial,
  } = candidate;
  const source = state.cardInstances[sourceId];
  const target = state.cardInstances[targetId];
  const rule = activeRule(state, sourceId);
  return !!(
    rule &&
    source?.definitionId === sourceDefinitionId &&
    sourceId !== targetId &&
    target?.definitionId === targetDefinitionId &&
    target.owner === "runner" &&
    target.controller === "runner" &&
    target.zone.side === "runner" &&
    target.zone.zone === "heap" &&
    target.faceup &&
    state.runner.heap.includes(targetId) &&
    turnSerial === state.turnSerial &&
    state.trashedProgramReserveUsed?.[sourceId] !== turnSerial &&
    sourceHasCapacity(state, sourceId, rule.capacity)
  );
}

/** Called only from the actual installed-program-to-heap transition. */
export function noteTrashedProgramForReserve(
  state: GameState,
  targetId: CardInstanceId,
) {
  if (
    !activeJournals.has(state) ||
    !state.runner.rig.programs.length ||
    !Number.isSafeInteger(state.turnSerial)
  )
    return;
  const target = state.cardInstances[targetId];
  if (!target || definitionFor(state, targetId).type !== "program") return;
  for (const sourceId of state.runner.rig.programs) {
    const sourceDefinitionId = state.cardInstances[sourceId]!.definitionId;
    const candidate: Candidate = {
      sourceId,
      sourceDefinitionId,
      targetId,
      targetDefinitionId: target.definitionId,
      turnSerial: state.turnSerial!,
    };
    if (!validCandidate(state, candidate)) continue;
    const queue = (state.pendingTrashedProgramReserve ??= []);
    if (
      !queue.some(
        (entry) => entry.sourceId === sourceId && entry.targetId === targetId,
      )
    )
      queue.push(candidate);
  }
}

/** At a stable action boundary, without displacing another pending choice. */
export function openTrashedProgramReserveChoice(
  state: GameState,
  action: LegalAction,
) {
  const used = state.trashedProgramReserveUsed;
  if (used) {
    for (const id of Object.keys(used)) {
      if (used[id] !== state.turnSerial) delete used[id];
    }
    if (!Object.keys(used).length) delete state.trashedProgramReserveUsed;
  }
  const eligible = state.winner
    ? []
    : (state.pendingTrashedProgramReserve ?? []).filter((candidate) =>
        validCandidate(state, candidate),
      );
  if (!eligible.length) {
    delete state.pendingTrashedProgramReserve;
    return;
  }
  state.pendingTrashedProgramReserve = eligible;
  if (state.pendingChoice || state.eventModificationWindow) return;
  const first = eligible[0]!;
  // Offer all simultaneous eligible trashes for this source as one decision.
  const offered = eligible.filter(
    ({ sourceId }) => sourceId === first.sourceId,
  );
  state.pendingChoice = {
    choiceId: `${TRASHED_PROGRAM_RESERVE_CHOICE}:${first.sourceId}:${state.stateVersion + 1}`,
    source: TRASHED_PROGRAM_RESERVE_CHOICE,
    sourceCardInstanceId: first.sourceId,
    sourceCardDefinitionId: first.sourceDefinitionId,
    side: "runner",
    kind: "select_option",
    presentationKey: "trashed_program_reserve",
    prompt: "Ein getrashtes Programm als Ersatzteil ablegen?",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
    options: [
      ...offered.map(({ targetId, targetDefinitionId }) => ({
        id: `store:${targetId}`,
        value: targetId,
        label: definitionFor(state, targetId).title,
        metadata: { targetDefinitionId },
      })),
      { id: "decline", label: "Kein Programm ablegen", value: "decline" },
    ],
  };
  action.payload = {
    ...action.payload,
    programReserveOpenedSourceDefinitionId: first.sourceDefinitionId,
  };
}

export function resolveTrashedProgramReserveChoice(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
) {
  const choice = state.pendingChoice;
  const offered = state.pendingTrashedProgramReserve;
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    player.side !== "runner" ||
    action.side !== "runner" ||
    choice?.source !== TRASHED_PROGRAM_RESERVE_CHOICE ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    !offered?.length ||
    selected.length !== 1
  )
    throw Error("trashed_program_reserve_choice_unbound");
  const sourceId = choice.sourceCardInstanceId;
  const sourceDefinitionId = choice.sourceCardDefinitionId;
  if (
    typeof sourceDefinitionId !== "number" ||
    state.cardInstances[sourceId ?? ""]?.definitionId !== sourceDefinitionId ||
    !offered.some(
      (row) =>
        row.sourceId === sourceId &&
        row.sourceDefinitionId === sourceDefinitionId,
    )
  )
    throw Error("trashed_program_reserve_source_changed");
  const candidate = offered.find(
    (row) =>
      row.sourceId === sourceId && `store:${row.targetId}` === selected[0],
  );
  if (
    selected[0] !== "decline" &&
    (!candidate || !validCandidate(state, candidate))
  )
    throw Error("trashed_program_reserve_target_changed");
  delete state.pendingChoice;
  state.pendingTrashedProgramReserve = offered.filter(
    (row) => row.sourceId !== sourceId,
  );
  action.payload = {
    ...action.payload,
    programReserveStatus: candidate ? "prepared" : "declined",
    programReserveSourceDefinitionId: sourceDefinitionId,
  };
  if (!candidate) return;
  const { targetId, targetDefinitionId, turnSerial } = candidate;
  const target = state.cardInstances[targetId]!;
  removeFromAllZones(state, targetId);
  ensureSpecialZones(state).setAside.push(targetId);
  target.faceup = true;
  target.rezzed = false;
  target.zone = { side: "special", zone: "set_aside", visibility: "public" };
  target.programReserve = {
    sourceCardId: candidate.sourceId,
    preparedTurnSerial: turnSerial,
  };
  (state.trashedProgramReserveUsed ??= {})[candidate.sourceId] = turnSerial;
  action.payload.programReserveTargetDefinitionId = targetDefinitionId;
}

export function validateTrashedProgramReserve(state: GameState) {
  const queue = state.pendingTrashedProgramReserve ?? [];
  if (
    new Set(queue.map((r) => `${r.sourceId}|${r.targetId}`)).size !==
      queue.length ||
    !queue.every((row) => validCandidate(state, row)) ||
    !Object.entries(state.trashedProgramReserveUsed ?? {}).every(
      ([id, turn]) =>
        Number.isSafeInteger(turn) &&
        turn === state.turnSerial &&
        state.cardInstances[id]?.owner === "runner",
    )
  )
    return false;
  const choice = state.pendingChoice;
  if (choice?.source !== TRASHED_PROGRAM_RESERVE_CHOICE) return true;
  const first = queue[0];
  const options = queue.filter((row) => row.sourceId === first?.sourceId);
  return (
    !!first &&
    choice.side === "runner" &&
    choice.visibility === "public" &&
    choice.kind === "select_option" &&
    choice.sourceCardInstanceId === first.sourceId &&
    choice.sourceCardDefinitionId === first.sourceDefinitionId &&
    choice.minSelections === 1 &&
    choice.maxSelections === 1 &&
    choice.options.length === options.length + 1 &&
    choice.options.some(
      (option) => option.id === "decline" && option.value === "decline",
    ) &&
    options.every((row) =>
      choice.options.some(
        (option) =>
          option.id === `store:${row.targetId}` &&
          option.value === row.targetId &&
          option.metadata?.targetDefinitionId === row.targetDefinitionId,
      ),
    )
  );
}
