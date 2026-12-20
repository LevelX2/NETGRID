import type { CorpStrategicInput } from "../plans/corp-strategy-choice";
import { linearResources } from "./corp-linear-comparison";
import { protectionDrawValue } from "./corp-draw-value";

type Offer = CorpStrategicInput["alternatives"][number];
type Resource = Extract<NonNullable<Offer["firstClick"]>, { kind: "resource" }>;

function boundary(o: Offer, q: Resource) {
  if (q.sourceKind === "other_operation_source") return "other_source";
  if (q.payment !== "quoted_current_offer") return "open_payment";
  if (q.required.clicks !== 1 || o.immediate.agendaPoints) return "other_cost";
  if (q.restricted) return "restricted_credits";
  if (q.terminal) return "terminal";
  if (q.boundary !== "first_action_projected") return q.boundary;
  if (!q.cashOnly) return "other_effect";
  return null;
}

function change(q: Resource, target: number, cash: number, hand: number) {
  const b = q.available;
  if (
    ![cash, hand, b.credits, b.clicks, b.hand, q.handLimit].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    b.clicks < 1
  )
    throw Error("corp_click:invalid_balance");
  const before = linearResources(
    b.credits - target,
    b.clicks,
    Math.max(0, b.hand - q.handLimit),
  );
  const after = linearResources(
    cash - target,
    b.clicks - 1,
    Math.max(0, hand - q.handLimit),
  );
  const liquidity = after.liquidity - before.liquidity;
  const clicks = after.clicks - before.clicks;
  const overload = after.overload - before.overload;
  return { liquidity, clicks, overload, total: liquidity + clicks + overload };
}

