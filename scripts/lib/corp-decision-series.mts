import assert from "node:assert/strict";
import { matchesIcePriority } from "../../packages/ai/src/simulation/corp-ice-destination-explanation";
import { maestroPlanCompetition } from "../../packages/ai/src/runtime/maestro";
import type { PrivateCorpReport } from "../corp-decision-report.mts";
import { hash } from "../corp-paired-decks.mts";
import { reviewDecision, type Diagnosis } from "./corp-decision-questions.mts";

type AuditWindow = NonNullable<PrivateCorpReport["audit"]>["windows"][number];

export function checkProcedures(
  standard: boolean,
  windows: PrivateCorpReport["windows"],
  audit: NonNullable<PrivateCorpReport["audit"]>,
) {
  // A prepared but unpriced pair has no entry in the comparison trace.
  const ice = audit.iceDestinations ?? [];
  let compared = 0;
  for (const [k, w] of windows.entries()) {
    const procedure = w.observation.procedure;
    const priority = w.observation.icePriority;
    const band = w.defense?.band.decision;
    if (!standard && procedure === "ice_destination") {
      const row = ice[compared++];
      assert(
        row &&
          w.clicks === 2 &&
          !priority &&
          w.iceDestination &&
          !w.decision &&
          row.index === w.index &&
          row.version === w.version &&
          row.execution === w.iceDestination.execution,
        "series:ice_execution",
      );
      assert.deepEqual(row.result, w.iceDestination.result, "series:ice_price");
      assert.deepEqual(row.result, band?.iceDestination, "series:ice_price");
      const d = w.iceDestination;
      const actual = audit.windows[k]!.executed;
      const installed = w.defense?.installation?.command;
      const target =
        row.result.status === "open"
          ? null
          : row.result.choice === "fort"
            ? band?.scoreInstall?.fort
            : band?.centralTarget;
      assert(
        band?.scoreInstall &&
          band.version === w.version &&
          d.target === target &&
          (!installed ||
            (installed.action === actual.action &&
              installed.site === actual.site)) &&
          d.appliedTarget ===
            (installed?.source === band.scoreInstall.ice ? actual.site : null),
        "series:ice_execution",
      );
      const started =
        row.execution !== "abstained" && row.execution !== "other_plan";
      if (started) {
        assert(
          row.result.status !== "open" &&
            actual.selection === "direct" &&
            actual.type === "install_card" &&
            installed?.source === band.scoreInstall.ice &&
            actual.action ===
              (row.result.choice === "fort"
                ? band.scoreAction
                : band.actions[0]) &&
            actual.site === target,
          "series:ice_execution",
        );
      }
      const step = windows[k + 1];
      const next = audit.windows[k + 1]?.executed;
      const adjacent =
        started &&
        step &&
        next &&
        next.index === w.index + 1 &&
        next.version === w.version + 1 &&
        step.turn === w.turn;
      const command =
        adjacent &&
        step.observation.legal.find((a) => a.action === next.action);
      if (adjacent) {
        assert(
          command && command.type === next.type && command.site === next.site,
          "series:ice_execution",
        );
        assert.deepEqual(
          d.next,
          { index: next.index, command, selection: next.selection },
          "series:ice_execution",
        );
      } else assert.equal(d.next, null, "series:ice_execution");
      if (row.execution === "confirmed") {
        assert.deepEqual(
          w.observation.plannedFollowUps,
          command && [{ source: command.source, server: command.site }],
          "series:ice_execution",
        );
      }
      assert.equal(
        row.execution === "confirmed",
        !!command &&
          next?.selection === "direct" &&
          command.action === w.observation.iceFollowUpAction,
        "series:ice_execution",
      );
    } else if (!standard && procedure === "ice_priority") {
      assert(
        !w.iceDestination &&
          !w.decision &&
          matchesIcePriority(w.observation, band, w.binding, w.clicks),
        "series:ice_priority",
      );
    } else {
      assert(
        !priority &&
          !w.iceDestination &&
          !band?.iceDestination &&
          procedure === (standard ? "reference" : "plan_competition"),
        "series:command_binding",
      );
    }
  }
  assert.equal(compared, ice.length, "series:ice_execution");
}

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
  checkProcedures(r.standard, windows, audit);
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
        w.observation.version === w.version,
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
