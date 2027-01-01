import { actionCreditCost } from "../../mechanics/action-cost";
import type {
  CardDefinitionId,
  CardInstanceId,
  ChoiceOption,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { corpMayRezWithPrintedRestriction } from "../rez/corp-printed-rez-restrictions";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";

export const INSTALLED_ICE_SWAP_SOURCE =
  "corp.operation_choose_installed_ice_swap_pair";
export const SWAPPED_ICE_OPTIONAL_REZ_SOURCE =
  "corp.operation_optional_swapped_ice_rez";
type RezOffers = (id: CardInstanceId) => LegalAction[];

export function installedIceSwapTargets(state: GameState) {
  return state.corp.servers.flatMap((server) =>
    server.ice.flatMap((id, index) => {
      const ice = state.cardInstances[id],
        zone = ice?.zone;
      if (
        !ice ||
        ice.controller !== "corp" ||
        zone?.side !== "corp" ||
        zone.zone !== "serverIce" ||
        zone.serverId !== server.id ||
        definitionFor(state, id).type !== "ice"
      )
        return [];
      return [{ id, index, server, ice }];
    }),
  );
}

export function openInstalledIceSwap(
  state: GameState,
  sourceId: CardInstanceId,
  sourceDefinitionId: CardDefinitionId,
): void {
  const targets = installedIceSwapTargets(state);
  if (
    state.pendingChoice ||
    state.pendingSwappedIceRez ||
    state.activeSide !== "corp" ||
    state.run ||
    state.cardInstances[sourceId]?.definitionId !== sourceDefinitionId ||
    targets.length < 2 ||
    cardImplementationForDefinitionId(sourceDefinitionId)?.corpUtility?.kind !==
      "swap_two_installed_ice_then_optional_rez"
  )
    throw Error("installed_ice_swap_origin_invalid");
  state.pendingChoice = {
    source: INSTALLED_ICE_SWAP_SOURCE,
    choiceId: `installed_ice_swap:${state.stateVersion + 1}`,
    sourceCardInstanceId: sourceId,
    sourceCardDefinitionId: sourceDefinitionId,
    side: "corp",
    kind: "select_cards",
    prompt: "Zwei installierte ICE für den Tausch wählen",
    options: targets.map(({ id, index, server }) => ({
      id,
      value: id,
      label: `${server.label} · ${index + 1}: ${definitionFor(state, id).title}`,
      metadata: {
        targetCardInstanceId: id,
        targetServerId: server.id,
        targetIcePosition: index,
      },
    })),
    minSelections: 2,
    maxSelections: 2,
    selectionOrdering: "unordered",
    visibility: "private_to_side",
    stateVersion: state.stateVersion + 1,
  };
}

function swappedRezOffers(state: GameState, build: RezOffers): LegalAction[] {
  return (state.pendingSwappedIceRez?.remaining ?? []).flatMap((id) => {
    const instance = state.cardInstances[id];
    return !instance ||
      instance.rezzed ||
      !corpMayRezWithPrintedRestriction(state, instance.definitionId) ||
      !installedIceSwapTargets(state).some((card) => card.id === id)
      ? []
      : build(id);
  });
}

export function resumeSwappedIceRez(state: GameState, build: RezOffers): void {
  const step = state.pendingSwappedIceRez;
  if (!step || state.pendingChoice || state.eventModificationWindow) return;
  if (state.winner || state.run || state.activeSide !== "corp") {
    delete state.pendingSwappedIceRez;
    return;
  }
  delete step.currentlyResolving;
  const eligible = swappedRezOffers(state, build);
  if (!eligible.length) {
    delete state.pendingSwappedIceRez;
    return;
  }
  state.pendingChoice = {
    source: SWAPPED_ICE_OPTIONAL_REZ_SOURCE,
    choiceId: `swapped_ice_rez:${state.stateVersion + 1}`,
    sourceCardInstanceId: step.sourceId,
    sourceCardDefinitionId: definitionFor(state, step.sourceId).id,
    side: "corp",
    kind: "select_option",
    presentationKey: "corp_swapped_ice_rez",
    prompt: "Eines der vertauschten ICE zu seinen normalen Kosten rezzen?",
    options: [
      { id: "done", value: "done", label: "Kein weiteres ICE rezzen" },
      ...eligible.map(
        (rez): ChoiceOption => ({
          id: rez.actionId,
          value: rez.actionId,
          label: rez.label,
          metadata: {
            targetCardInstanceId: rez.source,
            targetDefinitionId: definitionFor(state, rez.source).id,
            creditCost: actionCreditCost(rez),
            optionKind: "rez",
          },
        }),
      ),
    ],
    minSelections: 1,
    maxSelections: 1,
    visibility: "private_to_side",
    stateVersion: state.stateVersion + 1,
  };
}

export function resolveInstalledIceSwapChoice(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  build: RezOffers,
  rez: (id: CardInstanceId, candidate: LegalAction) => boolean,
): void {
  const choice = state.pendingChoice;
  const sourceId = choice?.sourceCardInstanceId;
  const source = sourceId ? state.cardInstances[sourceId] : undefined;
  const ids = selectedChoiceIds(player.selectedChoices);
  if (
    !choice ||
    !sourceId ||
    !source ||
    source.definitionId !== choice.sourceCardDefinitionId ||
    source.zone.zone !== "archives" ||
    action.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    ids.length !== new Set(ids).size ||
    ids.some((id) => !choice.options.some((o) => o.id === id))
  )
    throw Error("installed_ice_swap_selection_invalid");
  if (choice.source === INSTALLED_ICE_SWAP_SOURCE) {
    if (ids.length !== 2)
      throw Error("installed_ice_swap_requires_two_targets");
    const targets = installedIceSwapTargets(state);
    const [a, b] = ids.map((id) => targets.find((c) => c.id === id));
    if (
      !a ||
      !b ||
      [a, b].some(({ id, server, index }) => {
        const slot = choice.options.find((o) => o.id === id)?.metadata;
        return (
          slot?.targetServerId !== server.id ||
          slot?.targetIcePosition !== index
        );
      })
    )
      throw Error("installed_ice_swap_slot_stale");
    a.server.ice[a.index] = b.id;
    b.server.ice[b.index] = a.id;
    a.ice.zone = { side: "corp", zone: "serverIce", serverId: b.server.id };
    b.ice.zone = { side: "corp", zone: "serverIce", serverId: a.server.id };
    delete state.pendingChoice;
    state.pendingSwappedIceRez = { sourceId, remaining: [a.id, b.id] };
    action.payload = {
      ...action.payload,
      swappedIceCount: 2,
      installedIceSwapSourceDefinitionId: source.definitionId,
      installedIceSwapFromFort: a.server.id,
      installedIceSwapSecondFort: b.server.id,
      installedIceSwapFromPosition: a.index + 1,
      installedIceSwapSecondPosition: b.index + 1,
    };
    return;
  }
  const step = state.pendingSwappedIceRez;
  if (
    choice.source !== SWAPPED_ICE_OPTIONAL_REZ_SOURCE ||
    ids.length !== 1 ||
    step?.sourceId !== sourceId
  )
    throw Error("swapped_ice_rez_choice_invalid");
  if (ids[0] === "done") {
    delete state.pendingChoice;
    delete state.pendingSwappedIceRez;
    action.payload = { ...action.payload, installedIceSwapRezFinished: true };
    return;
  }
  const candidate = swappedRezOffers(state, build).find(
    (offer) => offer.actionId === ids[0],
  );
  if (!candidate) throw Error("swapped_ice_rez_offer_stale");
  step.remaining = step.remaining.filter((id) => id !== candidate.source);
  step.currentlyResolving = candidate.source;
  candidate.payload = {
    ...candidate.payload,
    installedIceSwapRezSourceCardId: sourceId,
  };
  delete state.pendingChoice;
  rez(candidate.source, candidate);
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    ...(candidate.resolvedEffects ?? []),
  ];
  if (state.cardInstances[candidate.source]?.rezzed)
    action.payload = {
      ...action.payload,
      installedIceSwapRezDefinitionId: definitionFor(state, candidate.source)
        .id,
      installedIceSwapRezPaid: candidate.payload?.rezCostPaid ?? 0,
    };
}
