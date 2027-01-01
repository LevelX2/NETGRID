import type {
  CorpTurnForecast,
  CorpTurnOption,
  CorpTurnStep,
} from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";
import { corpGeneralCredits } from "../plans/corp-credit-obligation";
import type { CorpFundingOrder } from "../plans/corp-funding-orders";
import type {
  CorpStrategySources,
  describeStrategyLine,
} from "../plans/corp-strategic-offers";
import { quoteCorpAction } from "./corp-action-quote";
import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import { protectionPopulation } from "./corp-protection-draw-copy-bound";
import type { DrawFundingReview } from "./corp-draw-funding";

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
  const operation = order.kind === "prepare_operation";
  const opening = operation ? corpGeneralCredits(before) : before.credits;
  const closing = operation ? corpGeneralCredits(after) : after.credits;
  if (
    order.balance !== closing ||
    order.gain !== closing - opening ||
    step.view.stateVersion !== input.playerView.stateVersion + 1
  )
    throw Error("corp_click:funding_receipt");
  const required =
    order.kind === "defense" && order.reservation
      ? order.reservation.requiredClicks
      : 1;
  if (step.terminal || after.clicks < required)
    return { ...goal, status: "no_time" as const };
  if (
    !operation &&
    (before.installRezOnlyCredits || after.installRezOnlyCredits)
  )
    return { ...goal, status: "restricted" as const };
  if (order.target <= opening)
    return { ...goal, status: "already_covered" as const };
  if (order.target > closing)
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

// Preserve the score owner's budget without exposing action or card IDs.
function projectBudget(
  input: AiDecisionInput,
  need: Parameters<DrawFundingReview>[2],
  agenda: string,
) {
  const installed = input.playerView.servers.some(
    (s) =>
      s.id === need.targetServerId &&
      visibleInstalledRoot(s).some(
        (c) => c.instanceId === agenda && c.type === "agenda",
      ),
  );
  const inHand = input.playerView.own.gripOrHq.some(
    (c) => c.instanceId === agenda && c.type === "agenda",
  );
  if (installed === inHand) throw Error("corp_draw:agenda_location");
  const reserve = { central: 0, action: 0, advancement: 0, afterScore: 0 };
  for (const { reserveId, credits } of need.scoreReserve.creditBreakdown) {
    if (reserveId === "defense_central_protection") reserve.central += credits;
    else if (reserveId.startsWith("score_action:")) reserve.action += credits;
    else if (reserveId === "remaining_advancement:" + agenda)
      reserve.advancement += credits;
    else if (reserveId === "post_score_floor:" + agenda)
      reserve.afterScore += credits;
    else throw Error("corp_draw:unbound_reserve");
  }
  if (
    Object.values(reserve).reduce((a, b) => a + b, 0) !==
    need.baseline.totalScoreReserveCredits
  )
    throw Error("corp_draw:reserve_sum");
  return { installed, reserve };
}

function protection(
  s: CorpStrategySources,
  entry: Entry,
  review?: DrawFundingReview,
) {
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
  const agenda = projects[0]!.agendaInstanceId;
  if (review && !agenda) throw Error("corp_draw:missing_agenda");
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
    ...(review && agenda
      ? {
          funding: review(
            input,
            entry.binding.action,
            need,
            population,
            agenda,
          ),
          selectedRez: b.totalSelectedRezCost,
          projectPoints: projects[0]!.agendaPoints,
          ...projectBudget(input, need, agenda),
        }
      : {}),
  };
}

function firstClick(
  s: CorpStrategySources,
  entry: Entry,
  step?: CorpTurnStep,
  review?: DrawFundingReview,
) {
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
    protection:
      a.type === "draw_card"
        ? protection(
            s,
            entry,
            quote.required.clicks === 1 &&
              quote.required.credits === 0 &&
              quote.payment === "quoted_current_offer" &&
              quote.boundary === "information_boundary"
              ? review
              : undefined,
          )
        : null,
  };
}

export type CorpFirstClick = ReturnType<typeof firstClick>;
export type ClickQuote = (
  s: CorpStrategySources,
  entry: Entry,
) => CorpFirstClick;

// This map lives for one decision. No second start() or share of the search
// budget. Optional hypothetical draws are isolated from the plan search.
export function comparisonForecast(
  forecast: CorpTurnForecast,
  enabled?: true,
  review?: DrawFundingReview,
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
      return firstClick(s, entry, roots.get(entry.binding.action), review);
    },
  };
}