// No turn-end values, choices, hidden cards or actual play enter this comparison.
// All rows retain their slot. Different funding goals are independent sensitivity
// checks on the same wallet, never additive claims on the same credit.
export function compareCorpFirstClick(input: CorpStrategicInput) {
  const offers = input.alternatives;
  const position = input.context.position;
  const origin = offers[0]?.outlook?.before;
  const version = offers[0]?.firstClick?.version;
  if (!input.portfolio || !origin || version === undefined || offers.length < 2)
    throw Error("corp_click:missing_comparison");
  const measured =
    origin.window === "measured" &&
    !!origin.attack &&
    origin.cash === origin.free + origin.attack.rez;
  const goals = [
    {
      reason: measured ? "waiting_rez" : "cash_only",
      target: measured ? origin.attack!.rez : 0,
    },
  ];
  const reserve = input.context.intent.reserve;
  if (reserve.kind === "credits")
    goals.push({ reason: "intent", target: reserve.required });
  let limit: number | undefined;
  const rows = offers.map((offer, index) => {
    const q = offer.firstClick;
    const before = offer.outlook?.before;
    const command = offer.forecast.steps[0]!.use;
    if (
      !q ||
      q.version !== version ||
      !before ||
      before.cash !== origin.cash ||
      before.clicks !== origin.clicks ||
      before.free !== origin.free ||
      before.attack?.rez !== origin.attack?.rez ||
      before.window !== origin.window ||
      before.overload !== origin.overload
    )
      throw Error("corp_click:mixed_origins");
    if (q.kind === "other")
      return {
        index,
        command,
        reason: "other_action",
        quote: null,
        afterPrice: null,
      };
    limit ??= q.handLimit;
    if (
      q.type !== command ||
      q.available.credits !== position.corpCredits ||
      q.available.clicks !== position.clicks ||
      q.available.clicks !== before.clicks ||
      q.available.hand !== position.hqCards ||
      q.handLimit !== limit ||
      Math.max(0, position.hqCards - limit) !== before.overload ||
      (!q.restricted && before.cash !== q.available.credits) ||
      q.required.clicks !== offer.immediate.clicks ||
      (q.required.credits !== null &&
        q.required.credits !== offer.immediate.credits)
    )
      throw Error("corp_click:inconsistent_quote");
    if (q.protection)
      goals.push({
        reason: "score_reserve",
        target: q.protection.scoreReserve,
      });
    if (q.threshold)
      goals.push({ reason: q.threshold.purpose, target: q.threshold.target });
    const reason = boundary(offer, q);
    const price = q.required.credits;
    const afterPrice =
      price !== null &&
      q.payment === "quoted_current_offer" &&
      q.sourceKind !== "other_operation_source" &&
      !q.restricted &&
      q.required.clicks === 1 &&
      !offer.immediate.agendaPoints
        ? { cash: q.available.credits - price, clicks: q.available.clicks - 1 }
        : null;
    return { index, command, reason, quote: q, afterPrice };
  });
  const credits = rows.filter((r) => r.command === "gain_credit" && !r.reason);
  const credit = credits.length === 1 ? credits[0]!.quote : null;
  const creditCash =
    credit && credit.effects.netCreditsAfterKnownAction !== null
      ? credit.available.credits + credit.effects.netCreditsAfterKnownAction
      : null;
  const scenarios = goals.map(({ reason, target }) => {
    if (!Number.isSafeInteger(target) || target < 0)
      throw Error("corp_click:invalid_target");
    const reference =
      credit && creditCash !== null
        ? change(credit, target, creditCash, credit.available.hand)
        : null;
    const scores = rows.map((r) => {
      const q = r.quote;
      if (!q || !r.afterPrice) return { index: r.index, delta: null };
      const e = q.effects;
      if (!r.reason) {
        if (
          e.netCreditsAfterKnownAction === null ||
          e.netHandAfterKnownAction === null ||
          e.netClicksAfterKnownAction !== -1
        )
          throw Error("corp_click:missing_receipt");
        return {
          index: r.index,
          delta: change(
            q,
            target,
            q.available.credits + e.netCreditsAfterKnownAction,
            q.available.hand + e.netHandAfterKnownAction,
          ),
        };
      }
      if (r.reason !== "information_boundary")
        return { index: r.index, delta: null };
      // A conditional hand-size calculation, not a net receipt. A played
      // operation leaves HQ before the gross draw enters it.
      const gross = e.offeredGrossDraw;
      const handIfOrdinary =
        gross === null
          ? null
          : q.available.hand +
            gross -
            (e.handSourceConsumedByOrdinaryPlay ?? 0);
      const drawOnly =
        q.type === "draw_card" && handIfOrdinary !== null
          ? change(q, target, r.afterPrice.cash, handIfOrdinary)
          : null;
      return {
        index: r.index,
        delta: null,
        handIfOrdinary,
        drawOnly,
        utilityToTieCredit:
          reference && drawOnly ? reference.total - drawOnly.total : null,
        receiptToMatchCreditCash:
          creditCash === null ? null : creditCash - r.afterPrice.cash,
      };
    });
    const totals = scores.flatMap((s) => (s.delta ? [s.delta.total] : []));
    const leaders =
      totals.length === rows.length
        ? totals.flatMap((v, i) => (v === Math.max(...totals) ? [i] : []))
        : [];
    return { reason, target, scores, leaders };
  });
  const top = scenarios[0]!.leaders[0];
  const protection = rows.flatMap((r) => {
    if (r.reason !== "information_boundary" || !r.quote?.protection?.funding)
      return [];
    const result = protectionDrawValue(
      r.quote,
      credit,
      input.context.pointsToWin - position.runnerPoints,
    );
    return result ? [{ index: r.index, ...result }] : [];
  });
  // Explicit simulator trial only. Compare the optional defense with the
  // incremental value of cash, both relative to the ordinary draw. Another
  // purpose, missing prices or a direction sensitive to the reserve abstains.
  const pair =
    protection.length === 1 &&
    rows.length === 2 &&
    credit &&
    !credit.threshold &&
    credit.required.credits === 0 &&
    credit.effects.offeredGrossCredit === 1 &&
    credit.effects.netCreditsAfterKnownAction === 1
      ? protection[0]
      : undefined;
  if (
    pair?.status === "sampled" &&
    pair.margin !== null &&
    pair.hurdle !== null &&
    pair.optionValue !== null &&
    pair.immediateValue !== null &&
    measured
  ) {
    const { index, margin, optionValue, immediateValue, hurdle } = pair;
    const sameWindow = Math.sign(immediateValue - hurdle) === Math.sign(margin);
    const agrees =
      sameWindow &&
      margin !== 0 &&
      scenarios.every((s) => {
        const cost = s.scores[index]!.utilityToTieCredit;
        return (
          cost != null &&
          Math.sign(optionValue - cost) === Math.sign(margin) &&
          Math.sign(immediateValue - cost) === Math.sign(margin)
        );
      });
    return {
      version,
      rows,
      scenarios,
      protection,
      basis: "conditional_protection" as const,
      abstain: agrees
        ? null
        : !sameWindow
          ? "agenda_window"
          : margin === 0
            ? "tie"
            : "different_goals",
      values: agrees
        ? rows.map((r) => (r.index === index ? immediateValue : hurdle))
        : null,
    };
  }
  const abstain = rows.some((r) => r.reason)
    ? "incomplete"
    : !measured
      ? "open_reserve"
      : !credit || !rows.some((r) => r.command === "play_operation")
        ? "no_credit_pair"
        : scenarios.some((s) => s.leaders.length !== 1)
          ? "tie"
          : scenarios.some((s) => s.leaders[0] !== top)
            ? "different_goals"
            : null;
  return {
    version,
    rows,
    scenarios,
    ...(protection.length ? { protection } : {}),
    abstain,
    values: abstain ? null : scenarios[0]!.scores.map((s) => s.delta!.total),
  };
}
