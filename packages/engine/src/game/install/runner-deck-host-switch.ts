import { cloneGameStateForAction } from "../apply-action-state";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import {
  DECK_HOST_SWITCH_CHOICE,
  type CardInstanceId,
  type ChoiceOption,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  deckHostHasRoom,
  decksInHost,
  isDeckDefinitionId,
  isDeckParkedInHost,
  legacyRunnerDeckMemoryBonus,
  runnerDeckHostRule,
} from "../../mechanics/runner-deck-host-state";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { startRunnerMemoryCheckpointChoice } from "../checkpoints/runner-memory-checkpoint";
import { selectedChoiceIds } from "../choices/choice-validation";
import { trashRunnerInstalledCardToHeap } from "../damage/damage-runtime-context";
import { runnerInstallCreditCost } from "../payment/runner-install-cost";
import { definitionFor } from "../state/card-server-lookup";
import { scoredAgendaPointValue } from "../state/corp-agenda-point-cost";
import { spendClicks } from "../state/economy-mutation";
import { runnerProgramUsesMemory } from "../state/runner-program-trash";
import { ensureSpecialZones, removeFromAllZones } from "../state/zone-mutation";
import { buildLegalAction } from "../turn/action-builders";
import { runnerInstallCapabilitiesMet } from "./runner-install-capabilities";
import { runnerDeckInstallCreditTotal } from "./runner-program-install-payment";

const effectKind = "park_and_switch_hosted_deck";

function binding(state: GameState, source: CardInstanceId) {
  const rule = runnerDeckHostRule(state, source);
  const old = decksInHost(state, source).active[0];
  if (
    !rule ||
    !old ||
    state.activeSide !== "runner" ||
    state.phase !== "runner_action_phase" ||
    state.timingPoint !== "runner_action.main" ||
    state.run ||
    state.pendingChoice ||
    state.pendingRunnerDeckHostSwitch ||
    state.runner.clicks < rule.switchActions
  )
    return;
  const definitionId = definitionFor(state, source).id;
  const cap =
    engineCardByDefinitionId(definitionId)?.engine.runnerDeckHost
      ?.capabilityKey;
  if (!cap) throw Error("deck_host_capability_missing");
  return {
    old,
    rule,
    definitionId,
    cap,
    abilityId: canonicalCapabilityId(definitionId, cap),
  };
}

export function buildRunnerDeckHostSwitchActions(
  state: GameState,
  source: CardInstanceId,
): LegalAction[] {
  const b = binding(state, source);
  if (!b) return [];
  const old = state.cardInstances[b.old]!;
  const rule = cardImplementationForDefinitionId(old.definitionId);
  let preview: string | undefined;
  if (!rule?.lifecycle?.on_leave_play?.length) {
    const projected = cloneGameStateForAction(state);
    parkDeck(projected, source, b.old);
    preview = JSON.stringify(
      choices(projected, source).map((option) => ({
        id: option.metadata?.targetCardInstanceId,
        kind: option.metadata?.optionKind,
        credits: option.metadata?.creditCost,
        points: option.metadata?.deckHostInstallAgendaPointCost ?? 0,
        memory: option.metadata?.deckHostNewMemoryBonus ?? 0,
      })),
    );
  }
  return [
    buildLegalAction(
      state,
      "runner",
      "activated_card_ability",
      "Aktives Deck wechseln",
      source,
      [{ clicks: b.rule.switchActions }],
      {
        cardId: source,
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityId: b.abilityId,
        cardImplementationAbilityKey: b.cap,
        cardImplementationEffectKind: effectKind,
        deckHostParkedCandidateId: b.old,
        ...(preview !== undefined ? { deckHostSwitchPreview: preview } : {}),
      },
      {
        abilityRef: {
          sourceCardInstanceId: source,
          sourceAbilityId: b.abilityId,
        },
      },
    ),
  ];
}

export function beginRunnerDeckHostSwitch(
  state: GameState,
  action: LegalAction,
  onLeave: (id: CardInstanceId) => void,
): boolean {
  if (action.payload?.cardImplementationEffectKind !== effectKind) return false;
  const source = action.source;
  const b = binding(state, source);
  if (
    !b ||
    action.side !== "runner" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.payload.deckHostParkedCandidateId !== b.old ||
    action.payload.cardImplementationAbilityId !== b.abilityId ||
    action.costs.length !== 1 ||
    action.costs[0]?.clicks !== b.rule.switchActions
  )
    throw Error("deck_host_switch_unbound");
  const departing = state.cardInstances[b.old]!;
  const memoryLimitBefore = runnerMemoryLimit(state);
  spendClicks(state, "runner", b.rule.switchActions);
  onLeave(b.old);
  if (state.winner) return true;
  if (
    !state.runner.rig.hardware.includes(b.old) ||
    !runnerDeckHostRule(state, source)
  )
    throw Error("deck_host_switch_source_left_while_parking");
  parkDeck(state, source, b.old);
  state.pendingRunnerDeckHostSwitch = {
    hostId: source,
    parkedId: b.old,
    memoryLimitBefore,
    stage: "choosing",
  };
  action.payload = {
    ...action.payload,
    deckHostParkedDefinitionId: departing.definitionId,
    deckHostSourceDefinitionId: b.definitionId,
    deckHostSwitchClickPaid: b.rule.switchActions,
  };
  return true;
}

