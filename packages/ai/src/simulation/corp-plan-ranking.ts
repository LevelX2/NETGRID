import { terminalThreatCost, winTiming } from "./corp-linear-comparison";
import { isScoreFortLayer } from "../plans/corp-strategic-offers";
import {
  centralCover,
  compareTurnEnds,
  freesCredits,
} from "../plans/corp-position-tie";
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
  > & { fundedClickAdvantage: boolean };
  runnerEffort?: ReturnType<
    typeof import("../corp/economy/deferred-start-campaign").campaignTrashEffort
  >;
};
export type Price = {
  index: number;
  pressure?: ReturnType<typeof import("./corp-run-economy-review").sustainedPressure>;
  scoreSetup?: { hits: number; stock: number; target: number; progress: number; value: number };
  components: Components & { exposedExtra?: number; scoreSetup?: number; pressure?: number; fort?: number; handTempo?: number; scoreCost?: number; readiness?: number };
  readiness?: ReturnType<typeof import("./corp-fort-opportunity").trialFortUse>;
  scoreTrade?: {
    kind: "extra_layer" | "same_date";
    accessGain: number;
    protection: number;
    delay: number;
    correction: number;
    reserveDelta: number;
    margin: number;
  };
  demand?: { target: number; free: number; shortfall: number; price: number };
  handTempo?: ReturnType<typeof import("./corp-hand-outlook").preparedHand>;
  total: number;
  rdRace?: NonNullable<ReturnType<typeof scoreRaceAdjustment>>;
  economicOpportunity?: EconomicOpportunity;
  runEconomy?: import("./corp-run-economy-review").RunReview;
  // A placement may tie on the measured board while having no priced
  // activation or future use. It must not restore a strictly worse prior.
  optionalPlacement?: true;
  // Slot of the admitted score project for this exact physical agenda.
  sameAgendaProject?: number;
  lastStart?: { credits: number; turns: number };
  siteUse?: {
    route: number;
    required: number;
    balance: number;
    points: number;
  };
  placement?: NonNullable<
    ReturnType<
      typeof import("../corp/defense/root-placement-value").assessRootPlacement
    >
  >;
  attack: {
    maximum: number;
    exposure: number;
    terminal: boolean;
    hq?: number;
    rd?: number;
    remote?: number;
  };
  centralTarget?: "hq" | "rd";
  hqTransfer?: "secured" | "unproved";
  reuse?: { layers: number; active: number; added: boolean };
  fort?: import("./corp-fort-opportunity").FortReceipt;
  preparation?: import("./corp-fort-opportunity").PreparedAgendaSite;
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
    visit?: number;
    readiness?: Price["readiness"];
    scoreTrade?: Price["scoreTrade"];
    demand?: Price["demand"];
    path: string[];
    free: number;
    handTempo?: ReturnType<typeof import("./corp-hand-outlook").preparedHand>;
    fort?: import("./corp-fort-opportunity").FortReceipt;
    total: number;
    excluded?: {
      reason: string;
      measuredPeak?: true;
      attack: Price["attack"];
      components: Price["components"];
      protected?: boolean;
      contested?: NonNullable<Price["contested"]>;
      hqTransfer?: NonNullable<Price["hqTransfer"]>;
    };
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
  independentActions: boolean,
  iceAt?: IceAt,
) {
  const target = tied[0]?.centralTarget;
  if (!target || !prior.centralTarget || target === prior.centralTarget) return;
  // A discretionary layer need not have an isolated protection quote.
  // Allow the same ICE to change sites only when every tied, fully priced
  // turn removes the prior terminal exposure on a jointly funded board.
  const securedEnds =
    independentActions &&
    prior.attack.terminal &&
    tied.every((row) => {
      const offer = options[row.index];
      return (
        offer?.provider === "defense" &&
        offer.investment === "install_card" &&
        offer.site === target &&
        offer.outlook &&
        offer.outlook.after.free >= 0 &&
        !row.attack.terminal &&
        (row.attack.maximum === 0 ||
          (prior.attack.maximum > row.attack.maximum &&
            row.attack[target] === 0 &&
            row.attack.remote === 0 &&
            offer.outlook.stop === "turn_complete"))
      );
    });
  const ends = new Map<number, CentralEnd>();
  for (const row of tied) {
    const offer = options[row.index];
    const cover = offer && centralCover(offer);
    const outlook = offer?.outlook;
    if (
      row.centralTarget !== target ||
      row.attack[target] !== 0 ||
      (cover ? cover.central !== target || cover.access !== 0 : !securedEnds) ||
      !outlook ||
      outlook.limited ||
      outlook.stop !== "turn_complete" ||
      outlook.after.attack !== row.attack
    )
      return;
    ends.set(row.index, { ...(cover ? { cover } : {}), outlook });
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
      (other.attack!.rez !== end.attack!.rez &&
        !(
          securedEnds &&
          end.attack!.maximum > 0 &&
          end.free >= other.free &&
          end.attack!.rez < other.attack!.rez
        )) ||
      other.attack!.hq !== end.attack!.hq ||
      other.attack!.rd !== end.attack!.rd ||
      other.attack!.remote !== end.attack!.remote ||
      other.secondTurn !== end.secondTurn
    )
      return;
  }
  return { ...result, ...kept, method: "reference_ice" as const };
}

// The same transfer can beat the central defense at two sites.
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
    (options[prior.index]?.site !== "hq" &&
      options[prior.index]?.site !== "rd") ||
    !iceAt ||
    tied.some(
      (row) =>
        (options[prior.index]?.site === "rd"
          ? !row.rdRace
          : row.hqTransfer !== "secured") || row.total <= prior.total,
    )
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

// At the same price and risk the independently measured site cannot
// bypass a rejection of the bound project for the very same agenda.
// Retain both prices for explanation and all non-equivalent alternatives.
function distinctInstallations(rows: Price[], reference: number) {
  return rows.filter(row => {
    if (row.index === reference || row.sameAgendaProject === undefined) return true;
    const project = rows.find(p => p.index === row.sameAgendaProject);
    const a = row.schedule, b = project?.schedule;
    return !project?.contested || row.total !== project.total ||
      !a || !b || a.kind !== b.kind || a.points !== b.points ||
      a.advance !== b.advance || a.access !== b.access ||
      a.jointRez !== b.jointRez || a.free !== b.free ||
      row.attack.terminal !== project.attack.terminal ||
      row.attack.maximum !== project.attack.maximum ||
      row.attack.exposure !== project.attack.exposure;
  });
}

