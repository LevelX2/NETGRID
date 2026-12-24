import { deckHostHasRoom, isDeckDefinitionId, runnerDeckHostIds } from "../../mechanics/runner-deck-host-state";
import type {
  ChoiceRequest,
  GameState,
  LegalAction,
  PlayerAction,
  RandomPurpose,
} from "@netgrid/shared";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";
import { runnerInstallCapabilitiesMet } from "../install/runner-install-capabilities";
import {
  installFreeStackHardware,
  type InstallCardHost,
} from "../install/install-card";
import { runnerInstallAgendaCostPayable } from "../install/runner-install-agenda-cost";
import { successfulRunEffectTargetMatches } from "./run-server-identities";

function binding(state: GameState) {
  const run = state.run;
  const sourceId = run?.successfulRunSourceCardId;
  const sourceDefinitionId = run?.successfulRunSourceDefinitionId;
  const limit = run?.successfulRunHardwareInstallMaxCost;
  if (
    !run ||
    !sourceId ||
    !sourceDefinitionId ||
    definitionFor(state, sourceId).id !== sourceDefinitionId ||
    !successfulRunEffectTargetMatches(run) ||
    run.breach ||
    run.accessedCardId ||
    limit === undefined ||
    !Number.isSafeInteger(limit) ||
    limit < 0
  )
    throw Error("run_hardware_search_unbound");
  return { run, sourceId, sourceDefinitionId, limit };
}

// Committing to the search is a public decision. Neither the offer nor its
// availability depends on the number, order or identity of qualifying cards.
function request(state: GameState, version: number): ChoiceRequest {
  const { run, sourceId, sourceDefinitionId, limit } = binding(state);
  const search = run.hardwareSearchStage === "offer";
  const source = search
    ? "successful_run.search_stack_hardware"
    : "successful_run.install_stack_hardware";
  const deckHosts = runnerDeckHostIds(state);
  const deckDestinationAvailable = deckHosts.length === 0 || deckHosts.some((id) => deckHostHasRoom(state, id));
  const options: ChoiceRequest["options"] = search
    ? [
        {
          id: "search",
          value: "search",
          label: "Stack durchsuchen",
          metadata: { amount: limit },
        },
      ]
    : state.runner.stack
        .slice()
        .sort()
        .map((id) => {
          const card = state.cardInstances[id],
            def = definitionFor(state, id);
          if (
            !card ||
            card.zone.side !== "runner" ||
            card.zone.zone !== "stack" ||
            card.owner !== "runner" ||
            card.controller !== "runner"
          )
            throw Error("run_hardware_stack_inconsistent");
          const selectable =
            def.type === "hardware" &&
            def.installCost != null &&
            def.installCost <= limit &&
            runnerInstallCapabilitiesMet(state, def) &&
            runnerInstallAgendaCostPayable(state, id) &&
            (!isDeckDefinitionId(def.id) || deckDestinationAvailable);
          return {
            selectable,
            id,
            value: id,
            label: def.title,
            metadata: {
              targetCardInstanceId: id,
              targetDefinitionId: def.id,
              targetServerId: run.attackedServerId,
            },
          };
        });
  return {
    choiceId: `${source}:${run.runId}:${version}`,
    source,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: sourceDefinitionId,
    side: "runner",
    kind: search ? "select_option" : "select_cards",
    ...(!search && {
      cardSearchPresentation: {
        sourceZone: "stack" as const,
        destination: "install_hardware" as const,
        selectableFilter: "hardware" as const,
        reveal: "public" as const,
        shuffleAfter: true,
        showNonMatchingCards: true,
      },
    }),
    stateVersion: version,
    minSelections: 1,
    maxSelections: 1,
    visibility: search ? "public" : "hidden_info_barrier",
    presentationKey: search
      ? "stack_hardware_search"
      : "stack_hardware_install",
    prompt: search
      ? "Den Stack nach Hardware durchsuchen?"
      : "Welche Hardware kostenlos installieren?",
    options: [
      ...options,
      {
        id: "decline",
        value: "decline",
        label: search ? "Verzichten" : "Ohne Einbau mischen",
      },
    ],
  };
}

export function openRunHardwareSearch(state: GameState) {
  if (state.run?.successfulRunHardwareInstallMaxCost === undefined)
    return false;
  const { run } = binding(state);
  if (state.pendingChoice || run.hardwareSearchStage)
    throw Error("run_hardware_window_occupied");
  run.successful = true;
  run.phase = "access";
  run.hardwareSearchStage = "offer";
  state.activeSide = "runner";
  state.pendingChoice = request(state, state.stateVersion + 1);
  return true;
}

export function resolveRunHardwareSearch(
  host: InstallCardHost,
  action: LegalAction,
  player: PlayerAction,
  shuffle: (state: GameState, purpose: RandomPurpose) => void,
) {
  const { state } = host;
  const { run, sourceId } = binding(state);
  const choice = state.pendingChoice;
  const ids = selectedChoiceIds(player.selectedChoices);
  if (
    !choice ||
    !run.successful ||
    run.phase !== "access" ||
    (run.hardwareSearchStage !== "offer" &&
      run.hardwareSearchStage !== "select") ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    action.payload?.choiceId !== choice.choiceId ||
    ids.length !== 1 ||
    !choice.options.some((o) => o.id === ids[0] && o.selectable !== false) ||
    JSON.stringify(choice) !==
      JSON.stringify(request(state, state.stateVersion))
  )
    throw Error("run_hardware_search_choice_changed");
  const target = ids[0]!;
  delete state.pendingChoice;
  if (run.hardwareSearchStage === "offer") {
    if (target === "search") {
      run.hardwareSearchStage = "select";
      state.pendingChoice = request(state, state.stateVersion + 1);
      action.payload = { ...action.payload, hiddenZoneBarrier: true };
      return;
    }
  } else {
    const shuffleRemainder = () => shuffle(state, [45, choice.stateVersion]);
    action.payload = {
      ...action.payload,
      hiddenZoneBarrier: true,
      hardwareSearchSourceId: sourceId,
    };
    if (target === "decline") shuffleRemainder();
    else {
      action.payload.hardwareSearchInstalledId = target;
      installFreeStackHardware(host, action, target, shuffleRemainder);
    }
  }
  run.hardwareSearchStage = "resume";
}

// Wait for the full installation (including nested inspection and ordering)
// before building the breach. Consume this grant exactly once.
export function resumeAfterHardwareSearch(
  state: GameState,
  resume: () => void,
) {
  if (
    state.pendingChoice ||
    state.imminentEvent ||
    state.eventModificationWindow ||
    state.replacementWindow ||
    state.runnerDrawSequence ||
    state.pendingAddTagContinuation ||
    state.winner
  )
    return;
  const { run } = binding(state);
  if (
    run.hardwareSearchStage !== "resume" ||
    !run.successful ||
    run.phase !== "access"
  )
    throw Error("run_hardware_search_resume_invalid");
  delete run.hardwareSearchStage;
  delete run.successfulRunHardwareInstallMaxCost;
  resume();
}
