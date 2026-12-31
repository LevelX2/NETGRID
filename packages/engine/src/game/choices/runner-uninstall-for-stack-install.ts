import { bindDirectStackInstall, requireDirectStackInstall, startDirectStackInstallCursor, reportDirectStackInstall } from "../hidden-zone/direct-stack-install-chronicle";
import { isPlayedRunnerPrepSource } from "../../mechanics/played-runner-prep-source";
import { ownUninstallablePrograms } from "../../mechanics/own-uninstallable-programs";
import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";
import { removeFromAllZones } from "../state/zone-mutation";
import { shuffleRunnerStackInState } from "../hidden-zone/runner-stack-shuffle";
import {
  startSearchStackInstallActivation,
  type HiddenZoneSearchActivationHost,
} from "../hidden-zone/search-choice-activations";
import { selectedChoiceIds } from "./choice-validation";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

export const RUNNER_UNINSTALL_FOR_STACK_INSTALL =
  "runner_effect.uninstall_two_programs_for_stack_install";
export const RESERVED_PROGRAM_SEARCH_INSTALL = "two_reserved_credits";

export function startRunnerUninstallForStackInstall(
  state: GameState,
  action: LegalAction,
  source: CardInstanceId,
  definition: CardDefinitionId,
) {
  const candidates = ownUninstallablePrograms(state);
  if (
    state.pendingChoice ||
    action.side !== "runner" ||
    action.type !== "play_event" ||
    candidates.length < 2
  )
    throw Error("runner_uninstall_two_programs_unavailable");
  const origin=bindDirectStackInstall(state,action,source,definition,"two_reserved_credits"), cursor=startDirectStackInstallCursor(state);
  state.pendingChoice = {
    directStackInstallOrigin:origin,directStackInstallChronicle:cursor,
    choiceId: `${RUNNER_UNINSTALL_FOR_STACK_INSTALL}:${source}:${state.stateVersion + 1}`,
    source: RUNNER_UNINSTALL_FOR_STACK_INSTALL,
    sourceCardInstanceId: source,
    sourceCardDefinitionId: definition,
    side: "runner",
    kind: "select_cards",
    presentationKey: "runner_uninstall_two_programs",
    prompt: "Zwei Programme deinstallieren und in den Stack mischen",
    options: candidates.map((id) => ({
      id: `card_${id}`,
      value: id,
      label: definitionFor(state, id).title,
    })),
    minSelections: 2,
    maxSelections: 2,
    stateVersion: state.stateVersion + 1,
    visibility: "public",
  };
  reportDirectStackInstall(state,action,origin,cursor,{kind:"directStackInstall",phase:"prepare"});
  return { publicPayload: {} };
}

export function resolveRunnerUninstallForStackInstall(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  host: {
    returnInstalledProgramsToGrip: (ids: readonly CardInstanceId[]) => void;
    searchActivationHost: () => HiddenZoneSearchActivationHost;
  },
) {
  const choice = state.pendingChoice;
  const source = choice?.sourceCardInstanceId;
  const definition = choice?.sourceCardDefinitionId;
  const picked = selectedChoiceIds(player.selectedChoices);
  const ids = picked.map(
    (option) => choice?.options.find((o) => o.id === option)?.value,
  );
  const candidates = ownUninstallablePrograms(state);
  if (
    !choice ||
    choice.source !== RUNNER_UNINSTALL_FOR_STACK_INSTALL ||
    choice.stateVersion !== state.stateVersion ||
    player.selectedChoices?.choiceId !== choice.choiceId ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    !source ||
    definition === undefined ||
    state.cardInstances[source]?.definitionId !== definition ||
    !isPlayedRunnerPrepSource(state, source) ||
    !cardImplementationForDefinitionId(definition)?.abilities?.some(
      (a) =>
        a.kind === "on_play" &&
        a.effects.some(
          (e) => e.kind === "uninstall_programs_search_stack_install",
        ),
    ) ||
    ids.length !== 2 ||
    new Set(ids).size !== 2 ||
    !ids.every(
      (id): id is CardInstanceId =>
        typeof id === "string" && candidates.includes(id),
    )
  )
    throw Error("runner_uninstall_two_programs_selection_invalid");

  const binding=requireDirectStackInstall(state,choice,"prepare");
  const depth = (id: CardInstanceId) => {
    const seen = new Set<CardInstanceId>();
    let at = state.cardInstances[id]?.hostedOn;
    while (at && !seen.has(at)) {
      seen.add(at);
      at = state.cardInstances[at]?.hostedOn;
    }
    if (at) throw Error("runner_program_host_cycle");
    return seen.size;
  };
  const ordered = ids.slice().sort((a, b) => depth(b) - depth(a));
  const priorDefinitions = ordered.map((id) => definitionFor(state, id).id);
  // Detach a selected hosted program before its selected Daemon; unrelated
  // children still use the regular departure and trash lifecycle.
  for (const id of ordered) {
    host.returnInstalledProgramsToGrip([id]);
    if (!state.runner.grip.includes(id))
      throw Error("runner_program_uninstall_failed");
    removeFromAllZones(state, id);
    state.runner.stack.push(id);
    state.cardInstances[id] = {
      ...state.cardInstances[id]!,
      faceup: false,
      rezzed: false,
      zone: { side: "runner", zone: "stack" },
    };
  }
  shuffleRunnerStackInState(state, [31, source, state.stateVersion]);
  delete state.pendingChoice;
  startSearchStackInstallActivation(host.searchActivationHost(), {
    sourceCardId: source,
    sourceDefinitionId: definition,
    filter: "program",
    installCost: RESERVED_PROGRAM_SEARCH_INSTALL,
    shuffleAfterwards: true,
    continuation:{...binding,uninstalledDefinitionIds:[priorDefinitions[0]!,priorDefinitions[1]!],preShuffled:true},
  });
  action.payload = {
    ...action.payload,
    runnerRecombinedSourceDefinitionId: definition,
    runnerRecombinedUninstalledDefinitionIds: priorDefinitions.join(","),
    runnerRecombinedUninstalledCount: 2,
  };
}
