import { isScoreFortLayer } from "../plans/corp-strategic-offers";
import { centralCover, compareTurnEnds } from "../plans/corp-position-tie";
import type { Components } from "./corp-draw-linear";
import type {
  priceDevelopment,
  priceHeldAgenda,
} from "./corp-linear-comparison";

export type Hold = ReturnType<typeof priceHeldAgenda>["hold"] & {
  counted: boolean;
};
export type EconomicOpportunity = {
  kind: "residual_credit" | "deferred_campaign" | "credit_diversion_setup";
  status: "known" | "conditional" | "unpriced";
  reason?: string;
  netCreditAdvantage?: number;
  lossIfTrashed?: number;
  payoffTurns?: number;
  inactiveCampaign?: ReturnType<
    typeof import("../corp/economy/deferred-start-campaign").inactiveCampaignTerms
  >;
  runnerEffort?: ReturnType<
    typeof import("../corp/economy/deferred-start-campaign").campaignTrashEffort
  >;
};
export type Price = {
  index: number;
  components: Components & { fort?: number };
  total: number;
  economicOpportunity?: EconomicOpportunity;
  // A placement may tie on the measured board while having no priced
  // activation or future use. It must not restore a strictly worse prior.
  optionalPlacement?: true;
  attack: {
    maximum: number;
    exposure: number;
    terminal: boolean;
    hq?: number;
    rd?: number;
  };
  centralTarget?: "hq" | "rd";
  hqTransfer?: "secured" | "unproved";
  reuse?: { layers: number; active: number; added: boolean };
  fort?: import("./corp-fort-opportunity").FortReceipt;
  protected?: boolean;
  // Only for a new project alongside an already installed agenda.
  additionalProject?: {
    schedule: import("./corp-score-schedule").ScoreSchedule;
    counted: boolean;
  };
  // Bind the actual target even if a different project supplies the price.
  advanceProject?: {
    onlyInstalled?: true;
    schedule: import("./corp-score-schedule").ScoreSchedule;
    counted: boolean;
  };
  contested?: {
    next: boolean;
    funded: boolean;
    theftWins: boolean;
    holdingWindows?: { index: number; window: Hold["window"] }[];
  };
  hold?: Hold;
  schedule?: import("./corp-score-schedule").ScoreSchedule;
  development?: ReturnType<typeof priceDevelopment>["development"];
  endings?: {
    path: string[];
    fort?: import("./corp-fort-opportunity").FortReceipt;
    total: number;
    hold?: Hold;
    schedule?: import("./corp-score-schedule").ScoreSchedule;
    development?: ReturnType<typeof priceDevelopment>["development"];
  }[];
};

// With a single copy, the existing HQ receipt already identifies it.
// With several, require evidence that this particular copy is still held.
function holdingWindow(winner: Price, held: Price) {
  if (winner.index === held.index || !held.hold) return;
  const windows = winner.contested!.holdingWindows;
  return windows
    ? windows.find((entry) => entry.index === held.index)?.window
    : held.hold.window;
}

// An exposed fort is still exposed. Compare its discounted progress with
// the extra cost already present in the two linear scores, without adding
// a second bonus for taking a risk.
function compareRisk(winner: Price, held: Price) {
  const { next, funded, theftWins } = winner.contested!;
  const before = held.attack,
    after = winner.attack;
  const gain =
    winner.components.timing +
    winner.components.potential -
    held.components.timing -
    held.components.potential;
  const cost = held.components.exposure - winner.components.exposure;
  const extra = after.exposure - before.exposure;
  function decision(reason: string, allowed = false) {
    return { against: held.index, reason, extra, gain, cost, allowed };
  }
  const window = holdingWindow(winner, held);
  if (!window) return decision("no_hold");
  if (theftWins) return decision("theft_wins");
  if (!funded) return decision("shortfall");
  if (!next) return decision("no_score_next");
  if (after.terminal && !before.terminal) return decision("new_terminal");
  if (after.maximum > before.maximum) return decision("higher_maximum");
  if (extra <= 0) return decision("no_extra_exposure", true);
  if (window === "next") return decision("no_time_saved");
  if (gain <= cost + 1e-9) return decision("insufficient_progress");
  return decision("earlier_score", true);
}

type CentralEnd = Parameters<typeof compareTurnEnds>[0];
type CentralOption = Parameters<typeof centralCover>[0] & {
  outlook?: CentralEnd["outlook"];
};

