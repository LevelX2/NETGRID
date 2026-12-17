import { positionDelta, totalPosition } from "./corp-position-value";
import type { CorpStrategicInput } from "./corp-strategy-choice";
import type { CorpOfferGoal } from "../simulation/corp-offer-deck";
import { validateCorpPositionFeatures } from "../simulation/corp-position-features";

export const CORP_STRATEGY_RULE = "corp-strategy-deterministic-v2" as const;
type Context = CorpStrategicInput["context"];
type Offer = CorpStrategicInput["alternatives"][number];
const cap = (n: number, limit: number) => Math.min(limit, Math.max(0, n));

// Relative utilities, never probabilities. A missing quote cannot earn a
// timing or protection bonus. No candidate ID, reference or scalar search
// value participates in the comparison.
function deckFit(c: Context, goal: CorpOfferGoal) {
  const way = c.deck.automatic.opportunities.find((w) => w.goal === goal);
  const stock = c.tools.find((w) => w.goal === goal);
  if (!way || !stock) throw Error("corp_strategy:missing_deck_goal");
  if (way.missing.length) return 0;
  const ready =
    stock.groups.length > 0 && stock.groups.every((g) => g.inHand > 0);
  const reviewed = c.deck.external?.hypotheses.some((h) => h.goal === goal);
  return 2 + (ready ? 3 : 0) + (reviewed ? 1 : 0);
}
function pressure(c: Context, site: Offer["site"]) {
  const p = c.position;
  if (site === "hq") return p.hqPressure;
  if (site === "rd") return p.rdPressure;
  if (site === "new" || site === "remote") return p.remotePressure;
  return 0;
}

// A finite slack means that spending more than that many flexible
// clicks first loses this particular timing. Do not reserve conversion
// costs a second time when the owner already included them in protection.
function windowFor(c: Context, o: Offer) {
  const a = o.score,
    t = a?.timing,
    p = o.protection;
  if (!a || !t || !p || a.credits === null || (!a.direct && !a.afterDefense))
    return null;
  const after = a.afterDefense;
  const available = after
    ? after.credits
    : c.position.corpCredits - t.agendaCredits - p.rez;
  const now = after
    ? after.clicks - t.agendaClicks - p.requiredClicks
    : t.maximumNow;
  if (
    now < 0 ||
    available <
      Math.max(p.requiredCredits, a.credits) + (after ? t.agendaCredits : 0)
  )
    return null;
  const capacity = Math.min(now, t.maximumNow);
  const need = Math.max(0, t.advancesRequired - t.guaranteedNext);
  if (capacity < need) return null;
  return {
    slack: capacity - need,
    stop: p.funded && p.protectsScore && p.access.numerator === 0,
  };
}

