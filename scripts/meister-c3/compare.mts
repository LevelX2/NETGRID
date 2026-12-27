import assert from "node:assert/strict";
import { hash } from "../corp-paired-decks.mts";
import { cohort } from "./cohort.mts";
import { root, read } from "./development.mts";
import type { assessCorpAgendaWindowRisk } from "../../packages/ai/src/corp/defense/corp-agenda-window-risk";

const { targets, guards } = cohort(Number(process.argv[2]));
type Target = (typeof targets)[number];
type Game = Target["game"];
type Event = {
  i: number;
  side: string;
  turn: number;
  type: string;
  definition?: number;
  site?: string;
  hqBefore: number;
  hqAfter: number;
  cashBefore: number;
  cashAfter: number;
  source: string;
  cost: Game["audit"]["windows"][number]["executed"]["cost"];
  arrivals: {
    side: string;
    id: string;
    definition: number;
    atOrigin: boolean;
  }[];
};
type Path = {
  skip: boolean;
  origin: number;
  decision: Game["audit"]["windows"][number];
  result: Game["result"];
  audit: Game["audit"];
  closures: { i: number; general: number; due?: number }[];
  events: Event[];
  firstRunner: null | {
    i: number;
    turn: number;
    free: number | null;
    general: number;
    hq: number;
    risk: ReturnType<typeof assessCorpAgendaWindowRisk>;
    alternatives?: string[];
    command?: string;
    restricted?: number;
  };
};
function summarize(t: Target, p: Path, skip: boolean) {
  const { game, change: c } = t;
  const k = c.index,
    b = (skip ? c.previous : c.picked).binding;
  assert.equal(p.skip, skip);
  assert.equal(p.result.replay, true);
  assert.equal(p.result.actions, p.audit.steps.length);
  if (!skip) {
    assert.deepEqual(p.result, game.result);
    assert.deepEqual(p.audit, game.audit);
  } else
    assert.equal(
      p.audit.steps.findIndex((s, i) => s !== game.audit.steps[i]),
      k,
    );
  const w = p.audit.windows.find((x) => x.index === k)!;
  assert.deepEqual(w, p.decision);
  assert.equal(
    w.executed.input,
    game.audit.windows.find((x) => x.index === k)!.executed.input,
  );
  assert.equal(w.executed.action, b.action);
  assert.equal(w.resolution.kind, "plan");
  assert.equal(w.resolution.planId, b.plan);
  assert.equal(w.resolution.candidateId, b.candidate);
  assert.equal(w.root, b.root);
  assert.equal(hash(w.executed), p.audit.steps[k]);
  const v = p.firstRunner;
  if (
    !v ||
    v.risk.knowledge !== "known" ||
    v.free === null ||
    p.result.kind !== "game_result"
  )
    return null;
  const r = v.risk,
    events = p.events;
  assert.equal(v.free, v.general - r.jointRezCredits);
  assert.equal(v.turn, p.origin + 1);
  const first = events.find((e) => e.i === v.i)!;
  assert.equal(first.side, "runner");
  assert.equal(first.turn, v.turn);
  assert.equal(r.stateVersion, w.executed.version + v.i - k);
  if (v.command !== undefined) {
    assert.equal(v.command, p.audit.steps[v.i]);
    assert(v.alternatives && v.restricted !== undefined);
  }
  assert.equal(first.cashBefore, v.general + (v.restricted ?? 0));
  assert.equal(events[v.i - k - 1]!.cashAfter, first.cashBefore);
  assert.equal(first.cost.before.credits, r.runnerCredits);
  if (v.alternatives)
    assert(
      v.alternatives.includes(first.type) &&
        v.alternatives.includes("gain_credit") &&
        v.alternatives.length > 1,
    );
  else
    assert(
      ["draw_card", "start_run", "play_event"].includes(first.type) &&
        p.closures[0]?.i === v.i - 1,
    );
  assert.equal(first.hqBefore, v.hq);
  for (const [j, e] of events.entries()) {
    assert.equal(e.i, k + j);
    if (j > 0) {
      assert.equal(e.cashBefore, events[j - 1]!.cashAfter);
      assert.equal(e.hqBefore, events[j - 1]!.hqAfter);
    }
    if (e.side === "corp") {
      assert.equal(e.cashBefore, e.cost.before.credits);
      assert.equal(e.cashAfter, e.cost.after.credits);
    }
    const rez = e.cost.rez;
    if (rez)
      assert.deepEqual(
        e.cost,
        p.audit.payments.find((x) => x.index === e.i)!.cost,
      );
  }
  const segment = events.filter((e) => e.turn <= p.origin + 2);
  const end = segment.at(-1)!;
  assert(
    end.i === p.result.actions - 1 ||
      events[segment.length]!.turn === p.origin + 3,
  );
  const action = (e: Event) =>
    [e.type, e.definition, e.site].filter(Boolean).join(".");
  return {
    intervening: events
      .filter((e) => e.i < v.i && e.turn === v.turn)
      .map(action),
    general: v.general,
    reserve: r.jointRezCredits,
    free: v.free,
    hq: v.hq,
    exposure: r.conditionalPointExposure,
    maximum: r.maximumAccessiblePoints,
    terminal: r.terminalAccessPossible,
    hqAccess: r.servers.find((s) => s.serverId === "hq"),
    rdAccess: r.servers.find((s) => s.serverId === "rd"),
    due: p.closures.map((c) => c.due ?? 0),
    clicks: w.executed.cost.before.clicks,
    line: segment.filter((e) => e.turn === p.origin).map(action),
    installations: segment
      .filter((e) => e.side === "corp" && e.type === "install_card")
      .map((e) => [
        e.turn - p.origin,
        e.source,
        e.definition,
        e.site,
        e.cost.journal.credits,
      ]),
    activations: segment
      .filter(
        (e) =>
          e.side === "corp" &&
          (e.cost.rez ||
            ["rez_ice", "decline_rez", "rez_card"].includes(e.type)),
      )
      .map((e) => ({
        index: e.i,
        turn: e.turn - p.origin,
        type: e.type,
        source: e.source,
        definition: e.definition,
        journal: e.cost.journal.credits,
        before: e.cashBefore,
        after: e.cashAfter,
        payment: e.cost.rez,
      })),
    arrivals: events.flatMap((e) =>
      e.arrivals.map((a) => [
        e.turn - p.origin,
        e.type,
        a.side,
        a.id,
        a.definition,
        a.atOrigin,
      ]),
    ),
    result: p.result.points,
    winner: p.result.winner,
  };
}
for (const t of [...targets, ...guards.slice(0, 1)]) {
  const pair = read(
    root + "/pairs/" + t.game.start.id + "-" + t.change.index + ".json",
  );
  assert.equal(pair.source, hash(t.game));
  assert.deepEqual(pair.change, t.change);
  assert.equal(pair.control.origin, pair.comparison.origin);
  const a = summarize(t, pair.control, false),
    b = summarize(t, pair.comparison, true);
  if (
    process.argv.includes("--check-swaps") &&
    a &&
    b &&
    a.general !== b.general
  ) {
    assert.throws(
      () =>
        summarize(
          t,
          { ...pair.control, firstRunner: pair.comparison.firstRunner },
          false,
        ),
      assert.AssertionError,
    );
    assert.throws(
      () =>
        summarize(
          t,
          { ...pair.comparison, firstRunner: pair.control.firstRunner },
          true,
        ),
      assert.AssertionError,
    );
    console.error("rejected exchanged readings", t.key);
  }
  const financeAndRisk =
    a &&
    b &&
    b.free >= a.free + 1 &&
    b.exposure <= a.exposure &&
    b.maximum <= a.maximum &&
    (!b.terminal || a.terminal);
  console.log(
    JSON.stringify({
      key: t.key,
      corp: t.corp,
      guard: !t.change.match,
      financeAndRisk,
      control: a,
      comparison: b,
    }),
  );
}
