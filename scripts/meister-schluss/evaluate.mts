// Apply the predeclared analysis once the complete journal audit has passed.
// No file access, running totals or decisions based on simulator durations.
import assert from "node:assert/strict";
import { pairedScore95 } from "../meister-spielvergleich.mts";
import type { Run } from "../meister-zwischen/capture.mts";
import { arms, families, repetitions, size, type Schedule } from "./design.mts";
import { verdict } from "./sensitivity.mts";

type Arm = (typeof arms)[number];
type Plan = Pick<Schedule, "starts" | "roster" | "decks">;
export type FinalRow = {
  id: string;
  corp: string;
  runner: string;
  pre_stage_2: Run["result"];
  reference: Run["result"];
  pairedMain: number;
  first: { index: number; kind: string; memoryChanges: string[] } | null;
  firstStateIndex: number | null;
  elapsed: Record<Arm, number[]>;
};

function frequencies(keys: string[]) {
  const counts = new Map<string, number>();
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  return Object.fromEntries(counts);
}

function orderedRows(plan: Plan, rows: readonly FinalRow[]) {
  assert.equal(plan.starts.length, size, "meister:final_plan_size");
  assert.equal(rows.length, size, "meister:final_sample_size");
  const { corp, runner } = plan.roster;
  assert.equal(
    new Set([...corp, ...runner]).size,
    2 * families,
    "meister:families",
  );
  assert.equal(Object.keys(plan.decks).length, 2 * families, "meister:decks");
  for (const side of ["corp", "runner"] as const) {
    assert.equal(plan.roster[side].length, families, "meister:family_count");
    for (const id of plan.roster[side]) {
      const deck = plan.decks[id];
      assert(
        deck &&
          deck.side === side &&
          deck.sourceDeckId === id &&
          deck.name &&
          deck.deckHash,
        "meister:family_deck:" + id,
      );
    }
  }

  // A resumed run can finish in a different order. Join exactly once by
  // start ID, retaining plan order for the report and for ties in timing.
  const byId = new Map(rows.map((row) => [row.id, row]));
  assert.equal(byId.size, size, "meister:duplicate_row");
  const cells = families * families;
  const block = new Set<number>();
  const firstBaseline = Array<number>(cells).fill(0);
  const ordered = plan.starts.map(({ start, order }, i) => {
    const { id, corp: c, runner: r } = start;
    const row = byId.get(id);
    assert(row && row.corp === c && row.runner === r, "meister:pair:" + id);
    byId.delete(id);
    const ci = corp.indexOf(c),
      ri = runner.indexOf(r);
    assert(
      ci >= 0 &&
        ri >= 0 &&
        plan.decks[c]!.deckHash === start.corpHash &&
        plan.decks[r]!.deckHash === start.runnerHash,
      "meister:pair_decks:" + id,
    );
    if (i % cells === 0) block.clear();
    const cell = ci * families + ri;
    assert(!block.has(cell), "meister:duplicate_cell:" + id);
    block.add(cell);
    assert(
      order.length === 2 && arms.every((arm) => order.includes(arm)),
      "meister:arms:" + id,
    );
    if (order[0] === "pre_stage_2") firstBaseline[cell]!++;
    return row;
  });
  assert(
    firstBaseline.every((n) => n === repetitions / 2),
    "meister:arm_balance",
  );
  return ordered;
}

function difference(row: FinalRow) {
  for (const arm of arms) {
    const result = row[arm];
    assert(
      result.replay === true &&
        Number.isSafeInteger(result.actions) &&
        result.actions > 0 &&
        result.actions <= 600 &&
        (result.kind === "game_result"
          ? ["corp", "runner", "draw"].includes(result.winner) && result.reason
          : result.kind === "action_limit" &&
            result.actions === 600 &&
            result.winner === "action_limit_reached" &&
            result.reason === undefined),
      "meister:invalid_result:" + row.id + ":" + arm,
    );
  }
  if (arms.some((arm) => row[arm].kind === "action_limit")) return null;
  return (
    Number(row.reference.winner === "corp") -
    Number(row.pre_stage_2.winner === "corp")
  );
}

type Pair = FinalRow & { corpWinDelta: number | null };

