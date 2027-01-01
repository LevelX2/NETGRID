import { isCorpRootZone } from "../mechanics/corp-root-zone";
/**
 * Quotes agenda steal costs from CardImplementation modifiers.
 *
 * This module is read/query oriented except for the explicit current-access
 * snapshot helper. It does not replace access flow; it only supplies costs and
 * redacted public attribution for the existing steal action path.
 */
import type {
  AccessStealCostModifierSnapshot,
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
  ServerId,
} from "@netgrid/shared";
import {
  activeCardImplementationModifiersForCorpRoot,
  cardDefinitionForInstance,
  cardDefinitionMatchesModifierAppliesTo,
  corpServerIdForInstalledCard,
  isPublicRezzedCorpRootModifier,
} from "./card-implementation-modifiers";
import { cardImplementationForDefinitionId } from "../card-implementations/registry";
import { CARD_DEFINITIONS_BY_ID } from "../card-definitions";
import type {
  CardAccessZone,
  CardSelfStealCostImplementation,
  CardStealCostModifierImplementation,
} from "./definition-types";

export type StealCostModifierQuote = {
  sourceCardInstanceId?: CardInstanceId;
  sourceDefinitionId: CardDefinition["id"];
  sourceTitle: string;
  amount: number;
  persistedForCurrentAccess: boolean;
};

export type StealCostQuote = {
  totalCost: number;
  modifiers: StealCostModifierQuote[];
  publicPayload: NonNullable<LegalAction["payload"]>;
};

/** Public server costs apply even when the next agenda identity is unknown. */
export function quotePublicServerAgendaStealCost(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): number {
  const active = activeCardImplementationModifiersForCorpRoot(
    state,
    "steal_cost",
  ).filter(
    (match) =>
      match.modifier.operation === "increase" &&
      match.modifier.side === "corp" &&
      isPublicRezzedCorpRootModifier(match.modifier) &&
      match.modifier.appliesTo.cardType === "agenda" &&
      (!match.modifier.sameServerAsSource ||
        corpServerIdForInstalledCard(state, match.sourceCardInstanceId) ===
          serverId),
  );
  const activeIds = new Set(active.map((match) => match.sourceCardInstanceId));
  const persisted = (
    state.run?.accessStealCostModifierSnapshotsByServer?.[serverId] ?? []
  ).filter(
    (snapshot) =>
      snapshot.visibility === "public" &&
      snapshot.appliesToCardType === "agenda" &&
      !activeIds.has(snapshot.sourceCardInstanceId),
  );
  return (
    active.reduce((sum, match) => sum + match.modifier.amount, 0) +
    persisted.reduce((sum, snapshot) => sum + snapshot.amount, 0)
  );
}

function stealCostModifierAppliesToAgenda(
  state: GameState,
  modifier: CardStealCostModifierImplementation,
  sourceCardInstanceId: CardInstanceId,
  serverId: Exclude<ServerId, "new_remote">,
  agendaDefinition: CardDefinition,
): boolean {
  if (
    modifier.operation !== "increase" ||
    modifier.side !== "corp" ||
    !isPublicRezzedCorpRootModifier(modifier)
  )
    return false;
  if (
    !cardDefinitionMatchesModifierAppliesTo(
      agendaDefinition,
      modifier.appliesTo,
    )
  )
    return false;
  if (!modifier.sameServerAsSource) return true;
  return corpServerIdForInstalledCard(state, sourceCardInstanceId) === serverId;
}

function activeStealCostModifiersForAgenda(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
  agendaDefinition: CardDefinition,
): StealCostModifierQuote[] {
  const matches: StealCostModifierQuote[] = [];
  for (const match of activeCardImplementationModifiersForCorpRoot(
    state,
    "steal_cost",
  )) {
    if (
      !stealCostModifierAppliesToAgenda(
        state,
        match.modifier,
        match.sourceCardInstanceId,
        serverId,
        agendaDefinition,
      )
    )
      continue;
    matches.push({
      sourceCardInstanceId: match.sourceCardInstanceId,
      sourceDefinitionId: match.sourceDefinitionId,
      sourceTitle: match.sourceDefinition.title,
      amount: match.modifier.amount,
      persistedForCurrentAccess: false,
    });
  }
  return matches;
}