function parkDeck(
  state: GameState,
  source: CardInstanceId,
  id: CardInstanceId,
) {
  // This is a face-down flip in the same physical host, not a replacement
  // installation. Keep the card's counters and tap orientation while no
  // installed ability can access them. Zone mutation still revokes its active
  // grants and removes the installation from the authoritative rig.
  const before = state.cardInstances[id]!;
  const counters = before.counters && { ...before.counters };
  const tapped = before.tapped;
  removeFromAllZones(state, id);
  const departing = state.cardInstances[id]!;
  if (counters) departing.counters = counters;
  if (tapped !== undefined) departing.tapped = tapped;
  state.runner.memoryLimit = Math.max(
    0,
    state.runner.memoryLimit -
      legacyRunnerDeckMemoryBonus(departing.definitionId),
  );
  ensureSpecialZones(state).setAside.push(id);
  // The slot remains bound to the same physical Deck, but no installed abilities survive.
  Object.assign(departing, {
    hostedOn: source,
    faceup: false,
    rezzed: false,
    zone: {
      side: "special",
      zone: "set_aside",
      visibility: "side_private",
      visibilitySide: "runner",
    },
  });
  delete departing.maintenance;
}

function pointsRequired(state: GameState, id: CardInstanceId) {
  return (
    cardImplementationForDefinitionId(definitionFor(state, id).id)
      ?.installAdditionalCosts ?? []
  )
    .filter(({ kind }) => kind === "agenda_point")
    .reduce((total, cost) => total + cost.amount, 0);
}
function agendaPoints(state: GameState, id: CardInstanceId) {
  return scoredAgendaPointValue(state, id);
}
function agendaPayer(state: GameState, points: number) {
  return state.runner.scoreArea
    .slice()
    .sort(
      (a, b) =>
        agendaPoints(state, a) - agendaPoints(state, b) || a.localeCompare(b),
    )
    .find((id) => agendaPoints(state, id) >= points);
}

function choices(state: GameState, hostId: CardInstanceId): ChoiceOption[] {
  const { parked } = decksInHost(state, hostId);
  const options: ChoiceOption[] = parked.map((id) => {
    const definition = definitionFor(state, id);
    return {
      id: `restore:${id}`,
      label: definition.title,
      metadata: {
        optionKind: "restore_parked_deck",
        creditCost: 0,
        targetCardInstanceId: id,
        targetDefinitionId: definition.id,
        deckHostNewMemoryBonus: definition.memoryLimitBonus ?? 0,
      },
    };
  });
  if (!deckHostHasRoom(state, hostId)) return options;
  for (const id of state.runner.grip) {
    const card = state.cardInstances[id];
    if (
      !card ||
      card.owner !== "runner" ||
      card.controller !== "runner" ||
      !isDeckDefinitionId(card.definitionId) ||
      card.zone.side !== "runner" ||
      card.zone.zone !== "grip"
    )
      continue;
    const definition = definitionFor(state, id);
    const credits = runnerInstallCreditCost(state, id, definition);
    const points = pointsRequired(state, id);
    if (
      !runnerInstallCapabilitiesMet(state, definition) ||
      credits >
        state.runner.credits +
          runnerDeckInstallCreditTotal(state, definition) ||
      (points > 0 && !agendaPayer(state, points))
    )
      continue;
    options.push({
      id: `install:${id}`,
      label: definition.title,
      metadata: {
        optionKind: "install_new_hosted_deck",
        creditCost: credits,
        targetCardInstanceId: id,
        targetDefinitionId: definition.id,
        deckHostInstallAgendaPointCost: points,
        deckHostNewMemoryBonus: definition.memoryLimitBonus ?? 0,
      },
    });
  }
  return options;
}