// The site may win outright even when its best ICE tie. Binding evidence
// stays private to this decision. The normal safety checks still apply.
type IceAt = (index: number) => string | undefined;
function centralTie(
  tied: Price[],
  prior: Price,
  options: readonly CentralOption[],
  iceAt?: IceAt,
) {
  const target = tied[0]?.centralTarget;
  if (!target || !prior.centralTarget || target === prior.centralTarget) return;
  const ends = new Map<number, CentralEnd>();
  for (const row of tied) {
    const offer = options[row.index];
    const cover = offer && centralCover(offer);
    const outlook = offer?.outlook;
    if (
      row.centralTarget !== target ||
      row.attack[target] !== 0 ||
      cover?.central !== target ||
      cover.access !== 0 ||
      !outlook ||
      outlook.limited ||
      outlook.stop !== "turn_complete" ||
      outlook.after.attack !== row.attack
    )
      return;
    ends.set(row.index, { cover, outlook });
  }
  const finalists = tied.flatMap(({ index }) => {
    const comparisons: { against: number; criterion: string; delta: number }[] =
      [];
    const best = ends.get(index)!;
    const unbeaten = tied.every(
      ({ index: against }) =>
        index === against ||
        compareTurnEnds(best, ends.get(against)!, (criterion, delta) =>
          comparisons.push({ against, criterion, delta }),
        ) >= 0,
    );
    return unbeaten ? [{ selected: index, comparisons }] : [];
  });
  const result = { linearLeaders: tied.map((r) => r.index), target };
  if (finalists.length === 1)
    return { ...result, ...finalists[0]!, method: "comparison" as const };

  // Switch only the site when the same physical ICE already preferred by
  // Defense is an unambiguous finalist. Never sort cards by name or ID.
  if (!iceAt) return;
  const source = iceAt(prior.index);
  if (!source) return;
  const bound = finalists.map((f) => ({ finalist: f, ice: iceAt(f.selected) }));
  if (bound.some((b) => !b.ice)) return;
  const matching = bound.filter((b) => b.ice === source);
  if (matching.length !== 1) return;
  const kept = matching[0]!.finalist;
  const end = ends.get(kept.selected)!.outlook.after;
  for (const { selected } of finalists) {
    const other = ends.get(selected)!.outlook.after;
    if (
      other.free < 0 ||
      other.attack!.rez !== end.attack!.rez ||
      other.attack!.hq !== end.attack!.hq ||
      other.attack!.rd !== end.attack!.rd ||
      other.attack!.remote !== end.attack!.remote ||
      other.secondTurn !== end.secondTurn
    )
      return;
  }
  return { ...result, ...kept, method: "reference_ice" as const };
}

// The same transfer can be better than the HQ incumbent at two sites.
// Compare its placement costs only for the same physical ICE and sole
// secured agenda. A different defense, timeline or risk is not a cost tie.
function transferSiteTie(
  tied: Price[],
  prior: Price,
  options: readonly CentralOption[],
  iceAt?: IceAt,
) {
  if (
    tied.length !== 2 ||
    options[prior.index]?.site !== "hq" ||
    !iceAt ||
    tied.some((row) => row.hqTransfer !== "secured" || row.total <= prior.total)
  )
    return;
  const a = tied[0]!,
    b = tied[1]!;
  const ice = iceAt(a.index);
  if (!ice || ice !== iceAt(b.index)) return;
  const x = options[a.index],
    y = options[b.index];
  if (
    !x ||
    !y ||
    !isScoreFortLayer(x) ||
    !isScoreFortLayer(y) ||
    x.site === y.site
  )
    return;
  const u = x.outlook,
    v = y.outlook;
  if (
    !u ||
    !v ||
    u.limited ||
    v.limited ||
    u.stop !== "turn_complete" ||
    v.stop !== "turn_complete" ||
    !u.after.attack ||
    !v.after.attack ||
    u.after.attack !== a.attack ||
    v.after.attack !== b.attack ||
    u.after.free < 0 ||
    v.after.free < 0 ||
    compareTurnEnds({ outlook: u }, { outlook: v }) !== 0 ||
    u.after.attack.hq !== v.after.attack.hq ||
    u.after.attack.rd !== v.after.attack.rd ||
    u.after.attack.remote !== v.after.attack.remote ||
    u.after.attack.rez !== v.after.attack.rez ||
    u.after.progress !== v.after.progress ||
    u.after.nextTurn !== v.after.nextTurn ||
    u.after.secondTurn !== v.after.secondTurn ||
    !a.schedule ||
    !b.schedule ||
    a.schedule.kind === "none" ||
    a.schedule.kind !== b.schedule.kind ||
    a.schedule.points !== b.schedule.points ||
    a.schedule.access !== 0 ||
    b.schedule.access !== 0
  )
    return;
  const delta = y.immediate.credits - x.immediate.credits;
  if (
    !delta ||
    u.after.cash - v.after.cash !== delta ||
    u.after.free - v.after.free !== delta
  )
    return;
  return {
    linearLeaders: tied.map((r) => r.index),
    selected: delta > 0 ? a.index : b.index,
    target: "score_fort" as const,
    method: "fort_install_cost" as const,
    comparisons: [
      {
        against: delta > 0 ? b.index : a.index,
        criterion: "install_cost",
        delta: Math.abs(delta),
      },
    ],
  };
}