function persistedStealCostModifiersForAgenda(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
  agendaDefinition: CardDefinition,
  activeSourceIds: Set<CardInstanceId>,
): StealCostModifierQuote[] {
  const snapshots =
    state.run?.accessStealCostModifierSnapshotsByServer?.[serverId] ?? [];
  return snapshots
    .filter(
      (snapshot) =>
        !activeSourceIds.has(snapshot.sourceCardInstanceId) &&
        snapshot.visibility === "public" &&
        agendaDefinition.type === snapshot.appliesToCardType,
    )
    .map((snapshot) => ({
      sourceCardInstanceId: snapshot.sourceCardInstanceId,
      sourceDefinitionId: snapshot.sourceDefinitionId,
      sourceTitle: snapshot.sourceTitle,
      amount: snapshot.amount,
      persistedForCurrentAccess: true,
    }));
}

function currentAccessZoneForCard(
  state: GameState,
  cardId: CardInstanceId,
): CardAccessZone | undefined {
  const instance = state.cardInstances[cardId];
  if (!instance) return undefined;
  if (instance.zone.side === "corp" && instance.zone.zone === "rd") return "rd";
  if (instance.zone.side === "corp" && instance.zone.zone === "hq") return "hq";
  if (instance.zone.side === "corp" && instance.zone.zone === "archives")
    return "archives";
  if (isCorpRootZone(instance.zone))
    return "installed";
  return undefined;
}

function selfStealCostApplies(
  modifier: CardSelfStealCostImplementation,
  accessZone: CardAccessZone,
): boolean {
  if (!modifier.sourceZones.includes(accessZone)) return false;
  if (modifier.ignoreIfAccessedFrom?.includes(accessZone)) return false;
  return true;
}

/** Canonical self-cost for an already identified agenda; no hidden instance data. */
export function quoteAgendaDefinitionSelfStealCreditCost(
  definitionId: number,
  serverId: string,
): number | undefined {
  const definition = CARD_DEFINITIONS_BY_ID[definitionId];
  if (!definition || definition.type !== "agenda") return undefined;
  const accessZone: CardAccessZone | undefined =
    serverId === "hq" || serverId === "rd" || serverId === "archives"
      ? serverId
      : /^r\d+$/.test(serverId)
        ? "installed"
        : undefined;
  if (!accessZone) return undefined;
  const modifiers =
    cardImplementationForDefinitionId(definitionId)?.selfStealCosts ?? [];
  const applicable = modifiers.filter((modifier) =>
    selfStealCostApplies(modifier, accessZone),
  );
  if (
    applicable.some(
      (modifier) =>
        !Number.isSafeInteger(modifier.amount) || modifier.amount < 0,
    )
  )
    return undefined;
  const cost = applicable.reduce((sum, modifier) => sum + modifier.amount, 0);
  return Number.isSafeInteger(cost) ? cost : undefined;
}

function selfStealCostsForAgendaAtZone(
  agendaDefinition: CardDefinition,
  cardId: CardInstanceId,
  accessZone: CardAccessZone,
): StealCostModifierQuote[] {
  const implementation = cardImplementationForDefinitionId(agendaDefinition.id);
  return (implementation?.selfStealCosts ?? [])
    .filter((modifier) => selfStealCostApplies(modifier, accessZone))
    .map((modifier) => ({
      sourceCardInstanceId: cardId,
      sourceDefinitionId: agendaDefinition.id,
      sourceTitle: agendaDefinition.title,
      amount: modifier.amount,
      persistedForCurrentAccess: false,
    }));
}

