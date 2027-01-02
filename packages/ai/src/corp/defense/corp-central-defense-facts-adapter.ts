import {
  visibleBreakerEncounterQuote,
  visibleRunnerNextTurnPreparationCreditGain,
  visibleRunnerPreparationIncomePerClick,
} from "@netgrid/engine";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { hasNormalMaintenanceDiscount } from "../../actions/maintenance-discount-profile";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { decisionEventHistory } from "../../decision-event-history";
import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import { validOptionalCardDefinitionIds } from "../../card-definition-id-input";
import {
  type AiDecisionInput,
  type CardDefinitionId,
  type VisibleCard,
} from "@netgrid/shared";

import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input-types";
import {
  allocateCorpCentralDefense,
  centralDefenseAgendaLoss,
  centralDefenseAgendaLossUpperBound,
  type CorpCentralDefenseAllocation,
  type CorpCentralDefenseHqHoldCadence,
  type CorpCentralDefenseServerId,
} from "./corp-central-defense-allocation";
import {
  assessCorpScoreProtection,
  UNQUOTED_IN_RUN_INSTALL,
  visibleRunnerInRunStackInstallPotential,
  compareExactProbabilities,
  type CorpScoreProtectionAssessmentInput,
  type ExactProbability,
} from "../../runtime/corp-score-protection-assessment";
import {
  corpPlainMaintenancePrice,
  corpPublicDirectCentralRunProfiles,
  corpPublicFixedOffServerRunProfiles,
} from "../../runtime/corp-canonical-card-facts";

const FULL_ACCESS_PROBABILITY = { numerator: 1, denominator: 1 } as const;
const IMPORTANT_TRASHABLE_MECHANICS = new Set([
  "advance",
  "agenda",
  "trace",
  "tag",
  "damage",
  "economy",
  "gain_credits_on_rez",
  "install_ice",
]);

/** Engine run semantics: a resolved breach wins; otherwise the public override
 * wins, and its absence explicitly means access at the physical entry. */
export function corpCurrentRunAccessServerId(
  input: AiDecisionInput,
): string | undefined {
  const run = input.playerView.run;
  return run
    ? (run.breach?.pileServerId ?? run.breach?.serverId ?? run.accessServerOverride ?? run.attackedServerId)
    : undefined;
}

export function corpPlannedHqAccessCount(input: AiDecisionInput) {
  const quote = quotesForCurrentView(input)?.hq;
  return quote && planningAccessCount(input, "hq", quote.effectiveAccessCount);
}

/** Existing active HQ defense, even if the HQ currently contains no agenda.
 * Include all publicly quoted preparation cash and public recovery routes.
 * This is a visible conditional access assessment, not certainty about Grip. */
