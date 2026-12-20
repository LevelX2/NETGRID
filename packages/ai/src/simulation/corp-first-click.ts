import type {
  CorpTurnForecast,
  CorpTurnOption,
  CorpTurnStep,
} from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import type { CorpFundingOrder } from "../plans/corp-funding-orders";
import type {
  CorpStrategySources,
  describeStrategyLine,
} from "../plans/corp-strategic-offers";
import { quoteCorpAction } from "./corp-action-quote";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import { protectionPopulation } from "./corp-protection-draw-copy-bound";

type Entry = ReturnType<typeof describeStrategyLine>;
type Projected = Extract<CorpTurnStep, { known: true }>;

// An amount in the budget is not proof of an executable next payment.
// Match one bound recipient and one native price. Never execute the follow-up.
export function creditThreshold(
  input: AiDecisionInput,
  order: CorpFundingOrder | undefined,
  step: Projected,
) {
  if (
    !order ||
    !(
      order.kind === "prepare_operation" ||
      order.kind === "defense" ||
      order.kind === "score"
    )
  )
    return null;
  const before = input.playerView.own;
  const after = step.view.own;
  const goal = { purpose: order.kind, target: order.target };
  if (
    order.balance !== after.credits ||
    order.gain !== after.credits - before.credits ||
    step.view.stateVersion !== input.playerView.stateVersion + 1
  )
    throw Error("corp_click:funding_receipt");
  const required =
    order.kind === "defense" && order.reservation
      ? order.reservation.requiredClicks
      : 1;
  if (step.terminal || after.clicks < required)
    return { ...goal, status: "no_time" as const };
  if (before.installRezOnlyCredits || after.installRezOnlyCredits)
    return { ...goal, status: "restricted" as const };
  if (order.target <= before.credits)
    return { ...goal, status: "already_covered" as const };
  if (order.target > after.credits)
    return { ...goal, status: "still_short" as const };
  // An advance is bound by the installed card. Its native action has no
  // serverId, so verify the exact fort against the visible installed root.
  const installed =
    order.kind === "score" &&
    visibleInstalledRoot(
      step.view.servers.find((s) => s.id === order.fort),
    ).some((c) => c.known && c.instanceId === order.agenda);
  const matches = ({
    type,
    source,
    server,
  }: Pick<CorpTurnOption, "type" | "source" | "server">) =>
    order.kind === "prepare_operation"
      ? type === "play_operation" && source === order.operation
      : order.kind === "defense"
        ? type === "install_card" &&
          source === order.ice &&
          server === order.fort
        : source === order.agenda &&
          ((type === "install_card" && server === order.fort) ||
            (type === "advance_card" &&
              installed &&
              (server === null || server === order.fort)));
  const prior = input.legalActions.some((a) =>
    matches({
      type: a.type,
      source: a.source,
      server:
        typeof a.payload?.serverId === "string" ? a.payload.serverId : null,
    }),
  );
  const candidates = step.continuations.filter(matches);
  const next = candidates[0];
  if (
    prior ||
    candidates.length !== 1 ||
    !next ||
    next.clicks < 1 ||
    next.clicks > after.clicks ||
    next.credits !== order.target
  )
    return { ...goal, status: "payment_unproven" as const };
  return {
    ...goal,
    status: "newly_payable" as const,
    price: next.credits,
    clicks: next.clicks,
  };
}