export function leadingPlanPrices<T extends Pick<Price, "total">>(
  rows: readonly T[],
) {
  const values = rows.map((r) => r.total);
  const best = Math.max(...values);
  return rows.filter((r) => best - r.total <= 1e-9);
}

// A known board-price tie is not proof of equal economic potential.
// Compare conditional *incremental credits* only between free economic
// choices, and only on a tied, no-worse immediate board. Do not mix the
// estimate into agenda/attack/liquidity weights or count the Runner's cost
// as Corp revenue. Unknown/cheap-trash opportunities retain their uncertainty.
export function compareEconomicTie(tied: Price[], prior: Price) {
  if (!prior.economicOpportunity && tied.includes(prior)) return;
  const safe = tied.filter(
    (row) =>
      row.economicOpportunity &&
      row.attack.maximum <= prior.attack.maximum &&
      row.attack.exposure <= prior.attack.exposure &&
      !(row.attack.terminal && !prior.attack.terminal),
  );
  if (!tied.includes(prior)) {
    // The reference is demonstrably below every measured leader. A known
    // immediate liquid route beats an otherwise equally priced speculative
    // setup whose allocation/payback has not been established. This is not
    // an arbitrary ordering of offers, and the normal risk guard still runs.
    const knownCredit = safe.filter(
      (row) =>
        row.economicOpportunity?.kind === "residual_credit" &&
        row.economicOpportunity.status === "known",
    );
    // A new placement can tie the cash line on total yet strictly
    // reduce the amount at risk. Require dominance over every other
    // leader, and let the normal risk guard check the incumbent too.
    if (knownCredit.length === 1 && tied.some((row) => row.optionalPlacement)) {
      const safer = tied.find(
        (row) =>
          !row.attack.terminal &&
          tied.every(
            (other) =>
              other === row ||
              (row.attack.maximum <= other.attack.maximum &&
                row.attack.exposure <= other.attack.exposure &&
                (row.attack.maximum < other.attack.maximum ||
                  row.attack.exposure < other.attack.exposure)),
          ),
      );
      if (safer && safer !== knownCredit[0])
        return {
          selected: safer.index,
          reason: "safer_measured_leader_over_credit" as const,
        };
    }
    const comparable =
      knownCredit.length === 1
        ? tied.filter(
            (row) =>
              !(
                row.optionalPlacement &&
                row.attack.maximum >= knownCredit[0]!.attack.maximum &&
                row.attack.exposure >= knownCredit[0]!.attack.exposure &&
                !row.attack.terminal &&
                !knownCredit[0]!.attack.terminal &&
                !row.protected &&
                !row.advanceProject &&
                !row.hqTransfer &&
                !row.economicOpportunity
              ),
          )
        : tied;
    if (
      knownCredit.length === 1 &&
      comparable.every(
        (row) =>
          row === knownCredit[0] ||
          row.economicOpportunity?.status === "unpriced",
      )
    )
      return {
        selected: knownCredit[0]!.index,
        reason: "strict_leader_known_credit_over_unpriced_setup" as const,
      };
    // A final marker on an accessible agenda does not buy an earlier
    // window here. Keep the strictly better, safer cash route when the
    // additional offer ties it. Never prefer cash over a tied incumbent.
    if (knownCredit.length === 1 && comparable.length === 2) {
      const credit = knownCredit[0]!;
      const other = comparable.find((row) => row !== credit)!;
      const marker = other.advanceProject;
      const cash = credit.schedule;
      const progress = marker?.schedule;
      if (
        marker?.onlyInstalled &&
        marker.counted &&
        !credit.hold?.counted &&
        cash?.kind === "second" &&
        progress?.kind === "second" &&
        cash.access === 1 &&
        progress.access === 1 &&
        cash.afterSaving &&
        cash.afterSaving.access === progress.afterSaving?.access &&
        cash.points === progress.points &&
        cash.floor === progress.floor &&
        cash.advance === progress.advance + 1 &&
        cash.jointRez === progress.jointRez &&
        cash.free - cash.advance > progress.free - progress.advance &&
        !credit.attack.terminal &&
        !other.attack.terminal &&
        credit.attack.maximum === other.attack.maximum &&
        credit.attack.exposure === other.attack.exposure &&
        credit.attack.exposure < prior.attack.exposure &&
        credit.endings?.length === 1 &&
        other.endings?.length === 1 &&
        credit.endings[0]!.path.length === 1 &&
        credit.endings[0]!.path[0] === "gain_credit" &&
        other.endings[0]!.path.length === 1 &&
        other.endings[0]!.path[0] === "advance_card"
      )
        return {
          selected: credit.index,
          reason: "safer_leader_keeps_liquidity_at_same_score_window" as const,
        };
    }
    // Do not turn unknown payoffs, incomparable boards or genuinely equal
    // leaders into an invented priority.
    if (safe.length !== tied.length) return;
  }
  const positive = safe.filter(
    (row) =>
      row.economicOpportunity?.status === "conditional" &&
      (row.economicOpportunity.netCreditAdvantage ?? 0) > 0,
  );
  if (!positive.length) {
    // Avoid a priced setup loss in a readily payable trash scenario when
    // a known residual credit leaves the measured position equally safe.
    if (prior.economicOpportunity?.runnerEffort?.route !== "readily_paid_trash")
      return;
    const credit = safe.filter(
      (row) => row.economicOpportunity?.kind === "residual_credit",
    );
    return credit.length === 1
      ? {
          selected: credit[0]!.index,
          reason: "known_credit_avoids_readily_paid_trash" as const,
        }
      : undefined;
  }
  const advantage = Math.max(
    ...positive.map((row) => row.economicOpportunity!.netCreditAdvantage!),
  );
  const leaders = positive.filter(
    (row) => row.economicOpportunity!.netCreditAdvantage === advantage,
  );
  if (leaders.length !== 1) return;
  return {
    selected: leaders[0]!.index,
    reason: "conditional_net_credit_advantage_on_equal_board" as const,
  };
}

