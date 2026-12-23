import { bindChoiceSource } from "@netgrid/shared";
import type {
  ChoiceSource,
  CardInstanceId,
  ChoiceOption,
  GameState,
  LegalAction,
  PlayerAction,
  ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { removeInstalledIceCounters } from "../../ability-engine/installed-ice-counters";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";

export const CORP_ICE_REDISTRIBUTION = "corp.ice_redistribution";
type Frame = NonNullable<GameState["pendingCorpIceRedistribution"]>;
type Fort = Exclude<ServerId, "new_remote">;

type RezHost = {
  actionsFor: (ice: CardInstanceId, operation: CardInstanceId) => LegalAction[];
  execute: (
    ice: CardInstanceId,
    action: LegalAction,
    origin: LegalAction,
  ) => void;
};

function rules(state: GameState, sourceId: CardInstanceId) {
  const instance = state.cardInstances[sourceId];
  const rule =
    instance &&
    cardImplementationForDefinitionId(instance.definitionId)
      ?.abilities?.flatMap((a) => (a.kind === "on_play" ? [...a.effects] : []))
      .find((e) => e.kind === "redistribute_installed_corp_ice");
  if (
    !rule ||
    !instance ||
    instance.controller !== "corp" ||
    !state.corp.archives.includes(sourceId) ||
    rule.visibility !== "hidden_info_barrier" ||
    !Number.isSafeInteger(rule.maximumIce) ||
    rule.maximumIce < 1 ||
    !Number.isSafeInteger(rule.rezReduction) ||
    rule.rezReduction < 0 ||
    state.run ||
    state.activeSide !== "corp" ||
    state.phase !== "corp_action_phase"
  )
    throw Error("corp_ice_redistribution_source_invalid");
  return rule;
}

function sources(state: GameState): CardInstanceId[] {
  return state.corp.servers.flatMap((server) =>
    server.ice.filter((id) => {
      const row = state.cardInstances[id];
      return (
        row?.owner === "corp" &&
        row.controller === "corp" &&
        row.zone.side === "corp" &&
        row.zone.zone === "serverIce" &&
        row.zone.serverId === server.id
      );
    }),
  );
}

function putChoice(
  state: GameState,
  frame: Frame,
  options: ChoiceOption[],
  prompt: string,
  maximum = 1,
): void {
  if (state.pendingChoice)
    throw Error("corp_ice_redistribution_pending_choice_exists");
  const source: ChoiceSource = bindChoiceSource(CORP_ICE_REDISTRIBUTION, {
    stage: frame.stage,
  });
  state.pendingChoice = {
    choiceId: `${source}:${state.stateVersion + 1}`,
    source,
    sourceCardInstanceId: frame.sourceId,
    sourceCardDefinitionId: definitionFor(state, frame.sourceId).id,
    side: "corp",
    kind: frame.stage === "select" ? "select_cards" : "select_option",
    presentationKey: `corp_ice_redistribution_${frame.stage}`,
    prompt,
    options,
    stateVersion: state.stateVersion + 1,
    minSelections: frame.stage === "select" ? 0 : 1,
    maxSelections: maximum,
    ...(frame.stage === "select"
      ? { selectionOrdering: "ordered" as const }
      : {}),
    visibility: "hidden_info_barrier",
  };
}

export function startCorpIceRedistribution(
  state: GameState,
  sourceId: CardInstanceId,
) {
  const rule = rules(state, sourceId);
  const candidates = sources(state);
  if (!candidates.length) return;
  if (state.pendingCorpIceRedistribution)
    throw Error("corp_ice_redistribution_already_pending");
  const frame: Frame = {
    sourceId,
    selected: [],
    placements: [],
    stage: "select",
  };
  state.pendingCorpIceRedistribution = frame;
  putChoice(
    state,
    frame,
    candidates.map((id) => ({
      id: `card_${id}`,
      value: id,
      label: definitionFor(state, id).title,
    })),
    "Wähle bis zu vier ICE, die du neu verteilst.",
    Math.min(rule.maximumIce, candidates.length),
  );
}

export function projectedRedistributionForts(
  state: GameState,
  frame: Frame,
): Map<Fort, CardInstanceId[]> {
  const forts = new Map(
    state.corp.servers.map(({ id, ice }) => [
      id,
      ice.filter((card) => !frame.selected.includes(card)),
    ]),
  );
  for (const p of frame.placements) {
    const fort = forts.get(p.serverId);
    if (!fort || p.index < 0 || p.index > fort.length)
      throw Error("corp_ice_redistribution_invalid_geometry");
    fort.splice(p.index, 0, p.iceId);
  }
  return forts;
}

function placements(state: GameState, frame: Frame): ChoiceOption[] {
  const iceId = frame.selected[frame.placements.length];
  if (!iceId) throw Error("corp_ice_redistribution_next_ice_missing");
  return [...projectedRedistributionForts(state, frame)].flatMap(([serverId, ice]) =>
    Array.from({ length: ice.length + 1 }, (_, index) => ({
      id: `place_${serverId}_${index}`,
      value: serverId,
      label: `${definitionFor(state, iceId).title} an ${state.corp.servers.find(({ id }) => id === serverId)!.label} · Position ${index + 1}`,
      metadata: {
        sourceCardInstanceId: iceId,
        targetServerId: serverId,
        targetIcePosition: index,
      },
    })),
  );
}

function rezOptions(frame: Frame, rez: RezHost) {
  return frame.selected.flatMap((iceId) =>
    rez.actionsFor(iceId, frame.sourceId).map((action, index) => ({
      action,
      option: {
        id: `rez_${iceId}_${index}`,
        value: iceId,
        label: action.label,
        metadata: {
          targetCardInstanceId: iceId,
          creditCost: action.costs.reduce(
            (sum, cost) => sum + (cost.credits ?? 0),
            0,
          ),
          amount: typeof action.payload?.agendaPointCost === "number"
            ? action.payload.agendaPointCost
            : 0,
        },
      } satisfies ChoiceOption,
    })),
  );
}

/** Binds a deferred rez payment to the redistribution step that offered it. */
export function iceRedistributionRezOriginMatches(
  state: GameState,
  origin: LegalAction,
  rezAction: LegalAction,
  targetId: CardInstanceId,
): boolean {
  const frame = state.pendingCorpIceRedistribution;
  return (
    frame?.stage === "rez" &&
    frame.selected.includes(targetId) &&
    origin.type === "resolve_choice" &&
    typeof origin.payload?.choiceId === "string" &&
    origin.payload.choiceId.startsWith(`${CORP_ICE_REDISTRIBUTION}:rez:`) &&
    rezAction.payload?.operationRezSourceCardId === frame.sourceId &&
    rezAction.payload.cardId === targetId
  );
}

function commitPlacements(
  state: GameState,
  frame: Frame,
  action: LegalAction,
  rez: RezHost,
) {
  if (
    frame.placements.length !== frame.selected.length ||
    !frame.selected.every((id) => sources(state).includes(id))
  )
    throw Error("corp_ice_redistribution_target_set_changed");
  const forts = projectedRedistributionForts(state, frame);
  for (const server of state.corp.servers) {
    const target = forts.get(server.id)!;
    server.ice = target;
    for (const id of target)
      state.cardInstances[id]!.zone = {
        side: "corp",
        zone: "serverIce",
        serverId: server.id,
      };
  }
  const definition = definitionFor(state, frame.sourceId);
  for (const id of frame.selected) {
    const card = state.cardInstances[id]!;
    const count = card.counters?.strain ?? 0;
    if (!count) continue;
    const mutation = removeInstalledIceCounters(state, id, "strain", count);
    (action.resolvedEffects ??= []).push({
      effectId: `corp-ice-redistribution:${state.stateVersion}:${id}`,
      kind: "counter_change",
      visibility: "public",
      sourceDefinitionId: definition.id,
      sourceTitle: definition.title,
      side: "corp",
      reason: "card_resolver",
      ...(card.rezzed
        ? {
            cardDefinitionId: card.definitionId,
            cardTitle: definitionFor(state, id).title,
          }
        : {}),
      counterType: "strain",
      removedCounterAmount: count,
      remainingCounters: mutation.after,
      counterMutation: mutation,
    });
  }
  action.payload = {
    ...action.payload,
    sourceDefinitionId: definition.id,
    iceRedistributionMovedCount: frame.selected.length,
  };
  frame.stage = "rez";
  const rezOffers = rezOptions(frame, rez).map(({ option }) => option);
  if (!rezOffers.length) {
    delete state.pendingCorpIceRedistribution;
    return;
  }
  putChoice(
    state,
    frame,
    [
      { id: "decline", label: "Kein ICE rezzen", value: "decline" },
      ...rezOffers,
    ],
    "Du darfst eines der verteilten ICE mit Rezrabatt rezzen.",
  );
}

export function resolveCorpIceRedistribution(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
  rez: RezHost,
): void {
  const frame = state.pendingCorpIceRedistribution,
    choice = state.pendingChoice;
  const ids = selectedChoiceIds(player.selectedChoices);
  if (
    !frame ||
    !choice ||
    choice.source !==
      bindChoiceSource(CORP_ICE_REDISTRIBUTION, { stage: frame.stage }) ||
    choice.sourceCardInstanceId !== frame.sourceId ||
    choice.sourceCardDefinitionId !== definitionFor(state, frame.sourceId).id ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    action.side !== "corp" ||
    player.side !== "corp" ||
    new Set(ids).size !== ids.length ||
    !ids.every((id) => choice.options.some((o) => o.id === id))
  )
    throw Error("corp_ice_redistribution_choice_unbound");
  const rule = rules(state, frame.sourceId);
  delete state.pendingChoice;
  if (frame.stage === "select") {
    const selected = ids.map(
      (id) => choice.options.find((o) => o.id === id)?.value,
    );
    const candidates = sources(state);
    if (
      selected.length > rule.maximumIce ||
      !selected.every(
        (id): id is CardInstanceId =>
          typeof id === "string" && candidates.includes(id),
      )
    )
      throw Error("corp_ice_redistribution_sources_changed");
    if (selected.length === 0) {
      delete state.pendingCorpIceRedistribution;
      return;
    }
    frame.selected = selected;
    frame.stage = "place";
    putChoice(
      state,
      frame,
      placements(state, frame),
      "Wähle Fort und ICE-Position.",
    );
    return;
  }
  if (ids.length !== 1)
    throw Error("corp_ice_redistribution_exact_choice_required");
  if (frame.stage === "place") {
    const live = placements(state, frame).find((o) => o.id === ids[0]);
    const offered = choice.options.find((o) => o.id === ids[0]);
    const geometry = live?.metadata;
    if (
      !geometry?.sourceCardInstanceId ||
      !geometry.targetServerId ||
      geometry.targetServerId === "new_remote" ||
      typeof geometry.targetIcePosition !== "number" ||
      JSON.stringify(geometry) !== JSON.stringify(offered?.metadata)
    )
      throw Error("corp_ice_redistribution_placement_changed");
    frame.placements.push({
      iceId: geometry.sourceCardInstanceId,
      serverId: geometry.targetServerId,
      index: geometry.targetIcePosition,
    });
    if (frame.placements.length < frame.selected.length)
      putChoice(
        state,
        frame,
        placements(state, frame),
        "Wähle Fort und ICE-Position.",
      );
    else commitPlacements(state, frame, action, rez);
    return;
  }
  if (ids[0] !== "decline") {
    const candidate = rezOptions(frame, rez).find(
      ({ option }) => option.id === ids[0],
    );
    const offered = choice.options.find((o) => o.id === ids[0]);
    if (
      !candidate ||
      candidate.option.value !== offered?.value ||
      JSON.stringify(candidate.option.metadata) !==
        JSON.stringify(offered.metadata)
    )
      throw Error("corp_ice_redistribution_rez_quote_changed");
    rez.execute(candidate.option.value, candidate.action, action);
  }
  if ((state as GameState).pendingChoice?.source !== "corp.ice_rez_payment")
    delete state.pendingCorpIceRedistribution;
}