function assess(c: Context, o: Offer) {
  const p = c.position,
    a = o.score,
    q = o.protection,
    f = o.funding;
  const place = pressure(c, o.site);
  const window = windowFor(c, o);
  const reserve = c.intent.reserve;
  const required = reserve.kind === "credits" ? reserve.required : 0;
  const budget = o.forecast.reserve;
  const cash = o.forecast.remainingCredits.minimum;
  const risk = q ? q.access.numerator / q.access.denominator : null;
  if (risk !== null && (!Number.isFinite(risk) || risk < 0 || risk > 1))
    throw Error("corp_strategy:access_risk");
  const parts = {
    progress: 0,
    timing: 0,
    defense: 0,
    exposure: 0,
    funding: 0,
    resources: 0,
    deck: 0,
    opportunity: 0,
  };
  let slack: number | null = null;
  const follows = o.forecast.steps.slice(1);
  const scoreRoute = o.forecast.steps.some((s) => s.use === "score_agenda");
  // Weigh guaranteed income only once, whether the beneficiary is HQ,
  // a particular agenda, or an untied reserve.
  if (f) {
    const closed = f.remaining === 0;
    const earmarked =
      f.kind === "defense" ||
      f.kind === "score" ||
      f.kind === "prepare_operation";
    const gain = cap(f.gain, 6);
    parts.funding =
      5 * gain +
      (earmarked
        ? closed
          ? 22
          : Math.max(1, 10 - cap(f.remaining ?? 0, 9))
        : 0);
    if (p.corpCredits < required) parts.funding += Math.min(12, 4 * gain);
    const use = o.creditUse;
    if (use) {
      // The old closed-target bonus is only warranted while the window
      // remains reachable. A follow-up already counted is not rewarded twice.
      if (earmarked && closed && !use.onTime) parts.funding -= 22;
      if (use.closes && use.enables) parts.funding += 9;
      else if (use.closes && !earmarked) parts.funding += 12;
      if (use.surplus) parts.funding -= 14;
      else if (!earmarked && use.reserveGain > 0)
        parts.funding += 2 * cap(use.reserveGain, 3);
    }
    if (
      closed &&
      (!use || use.onTime) &&
      earmarked &&
      budget &&
      p.clicks === o.immediate.clicks + budget.requiredClicks
    )
      slack = 0;
  }
  switch (o.role) {
    case "score": {
      if (!a) throw Error("corp_strategy:missing_score");
      const urgent = a.points + p.corpPoints >= c.pointsToWin;
      const advancing = o.provider === "score" && a.phase === "advance_agenda";
      const direct = a.direct;
      const setup = o.provider === "defense" && o.investment === "install_card";
      const exposed = direct && a.response?.scope !== "before_response";
      parts.progress = scoreRoute
        ? 95
        : advancing
          ? 49
          : direct
            ? 33
            : setup
              ? 24
              : 16;
      parts.progress +=
        cap(a.points, 5) * (advancing || direct ? 3 : 1) + (urgent ? 8 : 0);
      if (
        advancing &&
        a.advances !== null &&
        a.credits !== null &&
        a.credits <= p.corpCredits
      ) {
        parts.timing += Math.max(0, 12 - 3 * a.advances);
      }
      if (a.pressure) parts.timing += 8;
      if (window?.stop) {
        parts.defense = 14;
        const h = a.response;
        if (
          h?.scope === "single_attempt_at_most" ||
          h?.scope === "before_response"
        ) {
          parts.timing += window.slack === 0 ? 19 : 9;
          slack = window.slack;
        } else if (h?.scope === "repeat_open") {
          // A stopped first attempt does not establish safety for another run.
          parts.exposure -=
            5 +
            Math.round(7 * place) +
            (h.publicPreparations || h.unseenInstallPossible ? 4 : 0);
        }
      } else if (exposed) {
        const riskCost = a.runnerMatchPoint ? 75 : 38;
        parts.exposure -= risk === null ? 20 : Math.round(riskCost * risk);
        if (!q?.funded || !q.protectsScore) parts.exposure -= 10;
        parts.exposure -= Math.round(place * 10);
      } else if (setup && q?.funded && q.protectsScore) {
        parts.defense += 10;
      }
      if (o.investment === "draw_card") parts.progress += p.hqIce === 0 ? 6 : 0;
      if (!f && a.fundingGap !== null && a.fundingGap > 0)
        parts.funding -= cap(a.fundingGap * 3, 15);
      const accelerated =
        c.intent.active === "corp.fast_advance" ||
        c.deck.automatic.primary.some((id) => id === "corp.fast_advance");
      parts.deck = deckFit(
        c,
        accelerated && advancing ? "accelerated_score" : "protected_score",
      );
      if (
        c.deck.reviewed?.preferFourAdvanceWindow &&
        a.timing?.advancesRequired === 4 &&
        window
      )
        parts.deck += 3;
      break;
    }
    case "defense": {
      const d = o.defense;
      const central = o.site === "rd" || o.site === "hq";
      const obtaining =
        o.investment === "draw_card" || d?.phase === "draw_for_ice";
      parts.progress = f ? 12 : obtaining ? 21 : 30;
      parts.defense =
        Math.round(24 * place) +
        (d?.pressure === "terminal"
          ? 40
          : d?.pressure === "acute"
            ? 20
            : d?.pressure === "material"
              ? 9
              : 0);
      if (o.site === "hq") parts.defense += Math.min(12, 4 * p.hqAgendas);
      if (!f && q?.funded && risk !== null)
        parts.defense += Math.round(14 * (1 - risk));
      if (obtaining && p.hqIce === 0) parts.progress += 5;
      parts.deck = deckFit(
        c,
        central ? "central_protection" : "protected_score",
      );
      break;
    }
    case "remote":
      parts.progress = o.remote?.available ? 27 : 13;
      if (p.hqAgendas > 0) parts.progress += 8;
      if (o.remote?.recoveryTurns != null)
        parts.timing -= cap(o.remote.recoveryTurns, 5);
      parts.defense = q?.funded ? 10 : 0;
      parts.deck =
        deckFit(c, "protected_score") +
        (c.deck.reviewed?.reuseFinancedFort && o.site === "remote" ? 3 : 0);
      break;
    case "economy":
      parts.progress =
        f?.kind === "remaining_capacity"
          ? 1
          : f?.kind === "liquidity"
            ? 8
            : f
              ? 17
              : 20;
      if (p.corpCredits < required) parts.progress += 7;
      parts.deck = deckFit(c, "fund_setup");
      break;
    case "hand":
      parts.progress = o.hand && o.hand.size > o.hand.limit ? 25 : 16;
      if (o.investment === "draw_card") {
        parts.deck = deckFit(c, "find_material");
        if (o.hand && o.hand.size >= o.hand.limit) parts.resources -= 10;
      } else if (o.investment === "install_card") {
        parts.defense = Math.round(12 * place);
      }
      break;
    case "purge":
      parts.progress = 18 + cap(o.virus?.counters ?? 0, 5) * 4;
      if (o.virus?.drawRescue) parts.timing = 30;
      break;
    case "ambush":
      parts.progress = o.ambush?.compromised ? 5 : 21;
      parts.timing = Math.round(10 * place);
      break;
    case "punish":
      parts.progress = o.punish?.terminal ? 70 : 21;
      if (o.punish?.guarantee === "visible_state_forced") parts.progress += 9;
      if (o.punish?.route)
        parts.resources -= cap(
          o.punish.route.credits + o.punish.route.response,
          12,
        );
      break;
    case "completion":
    case "execution":
      throw Error("corp_strategy:bound_task");
    default:
      throw Error("corp_strategy:unhandled_task");
  }
  if (
    follows.some(
      (s) =>
        s.role === o.role && s.use !== "gain_credit" && s.use !== "end_turn",
    )
  )
    parts.progress += 4;
  if (o.installation && !q?.funded) {
    // A staged layer still requires its own activation. Do not book a
    // second charge for a funded path that already covers that ICE.
    parts.resources -= 3 * cap(o.installation.shortfall, 6);
    if (o.installation.shortfall && p.clicks === o.immediate.clicks)
      parts.timing -= 12;
  }
  // Evaluate only the additional shortfall. Spending an already protected
  // budget for its actual purpose is not itself a loss of liquidity.
  if (!scoreRoute && !a?.direct && o.role !== "score") {
    parts.resources -= 3 * cap(Math.min(required, p.corpCredits) - cash, 5);
  }
  parts.resources -=
    o.immediate.agendaPoints * 20 + 2 * cap(o.immediate.clicks - 1, 4);
  return { parts, slack };
}

