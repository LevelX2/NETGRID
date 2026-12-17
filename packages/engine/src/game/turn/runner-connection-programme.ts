import { canonicalCapabilityId } from "@netgrid/cards";
import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { addRunnerTagsWithPrevention } from "../damage/damage-core";
import { applyCreditGain } from "../economy/credit-gain";
import { definitionFor } from "../state/card-server-lookup";

export const RUNNER_CONNECTION_UPKEEP = "runner_start.connection_upkeep";
export const RUNNER_DISTINCT_FORT_PROGRAMME =
  "runner_distinct_fort_run_programme";
export const FORFEIT_DISTINCT_FORT_PROGRAMME =
  "runner_distinct_fort_run_programme_forfeit";

export function connectionProgrammeRule(
  state: GameState,
  sourceId: CardInstanceId,
  requireInstalled = true,
) {
  const instance = state.cardInstances[sourceId];
  if (
    !instance ||
    instance.owner !== "runner" ||
    (requireInstalled &&
      (!instance.faceup ||
        instance.controller !== "runner" ||
        instance.maintenance ||
        instance.zone.side !== "runner" ||
        instance.zone.zone !== "rig" ||
        !state.runner.rig.resources.includes(sourceId)))
  )
    return;
  const definitionId = instance.definitionId;
  const rule =
    engineCardByDefinitionId(definitionId)?.engine.runnerConnectionRunProgramme;
  if (!rule) return;
  if (
    rule.kind !== "connection_upkeep_distinct_fort_runs" ||
    rule.tagAmount !== 1 ||
    rule.connectionsPerCredit !== 2 ||
    rule.playClicks !== 2 ||
    rule.playCredits !== 1 ||
    rule.runActions !== 3 ||
    rule.limit !== "once_per_turn_by_title" ||
    rule.visibility !== "public"
  )
    throw Error("runner_connection_programme_invalid");
  return {
    definitionId,
    rule,
    abilityId: canonicalCapabilityId(definitionId, rule.capabilityKey),
  };
}

function installedConnections(state: GameState): CardInstanceId[] {
  return state.runner.rig.resources
    .filter((id) => {
      const card = state.cardInstances[id];
      return (
        !!card?.faceup &&
        card.controller === "runner" &&
        card.zone.side === "runner" &&
        card.zone.zone === "rig" &&
        definitionFor(state, id).subtypes.includes("connection")
      );
    })
    .sort();
}

export function openRunnerConnectionUpkeep(
  state: GameState,
  sourceId: CardInstanceId,
): boolean {
  const programme = connectionProgrammeRule(state, sourceId);
  if (!programme) return false;
  if (
    state.pendingChoice ||
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase"
  )
    throw Error("runner_connection_upkeep_timing_unbound");
  const eligibleConnectionIds = installedConnections(state);
  const stateVersion = state.stateVersion + 1;
  state.pendingChoice = {
    source: RUNNER_CONNECTION_UPKEEP,
    choiceId: `${RUNNER_CONNECTION_UPKEEP}:${stateVersion}`,
    stateVersion,
    side: "runner",
    kind: "select_option",
    presentationKey: "runner_connection_upkeep",
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: programme.definitionId,
    prompt: "Einen installierten Kontakt trashen oder einen Tag erhalten",
    minSelections: 1,
    maxSelections: 1,
    visibility: "public",
    options: [
      {
        id: "take_tag",
        label: "Einen Tag erhalten",
        value: "take_tag",
        metadata: { optionKind: "take_tag", amount: programme.rule.tagAmount },
      },
      ...eligibleConnectionIds.map((id) => ({
        id: `trash:${id}`,
        label: definitionFor(state, id).title,
        value: id,
        metadata: {
          optionKind: "trash_connection",
          targetCardInstanceId: id,
          targetDefinitionId: definitionFor(state, id).id,
        },
      })),
    ],
    runnerConnectionUpkeep: {
      sourceId,
      sourceDefinitionId: programme.definitionId,
      turnSerial: state.turnSerial ?? 0,
      eligibleConnectionIds,
    },
  };
  return true;
}

