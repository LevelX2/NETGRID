import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  ChoiceOption,
  CorpIceRezPaymentSource,
  CorpPrintedModeFollowupRoute,
  CorpPrintedModeSourceState,
  VisibleCard,
} from "@netgrid/shared";
import { sanitizePrintedModeFollowupQuote } from "./printed-mode-followup-facts";

type ModeQuote = NonNullable<ChoiceOption["subroutineModeQuote"]>;
type Repair = { actions: number; credits: number };
type Pool = {
  card: VisibleCard;
  available: number;
  availability: CorpIceRezPaymentSource["availability"];
  onEmpty: CorpIceRezPaymentSource["onEmpty"];
  automatic: boolean;
};
const same = (left: unknown, right: unknown) =>
  JSON.stringify(left) === JSON.stringify(right);
const effectIdentity = (subroutine: ModeQuote["subroutine"]) => [
  subroutine.id,
  subroutine.type,
  subroutine.amount,
  subroutine.traceLimit,
  subroutine.traceSuccessEffect,
];
const repairMatches = (left: Repair | undefined, right: Repair | undefined) =>
  left === undefined || right === undefined
    ? left === right
    : left.actions === right.actions && left.credits === right.credits;
const ownKnown = (card: VisibleCard) =>
  card.known === true &&
  card.owner === "corp" &&
  card.controller === "corp" &&
  card.definitionId !== undefined;

/** Relational boundary for the current Corp actor's Engine facts. It validates
 * source transitions and one finite ledger; it never chooses a mode or price. */
export function printedModeFollowupMatchesView(
  input: AiDecisionInput,
  quote: ModeQuote,
): boolean {
  const view = input.playerView,
    choice = view.pendingChoice,
    run = view.run;
  const followup = sanitizePrintedModeFollowupQuote(
    quote.outcomeQuote?.corpFollowupQuote,
  );
  if (
    !followup ||
    input.side !== "corp" ||
    view.side !== "corp" ||
    view.activeSide !== "corp" ||
    choice?.side !== "corp" ||
    choice.source !== "printed_subroutine.mode" ||
    choice.stateVersion !== view.stateVersion ||
    choice.choiceId !== quote.choiceId ||
    quote.stateVersion !== view.stateVersion ||
    !run ||
    run.phase !== "encounter_ice" ||
    quote.runId !== run.runId ||
    quote.sourceCardInstanceId !== run.encounteredIce?.instanceId ||
    choice.sourceCardInstanceId !== quote.sourceCardInstanceId ||
    choice.sourceCardDefinitionId !== quote.sourceDefinitionId ||
    !choice.options.some(
      (option) => option.id === quote.optionId && option.selectable !== false,
    ) ||
    followup.stateVersion !== quote.stateVersion ||
    followup.choiceId !== quote.choiceId ||
    followup.optionId !== quote.optionId ||
    followup.runId !== quote.runId ||
    followup.sourceCardInstanceId !== quote.sourceCardInstanceId ||
    followup.sourceDefinitionId !== quote.sourceDefinitionId ||
    followup.serverId !== run.attackedServerId
  )
    return false;
  const servers = view.servers.filter((server) =>
    server.ice.some((ice) => ice.instanceId === quote.sourceCardInstanceId),
  );
  if (servers.length !== 1) return false;
  const server = servers[0]!,
    current = server.ice.find(
      (ice) => ice.instanceId === quote.sourceCardInstanceId,
    )!;
  if (
    server.id !== followup.serverId ||
    !ownKnown(current) ||
    current.type !== "ice" ||
    current.definitionId !== quote.sourceDefinitionId ||
    current.rezzed !== true ||
    current.maintenance === true
  )
    return false;
  const order = server.ice
    .slice(0, server.ice.indexOf(current))
    .map((ice) => ice.instanceId)
    .reverse();
  if (!same(order, followup.iceOrder)) return false;
  const printed = current.effectiveRunQuote?.subroutines[quote.subroutineIndex];
  const selected =
    printed?.type === "choose_mode"
      ? printed.modes?.find((mode) => mode.id === quote.optionId)
      : undefined;
  if (
    !selected ||
    !same(selected.costs, quote.costs) ||
    !same(
      effectIdentity(selected.subroutine),
      effectIdentity(quote.subroutine),
    ) ||
    quote.outcomeQuote?.sourceMaintenance !== (quote.costs.length === 1)
  )
    return false;
  const ids = [current.instanceId, ...order];
  const originals = new Map(
    server.ice
      .filter((ice) => ids.includes(ice.instanceId))
      .map((ice) => [ice.instanceId, ice]),
  );
  if (
    originals.size !== ids.length ||
    [...originals.values()].some((ice) => !ownKnown(ice) || ice.type !== "ice")
  )
    return false;
  // An explicit unknown retains its binding; its absent routes are not a zero.
  if (followup.status === "unknown") return true;
  const pools = currentRezPools(input);
  if (!pools) return false;
  const frontier = quote.outcomeQuote?.trace?.publicResponseFrontier;
  const responseKeys = new Set<string>();
  if (quote.subroutine.type === "initiate_trace") {
    if (!frontier?.complete) return false;
    for (const bid of frontier.bids)
      for (const response of bid.responses)
        responseKeys.add(JSON.stringify([bid.bid, response.responseId]));
  }
  const coveredResponses = new Set<string>();
  for (const route of followup.routes) {
    const key = JSON.stringify([
      route.condition.corpBid,
      route.condition.traceResponseId,
    ]);
    if (quote.subroutine.type === "initiate_trace") {
      if (!responseKeys.has(key)) return false;
      coveredResponses.add(key);
    } else if (
      route.condition.corpBid !== undefined ||
      route.condition.traceResponseId !== undefined
    )
      return false;
    if (!routeMatchesOriginals(route, quote, ids, originals, pools))
      return false;
  }
  return coveredResponses.size === responseKeys.size;
}

