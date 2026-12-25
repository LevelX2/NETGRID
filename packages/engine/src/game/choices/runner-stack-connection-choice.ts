import { deckSearchOrder } from "../hidden-zone/deck-search-order";
import { isPlayedRunnerPrepSource } from "../../mechanics/played-runner-prep-source";
import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { definitionFor } from "../state/card-server-lookup";
import { shuffleRunnerStackInState } from "../hidden-zone/runner-stack-shuffle";
import {
  installFreeStackConnection,
  type InstallCardHost,
} from "../install/install-card";
import { selectedChoiceIds } from "./choice-validation";
import { runnerInstallAgendaCostPayable } from "../install/runner-install-agenda-cost";
import { runnerInstallCapabilitiesMet } from "../install/runner-install-capabilities";

export const RUNNER_TEMPORARY_CONNECTION_CHOICE =
  "runner_effect.stack_temporary_connection";

function connectionTargets(state: GameState) {
  return state.runner.stack.filter((cardId) => {
    const card = state.cardInstances[cardId];
    const definition = definitionFor(state, cardId);
    return (
      card?.owner === "runner" &&
      card.controller === "runner" &&
      card.zone.side === "runner" &&
      card.zone.zone === "stack" &&
      definition.type === "resource" &&
      definition.subtypes.includes("connection") &&
      runnerInstallCapabilitiesMet(state, definition) &&
      runnerInstallAgendaCostPayable(state, cardId)
    );
  });
}

function shuffle(state: GameState, source: CardInstanceId) {
  shuffleRunnerStackInState(state, [31, source, state.stateVersion]);
}

export function startRunnerTemporaryConnectionChoice(
  state: GameState,
  action: LegalAction,
  source: CardInstanceId,
  definition: CardDefinitionId,
) {
  if (
    state.pendingChoice ||
    action.side !== "runner" ||
    action.type !== "play_event"
  )
    throw Error("runner_temporary_connection_search_invalid");
  const ids = connectionTargets(state);
  if (!ids.length) {
    shuffle(state, source);
    return {
      publicPayload: {
        runnerTemporaryConnectionSourceDefinitionId: definition,
        runnerTemporaryConnectionInstallResolved: true,
        runnerTemporaryConnectionInstalled: false,
        hiddenZoneBarrier: true,
        shuffled: true,
      },
    };
  }
  state.pendingChoice = {
    choiceId: `${RUNNER_TEMPORARY_CONNECTION_CHOICE}:${source}:${state.stateVersion + 1}`,
    source: RUNNER_TEMPORARY_CONNECTION_CHOICE,
    sourceCardInstanceId: source,
    sourceCardDefinitionId: definition,
    side: "runner",
    kind: "select_cards",
    presentationKey: "runner_temporary_connection_search",
    prompt: "Kontakt aus dem Stack für diesen Zug wählen",
    options: deckSearchOrder(state, ids).map((id) => ({
      id: `card_${id}`,
      value: id,
      label: definitionFor(state, id).title,
    })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
    cardSearchPresentation: {
      sourceZone: "stack",
      selectableFilter: "connection",
      destination: "install_resource",
      reveal: "hidden",
      shuffleAfter: true,
      showNonMatchingCards: false,
      temporaryReturnAtEndOfTurn: true,
    },
  };
  return {
    publicPayload: { hiddenZoneBarrier: true, searchedZone: "runner_stack" },
  };
}

export function resolveRunnerTemporaryConnectionChoice(
  host: InstallCardHost,
  action: LegalAction,
  player: PlayerAction,
) {
  const { state } = host;
  const choice = state.pendingChoice;
  const source = choice?.sourceCardInstanceId;
  const definition = choice?.sourceCardDefinitionId;
  const picked = selectedChoiceIds(player.selectedChoices);
  const cardId = choice?.options.find(
    (option) => option.id === picked[0],
  )?.value;
  if (
    !choice ||
    choice.source !== RUNNER_TEMPORARY_CONNECTION_CHOICE ||
    choice.stateVersion !== state.stateVersion ||
    player.selectedChoices?.choiceId !== choice.choiceId ||
    !source ||
    definition === undefined ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    state.cardInstances[source]?.definitionId !== definition ||
    !isPlayedRunnerPrepSource(state, source) ||
    !cardImplementationForDefinitionId(definition)?.abilities?.some(
      (a) =>
        a.kind === "on_play" &&
        a.effects.some((e) => e.kind === "install_temporary_stack_connection"),
    ) ||
    picked.length !== 1 ||
    typeof cardId !== "string" ||
    !connectionTargets(state).includes(cardId)
  )
    throw Error("runner_temporary_connection_selection_invalid");
  const connection = definitionFor(state, cardId);
  delete state.pendingChoice;
  installFreeStackConnection(host, action, cardId, () =>
    shuffle(state, source),
  );
  const installed = state.runner.rig.resources.includes(cardId);
  if (installed) {
    state.temporaryRunnerConnectionReturns ??= [];
    state.temporaryRunnerConnectionReturns.push({
      cardId,
      sourceDefinitionId: definition,
    });
  }
  action.payload = {
    ...action.payload,
    runnerTemporaryConnectionSourceDefinitionId: definition,
    runnerTemporaryConnectionInstallResolved: true,
    runnerTemporaryConnectionInstalled: installed,
    ...(installed && state.cardInstances[cardId]?.faceup
      ? { runnerTemporaryConnectionDefinitionId: connection.id }
      : {}),
    hiddenZoneBarrier: true,
    shuffled: true,
    searchedZone: "runner_stack",
  };
}

export function resolveTemporaryConnectionReturns(
  state: GameState,
  action: LegalAction,
  returnRunnerInstalledCardToGrip: (
    state: GameState,
    cardId: CardInstanceId,
  ) => void,
) {
  const pending = state.temporaryRunnerConnectionReturns;
  if (!pending?.length) return;
  delete state.temporaryRunnerConnectionReturns;
  const outcomes: {
    sourceDefinitionId: CardDefinitionId;
    connectionDefinitionId?: CardDefinitionId;
  }[] = [];
  for (const entry of pending) {
    const instance = state.cardInstances[entry.cardId];
    if (
      instance?.controller !== "runner" ||
      instance.zone.side !== "runner" ||
      instance.zone.zone !== "rig" ||
      !state.runner.rig.resources.includes(entry.cardId)
    )
      continue;
    const known = instance.faceup;
    returnRunnerInstalledCardToGrip(state, entry.cardId);
    if (!state.runner.grip.includes(entry.cardId))
      throw Error("runner_temporary_connection_return_failed");
    outcomes.push({
      sourceDefinitionId: entry.sourceDefinitionId,
      ...(known ? { connectionDefinitionId: instance.definitionId } : {}),
    });
  }
  if (outcomes.length)
    action.payload = {
      ...action.payload,
      runnerTemporaryConnectionReturnsJson: JSON.stringify(outcomes),
    };
}