function protection(s: CorpStrategySources, entry: Entry) {
  if (entry.option.defense?.kind !== "score_protection_draw") return null;
  const { input } = s;
  const { own, stateVersion } = input.playerView;
  const projects = s.domain.scoreProjects.filter(
    (p) =>
      !!p.protectionNeed &&
      p.protectionNeed.needId === entry.binding.need &&
      p.serverId === entry.binding.site &&
      p.agendaInstanceId === entry.recipient?.agenda,
  );
  const need = projects[0]?.protectionNeed;
  if (
    projects.length !== 1 ||
    !need ||
    need.parentProjectId !== projects[0]!.projectId ||
    need.targetServerId !== entry.binding.site ||
    need.observedAtStateVersion !== stateVersion
  )
    throw Error("corp_click:protection_binding");
  const b = need.baseline;
  if (b.knowledge !== "known") return null;
  if (
    b.availableCorpCredits !== own.credits ||
    b.availableCorpClicks !== own.clicks ||
    b.hardClickReserve !== need.scoreReserve.hardClickReserve
  )
    throw Error("corp_click:protection_budget");
  const { population, fitting, count } = protectionPopulation(input, need);
  const remaining = own.stackOrRdCount;
  const suitable =
    population &&
    fitting.confidence === "deck_snapshot" &&
    fitting.remainingDeckCount === remaining &&
    count === fitting.remainingSuitableIceCount
      ? count!
      : null;
  const freeClicks = Math.max(
    0,
    own.clicks - entry.option.immediate.clicks - b.hardClickReserve,
  );
  return {
    scoreReserve: b.totalScoreReserveCredits,
    freeClicks,
    remaining,
    suitable,
    // Optimistic time bound only. No known combined install and rez price.
    ordinaryInstallUpperBound: freeClicks === 0 ? 0 : suitable,
  };
}

function firstClick(s: CorpStrategySources, entry: Entry, step?: CorpTurnStep) {
  const { input } = s;
  const { own, stateVersion } = input.playerView;
  const matches = input.legalActions.filter(
    (a) => a.actionId === entry.binding.action,
  );
  const a = matches[0];
  if (
    matches.length !== 1 ||
    !a ||
    a.expiresAtStateVersion !== stateVersion ||
    a.type !== entry.option.forecast.steps[0]?.use
  )
    throw Error("corp_click:action_binding");
  if (
    a.type !== "play_operation" &&
    (a.source !== "basic_action" ||
      (a.type !== "gain_credit" && a.type !== "draw_card"))
  )
    return { kind: "other" as const, version: stateVersion };
  const quote = quoteCorpAction(input, a, () => step);
  if (
    !quote ||
    quote.required.clicks !== entry.option.immediate.clicks ||
    (quote.required.credits !== null &&
      quote.required.credits !== entry.option.immediate.credits)
  )
    throw Error("corp_click:action_quote");
  const after = step?.known ? step.view.own : undefined;
  const order = s.funding.get(entry.binding.candidate);
  return {
    kind: "resource" as const,
    ...quote,
    handLimit: own.maxHandSize,
    restricted: !!(own.installRezOnlyCredits || after?.installRezOnlyCredits),
    terminal: step?.known ? step.terminal : null,
    cashOnly:
      !!after &&
      after.clicks === own.clicks - 1 &&
      after.maxHandSize === own.maxHandSize &&
      after.agendaPoints === own.agendaPoints &&
      after.stackOrRdCount === own.stackOrRdCount &&
      ((a.type === "gain_credit" &&
        quote.effects.netHandAfterKnownAction === 0) ||
        (a.type === "play_operation" &&
          order?.kind === "income" &&
          order.balance === after.credits &&
          quote.effects.netHandAfterKnownAction === -1)),
    threshold:
      a.type === "gain_credit" && step?.known
        ? creditThreshold(input, order, step)
        : null,
    protection: a.type === "draw_card" ? protection(s, entry) : null,
  };
}

export type CorpFirstClick = ReturnType<typeof firstClick>;
export type ClickQuote = (
  s: CorpStrategySources,
  entry: Entry,
) => CorpFirstClick;

// This map lives for one decision. Only the scalar quote leaves the simulator.
// No second start(), deeper projection or share of the search budget.
export function comparisonForecast(
  forecast: CorpTurnForecast,
  enabled?: true,
): {
  forecast: CorpTurnForecast;
  clickQuote?: ClickQuote;
} {
  if (!enabled) return { forecast };
  const roots = new Map<string, CorpTurnStep>();
  return {
    forecast: {
      ...forecast,
      start(id) {
        const step = forecast.start(id);
        roots.set(id, step);
        return step;
      },
    },
    clickQuote(s, entry) {
      if (s.input.playerView.stateVersion !== forecast.version)
        throw Error("corp_click:stale");
      return firstClick(s, entry, roots.get(entry.binding.action));
    },
  };
}