function contestedRisk(winner: Price, prior: Price, rows: readonly Price[]) {
  // The actual incumbent and all equally best holds retain their guard.
  let risk = compareRisk(winner, prior);
  const holds = rows.filter((r) => holdingWindow(winner, r));
  const bestHold = Math.max(...holds.map((r) => r.total));
  for (const held of holds) {
    if (!risk.allowed) break;
    if (bestHold - held.total <= 1e-9) risk = compareRisk(winner, held);
  }
  return risk;
}

// A switch requires one bound slot and a strict advantage over the incumbent.
// A proved, strictly superior HQ transfer is an independent admissible
// purpose. An unexecutable or unsafe high scalar sibling cannot veto it.
// Preserve every measured row; only the winner pool excludes risk failures.
export function transferRankingRows(rows: Price[], reference: number) {
  const prior = rows.find((row) => row.index === reference);
  const riskIncreased = (row: Price, before: Price) =>
    row.attack.maximum > before.attack.maximum ||
    row.attack.exposure > before.attack.exposure ||
    (row.attack.terminal && !before.attack.terminal);
  if (
    !prior ||
    !rows.some(
      (row) =>
        row.hqTransfer === "secured" &&
        row.total > prior.total + 1e-9 &&
        row.protected !== false &&
        !riskIncreased(row, prior),
    )
  )
    return {
      eligible: rows,
      excluded: [] as { index: number; reason: string }[],
    };
  const excluded: { index: number; reason: string }[] = [];
  const eligible = rows.filter((row) => {
    if (row === prior) return true;
    const reason =
      row.hqTransfer === "unproved"
        ? "hq_transfer_unproved"
        : row.protected === false
          ? !row.contested
            ? "unfunded"
            : contestedRisk(row, prior, rows).allowed
              ? undefined
              : "increased_risk"
          : riskIncreased(row, prior)
            ? "increased_risk"
            : undefined;
    if (reason) excluded.push({ index: row.index, reason });
    return !reason;
  });
  return { eligible, excluded };
}

