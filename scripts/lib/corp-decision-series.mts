import assert from "node:assert/strict";
import { maestroPlanCompetition } from "../../packages/ai/src/runtime/maestro";
import type { PrivateCorpReport } from "../corp-decision-report.mts";
import { hash } from "../corp-paired-decks.mts";
import { reviewDecision, type Diagnosis } from "./corp-decision-questions.mts";

type AuditWindow = NonNullable<PrivateCorpReport["audit"]>["windows"][number];

export function readGame(input: PrivateCorpReport & { digest: string }) {
  const { digest, ...r } = input;
  assert(digest === hash(r), "series:invalid_digest");
  const { audit, decks, startBinding, windows } = r;
  assert(
    r.schema === "corp-private-comparison-v1" &&
      /^[a-f0-9]{40}$/.test(r.version) &&
      typeof r.matchId === "string" &&
      r.matchId.length > 0 &&
      r.start &&
      decks?.runner &&
      decks.corp &&
      startBinding &&
      r.termination === "game_result" &&
      r.result?.winner &&
      r.replay?.baseline === true &&
      r.replay.details === true &&
      audit &&
      audit.steps.length === r.actions &&
      audit.windows.length === windows.length &&
      windows.length > 0,
    "series:incomplete",
  );
  assert.equal(typeof r.standard, "boolean");
  assert.deepEqual(
    r.maestro,
    r.standard ? undefined : maestroPlanCompetition,
    "series:mode",
  );
  for (const [i, w] of windows.entries()) {
    const c: AuditWindow = audit.windows[i]!;
    const e: AuditWindow["executed"] = c.executed;
    assert(
      w.index >= 0 &&
        w.index < r.actions &&
        (i === 0 || windows[i - 1]!.index < w.index) &&
        c.index === w.index &&
        e.side === "corp" &&
        e.index === w.index &&
        e.version === w.version &&
        e.action === w.execution.action &&
        e.type === w.execution.command &&
        e.selection === w.execution.selection &&
        e.stateHashAfter === w.execution.hash &&
        hash(e) === audit.steps[e.index] &&
        w.observation.index === w.index &&
        w.observation.version === w.version &&
        w.observation.procedure ===
          (r.standard ? "reference" : "plan_competition"),
      "series:command_binding",
    );
    assert.deepEqual(
      c.resolution,
      w.execution.resolution,
      "series:plan_binding",
    );
  }
  return {
    start: r.start,
    matchId: r.matchId,
    startBinding,
    decks,
    version: r.version,
    variant: r.standard ? ("Oldboy" as const) : ("Maestro H" as const),
    actions: r.actions,
    result: r.result,
    control: r.control,
    digest,
    rows: windows.map((w) => reviewDecision(w, windows)),
  };
}
export type Game = ReturnType<typeof readGame>;
type Participant = Pick<
  Game,
  "variant" | "version" | "start" | "decks" | "startBinding" | "matchId"
>;
export function pairedGames(games: Participant[]) {
  assert(games.length > 0, "series:no_input");
  const starts = new Map<string, Participant[]>(),
    bindings = new Set<string>();
  for (const g of games) {
    assert.equal(g.version, games[0]!.version, "series:version");
    const pair = starts.get(g.start) ?? [];
    if (!pair.length) {
      assert(!bindings.has(g.startBinding), "series:repeated_deal");
      bindings.add(g.startBinding);
    } else {
      assert(
        !pair.some((other) => other.variant === g.variant),
        "series:duplicate",
      );
      assert.equal(g.matchId, pair[0]!.matchId, "series:match");
      assert.equal(g.startBinding, pair[0]!.startBinding, "series:seeds");
      assert.deepEqual(g.decks, pair[0]!.decks, "series:decks");
    }
    pair.push(g);
    starts.set(g.start, pair);
  }
  for (const pair of starts.values())
    assert.equal(pair.length, 2, "series:missing_partner");
  return starts.size;
}

export const questions = [
  "score",
  "priority",
  "income",
  "exposure",
  "search",
  "fort",
] as const;
export type Question = (typeof questions)[number];
export function tally(rows: Diagnosis[], key: Question) {
  const relevant = rows.filter((r) => r[key].opportunity);
  const hits = relevant.filter((r) => r[key].affected);
  // The unit is a decision, not a row, target, card title or game.
  const risk = (list: Diagnosis[]) => ({
    points: list.reduce((sum, r) => sum + (r.exposure.points ?? 0), 0),
    missing: list.filter((r) => r.exposure.points === null).length,
    terminal: list.filter((r) => r.exposure.terminal === true).length,
  });
  return {
    opportunities: relevant.length,
    affected: hits.length,
    open: relevant.filter((r) => r[key].open).length,
    atRisk: risk(relevant),
    affectedRisk: risk(hits),
  };
}

export function series(games: Game[]) {
  const pairs = pairedGames(games);
  const variants = (["Oldboy", "Maestro H"] as const).map((variant) => {
    const plays = games.filter((g) => g.variant === variant);
    const rows = plays.flatMap((g) => g.rows);
    const count = (test: (r: Diagnosis) => boolean) => rows.filter(test).length;
    return {
      variant,
      actions: plays.reduce((n, g) => n + g.actions, 0),
      decisions: rows.length,
      questions: questions.map((key) => ({ key, ...tally(rows, key) })),
      objections: count((r) => r.score.objection),
      bounded: count((r) => r.score.affected),
      funding: count((r) => r.score.fundingGap),
      reentered: count((r) => r.score.reentered),
      executed: count((r) => r.score.executedAfterObjection),
      excluded: count((r) => r.score.excluded),
      p3: count((r) => !!r.priority.priority),
      duel: count((r) => r.priority.duel),
      prior: count((r) => r.priority.finding === "already_excluded"),
      reserves: count((r) => r.income.reserve),
      risk: count((r) => r.income.risk),
      payments: count((r) => !!r.income.payment),
      search: count((r) => r.search.canSearch),
      offered: count((r) =>
        r.search.trial.some(
          (x) => x.retained && x.assessment?.stage === "route",
        ),
      ),
      slow: count((r) => r.search.slow && r.search.opportunity),
      funded: count((r) =>
        r.fort.routes.some(
          (x) =>
            x.lost &&
            x.alternatives.some(
              (a) => a.competing && a.funded && a.progress === "progress",
            ),
        ),
      ),
      preempted: count((r) => r.fort.routes.some((x) => x.lost)),
      execution: count((r) => r.fort.routes.some((x) => x.executed)),
    };
  });
  return { version: games[0]!.version, pairs, variants, games };
}
