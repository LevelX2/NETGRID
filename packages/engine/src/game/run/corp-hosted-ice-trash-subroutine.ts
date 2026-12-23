import { bindChoiceSource, readCompleteChoiceBindings } from "@netgrid/shared";
import type {
  ChoiceSource,
  CardInstanceId,
  ChoiceOption,
  GameState,
  LegalAction,
  PlayerAction,
  SubroutineDefinition,
} from "@netgrid/shared";
import { hostedArchivesIce } from "../../mechanics/corp-archives-ice-host-state";
import { exactArchivesIceHost } from "../rez/corp-archives-ice-host-rez";
import { selectedChoiceIds } from "../choices/choice-validation";
import { openRunnerInstalledTrashPreventionWindow } from "../damage/damage-core";
import {
  createRunnerInstalledTrashImminentEvent,
  resolveRunnerInstalledTrashImminentEvent,
} from "../damage/damage-event-resolution";
import { definitionFor } from "../state/card-server-lookup";
import { ensureSpecialZones, removeFromAllZones } from "../state/zone-mutation";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";
import { appendResolvedSubroutineEffect } from "./encounter-resolution";

export const CORP_BURN_HOSTED_ICE = "subroutine.corp_burn_hosted_ice";

function optionsFor(state: GameState, hostId: CardInstanceId): ChoiceOption[] {
  return hostedArchivesIce(state, hostId).flatMap((payId) =>
    state.runner.rig.programs
      .filter((id) => {
        const row = state.cardInstances[id];
        return (
          row?.owner === "runner" && row.controller === "runner" && row.faceup
        );
      })
      .map((victim) => ({
        id: `burn_${payId}_${victim}`,
        value: victim,
        label: `${definitionFor(state, payId).title} entfernen → ${definitionFor(state, victim).title} trashen`,
        metadata: {
          sourceCardInstanceId: payId,
          sourceDefinitionId: definitionFor(state, payId).id,
          targetCardInstanceId: victim,
          targetDefinitionId: definitionFor(state, victim).id,
        },
      })),
  );
}

export function startCorpHostedIceTrashSubroutine(
  state: GameState,
  index: number,
  sub: SubroutineDefinition,
  action?: LegalAction,
): boolean {
  const run = state.run;
  const hostId = run?.encounteredIceId;
  if (
    !run ||
    run.phase !== "encounter_ice" ||
    !hostId ||
    state.pendingChoice ||
    !action ||
    !exactArchivesIceHost(state, hostId) ||
    sub.type !== "corp_burn_hosted_ice_trash_program"
  )
    throw Error("corp_hosted_ice_subroutine_unbound");
  const definition = definitionFor(state, hostId);
  const options = optionsFor(state, hostId);
  if (!options.length) {
    appendResolvedSubroutineEffect(action, definition, index, sub, undefined, {
      cardsTrashed: 0,
    });
    return false;
  }
  if (!run.resolvedSubroutineIndexes.includes(index))
    run.resolvedSubroutineIndexes.push(index);
  const source: ChoiceSource = bindChoiceSource(CORP_BURN_HOSTED_ICE, {
    runId: run.runId,
    subroutineIndex: index,
  });
  state.pendingChoice = {
    choiceId: `${source}:${state.stateVersion + 1}`,
    source,
    sourceCardInstanceId: hostId,
    sourceCardDefinitionId: definition.id,
    side: "corp",
    kind: "select_option",
    presentationKey: "corp_hosted_ice_program_trash",
    prompt:
      "Entferne ein gehostetes ICE, um ein Runnerprogramm zu trashen, oder lehne ab.",
    visibility: "public",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    options: [
      { id: "decline", label: "Ablehnen", value: "decline" },
      ...options,
    ],
  };
  state.activeSide = "corp";
  return true;
}

export function resolveCorpHostedIceTrashSubroutine(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): void {
  const run = state.run;
  const hostId = run?.encounteredIceId;
  const choice = state.pendingChoice;
  const binding = readCompleteChoiceBindings(
    choice?.source,
    CORP_BURN_HOSTED_ICE,
  );
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    !run ||
    !hostId ||
    !exactArchivesIceHost(state, hostId) ||
    !choice ||
    run.phase !== "encounter_ice" ||
    binding?.runId !== run.runId ||
    choice.sourceCardInstanceId !== hostId ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    !run.resolvedSubroutineIndexes.includes(binding.subroutineIndex) ||
    run.brokenSubroutineIndexes.includes(binding.subroutineIndex) ||
    selected.length !== 1
  )
    throw Error("corp_hosted_ice_trash_subroutine_choice_unbound");
  const index = binding.subroutineIndex;
  const definition = definitionFor(state, hostId);
  const sub = effectiveIceRunSubroutines(state, hostId, definition)[index];
  if (
    sub?.type !== "corp_burn_hosted_ice_trash_program" ||
    choice.sourceCardDefinitionId !== definition.id
  )
    throw Error("corp_hosted_ice_trash_subroutine_source_changed");
  const chosen = choice.options.find(({ id }) => id === selected[0]);
  if (!chosen) throw Error("corp_hosted_ice_trash_subroutine_choice_invalid");
  delete state.pendingChoice;
  state.activeSide = "runner";
  if (chosen.id === "decline") {
    appendResolvedSubroutineEffect(action, definition, index, sub, undefined, {
      cardsTrashed: 0,
    });
    return;
  }
  const exact = optionsFor(state, hostId).find(({ id }) => id === chosen.id);
  const pay = exact?.metadata?.sourceCardInstanceId;
  const victim = exact?.metadata?.targetCardInstanceId;
  if (
    !pay ||
    !victim ||
    JSON.stringify(exact?.metadata) !== JSON.stringify(chosen.metadata)
  )
    throw Error("corp_hosted_ice_trash_subroutine_targets_changed");
  removeFromAllZones(state, pay);
  ensureSpecialZones(state).removedFromGame.push(pay);
  state.cardInstances[pay]!.zone = {
    side: "special",
    zone: "removed_from_game",
    visibility: "public",
  };
  action.payload = {
    ...action.payload,
    cardId: hostId,
    sourceDefinitionId: definition.id,
    archivesHostedIceBurnedDefinitionId: definitionFor(state, pay).id,
  };
  if (
    openRunnerInstalledTrashPreventionWindow(
      state,
      action,
      [victim],
      CORP_BURN_HOSTED_ICE,
    )
  )
    return;
  const event = createRunnerInstalledTrashImminentEvent(
    state,
    [victim],
    CORP_BURN_HOSTED_ICE,
    "sequential",
    hostId,
    definition.id,
  );
  const result = resolveRunnerInstalledTrashImminentEvent(
    state,
    event,
    action,
    [],
  );
  appendResolvedSubroutineEffect(action, definition, index, sub, undefined, {
    cardsTrashed: result.trashedCount,
    ...(result.trashedCount
      ? { cardDefinitionId: definitionFor(state, victim).id }
      : {}),
  });
}