function exactSources(
  sources: CorpPrintedModeSourceState[],
  ids: string[],
): boolean {
  return (
    sources.length === ids.length &&
    sources.every((source) => ids.includes(source.instanceId)) &&
    new Set(sources.map((source) => source.instanceId)).size === ids.length
  );
}

function routeMatchesOriginals(
  route: CorpPrintedModeFollowupRoute,
  quote: ModeQuote,
  ids: string[],
  originals: Map<string, VisibleCard>,
  pools: Map<string, Pool>,
): boolean {
  if (
    !exactSources(route.sourcesBefore, ids) ||
    !exactSources(route.sourcesAfter, ids)
  )
    return false;
  const expected = new Map<
    string,
    { rezzed: boolean; maintenance: boolean; repair?: Repair }
  >();
  for (const before of route.sourcesBefore) {
    const original = originals.get(before.instanceId)!;
    if (
      before.definitionId !== original.definitionId ||
      before.rezzed !== (original.rezzed === true) ||
      before.maintenance !== (original.maintenance === true) ||
      (before.maintenance
        ? before.repairCost === undefined
        : before.repairCost !== undefined)
    )
      return false;
    expected.set(before.instanceId, {
      rezzed: before.rezzed,
      maintenance: before.maintenance,
      ...(before.repairCost ? { repair: before.repairCost } : {}),
    });
  }
  const current = expected.get(quote.sourceCardInstanceId)!;
  if (quote.costs.length) {
    if (!quote.outcomeQuote?.repairCost) return false;
    current.maintenance = true;
    current.repair = quote.outcomeQuote.repairCost;
  }
  const order = ids.slice(1);
  const paid = new Map<string, number>();
  let prior = -1;
  for (const encounter of route.encounters) {
    const index = order.indexOf(encounter.instanceId),
      original = originals.get(encounter.instanceId);
    if (
      index <= prior ||
      !original ||
      encounter.definitionId !== original.definitionId ||
      original.maintenance === true ||
      encounter.instanceId === quote.sourceCardInstanceId
    )
      return false;
    prior = index;
    const after = expected.get(encounter.instanceId)!;
    if (
      original.rezzed === true
        ? encounter.rez !== "already_rezzed" ||
          encounter.rezPayment !== undefined
        : encounter.rez !== "conditional_rez" ||
          encounter.rezPayment === undefined
    )
      return false;
    after.rezzed = true;
    const modal = encounter.effectiveRunQuote.subroutines.some(
      (subroutine) => subroutine.type === "choose_mode",
    );
    if (modal !== (encounter.mode !== undefined)) return false;
    if (encounter.mode?.sourceMaintenance) {
      if (!encounter.mode.repairCost) return false;
      after.maintenance = true;
      after.repair = encounter.mode.repairCost;
    }
    for (const payment of encounter.rezPayment?.restrictedPayments ?? []) {
      const pool = pools.get(payment.sourceCardInstanceId);
      const total =
        (paid.get(payment.sourceCardInstanceId) ?? 0) + payment.amount;
      if (!pool || !Number.isSafeInteger(total) || total > pool.available)
        return false;
      paid.set(payment.sourceCardInstanceId, total);
    }
  }
  for (const after of route.sourcesAfter) {
    const original = originals.get(after.instanceId)!,
      target = expected.get(after.instanceId)!;
    if (
      after.definitionId !== original.definitionId ||
      after.rezzed !== target.rezzed ||
      after.maintenance !== target.maintenance ||
      !repairMatches(after.repairCost, target.repair)
    )
      return false;
  }
  const maintained = route.sourcesAfter.filter((source) => source.maintenance);
  if (
    maintained.length !== route.maintenanceSources.length ||
    route.maintenanceSources.some((source) => {
      const after = maintained.find(
        (candidate) => candidate.instanceId === source.instanceId,
      );
      return !after || !repairMatches(source.repairCost, after.repairCost);
    })
  )
    return false;
  if (
    paid.size !== route.reserveClaims.length ||
    route.reserveClaims.some(
      (claim) => paid.get(claim.sourceCardInstanceId) !== claim.amount,
    )
  )
    return false;
  const remaining = [...pools].filter(
    ([id, pool]) => pool.available > (paid.get(id) ?? 0),
  );
  if (remaining.length !== route.remainingRestrictedSources.length)
    return false;
  return route.remainingRestrictedSources.every((source) => {
    const pool = pools.get(source.sourceCardInstanceId);
    return (
      !!pool &&
      source.sourceDefinitionId === pool.card.definitionId &&
      source.availability === pool.availability &&
      source.onEmpty === pool.onEmpty &&
      source.available ===
        pool.available - (paid.get(source.sourceCardInstanceId) ?? 0) &&
      source.available > 0 &&
      (pool.automatic
        ? source.automaticAmount === source.available
        : source.automaticAmount === undefined)
    );
  });
}