function currentAccessSelfStealCostsForAgenda(
  state: GameState,
  agendaDefinition: CardDefinition,
): StealCostModifierQuote[] {
  const accessedCardId = state.run?.accessedCardId;
  if (!accessedCardId) return [];
  if (state.cardInstances[accessedCardId]?.definitionId !== agendaDefinition.id)
    return [];
  const accessZone = currentAccessZoneForCard(state, accessedCardId);
  if (!accessZone) return [];
  return selfStealCostsForAgendaAtZone(
    agendaDefinition,
    accessedCardId,
    accessZone,
  );
}

export function quoteStealCostForKnownAgenda(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
  agendaCardId: CardInstanceId,
  agendaDefinition: CardDefinition,
): StealCostQuote {
  const zone = state.cardInstances[agendaCardId]?.zone;
  const accessZone = currentAccessZoneForCard(state, agendaCardId);
  if (
    agendaDefinition.type !== "agenda" ||
    zone?.side !== "corp" ||
    !(
      (zone.zone === "serverRoot" && zone.serverId === serverId) ||
      (zone.zone === "archives" && serverId === "archives")
    ) ||
    (accessZone !== "installed" && accessZone !== "archives")
  ) {
    return { totalCost: 0, modifiers: [], publicPayload: {} };
  }
  const active = activeStealCostModifiersForAgenda(state, serverId, agendaDefinition);
  const modifiers = [
    ...active,
    ...persistedStealCostModifiersForAgenda(state, serverId, agendaDefinition,
      new Set(active.flatMap((m) => m.sourceCardInstanceId ? [m.sourceCardInstanceId] : []))),
    ...selfStealCostsForAgendaAtZone(
      agendaDefinition,
      agendaCardId,
      accessZone,
    ),
  ].sort((a, b) =>
    a.sourceDefinitionId - b.sourceDefinitionId ||
    (a.sourceCardInstanceId ?? "").localeCompare(b.sourceCardInstanceId ?? ""),
  );
  return stealCostQuoteFromModifiers(modifiers);
}

/** Corp-private sufficient cash for all individually quoted agendas at a known access destination. */
export function quoteKnownAgendaStealCreditCeiling(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
): number | undefined {
  const cards =
    serverId === "archives"
      ? state.corp.archives
      : state.corp.servers.find(
          (server) => server.id === serverId && server.kind === "remote",
        )?.root;
  if (!cards) return undefined;
  let credits = 0;
  for (const id of cards) {
    const definition = cardDefinitionForInstance(state, id);
    if (!definition) return undefined;
    if (definition.type === "agenda")
      credits += quoteStealCostForKnownAgenda(state, serverId, id, definition).totalCost;
  }
  return Number.isSafeInteger(credits) && credits >= 0 ? credits : undefined;
}

/**
 * Quotes the current steal cost for an accessed agenda on a server.
 *
 * Active source modifiers and persisted current-access snapshots are combined
 * here so LegalAction generation and revalidation can compare the same quote.
 */
export function quoteStealCostForAccessedAgenda(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
  agendaDefinition: CardDefinition,
): StealCostQuote {
  if (agendaDefinition.type !== "agenda") {
    return { totalCost: 0, modifiers: [], publicPayload: {} };
  }
  const active = activeStealCostModifiersForAgenda(
    state,
    serverId,
    agendaDefinition,
  );
  const activeSourceIds = new Set(
    active.flatMap((modifier) =>
      modifier.sourceCardInstanceId ? [modifier.sourceCardInstanceId] : [],
    ),
  );
  const persisted = persistedStealCostModifiersForAgenda(
    state,
    serverId,
    agendaDefinition,
    activeSourceIds,
  );
  const self = currentAccessSelfStealCostsForAgenda(state, agendaDefinition);
  const modifiers = [...active, ...persisted, ...self].sort((a, b) =>
    a.sourceDefinitionId - b.sourceDefinitionId ||
    (a.sourceCardInstanceId ?? "").localeCompare(b.sourceCardInstanceId ?? ""),
  );
  return stealCostQuoteFromModifiers(modifiers);
}

