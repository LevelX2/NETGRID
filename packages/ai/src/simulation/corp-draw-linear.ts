import type { AiDecisionInput } from "@netgrid/shared";
import {
  assessCorpAgendaWindowRisk,
  type AgendaRiskNotes,
} from "../corp/defense/corp-agenda-window-risk";
import { inspectAgendaDefenseSets } from "../corp/defense/corp-agenda-window-alternatives";
import type { ExactProbability } from "../runtime/corp-score-protection-assessment";
import { linearPositionValue } from "./corp-linear-comparison";
import { scoreSchedule, scoringTurns } from "./corp-score-schedule";

// Only the bound agenda earns timing/potential. All threatened agendas enter
// the same defense quote, with one budget for the runner and one for the corp.
export function priceDrawPosition(
  current: AiDecisionInput,
  server: string,
  points: number,
  advances: number,
  afterScore: number,
  clicks: number,
  inspectHq = false,
  scoreHorizon = false,
) {
  const view = current.playerView;
  const { own, opponent, agendaPointsToWin: target } = view;
  const turns = own.corpFutureFlexibleClicks;
  const draws = scoreHorizon ? scoringTurns(view) : own.stackOrRdCount;
  if (!turns || !draws) return open("missing_horizon");
  if (own.agendaPoints >= target || opponent.agendaPoints >= target)
    return open("terminal");
  const reserve = advances + afterScore;
  if (
    ![clicks, points, advances, afterScore, reserve, ...turns].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    )
  )
    throw Error("corp_draw:linear_terms");
  // With the horizon trial, defense must be affordable NOW. Only later
  // development may use the flexible actions in the projected Corp turns.
  const notes: AgendaRiskNotes = new WeakMap();
  const risk = assessCorpAgendaWindowRisk(
    current,
    scoreHorizon ? 0 : Math.min(reserve, own.credits),
    undefined,
    notes,
  );
  const at = server === "hq" ? ("hq" as const) : ("fort" as const);
  const price = (
    attack: {
      rez: number;
      maximum: number;
      exposure: number;
      terminal: boolean;
    },
    targetAccess?: ExactProbability,
  ) => {
    const free = own.credits - attack.rez;
    const affordable = at === "fort" && free >= reserve;
    const schedule =
      scoreHorizon && at === "fort"
        ? scoreSchedule(
            advances,
            afterScore,
            free,
            turns,
            draws,
            own.corpCreditGainDebt ?? 0,
          )
        : undefined;
    const next = schedule
      ? schedule.kind === "next"
      : affordable && advances <= turns[0];
    const second = schedule
      ? schedule.kind === "second"
      : affordable && !next && advances <= turns[0] + turns[1] && draws >= 2;
    const potential = Math.min(points, target - own.agendaPoints);
    const { kind, components } = linearPositionValue(
      {
        points: own.agendaPoints,
        runnerPoints: opponent.agendaPoints,
        free,
        clicks,
        overload: Math.max(0, own.gripOrHq.length - own.maxHandSize),
        nextTurn: Number(next),
        secondTurn: Number(second),
        horizon: {
          draws,
          nextPoints: next ? potential : 0,
          secondPoints: second ? potential : 0,
        },
        attack,
      },
      target,
      scoreHorizon ? 0 : reserve,
    );
    return {
      status: "known" as const,
      at,
      kind,
      attack,
      ...((at === "fort" || inspectHq) && targetAccess ? { targetAccess } : {}),
      reserve,
      balance: free - reserve,
      components,
      total: Object.values(components).reduce((a, b) => a + b, 0),
    };
  };
  if (risk.knowledge === "known")
    return price(
      {
        rez: risk.jointRezCredits,
        maximum: risk.maximumAccessiblePoints,
        exposure: risk.conditionalPointExposure,
        terminal: risk.terminalAccessPossible,
      },
      risk.servers.find((s) => s.serverId === server)?.accessProbability,
    );
  // When locally preferred defenses compete, enumerate the permitted sets
  // through Defense. Each row has its own freshly quoted attacks and bill.
  const bill = notes.get(risk);
  if (bill?.kind !== "joint_budget") return open(risk.reason);
  const sets = inspectAgendaDefenseSets(current, server, bill);
  if (sets.kind === "limit") return open("rez_set_limit");
  const incomplete = sets.rows.find((row) => row.kind === "open");
  if (incomplete) return open(incomplete.reason);
  const options = sets.rows.flatMap((row) =>
    row.kind === "quoted"
      ? [
          {
            ...price(
              {
                rez: row.rez,
                maximum: row.maximum,
                exposure: row.exposure,
                terminal: row.terminal,
              },
              row.access,
            ),
            defense: {
              shortBy: bill.shortfall,
              mask: row.mask,
              selected: row.selected.map(({ server, credits }) => ({
                server,
                credits,
              })),
            },
          },
        ]
      : [],
  );
  if (!options.length) return open("no_joint_defense");
  return { status: "alternatives" as const, options };
}

