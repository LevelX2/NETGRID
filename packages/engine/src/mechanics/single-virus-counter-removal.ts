import {
  CARD_VIRUS_COUNTER_TYPES,
  PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES,
  type CounterType,
  type GameState,
  type LegalAction,
  type PublicCounterMutationScope,
} from "@netgrid/shared";
import { corpVirusLocations } from "../game/counters/virus-location-purge";
import { definitionFor } from "../game/state/card-server-lookup";
import { publicCounterMutation } from "./public-counter-mutations";
import { corpStartVirusDrawCount } from "../game/turn/corp-mandatory-virus-draw-count";

type Target = {
  key: string;
  type: CounterType;
  count: number;
  scope: PublicCounterMutationScope;
  label: string;
  targetDefinitionId?: number;
  publicPosition?: number;
  mandatoryDrawReduction: number;
  removeOne: () => void;
};

export function singleVirusCounterTargets(state: GameState): Target[] {
  const targets: Target[] = [];
  function add(
    key: string,
    type: CounterType,
    current: number | undefined,
    scope: PublicCounterMutationScope,
    label: string,
    set: (amount: number) => void,
    mandatoryDrawReduction = 0,
    details: { targetDefinitionId?: number; publicPosition?: number } = {},
  ) {
    const count = current ?? 0;
    if (!Number.isSafeInteger(count) || count < 0)
      throw Error("selective_virus_counter_invalid");
    if (count)
      targets.push({
        key,
        type,
        count,
        scope,
        label,
        mandatoryDrawReduction,
        ...details,
        removeOne: () => set(count - 1),
      });
  }
  const assign = <K extends string>(
    map: Partial<Record<K, number>>,
    key: K,
    amount: number,
  ) => {
    if (amount > 0) map[key] = amount;
    else delete map[key];
  };
  const pools = state.purgeableRunnerVirusCounters;
  for (const location of corpVirusLocations(state)) {
    if (location.kind === "ice") {
      const counters = state.cardInstances[location.cardId]!.counters;
      if (!counters) continue;
      for (const type of CARD_VIRUS_COUNTER_TYPES)
        add(
          `ice:${location.cardId}:${type}`,
          type,
          counters[type],
          {
            kind: "installed_corp_card",
            serverId: location.serverId,
            area: "ice",
            positionKey: `ice:${location.iceIndex}`,
          },
          `${location.label} · ICE ${location.iceIndex + 1}`,
          (n) => assign(counters, type, n),
        );
      continue;
    }
    const serverId = location.kind === "server" ? location.serverId : undefined;
    const label = location.kind === "server" ? location.label : "Korp";
    const scope = serverId
      ? ({ kind: "server", serverId } as const)
      : ({ kind: "side", side: "corp" } as const);
    const bucket = serverId ? pools?.servers?.[serverId] : pools?.corp;
    if (bucket)
      for (const type of PURGEABLE_RUNNER_VIRUS_COUNTER_TYPES)
        add(
          `${serverId ?? "corp"}:${type}`,
          type,
          bucket[type],
          scope,
          label,
          (n) => assign(bucket, type, n),
          serverId
            ? 0
            : corpStartVirusDrawCount((kind) => Number(kind === type)),
        );
    if (serverId) {
      for (const [family, map] of [
        ["pox", state.poxCountersByServer],
        ["agenda-cost", state.serverAgendaCostCountersByServer],
      ] as const)
        if (map)
          add(
            `${serverId}:${family}`,
            "virus",
            map[serverId],
            scope,
            `${label} · ${family}`,
            (n) => assign(map, serverId, n),
          );
    }
  }
  for (const [id, effect] of Object.entries(pools?.effects ?? {})) {
    const { counterType, amount, serverId } = effect;
    const scope = serverId
      ? ({ kind: "server", serverId } as const)
      : ({ kind: "side", side: "corp" } as const);
    add(`effect:${id}`, counterType, amount, scope, serverId ?? "Korp", (n) => {
      if (n > 0) effect.amount = n;
      else delete pools!.effects![id];
    });
  }
  for (const [index, id] of [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ].entries()) {
    const card = state.cardInstances[id];
    if (
      !card ||
      !card.faceup ||
      card.zone.side !== "runner" ||
      card.zone.zone !== "rig" ||
      !card.counters
    )
      continue;
    for (const type of CARD_VIRUS_COUNTER_TYPES) {
      const definition = definitionFor(state, id);
      add(
        `runner:${id}:${type}`,
        type,
        card.counters[type],
        {
          kind: "public_card",
          side: "runner",
          cardInstanceId: id,
        },
        definition.title,
        (n) => assign(card.counters!, type, n),
        0,
        { targetDefinitionId: definition.id, publicPosition: index + 1 },
      );
    }
  }
  return targets.sort((a, b) => a.key.localeCompare(b.key));
}

export function singleVirusCounterTargetPayload(target: Target) {
  return {
    singleVirusCounterTargetKey: target.key,
    singleVirusCounterTargetCount: target.count,
    singleVirusCounterMandatoryDrawReduction: target.mandatoryDrawReduction,
    singleVirusCounterTargetScope: target.scope.kind,
    virusCounterType: target.type,
    ...(target.targetDefinitionId !== undefined
      ? { singleVirusCounterTargetDefinitionId: target.targetDefinitionId }
      : {}),
    ...(target.publicPosition !== undefined
      ? { singleVirusCounterTargetPublicPosition: target.publicPosition }
      : {}),
    ...(target.scope.kind === "server" ||
    target.scope.kind === "installed_corp_card"
      ? { singleVirusCounterTargetServerId: target.scope.serverId }
      : {}),
    ...(target.scope.kind === "installed_corp_card"
      ? { singleVirusCounterTargetPosition: target.scope.positionKey }
      : {}),
    ...(target.scope.kind === "public_card"
      ? { singleVirusCounterTargetCardId: target.scope.cardInstanceId }
      : {}),
  };
}

export function bindSingleVirusCounterRemoval(
  state: GameState,
  action: LegalAction,
): Target {
  const target = singleVirusCounterTargets(state).find((candidate) =>
    Object.entries(singleVirusCounterTargetPayload(candidate)).every(
      ([key, value]) => action.payload?.[key] === value,
    ),
  );
  if (!target) throw Error("single_virus_counter_target_unbound");
  return target;
}

export function executeSingleVirusCounterRemoval(
  state: GameState,
  action: LegalAction,
  target: Target,
  sourceDefinitionId: number,
  sourceTitle: string,
  paidCredits: number = action.costs[0]?.credits ?? 0,
) {
  target.removeOne();
  const definition =
    target.scope.kind === "public_card"
      ? definitionFor(state, target.scope.cardInstanceId)
      : undefined;
  const mutation = publicCounterMutation({
    operation: "remove",
    counterType: target.type,
    scope: target.scope,
    before: target.count,
    after: target.count - 1,
  });
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    {
      effectId: `${action.source}:remove-one-public-virus-counter`,
      kind: "counter_change",
      visibility: "public",
      side: "corp",
      reason: "remove_one_public_virus_counter",
      sourceDefinitionId,
      sourceTitle,
      ...(definition
        ? { cardDefinitionId: definition.id, cardTitle: definition.title }
        : {}),
      amount: 1,
      removedCounterAmount: 1,
      remainingCounters: target.count - 1,
      paidCredits,
      counterType: target.type,
      counterMutation: mutation,
    },
  ];
}