// Narrow marginal value. A prepared pair earns no credit, damage, stop or
// advancement quote. Only a choice already on the table can gain priority.
function abilityValue(c: Context, o: Offer) {
  const a = o.abilities;
  if (!a) return 0;
  const saving = o.forecast.reserve?.requiredCredits ?? 0;
  const backed = o.forecast.remainingCredits.minimum >= saving;
  const threatened =
    o.runnerWindow?.known && o.runnerWindow.profile.defenseFirst.terminal;
  const creditNeed =
    c.intent.reserve.kind === "credits" && !c.intent.reserve.satisfied;
  const scoreThreat = o.score?.runnerMatchPoint && !o.protection?.protectsScore;
  const use = a.live.length
    ? 6
    : a.prepared.some((k) => k !== "ice_sale")
      ? 3
      : 0;
  const partner =
    backed && !threatened && !scoreThreat
      ? use + (use && a.reviewed ? 2 : 0)
      : 0;
  const cash = a.clickPayout && creditNeed ? 3 : 0;
  const delay = a.laterPayout && creditNeed ? -4 : 0;
  const sacrifice =
    (a.sharedCounter && !creditNeed ? -8 : 0) +
    (a.expiresIncome && !creditNeed ? -3 : 0);
  const score =
    a.scoreIncome && backed && o.role === "score" && !scoreThreat && !threatened
      ? 2
      : 0;
  const tempo = a.surplusClicks && o.forecast.steps.length > 1 ? 3 : 0;
  const sale = o.liquidation;
  // The sale amount is conditional. No increase to cash or score budget.
  const preparation = sale
    ? o.outlook?.receipts
      ? o.outlook.steps.some((s) => s.activation === "ice_sale") &&
        o.outlook.receipts.funded &&
        (o.outlook.income?.kind === "payment" ||
          o.outlook.income?.kind === "defense" ||
          o.outlook.income?.kind === "reserve")
        ? 0
        : -32
      : (sale.currentProtection === "preserved" &&
        backed &&
        !threatened &&
        o.creditUse?.closes &&
        sale.protectedSales > 0
          ? sale.recoveryInHand
            ? 16
            : 12
          : -32) -
        3 * sale.remainingRez -
        2 * sale.saleClicks
    : 0;
  return partner + cash + delay + sacrifice + score + tempo + preparation;
}

