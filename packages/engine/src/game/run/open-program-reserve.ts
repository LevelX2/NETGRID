import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { activeProgramReserveRule } from "../install/program-reserve-state";
import {
  definitionFor,
  runnerInstalledCardIds,
} from "../state/card-server-lookup";
import { ensureSpecialZones, removeFromAllZones } from "../state/zone-mutation";
import { selectedChoiceIds } from "../choices/choice-validation";
import { successfulRunServerId } from "./run-server-identities";

export const PROGRAM_RESERVE_CHOICE = "successful_run.program_reserve";

function emptyReserve(state: GameState, sourceId: CardInstanceId) {
  return !Object.values(state.cardInstances).some(
    (c) => c.programReserve?.sourceCardId === sourceId,
  );
}
function targets(state: GameState) {
  return state.runner.heap
    .filter((id) => {
      const card = state.cardInstances[id];
      return (
        card?.controller === "runner" &&
        card.owner === "runner" &&
        card.zone.side === "runner" &&
        card.zone.zone === "heap" &&
        definitionFor(state, id).type === "program"
      );
    })
    .sort();
}

export function openProgramReserve(
  state: GameState,
  action?: LegalAction,
): boolean {
  const run = state.run;
  if (!run || state.winner) return false;
  run.programReservePendingSourceIds ??= runnerInstalledCardIds(state)
    .slice()
    .sort()
    .filter((id) => {
      const rule = activeProgramReserveRule(state, id);
      return (
        rule?.server === successfulRunServerId(run) && emptyReserve(state, id)
      );
    });
  while (run.programReservePendingSourceIds.length) {
    const sourceId = run.programReservePendingSourceIds[0]!;
    const rule = activeProgramReserveRule(state, sourceId);
    const ids = targets(state);
    if (
      !rule ||
      rule.server !== successfulRunServerId(run) ||
      !emptyReserve(state, sourceId) ||
      !ids.length
    ) {
      run.programReservePendingSourceIds.shift();
      continue;
    }
    if (
      !action ||
      state.pendingChoice ||
      !Number.isSafeInteger(state.turnSerial)
    )
      throw Error("program_reserve_window_invalid");
    run.successful = true;
    run.phase = "access";
    state.activeSide = "runner";
    const sourceDefinitionId = definitionFor(state, sourceId).id;
    state.pendingChoice = {
      choiceId: `${PROGRAM_RESERVE_CHOICE}:${run.runId}:${sourceId}:${state.stateVersion + 1}`,
      source: PROGRAM_RESERVE_CHOICE,
      sourceCardInstanceId: sourceId,
      sourceCardDefinitionId: sourceDefinitionId,
      side: "runner",
      kind: "select_option",
      presentationKey: "program_reserve",
      prompt: "Ein Programm als Ersatzteil bereitstellen?",
      options: [
        ...ids.map((id) => ({
          id,
          value: id,
          label: definitionFor(state, id).title,
          metadata: {
            targetCardInstanceId: id,
            targetDefinitionId: definitionFor(state, id).id,
            installDiscount: rule.installDiscount,
            successfulRunServerId: successfulRunServerId(run),
          },
        })),
        { id: "decline", value: "decline", label: "Verzichten" },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      visibility: "hidden_info_barrier",
    };
    action.payload = {
      ...action.payload,
      programReserveOpenedSourceId: sourceId,
      programReserveOpenedSourceDefinitionId: sourceDefinitionId,
    };
    return true;
  }
  return false;
}

export function resolveProgramReserve(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  resume: () => void,
): void {
  const choice = state.pendingChoice,
    run = state.run;
  const sourceId = run?.programReservePendingSourceIds?.[0];
  const rule = sourceId && activeProgramReserveRule(state, sourceId);
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    !choice ||
    !run ||
    !sourceId ||
    !rule ||
    choice.source !== PROGRAM_RESERVE_CHOICE ||
    choice.sourceCardInstanceId !== sourceId ||
    choice.sourceCardDefinitionId !== definitionFor(state, sourceId).id ||
    choice.choiceId !==
      `${PROGRAM_RESERVE_CHOICE}:${run.runId}:${sourceId}:${state.stateVersion}` ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    choice.side !== "runner" ||
    !run.successful ||
    run.phase !== "access" ||
    successfulRunServerId(run) !== rule.server ||
    !emptyReserve(state, sourceId) ||
    selected.length !== 1 ||
    !choice.options.some((o) => o.id === selected[0] && o.value === selected[0])
  )
    throw Error("program_reserve_choice_binding_invalid");
  const targetId = selected[0]!;
  if (targetId !== "decline" && !targets(state).includes(targetId))
    throw Error("program_reserve_target_changed");
  if (!Number.isSafeInteger(state.turnSerial))
    throw Error("program_reserve_turn_missing");
  delete state.pendingChoice;
  run.programReservePendingSourceIds!.shift();
  action.payload = {
    ...action.payload,
    programReserveSourceId: sourceId,
    programReserveSourceDefinitionId: definitionFor(state, sourceId).id,
    programReserveStatus: targetId === "decline" ? "declined" : "prepared",
  };
  if (targetId !== "decline") {
    removeFromAllZones(state, targetId);
    ensureSpecialZones(state).setAside.push(targetId);
    const card = state.cardInstances[targetId]!;
    delete card.hostedOn;
    delete card.counters;
    delete card.maintenance;
    state.cardInstances[targetId] = {
      ...card,
      faceup: true,
      rezzed: false,
      zone: { side: "special", zone: "set_aside", visibility: "public" },
      programReserve: {
        sourceCardId: sourceId,
        preparedTurnSerial: state.turnSerial!,
      },
    };
    action.payload.programReserveTargetDefinitionId = card.definitionId;
  }
  resume();
}