const open = (reason: string) => ({ status: "open" as const, reason });
export type DrawQuote = ReturnType<typeof priceDrawPosition>;
type Price = Exclude<DrawQuote, { status: "alternatives" }>;
type Path =
  | { status: "open"; reason: string }
  | { status: "unreachable"; reason: string; linear?: DrawQuote }
  | { status: "reached"; linear: DrawQuote };
type Lane = "credit" | "keep" | "install" | "play_operation" | "funding";
export type Components = Extract<Price, { status: "known" }>["components"];
// One decision to play, followed by a new choice after each possible redraw.
// The expectation may cover several agenda locations and distinct defenses.
type Expected = {
  status: "expected";
  at: "conditional";
  total: number;
  components: Components | null;
  withoutThreat: number;
  combinations: number;
  holdRequiresDiscard: number;
  extraCreditWeight?: { chosen: number; tied: number };
  weight: number;
};
export type DrawOptions = {
  lane: Lane;
  price: Price | Expected;
  extraCredit?: true;
  secondCredit?: true;
  before?: "agenda" | "ice" | "operation";
}[];
export type ClickComparison = { options: DrawOptions; withCredit: DrawOptions };
export function compareFinalClick(
  lane: Lane,
  options: DrawOptions,
  extra: DrawQuote[],
): ClickComparison {
  const follow = extra.flatMap((linear) =>
    drawOptions(lane, { status: "reached", linear }).map((option) => ({
      ...option,
      extraCredit: true as const,
    })),
  );
  return { options, withCredit: [...options, ...follow] };
}

export function drawOptions(lane: Lane, path: Path, hold?: DrawQuote) {
  function expand(quote: DrawQuote) {
    const offers: Price[] =
      quote.status === "alternatives" ? quote.options : [quote];
    return offers.map((price) => ({ lane, price }));
  }
  if (path.status === "open")
    return [...expand(open(path.reason)), ...(hold ? expand(hold) : [])];
  // No legal ICE offer is an absent alternative, never a zero-value action.
  if (path.status === "unreachable" && !path.linear) {
    if (path.reason !== "no_ice_offer") throw Error("corp_draw:unpriced_path");
    return [];
  }
  const options = expand(path.linear!);
  if (hold) options.push(...expand(hold));
  return options;
}

type Group = { definitionId: number; copies: number; options: DrawOptions };
const epsilon = 1e-9;