function stealCostQuoteFromModifiers(
  modifiers: StealCostModifierQuote[],
): StealCostQuote {
  const totalCost = modifiers.reduce(
    (sum, modifier) => sum + modifier.amount,
    0,
  );
  const publicPayload: NonNullable<LegalAction["payload"]> = {};
  if (totalCost > 0) {
    publicPayload.stealCost = totalCost;
    publicPayload.stealAdditionalCost = totalCost;
    publicPayload.stealCostSourceDefinitionIds = modifiers
      .map((modifier) => modifier.sourceDefinitionId)
      .join(",");
    publicPayload.stealCostSourceTitles = modifiers
      .map((modifier) => modifier.sourceTitle)
      .join(",");
    if (modifiers.some((modifier) => modifier.persistedForCurrentAccess))
      publicPayload.stealCostPersistedForCurrentAccess = true;
  }
  return { totalCost, modifiers, publicPayload };
}

function snapshotForModifier(
  sourceCardInstanceId: CardInstanceId,
  sourceDefinition: CardDefinition,
  modifier: CardStealCostModifierImplementation,
): AccessStealCostModifierSnapshot {
  return {
    sourceCardInstanceId,
    sourceDefinitionId: sourceDefinition.id,
    sourceTitle: sourceDefinition.title,
    amount: modifier.amount,
    appliesToCardType: modifier.appliesTo.cardType,
    visibility: modifier.visibility,
  };
}

/**
 * Persists steal-cost modifiers that must survive source trash during the
 * current access sequence.
 *
 * This is intentionally scoped to current-access steal costs and must not grow
 * into a general access replacement or trigger snapshot system.
 */
export function snapshotPersistentStealCostModifiersForSource(
  state: GameState,
  sourceCardInstanceId: CardInstanceId,
  serverId: Exclude<ServerId, "new_remote">,
  legalAction?: LegalAction,
): void {
  const run = state.run;
  if (!run) return;
  if (corpServerIdForInstalledCard(state, sourceCardInstanceId) !== serverId)
    return;
  const sourceDefinition = cardDefinitionForInstance(
    state,
    sourceCardInstanceId,
  );
  const sourceImplementation = activeCardImplementationModifiersForCorpRoot(
    state,
    "steal_cost",
  ).filter((match) => match.sourceCardInstanceId === sourceCardInstanceId);
  const snapshots = sourceImplementation
    .filter(
      (match) =>
        match.modifier.persistsForCurrentAccessIfSourceTrashed &&
        match.modifier.sameServerAsSource === true,
    )
    .map((match) =>
      snapshotForModifier(
        sourceCardInstanceId,
        sourceDefinition,
        match.modifier,
      ),
    );
  if (snapshots.length === 0) return;
  const existing =
    run.accessStealCostModifierSnapshotsByServer?.[serverId] ?? [];
  const next = [...existing];
  for (const snapshot of snapshots) {
    const duplicate = next.some(
      (candidate) =>
        candidate.sourceCardInstanceId === snapshot.sourceCardInstanceId &&
        candidate.sourceDefinitionId === snapshot.sourceDefinitionId,
    );
    if (!duplicate) next.push(snapshot);
  }
  run.accessStealCostModifierSnapshotsByServer = {
    ...(run.accessStealCostModifierSnapshotsByServer ?? {}),
    [serverId]: next,
  };
  if (legalAction) {
    legalAction.payload = {
      ...(legalAction.payload ?? {}),
      stealCostPersistedForCurrentAccess: true,
      stealCostSourceDefinitionIds: next
        .map((snapshot) => snapshot.sourceDefinitionId)
        .join(","),
      stealCostSourceTitles: next
        .map((snapshot) => snapshot.sourceTitle)
        .join(","),
    };
  }
}