// Keep every binding and measured result. Only the leading commands enter
// a tie once. A tied incumbent keeps its own execution rights, even if a
// different plan quotes precisely the same current invocation.
export function leadingCommandPrices(
  rows: Price[],
  reference: number,
  commands?: readonly number[],
) {
  const leaders = leadingPlanPrices(distinctInstallations(rows, reference));
  if (!commands) return leaders;
  const representatives = new Map<number, Price>();
  for (const row of leaders) {
    const command = commands[row.index]!;
    if (!representatives.has(command) || row.index === reference)
      representatives.set(command, row);
  }
  return leaders.filter((row) => representatives.get(commands[row.index]!) === row);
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

// Changing which end may represent a binding cannot erase the original
// evidence for holding the same agenda. holdingWindows uses these clocks.
function measuredHold(row: Price): Price {
  const peak = row.endings?.find((end) => end.excluded?.measuredPeak);
  if (!peak?.excluded) return row;
  return {
    index: row.index,
    total: peak.total,
    components: peak.excluded.components,
    attack: peak.excluded.attack,
    ...(peak.hold ? { hold: peak.hold } : {}),
  };
}

function contestedRisk(winner: Price, prior: Price, rows: readonly Price[]) {
  // The actual incumbent and all equally best holds retain their guard.
  let risk = compareRisk(winner, prior);
  const holds = rows.map(measuredHold).filter((r) => holdingWindow(winner, r));
  const bestHold = Math.max(...holds.map((r) => r.total));
  for (const held of holds) {
    if (!risk.allowed) break;
    if (bestHold - held.total <= 1e-9) risk = compareRisk(winner, held);
  }
  return risk;
}

// A protection request is for one project. Another project may already
// convert without that draw. Compare the chosen complete endpoint with
// the actual board, not with a fictitious successful draw.
export function protectedScoreInsteadOfSearch(
  rows: readonly Pick<Price, "index" | "total" | "attack" | "schedule" |
    "protected" | "hqTransfer" | "development">[],
  leaders: readonly number[],
  options: readonly CentralOption[],
) {
  const best = leadingPlanPrices(rows);
  // A money click and an installation can produce the same funded
  // deadline. Prefer the unique direct score start only when every tied
  // end proves the same or a worse risk and no better score window.
  const direct = best.filter(r => options[r.index]!.provider === "score" &&
    options[r.index]!.investment === "install_card");
  const win = best.length === 1 ? best[0] : direct.length === 1 ? direct[0] : undefined;
  if (!win || win.hqTransfer === "unproved" || win.protected === false ||
      !leaders.includes(win.index)) return;
  const path = options[win.index]!.outlook;
  const prior = path?.before.attack;
  const plan = win.schedule;
  if (!path || !prior || path.stop !== "turn_complete" ||
      path.after.agendas !== 1 || path.before.agendas > 1 ||
      !plan || plan.kind === "none" || plan.shortfall ||
      plan.access !== 0 ||
      (plan.kind === "second" && plan.afterSaving?.access !== 0) ||
      !win.development || win.development.credited <= 0 ||
      !path.steps.some(s => s.type === "advance_card" ||
        (path.before.agendas === 0 && s.type === "install_card")) ||
      win.attack.maximum > prior.maximum ||
      win.attack.exposure > prior.exposure + 1e-9 ||
      (win.attack.terminal && (!prior.terminal || rows.some(r => !r.attack.terminal))))
    return;
  if (best.length > 1 && best.some(r =>
      !r.development || r.schedule?.kind !== plan.kind ||
      r.schedule.points !== plan.points || r.schedule.jointRez !== plan.jointRez ||
      r.attack.maximum < win.attack.maximum || r.attack.exposure < win.attack.exposure ||
      options[r.index]?.outlook?.after.agendas !== 1)) return;
  return { index: win.index, window: plan.kind, points: plan.points,
    reserve: plan.jointRez, advances: plan.advance,
    ...(best.length > 1 ? { tie: {
      method: "direct_score" as const, target: "protected" as const,
      selected: win.index, linearLeaders: best.map(r => r.index),
      comparisons: best.filter(r => r !== win).map(r => ({
        against: r.index, criterion: "same_deadline", delta: 0,
      })),
    } } : {}) };
}

// A draw for unknown ICE cannot veto a measured stop or a funded score.
// A tie, an unresolved transfer or a new loss is not evidence for a switch.
export function prefersMeasuredPlan(
  rows: readonly Pick<
    Price,
    | "index"
    | "attack"
    | "total"
    | "protected"
    | "hqTransfer"
    | "schedule"
    | "contested"
  >[],
  leaders: readonly number[],
  site: "hq" | "rd",
  options: readonly CentralOption[],
  estimate?: { value?: number; preservesReserve: boolean },
) {
  const best = leadingPlanPrices(rows);
  const winner = best[0];
  if (
    !winner ||
    best.length !== 1 ||
    leaders.length !== 1 ||
    leaders[0] !== winner.index ||
    winner.hqTransfer === "unproved" ||
    (winner.attack.terminal && rows.some((r) => !r.attack.terminal))
  )
    return false;
  const candidate = options[winner.index]!;
  if (candidate.investment === "advance_card") {
    const path = candidate.outlook;
    const schedule = winner.schedule;
    // Do not attribute a different project's score to the proposed marker.
    if (
      !path ||
      path.before.agendas !== 1 ||
      path.after.agendas !== 1 ||
      path.steps.some(
        (step) => step.type !== "advance_card" && step.type !== "gain_credit",
      ) ||
      schedule?.kind !== "next" ||
      schedule.access !== 0 ||
      rows.some(
        (r) =>
          r.attack.maximum < winner.attack.maximum ||
          r.attack.exposure < winner.attack.exposure,
      )
    )
      return false;
  }
  if (winner.protected === false) {
    const trial = winner.contested;
    return (
      !!trial?.next &&
      trial.funded &&
      !trial.theftWins &&
      !rows.some(
        (r) =>
          r.attack.maximum < winner.attack.maximum ||
          r.attack.exposure < winner.attack.exposure,
      )
    );
  }
  return (
    !estimate ||
    !estimate.preservesReserve ||
    winner.attack[site] === 0 ||
    (!winner.attack.terminal && winner.schedule?.kind === "next") ||
    (estimate.value !== undefined && estimate.value + 1e-9 < winner.total)
  );
}

// A free optional rez can precede the exact same advances. Neither
// order warrants losing the only protected deadline to an unpriced draw.
export function protectedAdvanceTie(
  rows: readonly Pick<Price, "index" | "attack" | "total" | "schedule" |
    "protected" | "hqTransfer" | "development">[],
  options: readonly CentralOption[],
) {
  const best = leadingPlanPrices(rows);
  // A generic search cannot improve a score already completed before
  // the Runner acts. If all best lines finish it with the same resources
  // and risk, the sole funding start keeps the installation site open.
  const cash = best.filter(r => options[r.index]!.outlook?.steps[0]?.type === "gain_credit");
  if (best.length > 1 && cash.length === 1) {
    const paid = cash[0]!;
    const end = options[paid.index]!.outlook!.after;
    if (!paid.attack.terminal &&
        rows.every(r => r.attack.maximum >= paid.attack.maximum &&
          r.attack.exposure >= paid.attack.exposure) &&
        best.every(r => {
          const path = options[r.index]!.outlook;
          return path?.stop === "turn_complete" &&
            path.steps.at(-1)?.type === "score_agenda" &&
            path.after.points > path.before.points &&
            path.after.points === end.points && path.after.free === end.free &&
            path.after.cash === end.cash && path.after.agendas === 0 &&
            path.before.agendas === 0 && !r.attack.terminal &&
            r.attack.maximum === paid.attack.maximum &&
            r.attack.exposure === paid.attack.exposure &&
            r.hqTransfer !== "unproved" && r.protected !== false;
        }))
      return {
        method: "completed_score" as const,
        target: "turn_complete" as const,
        selected: paid.index,
        linearLeaders: best.map(r => r.index),
        comparisons: best.filter(r => r !== paid).map(r => ({
          against: r.index, criterion: "same_score", delta: 0,
        })),
      };
  }
  const direct = best.filter(r => options[r.index]!.investment === "advance_card");
  if (best.length < 2 || direct.length !== 1) return;
  const winner = direct[0]!;
  const end = options[winner.index]!.outlook!;
  const plan = winner.schedule;
  if (!plan || plan.kind !== "next" || plan.access || plan.funding ||
      !winner.development || end.before.agendas !== 1 || end.after.agendas !== 1 ||
      end.steps.some(s => s.type !== "advance_card") ||
      rows.some(r => r.attack.maximum < winner.attack.maximum ||
        r.attack.exposure < winner.attack.exposure ||
        (!r.attack.terminal && winner.attack.terminal)) ||
      best.some(r => {
        const path = options[r.index]!.outlook;
        if (!path || path.stop !== "turn_complete" ||
            r.protected === false || r.hqTransfer === "unproved" ||
            path.after.agendas !== 1 || path.after.free > end.after.free ||
            !r.development || r.schedule?.kind !== "next" || r.schedule.access ||
            r.schedule.points !== plan.points || r.schedule.advance !== plan.advance)
          return true;
        const advances = path.steps.filter(s => s.type === "advance_card");
        return advances.length !== end.steps.length ||
          path.steps.some(s => s.type !== "advance_card" && (s.type !== "rez_card" || s.clicks));
      })) return;
  return {
    method: "direct_development" as const,
    target: "next" as const,
    selected: winner.index,
    linearLeaders: best.map(r => r.index),
    comparisons: best.filter(r => r !== winner).map(r => ({
      against: r.index, criterion: "same_advances", delta: 0,
    })),
  };
}

// If spending the income click would break the defense, keep a measured
// completion that actually pays it. Never authorize an exposed agenda by tie.
export function fundedSearchTie(
  rows: readonly Pick<
    Price,
    "index" | "attack" | "total" | "protected" | "hqTransfer"
  >[],
  search?: {
    terms: { anchor: number };
    estimate: { preservesReserve: boolean };
  },
) {
  if (!search || search.estimate.preservesReserve) return;
  const best = leadingPlanPrices(rows);
  const winner = best.find((r) => r.index === search.terms.anchor);
  if (
    !winner ||
    best.length < 2 ||
    winner.protected === false ||
    winner.hqTransfer === "unproved" ||
    (winner.attack.terminal && rows.some((r) => !r.attack.terminal)) ||
    best.some(
      (r) =>
        r.attack.exposure < winner.attack.exposure ||
        r.attack.maximum < winner.attack.maximum,
    )
  )
    return;
  return {
    method: "funded_search_anchor" as const,
    target: "reserve" as const,
    selected: winner.index,
    linearLeaders: best.map((r) => r.index),
    comparisons: [{ criterion: "preserved_income_click", delta: 1 }],
  };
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

// Keep access exposure, liquidity and the existing discount on a threatened
// win. Scale only the binary terminal component, conditional on a breach.
function combinationPrice(schedule: Price["schedule"]) {
  const count = schedule?.opportunity?.rdCombination;
  if (!count) return;
  return (terminalThreatCost * count.sufficient) / count.combinations;
}

export function scoreRaceAdjustment(schedule: Price["schedule"]) {
  const price = combinationPrice(schedule);
  if (
    price === undefined ||
    !schedule?.opportunity ||
    schedule.kind !== "next" ||
    schedule.funding ||
    schedule.access ||
    schedule.opportunity.remainingPoints ||
    schedule.opportunity.hqAgendas ||
    schedule.opportunity.sameInstalledAgenda
  )
    return;
  return {
    price,
    credit: terminalThreatCost - price,
    timing: winTiming(true, schedule.draws, true),
  };
}

export function acceptsRdRace(winner: Price, prior: Price) {
  const adjustment = scoreRaceAdjustment(winner.schedule);
  if (
    !adjustment ||
    !winner.rdRace ||
    adjustment.price !== winner.rdRace.price ||
    adjustment.credit !== winner.rdRace.credit ||
    adjustment.timing !== winner.rdRace.timing ||
    Math.abs(
      prior.components.threat - winner.components.threat - adjustment.price,
    ) > 1e-9 ||
    !winner.attack.terminal ||
    winner.attack.remote !== 0 ||
    winner.attack.hq !== 0 ||
    winner.attack.rd !== 1 ||
    prior.attack.terminal ||
    prior.attack.rd !== 0 ||
    !prior.hold ||
    prior.hold.window === "next" ||
    winner.attack.exposure > prior.attack.exposure ||
    winner.total <= prior.total + 1e-9
  )
    return false;
  const progress =
    winner.components.timing +
    winner.components.potential -
    prior.components.timing -
    prior.components.potential;
  // Saving cash or reducing average exposure cannot by itself justify a
  // new way to lose. Even the discounted tempo gain must cover that risk.
  return progress > adjustment.price + 1e-9;
}

function rdResponse(
  row: Price,
  plan: NonNullable<Price["schedule"]>,
  after: NonNullable<typeof plan.opportunity>,
) {
  if (row.rdRace) return "win_next";
  if (row.attack.rd === undefined) return "unknown";
  if (row.attack.rd === 0) {
    if (after.scoreFirst?.status === "unknown") return "unknown";
    if (after.scoreFirst?.rd) return "score_conflict";
    if (plan.kind === "second" && after.rdAfterSaving?.access !== 0)
      return "unproved";
    return "covered";
  }
  return after.reward?.status === "conditional_rd_stop" &&
    plan.kind === "next" &&
    !plan.access
    ? "on_next_score"
    : "unproved";
}

// Private comparison only. Compare one physical project with holding it
// or continuing that same project. Never pay for a hypothetical HQ run.
// Report the conditional price even when the score deadline is too late.
export function reviewOffense(rows: readonly Price[], reference: number) {
  const prior = rows.find((row) => row.index === reference);
  if (!prior) return;
  const before =
    prior.hold?.counted || !prior.schedule
      ? prior.hold?.window
      : prior.schedule.kind;
  if (!before) return;
  const comparisons = rows.flatMap((row) => {
    const plan = row.schedule,
      after = plan?.opportunity;
    if (row === prior || !plan || !after || row.hold?.counted) return [];
    const gain =
      row.components.timing +
      row.components.potential -
      prior.components.timing -
      prior.components.potential;
    const cost =
      prior.components.exposure -
      row.components.exposure +
      prior.components.liquidity -
      row.components.liquidity;
    const threat = row.components.threat - prior.components.threat;
    const faster = plan.kind === "next" ? before !== "next" : before === "none";
    const response = rdResponse(row, plan, after);
    const conditional = combinationPrice(plan);
    const terminalReason = () => {
      if (row.rdRace)
        return acceptsRdRace(row, prior) ? "score_race" : "race_veto";
      if (conditional === undefined) return "runner_can_win";
      return plan?.kind !== "next" || after?.remainingPoints
        ? "no_next_turn_win"
        : "race_unproved";
    };
    const reason = row.attack.terminal
      ? terminalReason()
      : row.attack.maximum > prior.attack.maximum
        ? "higher_maximum"
        : !faster
          ? "no_time_saved"
          : plan.access || plan.afterSaving?.access
            ? "agenda_exposed"
            : response !== "covered" && response !== "on_next_score"
              ? "rd_deadline_unproved"
              : gain <= cost + 1e-9
                ? "insufficient_progress"
                : "compare_in_play";
    return [
      {
        index: row.index,
        against: reference,
        before,
        after: plan.kind,
        gain,
        cost,
        threat,
        withoutThreat: row.total - prior.total - threat,
        ...(conditional === undefined
          ? {}
          : {
              conditionalThreat: conditional,
              conditionalMargin: row.total - prior.total - threat - conditional,
            }),
        response,
        reason,
      },
    ];
  });
  return comparisons.length ? comparisons : undefined;
}

// A funded last-click installation can make an otherwise unused reward
// available in time. Keep the current attack price and activation budget:
// neither the score nor the stop has happened. Only resolve a real tie.
export function scoreRezTie(tied: Price[], prior: Price) {
  const clock = prior.schedule;
  if (
    !tied.includes(prior) ||
    prior.attack.terminal ||
    prior.endings?.[0]?.path[0] !== "gain_credit" ||
    clock?.opportunity?.reward?.status !== "no_target" ||
    clock.opportunity.spareClicks !== 0 ||
    !tied.every((row) => {
      const plan = row.schedule,
        opportunity = plan?.opportunity;
      const path = row.endings?.[0]?.path;
      return (
        row.endings?.length === 1 &&
        path?.length === 1 &&
        ["install_card", "gain_credit", "advance_card"].includes(path[0]!) &&
        plan?.kind === "next" &&
        plan.points === clock.points &&
        plan.access === 0 &&
        plan.funding === 0 &&
        opportunity?.sameInstalledAgenda &&
        !opportunity.hqAgendas &&
        !row.hold?.counted &&
        !row.economicOpportunity &&
        !row.attack.terminal &&
        row.attack.maximum === prior.attack.maximum &&
        row.attack.exposure === prior.attack.exposure &&
        row.attack.rd === prior.attack.rd &&
        row.attack.hq === prior.attack.hq &&
        plan.jointRez === clock.jointRez &&
        opportunity.reward &&
        !["unquoted", "multiple_sites"].includes(opportunity.reward.status)
      );
    })
  )
    return;
  const winners = tied.filter(
    (row) =>
      row.schedule?.opportunity?.reward?.status === "conditional_rd_stop",
  );
  if (winners.length !== 1) return;
  const winner = winners[0]!;
  const reward = winner.schedule!.opportunity!.reward!;
  if (
    reward.status !== "conditional_rd_stop" ||
    winner.endings![0]!.path[0] !== "install_card" ||
    winner.schedule!.advance !== clock.advance ||
    reward.cost <= clock.opportunity.spareCredits
  )
    return;
  return {
    linearLeaders: tied.map((row) => row.index),
    selected: winner.index,
    target: "rd" as const,
    method: "prepare_score_rez" as const,
    comparisons: [
      {
        against: prior.index,
        criterion: "activation_shortfall_after_score",
        delta: reward.cost - clock.opportunity.spareCredits,
      },
    ],
  };
}

// A leader can keep a real answer to a later R&D attack. Compare only
// equivalent, protected transfers with the same immediate exposure. First
// prefer a funded stop, then the smaller bill in the first Runner window.
// A residual tie is not an invitation to select by offer order.
export function fundedRdTie(tied: Price[]) {
  const first = tied[0];
  if (!first || tied.length < 2) return;
  const comparable = tied.every(({ attack, schedule }) => {
    const option = schedule?.opportunity;
    return (
      !attack.terminal &&
      attack.hq === 0 &&
      attack.remote === 0 &&
      attack.rd !== undefined &&
      attack.rd > 0 &&
      attack.rd === first.attack.rd &&
      attack.maximum === first.attack.maximum &&
      attack.exposure === first.attack.exposure &&
      schedule?.kind === "second" &&
      schedule.points === first.schedule?.points &&
      schedule.access === 0 &&
      schedule.afterSaving?.access === 0 &&
      option?.hqAgendas === 0 &&
      !option.sameInstalledAgenda &&
      option.rdAfterSaving?.terminal
    );
  });
  if (!comparable) return;
  const funded = tied.filter(({ schedule, hqTransfer, protected: secured }) => {
    if (hqTransfer === "unproved" || secured === false) return false;
    const option = schedule!.opportunity!;
    const quote = option.rdFollowUp;
    return (
      quote?.status === "funded" &&
      quote.margin >= 0 &&
      quote.margin === option.spareCredits - quote.install - quote.rez &&
      !schedule!.funding &&
      !schedule!.gainDebt &&
      option.spareClicks > 0
    );
  });
  if (!funded.length) return;
  const best = Math.min(...funded.map((r) => r.schedule!.jointRez));
  const winners = funded.filter((r) => r.schedule!.jointRez === best);
  if (winners.length !== 1) return;
  const winner = winners[0]!;
  return {
    linearLeaders: tied.map((r) => r.index),
    selected: winner.index,
    target: "rd" as const,
    method: "funded_rd_followup" as const,
    comparisons: tied
      .filter((r) => r !== winner)
      .map((r) => ({
        against: r.index,
        criterion: funded.includes(r) ? "first_window_rez" : "funded_stop",
        delta: funded.includes(r) ? r.schedule!.jointRez - best : 1,
      })),
  };
}

// The existing hold price can already include the entire agenda. Keep it
// unchanged. A tie can only turn on a protected deadline saved by this ICE.
// A missing deadline within the two-turn horizon is not a third-turn claim.
export function preparedFortTie(tied: Price[], prior: Price) {
  if (
    tied.length < 2 ||
    !tied.includes(prior) ||
    !tied.some((r) => r.preparation?.status === "known") ||
    tied.some(
      (r) =>
        r.attack.terminal ||
        r.attack.exposure !== 0 ||
        r.attack.maximum !== 0 ||
        r.schedule ||
        r.development ||
        r.hqTransfer ||
        r.fort ||
        r.components.scored !== prior.components.scored ||
        (r.economicOpportunity &&
          r.economicOpportunity.kind !== "residual_credit") ||
        (r.preparation?.status === "open" &&
          r.preparation.reason !== "no_stop"),
    )
  )
    return;

  const contenders = tied.flatMap((row) => {
    const p = row.preparation;
    if (p?.status !== "known" || !p.hqSafe || !p.rdSafe) return [];
    const earlier = (turn: number | null) =>
      turn !== null && (p.deferred === null || turn < p.deferred);
    if (!earlier(p.siteOnly)) return [];
    return [{ row, p }];
  });
  // Require a unique improvement without trading one response for another.
  // Never prefer surplus cash, or let iteration order resolve a residual tie.
  const cases = [
    "defended",
    "hqAndSite",
    "rdAndSite",
    "siteOnly",
    "unopposed",
  ] as const;
  const winners = contenders.filter((a) =>
    contenders.every((b) => {
      if (a === b) return true;
      const earlier = (k: (typeof cases)[number]) =>
        (a.p[k] ?? Infinity) < (b.p[k] ?? Infinity);
      return (
        cases.every((k) => a.p[k] === b.p[k] || earlier(k)) &&
        cases.some(earlier)
      );
    }),
  );
  if (winners.length !== 1) return;
  const { row, p } = winners[0]!;
  return {
    linearLeaders: tied.map((r) => r.index),
    selected: row.index,
    target: "score_fort" as const,
    method: "prepared_fort_deadline" as const,
    deadline: p,
  };
}

export type PredictedContinuation = {
  index: number;
  expected: import("../plans/corp-free-forecast").CorpFreeForecast["expected"];
  compatible: boolean;
};

// Both proposals have already passed the current action and obligation checks.
// Re-price each one from this position. An old price or a local plan weight
// cannot make an unpriced, displaced or inferior continuation competitive.
export function reviewContinuations(
  rows: Price[],
  options: TurnChoice["options"],
  proposal?: number,
  prediction?: PredictedContinuation,
) {
  const suggested =
    proposal !== undefined && proposal >= 0 ? proposal : undefined;
  if (!prediction) return { retained: suggested };
  const { index, expected, compatible } = prediction;
  const row = rows.find((r) => r.index === index);
  const end = options[index]?.outlook;
  function verify():
    | "confirmed"
    | "unmeasured"
    | "campaign_changed"
    | "effect_changed" {
    if (!row || end?.stop !== "turn_complete") return "unmeasured";
    if (!compatible) return "campaign_changed";
    if (
      row.protected === false ||
      row.hqTransfer === "unproved" ||
      row.attack.maximum > expected.maximum ||
      row.attack.exposure > expected.exposure ||
      end.after.points < expected.points
    )
      return "effect_changed";
    const target = expected.fort;
    if (!target)
      return end.after.free >= expected.free ? "confirmed" : "effect_changed";
    const f = row.fort;
    if (f?.status === "open") return "unmeasured";
    if (
      f?.status !== "protected" ||
      f.site !== target.site ||
      !target.ice.every((id) => f.ice.includes(id)) ||
      f.cards !== target.cards ||
      f.earlierScores < target.earlierScores ||
      f.earlierIncome < target.earlierIncome ||
      f.earlier < target.earlier
    )
      return "effect_changed";
    const onTime = target.deadlines.every((t) =>
      f.deadlines.some(
        (d) =>
          d.definitionId === t.definitionId &&
          d.earlier &&
          d.prepared !== null &&
          d.prepared <= t.prepared,
      ),
    );
    return onTime ? "confirmed" : "effect_changed";
  }
  const outcome = verify();
  const conflict = suggested !== undefined && suggested !== index;
  // A disagreement supplies no tie preference by itself. A priced, confirmed
  // gain can still distinguish the forecast from a worse proposal.
  function preference() {
    if (outcome !== "confirmed") return conflict ? suggested : undefined;
    if (!conflict) return index;
    const rival = rows.find((r) => r.index === suggested);
    if (!rival || !row) return;
    if (row.total > rival.total + 1e-9) return index;
    if (rival.total > row.total + 1e-9) return suggested;
    return;
  }
  const retained = preference();
  return {
    retained,
    review: {
      prediction: index,
      ...(suggested !== undefined ? { proposal: suggested } : {}),
      outcome,
      ...(retained !== undefined ? { retained } : {}),
    },
  };
}

// A revalidated soft continuation may settle an otherwise unresolved
// tie with the current recommendation, never rescue an inferior line.
function continuationTie(tied: Price[], prior: Price, index?: number) {
  if (
    index === undefined ||
    index === prior.index ||
    tied.length < 2 ||
    !tied.includes(prior)
  )
    return;
  const kept = tied.find((r) => r.index === index);
  if (
    !kept ||
    kept.protected === false ||
    kept.attack.terminal !== prior.attack.terminal ||
    kept.attack.maximum !== prior.attack.maximum ||
    kept.attack.exposure !== prior.attack.exposure ||
    kept.attack.hq !== prior.attack.hq ||
    kept.attack.rd !== prior.attack.rd ||
    kept.attack.remote !== prior.attack.remote
  )
    return;
  return {
    linearLeaders: tied.map((row) => row.index),
    selected: index,
    target: "continuation" as const,
    method: "retained_plan" as const,
    comparisons: tied
      .filter((r) => r !== kept)
      .map((r) => ({ against: r.index, criterion: "revalidated", delta: 1 })),
  };
}

// Compare the cost of removing useful investments only on otherwise
// equivalent turn ends. A vacant score slot is not free storage.
export function placementTie(
  tied: Price[],
  prior: Price,
  rows: Price[] = tied,
  choice?: TurnChoice,
  preStage2 = false,
) {
  const old = prior.placement;
  if (
    !old ||
    tied.length < 2 ||
    !tied.includes(prior) ||
    old.effort.route !== "readily_paid_trash" ||
    old.effort.fundingClicks !== 0 ||
    old.activation === undefined ||
    !tied.every(
      (r) =>
        r.attack.terminal === prior.attack.terminal &&
        r.attack.exposure === prior.attack.exposure &&
        r.attack.maximum === prior.attack.maximum &&
        r.attack.hq === prior.attack.hq &&
        r.attack.rd === prior.attack.rd &&
        r.attack.remote === prior.attack.remote &&
        !r.advanceProject &&
        !r.hqTransfer &&
        !r.schedule &&
        (preStage2 || r.fort?.status !== "open") &&
        !r.components.fort &&
        !r.components.readiness &&
        !r.preparation,
    )
  )
    return;
  // Preserve a single usable fort when the same campaign can be kept
  // elsewhere at the same cash exposure. Replacing it later consumes
  // the asset, not a second installation click. Never assume a safe run.
  const use = prior.siteUse;
  const route = use && rows.find((r) => r.index === use.route);
  const base = choice?.options[prior.index]?.outlook;
  if (
    use &&
    choice &&
    base &&
    use.balance >= 0 &&
    !prior.hold?.counted &&
    route &&
    route.schedule?.points === use.points &&
    base.after.attack &&
    base.after.free >=
      use.balance +
        use.required -
        1 +
        route.schedule.floor +
        Math.max(0, route.schedule.jointRez - base.after.attack.rez) &&
    (route.protected === true ||
      (route.contested?.funded && !route.contested.theftWins)) &&
    (old.income?.cadence === "automatic_start_of_turn" || old.investment) &&
    old.removal.funded?.netCostIfTrashed != null &&
    old.removal.funded?.payable &&
    old.removal.funded.cashSpent === 0 &&
    old.effort.trashCredits > old.spent + old.activation
  ) {
    const matches = tied.filter((r) => {
      const p = r.placement,
        path = choice.options[r.index]?.outlook;
      return (
        p &&
        p.source === old.source &&
        p.server !== old.server &&
        !p.reserved &&
        !p.effort.iceProtection &&
        p.activation === old.activation &&
        p.spent === old.spent &&
        p.removal.withoutRez?.payable &&
        p.removal.withoutRez.netCostIfTrashed ===
          old.removal.funded!.netCostIfTrashed &&
        path?.stop === "turn_complete" &&
        path.after.free === base.after.free &&
        path.steps.length === base.steps.length &&
        path.steps.slice(1).every((s) => s.type === "gain_credit")
      );
    });
    if (matches.length === 1)
      return {
        linearLeaders: tied.map((r) => r.index),
        selected: matches[0]!.index,
        target: "asset" as const,
        method: "trash_effort" as const,
        comparisons: [
          { against: prior.index, criterion: "preserve_score_site", delta: 1 },
        ],
      };
  }
  if (old.effort.trashCredits > old.spent + old.activation) return;
  // A passive effect survives a move of the same card only if its
  // projected benefit is preserved. Compare the affordable break both
  // before and after activation. No runner expenditure is guaranteed.
  if (
    old.removal.withoutRez &&
    !old.removal.funded &&
    old.supportRisk &&
    old.impact?.length
  ) {
    const alternatives = tied.flatMap((row) => {
      const p = row.placement;
      if (
        !p ||
        p.source !== old.source ||
        p.reserved ||
        p.spent > old.spent ||
        p.activation !== old.activation ||
        !p.supportRisk ||
        p.supportRisk.terminal !== old.supportRisk!.terminal ||
        p.supportRisk.maximum > old.supportRisk!.maximum ||
        p.supportRisk.exposure > old.supportRisk!.exposure
      )
        return [];
      const cold = p.removal.funded,
        active = p.removal.afterActivation;
      if (!cold || !active) return [];
      // The same passive support can make its own walls worth rezzing.
      // Compare the funded response, not a guaranteed payment. A cold
      // wall the Runner breaks for free has no independent deterrent.
      const certain = Math.min(cold.cashSpent, active.cashSpent);
      const assisted =
        certain === 0 &&
        active.rez <= p.supportRisk.freeAfterDefense &&
        active.cashSpent >= active.rez &&
        p.impact?.some((x) => x.site === p.server)
          ? active.cashSpent
          : 0;
      const extra = Math.max(certain, assisted);
      return extra > 0
        ? [
            {
              row,
              extra,
              cost: Math.max(cold.rez, active.rez),
              assisted: extra > certain,
            },
          ]
        : [];
    });
    alternatives.sort(
      (a, b) =>
        b.extra - a.extra || a.cost - b.cost || a.row.index - b.row.index,
    );
    const best = alternatives[0];
    if (best)
      return {
        linearLeaders: tied.map((r) => r.index),
        selected: best.row.index,
        target: "asset" as const,
        method: "trash_effort" as const,
        comparisons: [
          {
            against: prior.index,
            criterion: best.assisted ? "activated_break" : "funded_break",
            delta: best.extra,
          },
        ],
      };
  }
  // Retain a defense whose activation can prevent a loss or lower
  // exposure. A cheaper trash alone must not overrule it.
  if (
    !old.income &&
    (!old.impact ||
      (old.impact.length &&
        (!old.supportRisk ||
          old.supportRisk.maximum < prior.attack.maximum ||
          old.supportRisk.exposure < prior.attack.exposure ||
          (prior.attack.terminal && !old.supportRisk.terminal))))
  )
    return;
  const better = tied.filter((row) => {
    const p = row.placement;
    if (
      !p ||
      p.reserved ||
      p.spent > old.spent ||
      p.activation === undefined ||
      p.spent + p.activation > old.spent + old.activation! ||
      p.effort.route === "unknown"
    )
      return false;
    const useful =
      p.source === old.source ||
      (p.income?.cadence === "finite_pool" &&
        p.income.payoutCreditsPerExecution >
          p.income.payoutActionCost + p.activation &&
        p.income.finitePoolCredits >= p.income.payoutCreditsPerExecution);
    return (
      useful &&
      (p.effort.route === "funded_ice" ||
        p.effort.route === "visible_protected" ||
        (p.effort.trashCredits > old.effort.trashCredits &&
          (p.effort.route === "not_visible_payable" ||
            (p.effort.fundingClicks !== null && p.effort.fundingClicks > 0))))
    );
  });
  if (better.length !== 1) return;
  const winner = better[0]!;
  return {
    linearLeaders: tied.map((r) => r.index),
    selected: winner.index,
    target: "asset" as const,
    method: "trash_effort" as const,
    comparisons: [
      {
        against: prior.index,
        criterion: "trash_credits",
        delta: winner.placement!.effort.trashCredits - old.effort.trashCredits,
      },
    ],
  };
}

// Two orders of the same single HQ installation and basic credit can
// jointly beat the prior. Require the exact same ICE, payments and result.
export function preparedHandTie(tied: Price[], prior: Price) {
  if (tied.length !== 2 || tied.includes(prior)) return;
  const [install, cash] = [
    tied.find((r) => r.endings?.[0]?.path[0] === "install_card"),
    tied.find((r) => r.endings?.[0]?.path[0] === "gain_credit"),
  ];
  if (
    !install?.handTempo ||
    !cash?.handTempo ||
    install.attack.terminal ||
    JSON.stringify(install.handTempo) !== JSON.stringify(cash.handTempo) ||
    JSON.stringify(install.attack) !== JSON.stringify(cash.attack) ||
    JSON.stringify(install.components) !== JSON.stringify(cash.components)
  )
    return;
  const same = (r: Price, order: string) =>
    r.endings?.some(
      (end) =>
        end.total === r.total &&
        end.path.join(",") === order &&
        JSON.stringify(end.handTempo) === JSON.stringify(r.handTempo),
    );
  if (
    !same(install, "install_card,gain_credit") ||
    !same(cash, "gain_credit,install_card")
  )
    return;
  return {
    linearLeaders: tied.map((r) => r.index),
    selected: install.index,
    target: "hq" as const,
    method: "same_hq_preparation" as const,
    comparisons: [
      { against: cash.index, criterion: "same_endpoint", delta: 0 },
    ],
  };
}
type TurnChoice = {
  options: readonly CentralOption[];
  bindings: readonly { action: string }[];
};

// Compare the same protected project at the same deadline. A spare
// click could also earn one basic credit. Compare both margins after
// that alternative use, without spending hypothetical income on ICE.
function scoreMargin(row: Price) {
  const p = row.schedule,
    use = p?.opportunity;
  if (
    !p?.progress ||
    !use?.sameInstalledAgenda ||
    p.gainDebt ||
    p.funding ||
    row.attack.terminal ||
    use.rdFollowUp?.status === "funded"
  )
    return;
  return use.spareCredits + use.spareClicks;
}

// Apply only after the specialised comparisons. A tie between better
// alternatives cannot promote a worse recommendation. A tied incumbent
// retains its plan unless an equivalent cash or ICE line frees more money.
export function fundedTurnTie(
  tied: Price[],
  prior: Price,
  choice: TurnChoice,
  preStage2 = false,
  provedImprovement = false,
) {
  if (tied.length < 2) return;
  const { options, bindings } = choice;
  const base = options[prior.index]!.outlook;
  if (base?.stop !== "turn_complete") return;
  const incumbent = tied.includes(prior);
  const head = base.steps[0]!;
  const margin =
    incumbent && head.type === "advance_card" && base.steps.length === 1
      ? scoreMargin(prior)
      : undefined;
  if (
    incumbent &&
    margin === undefined &&
    head.type !== "gain_credit" &&
    !(head.type === "play_operation" && head.cashAfter > base.before.cash) &&
    !(
      head.type === "install_card" &&
      base.after.ice > base.before.ice &&
      head.credits > 0 &&
      !head.inactiveRoot
    )
  )
    return;
  // An exposed installation may have paid for its extra risk by scoring
  // earlier. Use the same approval against the incumbent and all best
  // holds of that copy. The diagnostic leaders after a veto have no proof.
  const contested =
    provedImprovement &&
    !preStage2 &&
    tied.every(
      (r) =>
        r.total > prior.total + 1e-9 &&
        r.protected === false &&
        r.contested &&
        !r.hqTransfer &&
        options[r.index]!.provider === "score" &&
        options[r.index]!.investment === "install_card",
    );
  const viable = tied.filter((r) => {
    const end = options[r.index]!.outlook;
    return (
      end?.stop === "turn_complete" &&
      end.after.free >= 0 &&
      (r.protected !== false || contested) &&
      r.hqTransfer !== "unproved" &&
      (!r.attack.terminal || prior.attack.terminal) &&
      r.attack.maximum <= prior.attack.maximum &&
      (r.attack.exposure <= prior.attack.exposure || contested) &&
      (!incumbent || freesCredits(end, base)) &&
      (margin === undefined ||
        (end.steps.length === 1 &&
          end.steps[0]!.type === "play_operation" &&
          end.after.cash > base.before.cash &&
          r.schedule?.kind === prior.schedule?.kind &&
          r.schedule?.jointRez === prior.schedule?.jointRez &&
          scoreMargin(r) !== undefined &&
          scoreMargin(r)! > margin))
    );
  });
  if (!viable.length) return;
  const outlook = (r: Price) => options[r.index]!.outlook!;
  // When the leading lines preserve the same earlier use, the joint
  // payment is known. A generic cash surplus before that payment or an
  // investment for its own sake cannot decide this comparison.
  const site = viable[0]!.fort;
  const commonUse =
    !preStage2 &&
    site?.status === "protected" &&
    site.earlier > 0 &&
    viable.every(
      ({ fort }) =>
        fort?.status === "protected" &&
        fort.site === site.site &&
        fort.earlier === site.earlier &&
        fort.earlierScores === site.earlierScores &&
        fort.earlierIncome === site.earlierIncome,
    );
  // With the same measured finish, put the investment before a plain
  // credit. A new priority on the next click can displace the investment.
  const invests = (r: Price) =>
    Number(outlook(r).steps[0]!.type !== "gain_credit");
  function difference(a: Price, b: Price) {
    let criterion = "equal";
    const delta = compareTurnEnds(
      { outlook: outlook(a) },
      { outlook: outlook(b) },
      (key) => {
        criterion = key;
      },
    );
    if (delta) return { criterion, delta };
    if (margin !== undefined) {
      const net = scoreMargin(a)! - scoreMargin(b)!;
      if (net) return { criterion: "score_margin", delta: net };
    }
    if (
      commonUse &&
      a.fort?.status === "protected" &&
      b.fort?.status === "protected"
    ) {
      const remaining = a.fort.funds - b.fort.funds;
      return {
        criterion: remaining ? "fort_funds" : "stable_action",
        delta: remaining,
      };
    }
    const free = outlook(a).after.free - outlook(b).after.free;
    if (free) return { criterion: "free_credits", delta: free };
    const first = invests(a) - invests(b);
    if (first) return { criterion: "investment_first", delta: first };
    return { criterion: "stable_action", delta: 0 };
  }
  const best = viable.reduce((a, b) => {
    const { delta } = difference(a, b);
    if (delta) return delta > 0 ? a : b;
    return bindings[a.index]!.action < bindings[b.index]!.action ? a : b;
  });
  return {
    linearLeaders: tied.map((r) => r.index),
    selected: best.index,
    method: "funded_turn" as const,
    target: "turn_complete" as const,
    // The final risk check may name a different best hold.
    ...(contested ? { installRisk: compareRisk(best, prior) } : {}),
    comparisons: tied
      .filter((r) => r !== best)
      .map((r) => ({
        against: r.index,
        ...(viable.includes(r) || r === prior
          ? difference(best, r)
          : { criterion: "not_comparable", delta: 0 }),
      })),
  };
}

type SwitchContext = {
  pointsNeeded?: number | undefined;
  centralOptions?: readonly CentralOption[] | undefined;
  ending?: CentralOption | undefined;
  independentActions?: boolean;
  freeComparison?: boolean;
  soleRd?: boolean;
};

type SwitchReview = {
  reason: "change" | "unfunded" | "increased_risk" | "hq_transfer_unproved";
  risk?: ReturnType<typeof compareRisk>;
  rdRace?: true;
  beyondVictory?: { pointsNeeded: number };
  removesCentralLoss?: { pointsNeeded: number };
};

// An excluded endpoint can still be evidence against a contested install.
// Always check the full set of holds, before grouping equivalent commands.
export function reviewPlanSwitch(
  winner: Price,
  prior: Price,
  rows: readonly Price[],
  { pointsNeeded, centralOptions, independentActions, soleRd, freeComparison, ending }: SwitchContext,
): SwitchReview {
  if (winner.hqTransfer === "unproved")
    return { reason: "hq_transfer_unproved" };
  if (winner.protected === false) {
    if (!winner.contested) return { reason: "unfunded" };
    const risk = contestedRisk(winner, prior, rows);
    const reason = risk.allowed
      ? "change"
      : risk.reason === "shortfall"
        ? "unfunded"
        : "increased_risk";
    return { reason, risk };
  }
  if (soleRd && acceptsRdRace(winner, prior))
    return { reason: "change", rdRace: true };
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
  // In a free comparison of two funded central stops, a lower maximum
  // below the victory threshold removes the immediate loss. Exposure
  // already contributed to the ranking and cannot veto that same gain.
  const removesLoss =
    freeComparison &&
    independentActions &&
    !soleRd &&
    pointsNeeded !== undefined &&
    pointsNeeded > 0 &&
    prior.centralTarget !== winner.centralTarget &&
    secured(prior) &&
    secured(winner) &&
    before.terminal &&
    before.maximum >= pointsNeeded &&
    !after.terminal &&
    after.maximum < pointsNeeded &&
    winner.total > prior.total &&
    centralOptions &&
    [winner, prior].every((row) => {
      const offer = row === winner && ending ? ending : centralOptions[row.index];
      return (
        offer?.provider === "defense" &&
        offer.investment === "install_card" &&
        offer.site === row.centralTarget &&
        offer.outlook?.stop === "turn_complete" &&
        offer.outlook.after.free >= 0 &&
        offer.outlook.after.attack === row.attack
      );
    });
  if (removesLoss && after.exposure > before.exposure)
    return {
      reason: "change",
      removesCentralLoss: { pointsNeeded: pointsNeeded! },
    };
  const increased =
    (after.maximum > before.maximum && !beyondVictory) ||
    after.exposure > before.exposure ||
    (after.terminal && !before.terminal);
  return {
    reason: increased ? "increased_risk" : "change",
    ...(beyondVictory ? { beyondVictory: { pointsNeeded } } : {}),
  };
}

// A blocked high score cannot veto a separate, proved improvement. When
// none exists, preserve the original veto and its concrete evidence. The
// transfer check also applies outside Maestro's free comparison.
export function eligiblePlanPrices(
  rows: Price[],
  reference: number,
  comparison?: SwitchContext,
) {
  const transfer = transferRankingRows(distinctInstallations(rows, reference), reference);
  const prior = rows.find((row) => row.index === reference);
  const rejected: { index: number; reason: string }[] = [];
  if (!prior || !comparison)
    return { ...transfer, rejected, provedImprovement: false };
  const eligible = transfer.eligible.filter((row) => {
    if (row.total <= prior.total + 1e-9) return true;
    const review = reviewPlanSwitch(row, prior, rows, comparison);
    if (review.reason === "change") return true;
    rejected.push({ index: row.index, reason: review.reason });
    return false;
  });
  if (!eligible.some((row) => row.total > prior.total + 1e-9))
    return { ...transfer, rejected: [], provedImprovement: false };
  return { ...transfer, eligible, rejected, provedImprovement: true };
}

// Preserve a last funded winning route on an otherwise equal offer.
// Never turn the conditional clock into a promise of protection.
function deadlineTie(tied: Price[], prior: Price, turn: TurnChoice) {
  if (
    tied.length < 2 ||
    !tied.includes(prior) ||
    prior.lastStart ||
    !tied.some((r) => r.lastStart)
  )
    return;
  const previous = turn.options[prior.index]?.outlook?.after.horizon?.scoring;
  if (
    previous?.status !== "known" ||
    previous.installed.length ||
    !previous.held.length ||
    previous.held.some(
      (q) =>
        q.status !== "known" ||
        q.kind !== "none" ||
        !q.deadline ||
        q.deadline.slack >= 0,
    )
  )
    return;
  const choices = tied.filter(
    (r) =>
      r.lastStart &&
      r.attack.maximum <= prior.attack.maximum &&
      r.attack.exposure <= prior.attack.exposure &&
      (!r.attack.terminal || prior.attack.terminal),
  );
  const winner = choices.sort(
    (a, b) =>
      a.attack.exposure - b.attack.exposure ||
      (a.attack.remote ?? 1) - (b.attack.remote ?? 1) ||
      a.lastStart!.credits - b.lastStart!.credits ||
      (turn.bindings[a.index]!.action < turn.bindings[b.index]!.action
        ? -1
        : turn.bindings[a.index]!.action === turn.bindings[b.index]!.action
          ? 0
          : 1),
  )[0];
  if (!winner) return;
  return {
    linearLeaders: tied.map((r) => r.index),
    selected: winner.index,
    target: "score_fort" as const,
    method: "last_funded_start" as const,
    comparisons: [
      { against: prior.index, criterion: "remaining_draws", delta: 1 },
    ],
  };
}

export function rankCorpPlans(
  rows: Price[],
  reference: number,
  pointsNeeded?: number,
  centralOptions?: readonly CentralOption[],
  iceAt?: IceAt,
  independentActions = false,
  soleRd = false,
  reviewedIndex?: number,
  freeComparison = false,
  turn?: TurnChoice,
  commands?: readonly number[],
  preStage2 = false,
): {
  reason: string;
  rdRace?: true;
  rows: Price[];
  leaders: number[];
  risk?: ReturnType<typeof compareRisk>;
  tieBreak?: NonNullable<
    ReturnType<
      | typeof centralTie
      | typeof transferSiteTie
      | typeof scoreRezTie
      | typeof fundedRdTie
      | typeof deadlineTie
      | typeof preparedFortTie
      | typeof continuationTie
      | typeof placementTie
      | typeof preparedHandTie
      | typeof fundedSearchTie
      | typeof protectedAdvanceTie
      | typeof fundedTurnTie
    > | NonNullable<ReturnType<typeof protectedScoreInsteadOfSearch>>["tie"]
  >;
  beyondVictory?: { pointsNeeded: number };
  removesCentralLoss?: { pointsNeeded: number };
  economicTie?: NonNullable<ReturnType<typeof compareEconomicTie>>;
  transferRiskExcluded?: { index: number; reason: string }[];
  switchExcluded?: { index: number; reason: string }[];
  switchThreshold?: number;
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
  const context = { pointsNeeded, centralOptions, independentActions, soleRd, freeComparison };
  const compare = freeComparison && !preStage2 && !soleRd;
  const pool = eligiblePlanPrices(rows, reference, compare ? context : undefined);
  const tied = leadingCommandPrices(pool.eligible, reference, commands);
  const followUp =
    independentActions && !soleRd ? fundedRdTie(tied) : undefined;
  const strategicTie =
    followUp ??
    (compare && independentActions && turn ? deadlineTie(tied, prior, turn) : undefined) ??
    preparedFortTie(tied, prior) ??
    (freeComparison && independentActions && !soleRd
      ? preparedHandTie(tied, prior)
      : undefined) ??
    (tied.length > 1 && centralOptions && !tied.includes(prior)
      ? (centralTie(
          tied,
          prior,
          centralOptions,
          independentActions && !soleRd,
          iceAt,
        ) ?? transferSiteTie(tied, prior, centralOptions, iceAt))
      : independentActions && tied.length > 1
        ? scoreRezTie(tied, prior)
        : undefined);
  const economicTie =
    independentActions && tied.length > 1 && !strategicTie
      ? compareEconomicTie(tied, prior)
      : undefined;
  const tieBreak =
    strategicTie ??
    (!economicTie && freeComparison && independentActions && !soleRd
      ? (continuationTie(tied, prior, reviewedIndex) ??
        placementTie(tied, prior, rows, turn, preStage2) ??
        (turn && fundedTurnTie(tied, prior, turn, preStage2, pool.provedImprovement)))
      : undefined);
  const leaders = tieBreak
    ? [tieBreak.selected]
    : economicTie
      ? [economicTie.selected]
      : tied.map((r) => r.index);
  const order = {
    rows,
    leaders,
    ...(pool.excluded.length ? { transferRiskExcluded: pool.excluded } : {}),
    ...(pool.rejected.length ? { switchExcluded: pool.rejected } : {}),
    ...(compare && prior.centralTarget && prior.attack.terminal && pointsNeeded !== undefined
      ? { switchThreshold: pointsNeeded }
      : {}),
    ...(tieBreak ? { tieBreak } : {}),
    ...(economicTie ? { economicTie } : {}),
  };
  if (leaders.length !== 1) return { reason: "tie", ...order };
  const winner = tied.find((row) => row.index === leaders[0])!;
  if (winner === prior) return { reason: "reference", ...order };
  return { ...reviewPlanSwitch(winner, prior, rows, context), ...order };
}