export function bestDrawOption(options: DrawOptions, omitThreat = false) {
  if (!options.length) throw Error("corp_draw:missing_line");
  const scores = [];
  for (const [
    index,
    { lane, price, extraCredit, secondCredit, before },
  ] of options.entries()) {
    if (price.status === "open") return open(price.reason);
    const total = !omitThreat
      ? price.total
      : price.status === "expected"
        ? price.withoutThreat
        : price.total - price.components.threat;
    if (!Number.isFinite(total)) throw Error("corp_draw:linear_score");
    scores.push({
      index,
      lane,
      at: price.at,
      ...(extraCredit ? { extraCredit } : {}),
      ...(before ? { before } : {}),
      ...(secondCredit ? { secondCredit } : {}),
      total,
      components: price.components,
    });
  }
  const total = Math.max(...scores.map((s) => s.total));
  const top = scores.filter((s) => total - s.total <= epsilon);
  const leaders = top.map(
    ({ total: _total, components: _parts, ...leader }) => leader,
  );
  // Different tied paths can have the same total for different reasons.
  // Leave their attribution open instead of choosing one by insertion order.
  const first = top[0]!.components;
  const components =
    !omitThreat &&
    first &&
    top.every((s) =>
      (Object.keys(first) as (keyof Components)[]).every(
        (k) => s.components?.[k] === first[k],
      ),
    )
      ? first
      : null;
  return { status: "known" as const, total, leaders, components };
}

function preference(margin: number) {
  return Math.abs(margin) <= epsilon
    ? ("tie" as const)
    : margin > 0
      ? ("draw_card" as const)
      : ("gain_credit" as const);
}

// The second decision depends on the visible result of a hypothetical draw.
// The first compares its copy-weighted expectation to the guaranteed credit.
// A partial inventory or an unknown legal option cannot decide the comparison.
export function priceProtectionDraw(
  remaining: number,
  creditOptions: DrawOptions,
  groups: readonly Group[],
) {
  if (!Number.isSafeInteger(remaining) || remaining <= 0)
    throw Error("corp_draw:linear_population");
  const credit = bestDrawOption(creditOptions);
  let covered = 0,
    quoted = 0,
    sum = 0;
  const seen = new Set<number>();
  const cases = groups.map(({ definitionId, copies, options }) => {
    if (
      !Number.isSafeInteger(copies) ||
      copies <= 0 ||
      seen.has(definitionId) ||
      (covered += copies) > remaining
    )
      throw Error("corp_draw:linear_population");
    seen.add(definitionId);
    const choice = bestDrawOption(options);
    if (choice.status === "known") {
      sum += choice.total * copies;
      quoted += copies;
    }
    return { definitionId, copies, options, choice };
  });
  const result = { remaining, covered, quoted, creditOptions, credit, cases };
  if (credit.status === "open" || quoted !== remaining)
    return {
      ...result,
      ...open(
        credit.status === "open"
          ? credit.reason
          : covered < remaining
            ? "incomplete_draw_population"
            : "open_draw_path",
      ),
      draw: null,
      margin: null,
      preference: null,
    };
  const draw = sum / remaining;
  const margin = draw - credit.total;
  const parts = credit.components;
  let contributions: Components | null = parts ? { ...parts } : null;
  if (parts && contributions) {
    for (const k of Object.keys(parts) as (keyof Components)[]) {
      let delta = 0;
      for (const { copies, choice } of cases) {
        if (choice.status !== "known" || !choice.components) {
          contributions = null;
          break;
        }
        delta += copies * (choice.components[k] - parts[k]);
      }
      if (!contributions) break;
      contributions[k] = delta / remaining;
    }
  }
  if (
    contributions &&
    Math.abs(Object.values(contributions).reduce((a, b) => a + b, 0) - margin) >
      epsilon
  )
    throw Error("corp_draw:margin_mismatch");
  // Re-optimize each continuation, including the credit path, for this check.
  function withoutThreat(options: DrawOptions) {
    const value = bestDrawOption(options, true);
    if (value.status !== "known") throw Error("corp_draw:missing_control");
    return value.total;
  }
  const reduced =
    groups.reduce((n, g) => n + g.copies * withoutThreat(g.options), 0) /
      remaining -
    withoutThreat(creditOptions);
  return {
    ...result,
    status: "known" as const,
    draw,
    margin,
    contributions,
    preference: preference(margin),
    withoutThreat: { margin: reduced, preference: preference(reduced) },
  };
}