export function resumeRunnerDeckHostSwitchChoice(
  state: GameState,
  action: LegalAction,
) {
  const pending = state.pendingRunnerDeckHostSwitch;
  if (
    !pending ||
    pending.stage !== "choosing" ||
    state.pendingChoice ||
    state.eventModificationWindow
  )
    return;
  if (state.winner) {
    delete state.pendingRunnerDeckHostSwitch;
    return;
  }
  if (
    !runnerDeckHostRule(state, pending.hostId) ||
    !isDeckParkedInHost(state, pending.parkedId, pending.hostId)
  )
    throw Error("deck_host_parked_switch_target_unbound");
  const options = choices(state, pending.hostId);
  if (options.length === 0)
    throw Error("deck_host_switch_no_legal_restoration");
  const definitionId = definitionFor(state, pending.hostId).id;
  state.pendingChoice = {
    side: "runner",
    choiceId: `${DECK_HOST_SWITCH_CHOICE}:${state.stateVersion + 1}`,
    source: DECK_HOST_SWITCH_CHOICE,
    sourceCardInstanceId: pending.hostId,
    sourceCardDefinitionId: definitionId,
    kind: "select_option",
    presentationKey: "deck_host_switch",
    prompt: "Ein Deck im Deck-Host aktivieren",
    options,
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  action.payload = {
    ...action.payload,
    deckHostSwitchOpenedDefinitionId: definitionId,
  };
}

export function isPaidDeckHostSwitchInstall(
  state: GameState,
  action: LegalAction,
  id: CardInstanceId,
) {
  if (action.payload?.deckHostPaidSwitchInstall !== true) return false;
  const pending = state.pendingRunnerDeckHostSwitch;
  if (
    pending?.stage !== "installing" ||
    pending.selectedId !== id ||
    action.side !== "runner" ||
    pending.hostId !== action.payload.deckHostId ||
    !deckHostHasRoom(state, pending.hostId)
  )
    throw Error("deck_host_install_continuation_unbound");
  return true;
}

export function resolveRunnerDeckHostSwitchChoice(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  install: (route: LegalAction) => void,
) {
  const pending = state.pendingRunnerDeckHostSwitch,
    choice = state.pendingChoice;
  const ids = selectedChoiceIds(player.selectedChoices);
  if (
    pending?.stage !== "choosing" ||
    choice?.source !== DECK_HOST_SWITCH_CHOICE ||
    choice.sourceCardInstanceId !== pending.hostId ||
    action.side !== "runner" ||
    player.side !== "runner" ||
    choice.choiceId !== player.selectedChoices?.choiceId ||
    choice.stateVersion !== state.stateVersion ||
    ids.length !== 1 ||
    !runnerDeckHostRule(state, pending.hostId)
  )
    throw Error("deck_host_switch_choice_stale");
  const old = choice.options.find(({ id }) => id === ids[0]);
  const option = choices(state, pending.hostId).find(({ id }) => id === ids[0]);
  if (
    !old ||
    !option?.metadata?.targetCardInstanceId ||
    old.metadata?.targetCardInstanceId !==
      option.metadata.targetCardInstanceId ||
    old.metadata?.creditCost !== option.metadata?.creditCost ||
    old.metadata?.deckHostInstallAgendaPointCost !==
      option.metadata?.deckHostInstallAgendaPointCost
  )
    throw Error("deck_host_switch_choice_changed");
  const id = option.metadata.targetCardInstanceId;
  const definition = definitionFor(state, id);
  const hostDefinitionId = definitionFor(state, pending.hostId).id;
  delete state.pendingChoice;
  if (option.metadata?.optionKind === "restore_parked_deck") {
    if (!isDeckParkedInHost(state, id, pending.hostId))
      throw Error("deck_host_restore_target_unbound");
    if (
      state.runner.rig.hardware.some((other) =>
        isDeckDefinitionId(definitionFor(state, other).id),
      )
    )
      throw Error("deck_host_restore_active_deck_already_exists");
    removeFromAllZones(state, id);
    const deck = state.cardInstances[id]!;
    state.runner.rig.hardware.push(id);
    state.runner.memoryLimit += legacyRunnerDeckMemoryBonus(definition.id);
    Object.assign(deck, {
      hostedOn: pending.hostId,
      faceup: true,
      rezzed: true,
      zone: { side: "runner", zone: "rig" },
    });
    delete state.pendingRunnerDeckHostSwitch;
    action.payload = {
      ...action.payload,
      deckHostRestoredDefinitionId: definition.id,
      deckHostSourceDefinitionId: hostDefinitionId,
      deckHostCreditsPaid: 0,
    };
    enforceDeckHostMemory(state);
    return;
  }
  const points = pointsRequired(state, id);
  const agenda = points > 0 ? agendaPayer(state, points) : undefined;
  if (
    (points > 0 && !agenda) ||
    option.metadata?.optionKind !== "install_new_hosted_deck"
  )
    throw Error("deck_host_install_option_invalid");
  pending.stage = "installing";
  pending.selectedId = id;
  const route: LegalAction = {
    ...action,
    type: "install_card",
    source: id,
    payload: {
      ...action.payload,
      cardId: id,
      deckHostId: pending.hostId,
      deckHostPaidSwitchInstall: true,
      ...(agenda
        ? { installAgendaPointCost: points, spentAgendaCardId: agenda }
        : {}),
    },
  };
  install(route);
  action.payload = route.payload!;
  if (route.resolvedEffects) action.resolvedEffects = route.resolvedEffects;
}

export function enforceDeckHostMemory(state: GameState) {
  startRunnerMemoryCheckpointChoice({
    state,
    runnerMemoryLimit: () => runnerMemoryLimit(state),
    runnerProgramUsesMemory: (id) => runnerProgramUsesMemory(state, id),
    definitionFor: (id) => definitionFor(state, id),
    trashRunnerInstalledCardToHeap: (id, action) =>
      trashRunnerInstalledCardToHeap(state, id, action, "runner"),
  });
}