export function readCorpHqVisibleDrawProtection(input: AiDecisionInput) {
  const view = input.playerView;
  const rig = view.opponent.rig;
  const server = view.servers.find((s) => s.id === "hq");
  const preparation = view.runnerNextTurnCreditClicks;
  if (
    !quotesForCurrentView(input) ||
    !server ||
    !rig ||
    preparation === undefined ||
    !Number.isSafeInteger(preparation) ||
    preparation < 0 ||
    !server.ice.some((ice) => ice.rezzed) ||
    publicDirectCentralRuns(rig, "hq").length > 0 ||
    view.servers.some((s) => publicOffServerTargets(rig, s.id).includes("hq"))
  )
    return undefined;
  const assessment = assessCorpScoreProtection({
    serverIce: server.ice,
    serverRoot: visibleInstalledRoot(server),
    runnerRig: rig,
    runnerSetAside: view.specialZones?.setAside ?? [],
    runnerCredits: view.opponent.credits,
    runnerRunOnlyCredits: view.runnerNextRunBadPublicityCredits ?? 0,
    runnerCreditPoolHorizon: "next_runner_turn",
    runnerPublicPreparedBreakers: visibleRunnerHeapBreakerPreparations(input),
    runnerPreparationCreditClicks: visibleRunnerNextTurnPreparationCreditGain(
      rig,
      preparation,
      visibleRunnerPreparationIncomePerClick(rig),
    ),
    ...(view.opponent.memoryUsed !== undefined
      ? { runnerMemoryUsed: view.opponent.memoryUsed }
      : {}),
    ...(view.opponent.memoryLimit !== undefined
      ? { runnerMemoryLimit: view.opponent.memoryLimit }
      : {}),
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
  if (assessment.knowledge !== "known") return undefined;
  return assessment.runnerAccessSuccessProbability;
}

/** Conditional loss on a successful access; never a guess of the next target. */
export function readCorpCentralAgendaExposure(
  input: AiDecisionInput,
  serverId: CorpCentralDefenseServerId,
  leavingHqCardId?: string,
): { expectedPoints: number; maximumPoints: number } | undefined {
  const quote = quotesForCurrentView(input)?.[serverId];
  return quote
    ? centralAgendaExposure(
        input,
        serverId,
        planningAccessCount(input, serverId, quote.effectiveAccessCount),
        leavingHqCardId,
      )
    : undefined;
}

/** Score can transfer a known subset into R&D. Reconcile against the real
 * deck once, then change the two populations, never the order or the view. */
export function corpScoreShuffleInventory(
  input: AiDecisionInput,
  agendaId: string,
) {
  const quotes = quotesForCurrentView(input);
  const known = knownCorpRdDefinitionCounts(input);
  if (!quotes || !known) return;
  const hand = input.playerView.own.gripOrHq.filter(
    (c) => c.instanceId !== agendaId,
  );
  const count = (id: CorpCentralDefenseServerId) =>
    planningAccessCount(input, id, quotes[id].effectiveAccessCount);
  return (selected: readonly string[]) => {
    const rd = new Map(known);
    const remaining = hand.filter(
      (card) => !selected.includes(card.instanceId),
    );
    if (hand.length !== remaining.length + selected.length) return;
    for (const card of hand) {
      if (!selected.includes(card.instanceId)) continue;
      if (!card.known || !card.definitionId || card.type !== "agenda") return;
      rd.set(card.definitionId, (rd.get(card.definitionId) ?? 0) + 1);
    }
    const a = inventoryForCards(remaining);
    const b = inventoryForDefinitionCounts(rd);
    const hq = a && exposureForAccesses(a, count("hq"));
    const research = b && exposureForAccesses(b, count("rd"));
    if (hq && research) return { hq, rd: research };
  };
}

/** Order-free point inventory for a private comparison of R&D breaches.
 * Use the same access count and inventory as central prioritization. */
export function readCorpRdPointSample(input: AiDecisionInput) {
  const quote = quotesForCurrentView(input)?.rd;
  const rd = centralInventory(input)?.rd;
  if (!quote || !rd || !rd.populationCardCount) return;
  const count = planningAccessCount(input, "rd", quote.effectiveAccessCount);
  const needed =
    input.playerView.agendaPointsToWin - input.playerView.opponent.agendaPoints;
  if (
    !Number.isSafeInteger(count) ||
    count < 1 ||
    !Number.isSafeInteger(needed) ||
    needed < 1
  )
    return;
  return {
    population: rd.populationCardCount,
    accesses: Math.min(count, rd.populationCardCount),
    needed,
    agendaPointCounts: rd.agendaPointCounts,
  };
}

/** Complete own inventory, without any R&D order information. */
export function readCorpCentralAgendaPointTotal(
  input: AiDecisionInput,
  serverId: CorpCentralDefenseServerId,
): number | undefined {
  return centralInventory(input)?.[serverId].agendaPointValue;
}

export function readCorpCurrentCentralAgendaExposure(
  input: AiDecisionInput,
  serverId: CorpCentralDefenseServerId,
) {
  const view = input.playerView;
  const quote = view.corpCurrentCentralAccessQuote;
  if (
    !quote ||
    view.run?.runId === undefined ||
    quote.runId !== view.run.runId ||
    quote.stateVersion !== view.stateVersion ||
    quote.serverId !== serverId ||
    corpCurrentRunAccessServerId(input) !== serverId ||
    !Number.isSafeInteger(quote.accessCount) ||
    quote.accessCount < 0
  )
    return undefined;
  return centralAgendaExposure(input, serverId, quote.accessCount);
}

function centralAgendaExposure(
  input: AiDecisionInput,
  serverId: CorpCentralDefenseServerId,
  accessCount: number,
  leavingHqCardId?: string,
) {
  if (input.side !== "corp" || input.playerView.side !== "corp")
    return undefined;
  const cards =
    serverId === "hq"
      ? inventoryForCards(
          input.playerView.own.gripOrHq.filter(
            (c) => c.instanceId !== leavingHqCardId,
          ),
        )
      : centralInventory(input)?.rd;
  return cards && exposureForAccesses(cards, accessCount);
}

// Keep one bound, order-free inventory for each target across all entries.
// A second attack can expose another card, never a second copy of the best one.
export function readCorpCentralAccessStocks(input: AiDecisionInput) {
  const quotes = quotesForCurrentView(input);
  const inventory = centralInventory(input);
  if (!quotes || !inventory) return;
  const stock = (id: CorpCentralDefenseServerId) => ({
    ordinary: quotes[id].effectiveAccessCount,
    exposure: (count: number) => exposureForAccesses(inventory[id], count),
  });
  return { hq: stock("hq"), rd: stock("rd") };
}

function exposureForAccesses(cards: Inventory, accessCount: number) {
  if (cards.populationCardCount === 0 || accessCount === 0)
    return { expectedPoints: 0, maximumPoints: 0 };
  const maximumPoints = maximumAgendaPointValueForAccesses(cards, accessCount);
  if (maximumPoints === undefined) return undefined;
  return {
    expectedPoints:
      (Math.min(accessCount, cards.populationCardCount) *
        cards.agendaPointValue) /
      cards.populationCardCount,
    maximumPoints,
  };
}

export type CorpKnownCentralAgendaThreat = Readonly<{
  serverId: CorpCentralDefenseServerId;
  threat: "none" | "material" | "terminal";
  matchpoint: number;
  maximumAccessibleAgendaPointValue: number;
}>;

type PublicRig = NonNullable<AiDecisionInput["playerView"]["opponent"]["rig"]>;

function ready(card: PublicRig[number]) {
  return card.known && card.rezzed === true && !card.maintenance;
}

export function publicOffServerTargets(rig: PublicRig, entryServerId: string) {
  return [
    ...new Set(
      rig.filter(ready).flatMap((card) =>
        corpPublicFixedOffServerRunProfiles(card.definitionId)
          .filter((path) => path.entryServerId === entryServerId)
          .map((path) => path.accessServerId),
      ),
    ),
  ];
}

// A passive discount, a dedicated payment source or a maintenance
// trigger can change the next board. The printed price then proves too little.
function needsMaintenanceQuote(rig: PublicRig) {
  return rig.some((card) => {
    if (!ready(card) || !card.definitionId) return false;
    const engine = planningCardByDefinitionId(card.definitionId)?.engine;
    return (
      hasNormalMaintenanceDiscount(card.definitionId) ||
      engine?.restrictedHostedCreditSource?.usableFor.includes("normal_maintenance") ||
      !!engine?.normalMaintenanceReward ||
      !!engine?.lifecycle?.on_runner_normal_maintenance ||
      !!engine?.maintenanceEntryCreditReward
    );
  });
}

export function publicBreakerRepair(rig: PublicRig, source: string) {
  const card = rig.find((c) => c.instanceId === source);
  if (!card || !ready(card) || needsMaintenanceQuote(rig)) return;
  return corpPlainMaintenancePrice(card.definitionId, "icebreakerAbilities");
}

// Bind one use across both central targets to a public rig position.
export function publicDirectCentralRuns(
  rig: PublicRig,
  serverId: CorpCentralDefenseServerId,
) {
  return rig.flatMap((card, slot) => {
    if (!card.known || !card.rezzed) return [];
    return corpPublicDirectCentralRunProfiles(card.definitionId, serverId)
      .filter((run) => !card.maintenance || run.entersMaintenance)
      .map((run) => ({
        ...run,
        slot,
        inMaintenance: !!card.maintenance,
        needsQuote: !!run.repair && needsMaintenanceQuote(rig),
      }));
  });
}

export function readCorpPublicOffServerAccessThreat(
  input: AiDecisionInput,
  entryServerId: string,
):
  | Readonly<{
      threat: "none" | "material" | "terminal";
      accessServerIds: readonly string[];
    }>
  | undefined {
  if (input.side !== "corp" || !input.playerView.opponent.rig) return undefined;
  const accessServerIds = publicOffServerTargets(
    input.playerView.opponent.rig,
    entryServerId,
  );
  let threat: "none" | "material" | "terminal" = "none";
  for (const serverId of accessServerIds) {
    const fact = centralThreat(input, serverId, "redirect");
    if (fact === undefined) return undefined;
    if (fact.threat === "terminal") threat = "terminal";
    else if (fact.threat === "material" && threat === "none")
      threat = "material";
  }
  return { threat, accessServerIds };
}

/** Only group defenses when each entrance can independently reach
 * matchpoint on the same pile in one breach. */
export function readCorpTerminalEntrances(
  input: AiDecisionInput,
  primary: string,
) {
  const { servers, opponent } = input.playerView;
  const rig = opponent.rig;
  if (input.side !== "corp" || !rig) return [];
  const targets = new Set(publicOffServerTargets(rig, primary));
  if (primary === "hq" || primary === "rd") targets.add(primary);
  const terminal = [...targets].filter((id) =>
    centralThreat(input, id, id === primary ? "direct" : "redirect")
      ?.threat === "terminal",
  );
  if (terminal.length !== 1) return [];
  const target = terminal[0]!;
  // A direct activation can add accesses. A redirect gets only the
  // ordinary access count, which is already included in the direct one.
  const redirectWins = target !== primary ||
    centralThreat(input, target, "redirect")?.threat === "terminal";
  return servers.filter((server) =>
    !server.statuses?.some((s) => s.kind === "run_prohibited") &&
    (server.id === target ||
      (redirectWins && publicOffServerTargets(rig, server.id).includes(target))),
  );
}

export function readKnownCorpCentralAgendaThreat(params: {
  input: AiDecisionInput;
  serverId: CorpCentralDefenseServerId;
}): CorpKnownCentralAgendaThreat | undefined {
  return centralThreat(params.input, params.serverId, "direct");
}

function centralThreat(
  input: AiDecisionInput,
  serverId: CorpCentralDefenseServerId,
  entry: "direct" | "redirect",
): CorpKnownCentralAgendaThreat | undefined {
  if (input.side !== "corp") return undefined;
  const quotes = quotesForCurrentView(input);
  const inventory = centralInventory(input);
  const quote = quotes?.[serverId];
  const cards = inventory?.[serverId];
  const matchpoint =
    input.playerView.agendaPointsToWin - input.playerView.opponent.agendaPoints;
  if (
    !quote ||
    !cards ||
    cards.populationCardCount < 0 ||
    !Number.isSafeInteger(matchpoint) ||
    matchpoint < 1
  ) {
    return undefined;
  }
  const accessCount = entry === "direct"
    ? planningAccessCount(input, serverId, quote.effectiveAccessCount)
    : quote.effectiveAccessCount;
  const maximumAccessibleAgendaPointValue = maximumAgendaPointValueForAccesses(
    cards,
    accessCount,
  );
  if (maximumAccessibleAgendaPointValue === undefined) return undefined;
  return {
    serverId,
    threat:
      maximumAccessibleAgendaPointValue >= matchpoint
        ? "terminal"
        : maximumAccessibleAgendaPointValue > 0
          ? "material"
          : "none",
    matchpoint,
    maximumAccessibleAgendaPointValue,
  };
}

// Use the very same inventory, access and pressure facts as for allocation.
// A run-path estimate for a server outside the target set has no bearing
// on the expected loss of the server being compared.
export function readCorpCentralDefenseAgendaLoss(
  input: AiDecisionInput,
  id: CorpCentralDefenseServerId,
) {
  if (input.side !== "corp" || !validTurnKey(input.playerView)) return undefined;
  const quote = quotesForCurrentView(input)?.[id];
  const cards = centralInventory(input)?.[id];
  if (!quote || !cards) return undefined;
  const facts = factsFor(input, id, quote, cards, "scored_free_rez");
  return facts && centralDefenseAgendaLoss(facts);
}

/** A genuinely unquoted public in-run install is not missing inventory or
 * malformed access data. It establishes uncertainty, never a loss value. */
function unquotedStackInstallExposure(
  input: AiDecisionInput,
  id: CorpCentralDefenseServerId,
) {
  const view = input.playerView;
  const quote = quotesForCurrentView(input)?.[id];
  const cards = centralInventory(input)?.[id];
  const server = view.servers.find((candidate) => candidate.id === id);
  const rig = view.opponent.rig;
  const deckCount = view.opponent.deckCount;
  const matchpoint = view.agendaPointsToWin - view.opponent.agendaPoints;
  if (
    input.side !== "corp" ||
    view.side !== "corp" ||
    view.activeSide !== "corp" ||
    view.timingPoint !== "corp_action.main" ||
    view.run ||
    !validTurnKey(view) ||
    !quote ||
    !cards ||
    !server ||
    !rig ||
    !Number.isSafeInteger(deckCount) ||
    deckCount! <= 0 ||
    !Number.isSafeInteger(matchpoint) ||
    matchpoint < 1 ||
    !structuredRecentPressure(input, id) ||
    !visibleRunnerInRunStackInstallPotential(
      rig.filter((card) => !card.maintenance),
      deckCount,
    )
  )
    return undefined;
  const accessCount = planningAccessCount(
    input,
    id,
    quote.effectiveAccessCount,
  );
  const maximumPoints = maximumAgendaPointValueForAccesses(cards, accessCount);
  if (maximumPoints === undefined || maximumPoints <= 0) return undefined;
  const assessment = assessCorpScoreProtection({
    serverIce: server.ice,
    runnerRig: rig,
    runnerCredits: view.opponent.credits,
    runnerDeckCount: deckCount,
    maximumRunnerAccessSuccessProbability: FULL_ACCESS_PROBABILITY,
  });
  return (
    assessment.knowledge === "unknown" &&
    assessment.unknownReason === "unsupported_runner_access_effect" &&
    assessment.evidence.includes(UNQUOTED_IN_RUN_INSTALL)
  ) ? { cards, accessCount } : undefined;
}

export function hasBoundScoredFreeRezUnquotedStackInstallLoss(
  input: AiDecisionInput,
  id: CorpCentralDefenseServerId,
): boolean {
  return !input.playerView.pendingChoice && unquotedStackInstallExposure(input, id) !== undefined;
}

export function readScoredInstallCentralAgendaLossUpperBound(
  input: AiDecisionInput,
  id: CorpCentralDefenseServerId,
) {
  const exposure = unquotedStackInstallExposure(input, id);
  return exposure && centralDefenseAgendaLossUpperBound(exposure.cards, exposure.accessCount);
}

export function allocateCorpCentralDefenseFromAiFacts(params: {
  input: AiDecisionInput;
  hqHoldCadence?: CorpCentralDefenseHqHoldCadence;
}): CorpCentralDefenseAllocation {
  const { input, hqHoldCadence } = params;
  const view = input.playerView;
  if (input.side !== "corp" || !validTurnKey(view)) return unknown();
  const quotes = quotesForCurrentView(input);
  const inventory = centralInventory(input);
  if (!quotes || !inventory) return unknown();

  const hq = factsFor(input, "hq", quotes.hq, inventory.hq);
  const rd = factsFor(input, "rd", quotes.rd, inventory.rd);
  if (!hq || !rd) return unknown();
  return allocateCorpCentralDefense({
    observedAtStateVersion: view.stateVersion,
    turnKey: turnKeyFor(input),
    hq,
    rd,
    ...(hqHoldCadence ? { hqHoldCadence } : {}),
  });
}

function unknown(): CorpCentralDefenseAllocation {
  return { status: "unknown", reason: "incomplete_or_invalid_facts" };
}

function validTurnKey(view: AiDecisionInput["playerView"]): boolean {
  return (
    Number.isSafeInteger(view.stateVersion) &&
    view.stateVersion >= 0 &&
    Number.isSafeInteger(view.turnSerial) &&
    (view.turnSerial ?? -1) >= 0
  );
}

function turnKeyFor(input: AiDecisionInput): string {
  return `${input.side}:${input.playerView.turnSerial}`;
}

function quotesForCurrentView(
  input: AiDecisionInput,
):
  | Record<
      CorpCentralDefenseServerId,
      NonNullable<
        AiDecisionInput["playerView"]["corpCentralAccessQuotes"]
      >[number]
    >
  | undefined {
  const quotes = input.playerView.corpCentralAccessQuotes;
  if (!quotes || quotes.length !== 2) return undefined;
  const result = {} as Record<
    CorpCentralDefenseServerId,
    (typeof quotes)[number]
  >;
  for (const quote of quotes) {
    if (
      !quote.complete ||
      quote.stateVersion !== input.playerView.stateVersion ||
      (quote.serverId !== "hq" && quote.serverId !== "rd") ||
      result[quote.serverId]
    )
      return undefined;
    if (
      !Number.isSafeInteger(quote.effectiveAccessCount) ||
      quote.effectiveAccessCount < 1 ||
      quote.isMultiaccess !== quote.effectiveAccessCount > 1
    )
      return undefined;
    if (
      !Array.isArray(quote.sourceDefinitionIds) ||
      !validOptionalCardDefinitionIds(quote.sourceDefinitionIds) ||
      !sortedUnique(quote.serverBoundEffects.map((effect) => effect.id))
    )
      return undefined;
    if (
      quote.serverBoundEffects.some(
        (effect) =>
          !Number.isSafeInteger(effect.counterCount) ||
          effect.counterCount < 0 ||
          !Number.isSafeInteger(effect.additionalAccessCount) ||
          effect.additionalAccessCount < 0,
      )
    )
      return undefined;
    if (
      quote.serverBoundEffects.some(
        (effect) =>
          effect.kind !== "purgeable_runner_virus_counter_access_modifier" ||
          effect.serverId !== quote.serverId ||
          effect.id !== `corp:${effect.counterKind}` ||
          effect.counterCount < 1 ||
          !quote.sourceDefinitionIds.includes(effect.sourceDefinitionId) ||
          effect.additionalAccessCount !==
            (effect.formula === "per_counter_after_first"
              ? Math.max(0, effect.counterCount - 1)
              : effect.formula === "per_counter"
                ? effect.counterCount
                : Number.NaN),
      )
    ) {
      return undefined;
    }
    result[quote.serverId] = quote;
  }
  return result.hq && result.rd ? result : undefined;
}

function sortedUnique(values: readonly string[]): boolean {
  return values.every(
    (value, index) =>
      typeof value === "string" &&
      value.length > 0 &&
      (index === 0 || values[index - 1]! < value),
  );
}

type Inventory = {
  populationCardCount: number;
  agendaCardCount: number;
  agendaPointValue: number;
  importantTrashableCardCount: number;
  agendaPointCounts: ReadonlyMap<number, number>;
};

function centralInventory(
  input: AiDecisionInput,
): Record<CorpCentralDefenseServerId, Inventory> | undefined {
  const remaining = knownCorpRdDefinitionCounts(input);
  if (!remaining) return undefined;
  const hq = inventoryForCards(input.playerView.own.gripOrHq);
  const rd = inventoryForDefinitionCounts(remaining);
  return hq && rd ? { hq, rd } : undefined;
}

/** Reconciled own deck population without reading the order of R&D. */
export function knownCorpRdDefinitionCounts(
  input: AiDecisionInput,
): ReadonlyMap<CardDefinitionId, number> | undefined {
  if (input.side !== "corp" || input.playerView.side !== "corp")
    return undefined;
  const snapshot = (input as AiDecisionInputWithDeckCapabilities)
    .ownDeckSnapshot;
  if (!snapshot || snapshot.side !== "corp" || !Array.isArray(snapshot.cards))
    return undefined;
  const remaining = new Map<CardDefinitionId, number>();
  for (const entry of snapshot.cards) {
    if (
      !entry ||
      !entry.cardId ||
      !Number.isSafeInteger(entry.quantity) ||
      entry.quantity < 0 ||
      remaining.has(entry.cardId)
    )
      return undefined;
    if (!planningCardFactsByDefinitionId(entry.cardId)) return undefined;
    remaining.set(entry.cardId, entry.quantity);
  }
  const archivesCards = canonicalCorpArchives(input);
  if (!archivesCards) return undefined;
  const visibleNonRd = [
    ...input.playerView.own.gripOrHq,
    ...archivesCards,
    ...input.playerView.own.scoreArea,
    // Zone/controller does not identify deck ownership: the Runner may score
    // its own cards or install Corp-owned cards before scoring them.
    ...(input.playerView.opponent.scoreArea ?? []).filter(cardIsCorpOwned),
    ...(input.playerView.opponent.rig ?? []).filter(cardIsCorpOwned),
    ...(input.playerView.specialZones?.removedFromGame ?? []).filter(
      cardIsCorpOwned,
    ),
    ...(input.playerView.specialZones?.setAside ?? []).filter(cardIsCorpOwned),
    ...input.playerView.servers.flatMap((server) => [
      ...server.ice,
      ...visibleInstalledRoot(server),
    ]),
  ];
  const nonRd = uniqueVisibleInstances(visibleNonRd);
  if (!nonRd) return undefined;
  for (const card of nonRd)
    if (!subtractKnown(remaining, card)) return undefined;
  let remainingCardCount = 0;
  for (const quantity of remaining.values()) {
    if (!Number.isSafeInteger(remainingCardCount + quantity)) return undefined;
    remainingCardCount += quantity;
  }
  if (
    !Number.isSafeInteger(remainingCardCount) ||
    remainingCardCount !== input.playerView.own.stackOrRdCount
  )
    return undefined;
  return remaining;
}

function cardIsCorpOwned(card: VisibleCard): boolean {
  return card.owner === "corp";
}

function canonicalCorpArchives(
  input: AiDecisionInput,
): readonly VisibleCard[] | undefined {
  const archivesServers = input.playerView.servers.filter(
    (server) => server.id === "archives",
  );
  if (archivesServers.length !== 1) return undefined;
  const ownArchives = uniqueVisibleInstanceMap(
    input.playerView.own.heapOrArchives,
  );
  const serverArchives = uniqueVisibleInstanceMap(archivesServers[0]!.root);
  if (
    !ownArchives ||
    !serverArchives ||
    ownArchives.size !== serverArchives.size
  )
    return undefined;
  for (const [instanceId, card] of ownArchives) {
    const mirrored = serverArchives.get(instanceId);
    if (
      !mirrored ||
      card.known !== mirrored.known ||
      card.definitionId !== mirrored.definitionId
    )
      return undefined;
  }
  return [...ownArchives.values()];
}

function uniqueVisibleInstanceMap(
  cards: readonly VisibleCard[],
): ReadonlyMap<string, VisibleCard> | undefined {
  const byInstanceId = new Map<string, VisibleCard>();
  for (const card of cards) {
    if (byInstanceId.has(card.instanceId)) return undefined;
    byInstanceId.set(card.instanceId, card);
  }
  return byInstanceId;
}

function uniqueVisibleInstances(
  cards: readonly VisibleCard[],
): readonly VisibleCard[] | undefined {
  const byInstanceId = uniqueVisibleInstanceMap(cards);
  return byInstanceId ? [...byInstanceId.values()] : undefined;
}

function subtractKnown(
  remaining: Map<CardDefinitionId, number>,
  card: VisibleCard,
): boolean {
  if (!card.known || !card.definitionId) return false;
  const count = remaining.get(card.definitionId);
  if (!count) return false;
  remaining.set(card.definitionId, count - 1);
  return true;
}

function inventoryForCards(
  cards: readonly VisibleCard[],
): Inventory | undefined {
  if (cards.some((card) => !card.known || !card.definitionId)) return undefined;
  return inventoryForDefinitionIds(cards.map((card) => card.definitionId!));
}

function inventoryForDefinitionIds(
  definitionIds: readonly CardDefinitionId[],
): Inventory | undefined {
  const counts = new Map<CardDefinitionId, number>();
  for (const definitionId of definitionIds) {
    counts.set(definitionId, (counts.get(definitionId) ?? 0) + 1);
  }
  return inventoryForDefinitionCounts(counts);
}

function inventoryForDefinitionCounts(
  definitionCounts: ReadonlyMap<CardDefinitionId, number>,
): Inventory | undefined {
  let populationCardCount = 0;
  let agendaCardCount = 0;
  let agendaPointValue = 0;
  let importantTrashableCardCount = 0;
  const agendaPointCounts = new Map<number, number>();
  for (const [definitionId, quantity] of definitionCounts) {
    const definition = planningCardFactsByDefinitionId(definitionId);
    if (
      !definition ||
      !Number.isSafeInteger(quantity) ||
      quantity < 0 ||
      !Number.isSafeInteger(populationCardCount + quantity)
    )
      return undefined;
    populationCardCount += quantity;
    if (definition.type === "agenda") {
      if (
        !Number.isSafeInteger(definition.agendaPoints) ||
        (definition.agendaPoints ?? 0) < 0
      )
        return undefined;
      if (!Number.isSafeInteger(agendaCardCount + quantity)) return undefined;
      agendaCardCount += quantity;
      agendaPointValue += definition.agendaPoints! * quantity;
      if (!Number.isSafeInteger(agendaPointValue)) return undefined;
      agendaPointCounts.set(
        definition.agendaPoints!,
        (agendaPointCounts.get(definition.agendaPoints!) ?? 0) + quantity,
      );
    }
    if (
      (definition.type === "asset" || definition.type === "upgrade") &&
      definition.mechanics.some(
        (mechanic) =>
          typeof mechanic === "string" &&
          IMPORTANT_TRASHABLE_MECHANICS.has(mechanic),
      )
    ) {
      if (!Number.isSafeInteger(importantTrashableCardCount + quantity))
        return undefined;
      importantTrashableCardCount += quantity;
    }
  }
  return {
    populationCardCount,
    agendaCardCount,
    agendaPointValue,
    importantTrashableCardCount,
    agendaPointCounts,
  };
}

/** The Engine quote is the ordinary breach. An active installed run source
 * can start a different breach with a larger base, never change a live run. */
function planningAccessCount(
  input: AiDecisionInput,
  serverId: CorpCentralDefenseServerId,
  ordinaryAccessCount: number,
): number {
  const view = input.playerView;
  const clicks = view.runnerNextTurnBasicClicks;
  if (
    view.activeSide !== "corp" ||
    view.run ||
    clicks === undefined ||
    !Number.isSafeInteger(clicks) ||
    clicks <= 0
  )
    return ordinaryAccessCount;

  let maximumBase = 1;
  for (const run of publicDirectCentralRuns(view.opponent.rig ?? [], serverId)) {
    if (!run.inMaintenance && run.clicks <= clicks)
      maximumBase = Math.max(maximumBase, run.accessCount);
  }
  return ordinaryAccessCount + (maximumBase - 1);
}
function factsFor(
  input: AiDecisionInput,
  serverId: CorpCentralDefenseServerId,
  quote: NonNullable<
    AiDecisionInput["playerView"]["corpCentralAccessQuotes"]
  >[number],
  cards: Inventory,
  purpose?: "scored_free_rez",
) {
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === serverId,
  );
  const runnerRig = input.playerView.opponent.rig;
  if (!server || !runnerRig) return undefined;
  const protectionInput = {
    serverIce: server.ice,
    runnerRig,
    runnerCredits: input.playerView.opponent.credits,
    runnerDeckCount: input.playerView.opponent.deckCount,
    maximumRunnerAccessSuccessProbability: FULL_ACCESS_PROBABILITY,
  };
  const assessment = assessCorpScoreProtection(protectionInput);
  const successfulAccessProbability =
    assessment.knowledge === "known"
      ? assessment.runnerAccessSuccessProbability
      : purpose === "scored_free_rez" &&
          assessment.unknownReason === "unsupported_runner_access_effect"
        ? sameCentralAccessProbabilityAcrossRunStartStrengths(protectionInput)
        : undefined;
  if (!successfulAccessProbability) return undefined;
  const pressure = structuredRecentPressure(input, serverId);
  if (!pressure) return undefined;
  const matchpoint =
    input.playerView.agendaPointsToWin - input.playerView.opponent.agendaPoints;
  if (!Number.isSafeInteger(matchpoint) || matchpoint < 1) return undefined;
  const accessCount = planningAccessCount(
    input,
    serverId,
    quote.effectiveAccessCount,
  );
  const maximumAccessibleAgendaPointValue = maximumAgendaPointValueForAccesses(
    cards,
    accessCount,
  );
  if (maximumAccessibleAgendaPointValue === undefined) return undefined;
  const { agendaPointCounts: _agendaPointCounts, ...publicCardFacts } = cards;
  void _agendaPointCounts;
  // Only an ordinary breach whose current access depth is quoted by Engine
  // can establish the lower bound. Extra optional direct run actions do not
  // silently increase it. The current protection estimate is ICE-only;
  // do not certify certainty across an additional unassessed root. Keep
  // Oldboy's existing allocation unchanged.
  const minimumOrdinaryPoints =
    input.profileId === "corp-maestro-v0.1-hard" &&
    visibleInstalledRoot(server).length === 0
      ? minimumAgendaPointValueForAccesses(cards, quote.effectiveAccessCount)
      : undefined;
  const accessHasMaterialValue =
    serverId === "hq"
      ? cards.agendaCardCount > 0 ||
        cards.importantTrashableCardCount > 0 ||
        server.root.length > 0 ||
        runnerRig.some((card) => {
          if (!card.known || !card.rezzed || card.definitionId === undefined)
            return false;
          const engine = planningCardByDefinitionId(card.definitionId)?.engine;
          const counterGain = engine?.virusCounter?.addOnSuccessfulRun;
          const hqCounterGain =
            counterGain !== undefined &&
            (counterGain.server === "hq" ||
              counterGain.server === "central" ||
              counterGain.server === "any") &&
            (!counterGain.requiresPassedIce || server.ice.length > 0);
          return (
            hqCounterGain ||
            engine?.uniqueDirectLongtail?.kind ===
              "successful_run_end_credit_resource"
          );
        })
      : cards.populationCardCount > 0;
  // Record every access. Only pressure with a potential payoff creates HQ urgency.
  const threat = !accessHasMaterialValue
    ? "none"
    : maximumAccessibleAgendaPointValue >= matchpoint
      ? "terminal"
      : accessCount > 1 || pressure.successful > 0
        ? "acute"
        : cards.agendaCardCount > 0
          ? "material"
          : "none";
  return {
    serverId,
    factsKnown: true,
    threat,
    installedIceCount: server.ice.length,
    access: {
      successfulAccessProbability,
      ...(minimumOrdinaryPoints !== undefined
        ? { guaranteedTerminalSample: minimumOrdinaryPoints >= matchpoint }
        : {}),
      accessibleCardCount: accessCount,
      isMultiaccess: accessCount > 1,
      recentRunOrAccessEvents: pressure.events,
      recentSuccessfulAccessRunnerTurns: pressure.successful,
      serverBoundEffectIds: quote.serverBoundEffects.map((effect) => effect.id),
    },
    cards: publicCardFacts,
  } as const;
}

/** Free-rez allocation needs only the exact access probability, not a
 * hypothetical remaining credit balance. Prove the same result for every
 * Engine-quoted strength of one public source on one active layer. */
function sameCentralAccessProbabilityAcrossRunStartStrengths(
  input: CorpScoreProtectionAssessmentInput,
): ExactProbability | undefined {
  const layers = input.serverIce.filter((ice) => ice.rezzed);
  const unresolved = input.runnerRig.filter(
    (card) => card.randomRunStrengthState?.status === "unresolved",
  );
  const [ice] = layers;
  const [source] = unresolved;
  const quote = ice?.effectiveRunQuote;
  if (
    layers.length !== 1 ||
    unresolved.length !== 1 ||
    !source?.known ||
    source.type !== "program" ||
    source.controller !== "runner" ||
    !source.rezzed ||
    source.maintenance ||
    source.strength !== undefined ||
    source.definitionId === undefined ||
    !ice?.known ||
    ice.definitionId === undefined ||
    quote?.iceInstanceId !== ice.instanceId ||
    quote.iceDefinitionId !== ice.definitionId
  ) {
    return undefined;
  }
  const roll = visibleBreakerEncounterQuote({
    breakerDefinitionId: source.definitionId,
    breakerInstanceId: source.instanceId,
    // Outside the run-start roll the Engine supplies only an unresolved base.
    breakerStrength: 0,
    randomRunStrengthState: { status: "unresolved" },
    ...(source.selectedTargetCardId
      ? { selectedTargetCardId: source.selectedTargetCardId }
      : {}),
    ...(source.selectedSubtype ? { selectedSubtype: source.selectedSubtype } : {}),
    iceInstanceId: ice.instanceId,
    iceDefinitionId: ice.definitionId,
    ...(ice.subtypes ? { iceSubtypes: ice.subtypes } : {}),
    iceGeometry: quote.iceGeometry,
    subroutines: quote.subroutines,
  })?.randomRunStrength;
  if (
    roll?.status !== "unresolved" ||
    !Number.isSafeInteger(roll.minimumStrength) ||
    !Number.isSafeInteger(roll.maximumStrength) ||
    roll.minimumStrength < 0 ||
    roll.maximumStrength < roll.minimumStrength ||
    roll.maximumStrength - roll.minimumStrength > 5
  ) {
    return undefined;
  }
  let commonProbability: ExactProbability | undefined;
  for (let strength = roll.minimumStrength; strength <= roll.maximumStrength; strength++) {
    const branch = assessCorpScoreProtection({
      ...input,
      runnerRig: input.runnerRig.map((card) =>
        card === source
          ? {
              ...card,
              strength,
              randomRunStrengthState: {
                status: "resolved",
                actualStrength: strength,
                currentStrengthAdjustment: 0,
              },
            }
          : card,
      ),
    });
    if (
      branch.knowledge !== "known" ||
      (commonProbability &&
        compareExactProbabilities(
          commonProbability,
          branch.runnerAccessSuccessProbability,
        ) !== 0)
    ) {
      return undefined;
    }
    commonProbability = branch.runnerAccessSuccessProbability;
  }
  return commonProbability;
}

/** Smallest agenda-point total in any ordinary distinct-card access packet.
 * Non-agendas contribute zero; no card identity or draw order is inferred. */
function minimumAgendaPointValueForAccesses(
  cards: Inventory,
  accessCount: number,
) {
  if (!Number.isSafeInteger(accessCount) || accessCount < 1) return undefined;
  let remaining = Math.max(
    0,
    Math.min(accessCount, cards.populationCardCount) -
      (cards.populationCardCount - cards.agendaCardCount),
  );
  let points = 0;
  for (const [value, count] of [...cards.agendaPointCounts].sort(
    ([a], [b]) => a - b,
  )) {
    const taken = Math.min(remaining, count);
    points += value * taken;
    remaining -= taken;
    if (!remaining) break;
  }
  return remaining === 0 && Number.isSafeInteger(points) ? points : undefined;
}

function maximumAgendaPointValueForAccesses(
  cards: Inventory,
  accessCount: number,
): number | undefined {
  if (!Number.isSafeInteger(accessCount) || accessCount < 1) return undefined;
  let accessesRemaining = Math.min(accessCount, cards.agendaCardCount);
  let maximumAccessibleAgendaPointValue = 0;
  for (const [points, count] of [...cards.agendaPointCounts].sort(
    ([left], [right]) => right - left,
  )) {
    const accessibleOfDefinition = Math.min(accessesRemaining, count);
    maximumAccessibleAgendaPointValue += points * accessibleOfDefinition;
    accessesRemaining -= accessibleOfDefinition;
    if (accessesRemaining === 0) break;
  }
  return Number.isSafeInteger(maximumAccessibleAgendaPointValue)
    ? maximumAccessibleAgendaPointValue
    : undefined;
}

function structuredRecentPressure(
  input: AiDecisionInput,
  serverId: CorpCentralDefenseServerId,
): { events: number; successful: number } | undefined {
  const turns = new Set<number>();
  let events = 0;
  for (const event of decisionEventHistory(input)) {
    if (
      !Number.isSafeInteger(event.stateVersionAfter) ||
      event.stateVersionAfter > input.playerView.stateVersion
    )
      return undefined;
    if (event.stateVersionAfter < input.playerView.stateVersion - 32) continue;
    const payload = event.publicPayload as Record<string, unknown>;
    if (
      payload.actor !== "runner" ||
      visibleEventServerId(input, payload) !== serverId
    ) {
      continue;
    }
    const actionType =
      typeof payload.actionType === "string" ? payload.actionType : event.type;
    if (actionType !== "access_card" && actionType !== "run_successful")
      continue;
    events += 1;
    if (actionType === "access_card") {
      const turnSerial = event.turnSerial;
      if (typeof turnSerial !== "number" || !Number.isSafeInteger(turnSerial))
        return undefined;
      turns.add(turnSerial);
    }
  }
  return { events, successful: Math.min(3, turns.size) };
}

function visibleEventServerId(
  input: AiDecisionInput,
  payload: Record<string, unknown>,
): string | undefined {
  if (typeof payload.serverId === "string") return payload.serverId;
  const targetPayload =
    typeof payload.targets === "object" && payload.targets !== null
      ? (payload.targets as Record<string, unknown>)
      : undefined;
  const visibleLabel =
    typeof payload.serverLabel === "string"
      ? payload.serverLabel
      : typeof targetPayload?.serverLabel === "string"
        ? targetPayload.serverLabel
        : undefined;
  if (!visibleLabel) return undefined;
  return input.playerView.servers.find(
    (server) => server.label === visibleLabel,
  )?.id;
}