export function explainCorpStrategy(input: CorpStrategicInput) {
  const { context, alternatives } = input;
  if (
    input.schema !== "corp-strategy-options-v2" ||
    alternatives.length < 2 ||
    !Number.isSafeInteger(context.pointsToWin) ||
    context.pointsToWin <= 0
  )
    throw Error("corp_strategy:invalid_input");
  validateCorpPositionFeatures(context.position);
  if (alternatives.some((o) => o.outlook)) {
    if (!input.portfolio || alternatives.some((o) => !o.outlook))
      throw Error("corp_position:incomplete_comparison");
    // Open information boundaries have no commensurate leaf. In that case
    // abstain across this comparison, never give a free pass to an unknown.
    const comparable = alternatives.every(
      ({ outlook: o }) =>
        o!.stop === "game_over" ||
        (o!.stop === "turn_complete" && o!.after.attack),
    );
    return alternatives.map((o) => {
      const { before, after } = o.outlook!;
      const components = positionDelta(
        context,
        before,
        comparable ? after : before,
        comparable ? o.outlook!.income : undefined,
        o.outlook!.earlyDefense,
        o.outlook!.goalPressure,
      );
      if (comparable)
        components.abilities = Math.round(abilityValue(context, o) / 3);
      return { value: totalPosition(components), components };
    });
  }
  const rows = alternatives.map((o) => assess(context, o));
  return rows.map(({ parts, slack }, index) => {
    const o = alternatives[index]!;
    // One missed deadline, not a sum over several descriptions of it.
    // The projected line can already include the relevant follow-up.
    const displaces = rows.some(
      (other, i) =>
        i !== index &&
        other.slack !== null &&
        other.slack < o.immediate.clicks &&
        slack === null &&
        !o.forecast.steps
          .slice(1)
          .some((s) => s.role === alternatives[i]!.role),
    );
    const components = {
      ...parts,
      opportunity: displaces ? -12 : 0,
      abilities: abilityValue(context, o),
    };
    const value = Object.values(components).reduce((a, b) => a + b, 0);
    if (!Number.isFinite(value)) throw Error("corp_strategy:invalid_utility");
    return { value, components };
  });
}

export function evaluateDeterministicCorpStrategy(input: CorpStrategicInput) {
  return explainCorpStrategy(input).map((x) => x.value);
}