function summarize(rows: Pair[], scope: "all" | "family") {
  const scored = rows.filter((row) => row.corpWinDelta !== null);
  const n = scored.length;
  const counts = { plus: 0, zero: 0, minus: 0 };
  const corpWins = { pre_stage_2: 0, reference: 0 };
  for (const row of scored) {
    for (const arm of arms) if (row[arm].winner === "corp") corpWins[arm]++;
    counts[
      row.corpWinDelta === 1
        ? "plus"
        : row.corpWinDelta === -1
          ? "minus"
          : "zero"
    ]++;
  }
  const outcome = verdict(counts, scope);
  const limited = (arm: Arm) =>
    rows.filter((r) => r[arm].kind === "action_limit").length;
  return {
    planned: rows.length,
    scored: n,
    excludedAtLimit: rows.length - n,
    actionLimits: {
      pre_stage_2: limited("pre_stage_2"),
      reference: limited("reference"),
    },
    corpWins,
    corpWinPct: n
      ? {
          pre_stage_2: (100 * corpWins.pre_stage_2) / n,
          reference: (100 * corpWins.reference) / n,
        }
      : null,
    winnersFromBaselineToCandidate: frequencies(
      scored.map((r) => r.pre_stage_2.winner + "/" + r.reference.winner),
    ),
    counts,
    score95: pairedScore95(counts),
    lossBoundaryPp: scope === "all" ? -2 : -5,
    stopForLoss: outcome === "no_data" ? null : outcome === "stop",
    verdict: outcome,
  };
}

function armReport(rows: Pair[], arm: Arm) {
  const times = rows.flatMap((row) =>
    row.elapsed[arm].map((ms, index) => {
      assert(
        Number.isFinite(ms) && ms >= 0,
        "meister:elapsed:" + row.id + ":" + arm,
      );
      return { id: row.id, mainOrdinal: index + 1, ms };
    }),
  );
  times.sort((a, b) => a.ms - b.ms);
  const n = times.length;
  const at = (p: number) => (n ? times[Math.ceil(n * p) - 1]!.ms : null);
  return {
    endReasons: frequencies(
      rows.map((row) => {
        const r = row[arm];
        return r.kind === "game_result" ? r.winner + "/" + r.reason : r.kind;
      }),
    ),
    limitStarts: rows
      .filter((r) => r[arm].kind === "action_limit")
      .map((r) => r.id),
    decisionMs: { n, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) },
    slowest: times.slice(-10).reverse(),
  };
}

export function evaluate(plan: Plan, rows: readonly FinalRow[]) {
  const pairs = orderedRows(plan, rows).map((r) => ({
    ...r,
    corpWinDelta: difference(r),
  }));
  const overall = summarize(pairs, "all");
  const byFamily = (side: "corp" | "runner") =>
    plan.roster[side].map((id) => ({
      id,
      name: plan.decks[id]!.name,
      ...summarize(
        pairs.filter((r) => r[side] === id),
        "family",
      ),
    }));
  const byCorp = byFamily("corp"),
    byRunner = byFamily("runner");
  const groups = [overall, ...byCorp, ...byRunner];
  const decision = groups.some((g) => g.verdict === "stop")
    ? "stop"
    : groups.some((g) => g.verdict === "no_data")
      ? "no_data"
      : overall.verdict;
  const different = pairs.filter((r) => r.firstStateIndex !== null);
  const firstKind = (row: FinalRow) => row.first?.kind ?? "same";
  return {
    decision,
    stopForLoss: decision === "no_data" ? null : decision === "stop",
    methodology: {
      direction:
        "Corp-Sieg mit reference minus Corp-Sieg mit pre_stage_2. Ein Remis zählt als kein Corp-Sieg.",
      sample:
        "Bei 600 Befehlen ohne Ergebnis in einem Arm entfällt das ganze Paar nur aus der Siegwertung. Kein Ersatz.",
      interval:
        "Gepaartes zweiseitiges 95-%-Scoreintervall in Prozentpunkten. Unabhängige Starts im festgelegten Mix angenommen. Einzelintervalle ohne Mehrfachkorrektur.",
      decision:
        "Eine Obergrenze unter −2 Punkten insgesamt oder unter −5 je Familie stoppt den Ausbau. Sonst bleibt der Vergleich bei einer Gruppe ohne wertbare Paare offen. Ein Gewinn erfordert mindestens +3 Punkte insgesamt und eine Untergrenze über null. Ein unklarer Unterschied belegt keine Gleichwertigkeit.",
      timing:
        "Simulator ab fertiger Eingabe. Alle Corp-Hauptentscheidungen ohne end_turn einschließlich limitierter Verläufe, je Partie ab 1 gezählt. Rang ceil(p×n). Keine Zeitabbrüche.",
      divergence:
        "Erster Unterschied bei gleicher Vorgeschichte und erster verschiedener Zustands-Hash getrennt, Indizes ab null.",
    },
    overall,
    byCorp,
    byRunner,
    arms: {
      pre_stage_2: armReport(pairs, "pre_stage_2"),
      reference: armReport(pairs, "reference"),
    },
    trajectories: {
      pairedMain: pairs.reduce((sum, p) => sum + p.pairedMain, 0),
      first: frequencies(pairs.map(firstKind)),
      differentStates: different.length,
      differentStatesByFirst: frequencies(different.map(firstKind)),
    },
    pairs: pairs.map(({ elapsed, ...pair }) => pair),
  };
}
