import { type PlayerView } from "@netgrid/shared";

export function sanitizeCorpAdvancePlanQuote(
  quote: NonNullable<PlayerView["servers"][number]["corpAdvancePlanQuote"]>,
  serverId: PlayerView["servers"][number]["id"],
  stateVersion: number,
) {
  const integer = (n: number) => Number.isSafeInteger(n) && n >= 0;
  if (
    quote.schemaVersion !== "corp-basic-advance-plan-v2" ||
    quote.serverId !== serverId ||
    quote.stateVersion !== stateVersion ||
    !Array.isArray(quote.basicCreditCosts) ||
    quote.basicCreditCosts.length !== 12 ||
    !quote.basicCreditCosts.every(integer) ||
    !Array.isArray(quote.assumedActiveSourceCardIds) ||
    !quote.assumedActiveSourceCardIds.every(
      (id) => typeof id === "string" && id.length > 0,
    ) ||
    !Array.isArray(quote.rewards) ||
    new Set(quote.rewards.map((r) => r.sourceCardId)).size !==
      quote.rewards.length ||
    !quote.rewards.every(
      (r) =>
        typeof r.sourceCardId === "string" &&
        r.sourceCardId.length > 0 &&
        integer(r.amount) &&
        r.amount > 0 &&
        Array.isArray(r.creditsByActiveCopies) &&
        r.creditsByActiveCopies.length > 0 &&
        r.creditsByActiveCopies.length <= quote.rewards.length &&
        r.creditsByActiveCopies.every(integer) &&
        (!r.rez ||
          (typeof r.rez.actionId === "string" &&
            r.rez.actionId.length > 0 &&
            integer(r.rez.credits))),
    )
  )
    throw Error("corp_basic_advance_plan_quote_invalid");
  return {
    schemaVersion: quote.schemaVersion,
    serverId,
    stateVersion,
    basicCreditCosts: [...quote.basicCreditCosts],
    assumedActiveSourceCardIds: [...quote.assumedActiveSourceCardIds],
    rewards: quote.rewards.map((r) => ({
      sourceCardId: r.sourceCardId,
      amount: r.amount,
      creditsByActiveCopies: [...r.creditsByActiveCopies],
      ...(r.rez
        ? { rez: { actionId: r.rez.actionId, credits: r.rez.credits } }
        : {}),
    })),
  };
}

export function sanitizeRunnerScoringRemoteTrashQuote(
  quote: NonNullable<
    PlayerView["servers"][number]["runnerScoringRemoteTrashQuote"]
  >,
  server: PlayerView["servers"][number],
  stateVersion: number,
) {
  const known = new Set(
    server.root.filter((card) => card.known).map((card) => card.instanceId),
  );
  if (
    quote.serverId !== server.id ||
    quote.stateVersion !== stateVersion ||
    !quote.alternatives.some(
      (line) =>
        line.removedSourceIds.length === 0 && line.runnerCreditCost === 0,
    ) ||
    quote.alternatives.some(
      (line) =>
        !Number.isSafeInteger(line.runnerCreditCost) ||
        line.runnerCreditCost < 0 ||
        !Number.isSafeInteger(line.maxAdvancement) ||
        line.maxAdvancement < 0 ||
        new Set(line.removedSourceIds).size !== line.removedSourceIds.length ||
        line.removedSourceIds.some((id) => !known.has(id)),
    )
  )
    throw Error("runner_scoring_remote_trash_quote_invalid");
  return {
    serverId: quote.serverId,
    stateVersion: quote.stateVersion,
    alternatives: quote.alternatives.map((line) => ({
      removedSourceIds: [...line.removedSourceIds],
      runnerCreditCost: line.runnerCreditCost,
      maxAdvancement: line.maxAdvancement,
    })),
  };
}

export function sanitizeRunnerServerStealCostQuote(
  quote: NonNullable<
    PlayerView["servers"][number]["runnerAgendaStealCostQuote"]
  >,
  serverId: PlayerView["servers"][number]["id"],
  stateVersion: number,
) {
  if (
    quote.serverId !== serverId ||
    quote.stateVersion !== stateVersion ||
    quote.complete !== true ||
    !Number.isSafeInteger(quote.minimumCreditCost) ||
    quote.minimumCreditCost < 0
  )
    throw new Error("Invalid Engine public server steal-cost quote.");
  return {
    serverId,
    stateVersion,
    minimumCreditCost: quote.minimumCreditCost,
    complete: true as const,
  };
}
