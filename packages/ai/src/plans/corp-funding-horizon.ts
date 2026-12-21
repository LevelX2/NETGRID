import type { AiDecisionInput } from "@netgrid/shared";
import { knownNonCreditGainActionSemantics } from "../actions/action-effect-classification";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import { corpExactCurrentBasicLiquidCreditAction } from "../corp/economy/economy-domain-signals";
import type { CorpFundingOrder } from "./corp-funding-orders";
import type { CorpProjectFacts } from "./corp-project-progress";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";
import { readScoreInstallTiming } from "./corp-score-install-timing";

// Cost of spending a click on the visible hand exchange instead of income.
// The resulting HQ and hence even the continued presence of the agenda are
// unknown. Do not combine this counterfactual price with a score promise.
export function readCorpExchangeCost(input: AiDecisionInput) {
  const quotes = input.legalActions.filter(
    (a) =>
      a.side === "corp" &&
      knownNonCreditGainActionSemantics(a)?.tacticSignals.includes(
        "zone.shuffle_draw",
      ),
  );
  return quotes.map((a) => {
    if (
      a.expiresAtStateVersion !== input.playerView.stateVersion ||
      a.timingPoint !== input.playerView.timingPoint
    )
      throw Error("corp_project:exchange_binding");
    return { clicks: actionClickCost(a), credits: actionCreditCost(a) };
  });
}

// The milestone already includes its reserves. Compare both prefixes against
// that one price. A changed board still needs a fresh quote before any action.
export function scoreFundingHorizon(
  f: CorpProjectFacts,
  timing: {
    agendaClicks: number;
    advancesRequired: number;
    future: readonly [number, number];
    basic: boolean;
    exchange?: readonly { clicks: number; credits: number }[];
  },
) {
  const { agendaClicks, advancesRequired, future, basic } = timing;
  const { target, credits, clicks } = f;
  if (
    f.funding !== "score" ||
    target === null ||
    target <= credits ||
    !agendaClicks ||
    future.length !== 2 ||
    ![agendaClicks, advancesRequired, ...future].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    )
  )
    throw Error("corp_project:funding_horizon");
  const development = agendaClicks + Math.min(1, advancesRequired);
  const total = agendaClicks + advancesRequired;
  const branch = (balance: number, left: number) => {
    const gap = Math.max(0, target - balance);
    const basicRemainder = basic ? Math.max(0, gap - left) : null;
    const slotsNext = future[0] - development;
    return {
      balance,
      left,
      gap,
      afterBasicIncome: basicRemainder,
      afterExchangeAndBasicIncome: basic
        ? (timing.exchange ?? []).flatMap((q) =>
            q.clicks > left || q.credits > balance
              ? []
              : [Math.max(0, target - (balance - q.credits + left - q.clicks))],
          )
        : null,
      // Required net receipt, not a forecast of the next draw or operation.
      nextIncomeSlots: Math.max(0, slotsNext),
      neededBeforeDevelopment: slotsNext < 0 ? null : basicRemainder,
      // A capacity bound for an uninterrupted sequence, not a score proof.
      clicksShortBySecondTurn: Math.max(
        0,
        total - left - future[0] - future[1],
      ),
      spareBeforeDevelopment: left - development,
    };
  };
  return {
    target,
    development,
    total,
    future,
    basic,
    finance: branch(credits + f.gain, clicks - f.fundingClicks),
    install: branch(credits - f.installCredits, clicks - f.installClicks),
  };
}

export function readScoreFundingHorizon(
  input: AiDecisionInput,
  order: CorpFundingOrder,
  f: CorpProjectFacts,
  projects: readonly CorpScoreProjectSignal[],
) {
  if (order.kind !== "score") return null;
  const matches = projects.filter((p) => p.projectId === order.project);
  const p = matches[0];
  if (
    !p ||
    matches.length !== 1 ||
    p.agendaInstanceId !== order.agenda ||
    p.serverId !== order.fort ||
    order.target !== f.target ||
    order.remaining !== Math.max(0, order.target - order.balance)
  )
    throw Error("corp_project:funding_parent");
  if (p.phase !== "install_agenda") return null;
  const t = readScoreInstallTiming(input, p)?.timing;
  const future = input.playerView.own.corpFutureFlexibleClicks;
  if (!t || !future) return null;
  if (t.guaranteedNext !== future[0])
    throw Error("corp_project:funding_clicks");
  const basic =
    !input.playerView.own.corpCreditGainDebt &&
    input.legalActions.some(
      (a) =>
        corpExactCurrentBasicLiquidCreditAction(input, a) &&
        a.payload?.gainCreditsAmount === 1,
    );
  return scoreFundingHorizon(f, {
    agendaClicks: t.agendaClicks,
    advancesRequired: t.advancesRequired,
    future,
    basic,
    exchange: readCorpExchangeCost(input),
  });
}

// Only an expiring budget can favour a partial payment. Preserve the ordinary
// order for a different parent, foregone development or an unpriced receipt.
export function compareScoreFundingHorizon(
  h: ReturnType<typeof scoreFundingHorizon>,
  sameProject: boolean,
) {
  const { finance, install } = h;
  const hold = (reason: string) => ({ finance: 0, install: 0, reason });
  if (!sameProject) return hold("different_score_project");
  if (finance.spareBeforeDevelopment < 0) return hold("no_development_slot");
  if (finance.gap === 0)
    return { finance: 1, install: 0, reason: "funding_threshold_crossed" };
  if (
    h.basic &&
    finance.left - finance.gap + h.future[0] + h.future[1] >= h.total &&
    finance.gap === finance.spareBeforeDevelopment &&
    install.gap > install.spareBeforeDevelopment
  )
    return { finance: 1, install: 0, reason: "last_basic_funding_start" };
  return hold("no_timed_advantage");
}