function currentRezPools(
  input: AiDecisionInput,
): Map<string, Pool> | undefined {
  const result = new Map<string, Pool>();
  const scored = input.playerView.own.scoreArea;
  const root = input.playerView.servers.flatMap((server) => server.root);
  for (const card of [...scored, ...root]) {
    if (!ownKnown(card) || card.maintenance) continue;
    const profile = planningCardByDefinitionId(card.definitionId!)?.engine
      .restrictedHostedCreditSource;
    if (
      !profile ||
      !profile.usableFor.includes("rez_ice") ||
      (profile.availability !== "corp_scored" &&
        profile.availability !== "corp_rezzed_root")
    )
      continue;
    if (
      profile.availability === "corp_scored"
        ? !scored.includes(card)
        : !root.includes(card) || card.rezzed !== true
    )
      continue;
    if (
      profile.counterType !== "bit" ||
      profile.usableFor.length !== 1 ||
      profile.usableFor[0] !== "rez_ice"
    )
      return undefined;
    const amount = card.counters?.bit;
    if (amount === undefined || amount === 0) continue;
    if (
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      result.has(card.instanceId)
    )
      return undefined;
    result.set(card.instanceId, {
      card,
      available: amount,
      availability: profile.availability,
      onEmpty: profile.onEmpty,
      automatic:
        "spendPolicy" in profile &&
        profile.spendPolicy === "automatic_scoring_order",
    });
  }
  return result;
}