function completeUpkeep(
  state: GameState,
  action: LegalAction,
  sourceId: CardInstanceId,
  definitionId: number,
) {
  const programme = connectionProgrammeRule(state, sourceId, false);
  if (!programme || programme.definitionId !== definitionId)
    throw Error("runner_connection_upkeep_income_unbound");
  const count = installedConnections(state).length;
  const amount = Math.floor(count / programme.rule.connectionsPerCredit);
  const gain =
    amount > 0
      ? applyCreditGain(state, {
          side: "runner",
          baseAmount: amount,
          source: {
            kind: "turn_effect",
            sourceCardId: sourceId,
            sourceDefinitionId: definitionId,
            reason: "runner_connection_upkeep",
          },
        }).creditedAmount
      : 0;
  action.payload = {
    ...action.payload,
    runnerConnectionUpkeepIncome: gain,
    runnerConnectionUpkeepCount: count,
    runnerConnectionProgrammeDefinitionId: definitionId,
  };
}

export function resolveRunnerConnectionUpkeep(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  trashConnection: (id: CardInstanceId, action: LegalAction) => void,
) {
  const choice = state.pendingChoice;
  const receipt = choice?.runnerConnectionUpkeep;
  const programme = receipt && connectionProgrammeRule(state, receipt.sourceId);
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    !choice ||
    !receipt ||
    !programme ||
    choice.source !== RUNNER_CONNECTION_UPKEEP ||
    choice.choiceId !== `${RUNNER_CONNECTION_UPKEEP}:${state.stateVersion}` ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    receipt.turnSerial !== (state.turnSerial ?? 0) ||
    receipt.sourceDefinitionId !== programme.definitionId ||
    choice.sourceCardInstanceId !== receipt.sourceId ||
    choice.sourceCardDefinitionId !== programme.definitionId ||
    !state.runnerTurnFlags?.runnerStartOfTurnResolvedSourceIds?.includes(
      receipt.sourceId,
    ) ||
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase" ||
    choice.side !== "runner" ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    selected.length !== 1 ||
    JSON.stringify(installedConnections(state)) !==
      JSON.stringify(receipt.eligibleConnectionIds)
  )
    throw Error("runner_connection_upkeep_choice_unbound");
  const pick = selected[0];
  const option = choice.options.find((o) => o.id === pick);
  if (!option) throw Error("runner_connection_upkeep_option_unavailable");
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    runnerConnectionProgrammeDefinitionId: programme.definitionId,
  };
  if (pick === "take_tag") {
    if (state.pendingAddTagContinuation)
      throw Error("runner_connection_upkeep_tag_collision");
    state.pendingAddTagContinuation = {
      kind: "runner_connection_upkeep",
      sourceCardId: receipt.sourceId,
      sourceDefinitionId: programme.definitionId,
      turnSerial: receipt.turnSerial,
    };
    action.payload.runnerConnectionUpkeepMode = "tag_attempted";
    if (
      addRunnerTagsWithPrevention(
        state,
        action,
        programme.rule.tagAmount,
        programme.definitionId,
      )
    )
      return;
    delete state.pendingAddTagContinuation;
  } else {
    const id = option.value;
    if (
      typeof id !== "string" ||
      pick !== `trash:${id}` ||
      !receipt.eligibleConnectionIds.includes(id)
    )
      throw Error("runner_connection_upkeep_connection_not_installed");
    const trashDefinitionId = definitionFor(state, id).id;
    trashConnection(id, action);
    if (!state.runner.heap.includes(id))
      throw Error("runner_connection_upkeep_trash_not_completed");
    action.payload.runnerConnectionUpkeepMode = "trashed_connection";
    action.payload.runnerConnectionUpkeepTrashedDefinitionId =
      trashDefinitionId;
  }
  completeUpkeep(state, action, receipt.sourceId, programme.definitionId);
}

export function resumeRunnerConnectionUpkeep(
  state: GameState,
  action: LegalAction,
): void {
  const receipt = state.pendingAddTagContinuation;
  if (
    receipt?.kind !== "runner_connection_upkeep" ||
    receipt.turnSerial !== (state.turnSerial ?? 0) ||
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase" ||
    state.pendingChoice
  )
    throw Error("runner_connection_upkeep_continuation_unbound");
  delete state.pendingAddTagContinuation;
  completeUpkeep(
    state,
    action,
    receipt.sourceCardId,
    receipt.sourceDefinitionId,
  );
}