export function rankCorpPlans(
  rows: Price[],
  reference: number,
  pointsNeeded?: number,
  centralOptions?: readonly CentralOption[],
  iceAt?: IceAt,
  compareFreeEconomy = false,
): {
  reason: string;
  rows: Price[];
  leaders: number[];
  risk?: ReturnType<typeof compareRisk>;
  tieBreak?: NonNullable<
    ReturnType<typeof centralTie | typeof transferSiteTie>
  >;
  beyondVictory?: { pointsNeeded: number };
  economicTie?: NonNullable<ReturnType<typeof compareEconomicTie>>;
  transferRiskExcluded?: { index: number; reason: string }[];
} {
  const prior = rows.find((row) => row.index === reference);
  if (
    !prior ||
    rows.length < 2 ||
    rows.some(
      (r, i) =>
        !Number.isSafeInteger(r.index) ||
        r.index < 0 ||
        (i > 0 && r.index <= rows[i - 1]!.index) ||
        !Number.isFinite(r.total) ||
        !Number.isFinite(r.attack.exposure) ||
        !Number.isFinite(r.attack.maximum),
    )
  )
    throw Error("corp_competition:invalid_prices");
  const transfer = transferRankingRows(rows, reference);
  const tied = leadingPlanPrices(transfer.eligible);
  const tieBreak =
    tied.length > 1 && centralOptions && !tied.includes(prior)
      ? (centralTie(tied, prior, centralOptions, iceAt) ??
        transferSiteTie(tied, prior, centralOptions, iceAt))
      : undefined;
  const economicTie =
    compareFreeEconomy && tied.length > 1 && !tieBreak
      ? compareEconomicTie(tied, prior)
      : undefined;
  const leaders = tieBreak
    ? [tieBreak.selected]
    : economicTie
      ? [economicTie.selected]
      : tied.map((r) => r.index);
  const order = {
    rows,
    leaders,
    ...(transfer.excluded.length
      ? { transferRiskExcluded: transfer.excluded }
      : {}),
    ...(tieBreak ? { tieBreak } : {}),
    ...(economicTie ? { economicTie } : {}),
  };
  if (leaders.length !== 1) return { reason: "tie", ...order };
  const winner = tied.find((row) => row.index === leaders[0])!;
  if (winner === prior) return { reason: "reference", ...order };
  if (winner.hqTransfer === "unproved")
    return { reason: "hq_transfer_unproved", ...order };
  if (winner.protected === false) {
    if (!winner.contested) return { reason: "unfunded", ...order };
    const risk = contestedRisk(winner, prior, rows);
    const reason = risk.allowed
      ? "change"
      : risk.reason === "shortfall"
        ? "unfunded"
        : "increased_risk";
    return { reason, risk, ...order };
  }
  const before = prior.attack,
    after = winner.attack;
  // A larger theoretical haul beyond victory is not a second loss.
  // Only compare two different, actually secured P3 centrals this way.
  // Keep the uncapped bounds in the receipt and require lower exposure.
  const secured = (row: Price) =>
    (row.centralTarget === "hq" || row.centralTarget === "rd") &&
    row.attack[row.centralTarget] === 0;
  const beyondVictory =
    pointsNeeded !== undefined &&
    pointsNeeded > 0 &&
    prior.centralTarget !== winner.centralTarget &&
    secured(prior) &&
    secured(winner) &&
    before.terminal &&
    after.terminal &&
    before.maximum >= pointsNeeded &&
    after.maximum > before.maximum &&
    after.exposure < before.exposure - 1e-9;
  const increased =
    (after.maximum > before.maximum && !beyondVictory) ||
    after.exposure > before.exposure ||
    (after.terminal && !before.terminal);
  return {
    reason: increased ? "increased_risk" : "change",
    ...(beyondVictory ? { beyondVictory: { pointsNeeded } } : {}),
    ...order,
  };
}
