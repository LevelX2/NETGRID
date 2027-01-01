// Offline, once all 192 development starts have both journals and a receipt.
// node --import tsx scripts/meister-spielvergleich.mts <folder> <plan digest>
import assert from "node:assert/strict";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { hash } from "./corp-paired-decks.mts";
import type { Run } from "./meister-zwischen/capture.mts";
import {
  designStarts,
  load,
  modes,
  type Manifest,
} from "./meister-zwischen/design.mts";
import { paired, read } from "./meister-zwischen/pair.mts";

const methods = modes.compare;
const N = 8 * 4 * 6;
const z95 = 1.959963984540054;
const filename = "spielvergleich.json";

type Counts = { plus: number; zero: number; minus: number };

// P(+1)=(q+d)/2, P(-1)=(q-d)/2, P(0)=1-q. Under a fixed difference
// d the log likelihood is concave in q. Bisect its derivative only in
// the open interval so zero cells and boundary maxima need no pseudocount.
function constrainedSwitchRate({ plus, zero, minus }: Counts, d: number) {
  let lo = Math.abs(d),
    hi = 1;
  for (let i = 0; i < 60; i++) {
    const q = (lo + hi) / 2;
    if (q === lo || q === hi) break;
    const derivative = plus / (q + d) + minus / (q - d) - zero / (1 - q);
    if (derivative > 0) lo = q;
    else hi = q;
  }
  return (lo + hi) / 2;
}

export function pairedScore95(counts: Counts) {
  const { plus, zero, minus } = counts;
  assert([plus, zero, minus].every((n) => Number.isSafeInteger(n) && n >= 0));
  const n = plus + zero + minus;
  if (!n) return null;
  const estimate = (plus - minus) / n;
  function bound(outside: number) {
    let inside = estimate;
    // Cross multiplication also covers zero variance at d = 0 or ±1.
    for (let i = 0; i < 60; i++) {
      const d = (inside + outside) / 2;
      if (d === inside || d === outside) break;
      const variance = constrainedSwitchRate(counts, d) - d * d;
      if (n * (estimate - d) ** 2 <= z95 ** 2 * variance) inside = d;
      else outside = d;
    }
    return inside * 100;
  }
  return {
    differencePp: 100 * estimate,
    lowerPp: bound(-1),
    upperPp: bound(1),
  };
}

type Outcome = Pick<Run["result"], "winner" | "kind">;
type Pair = Record<(typeof methods)[number], Outcome>;

function frequencies(keys: string[]) {
  const counts: Record<string, number> = Object.create(null);
  for (const key of keys) counts[key] = (counts[key] ?? 0) + 1;
  return counts;
}

export function winSummary(rows: readonly Pair[], lossBoundaryPp: -2 | -5) {
  const complete = rows.filter((p) => {
    assert(
      methods.every(
        (m) => p[m].kind === "game_result" || p[m].kind === "action_limit",
      ),
      "meister:technical_failure",
    );
    return methods.every((m) => p[m].kind === "game_result");
  });
  const counts: Counts = { plus: 0, zero: 0, minus: 0 };
  let referenceWins = 0,
    candidateWins = 0;
  for (const pair of complete) {
    const a = pair.pre_stage_2.winner === "corp",
      b = pair.uniform.winner === "corp";
    if (a) referenceWins++;
    if (b) candidateWins++;
    counts[a === b ? "zero" : b ? "plus" : "minus"]++;
  }
  const score95 = pairedScore95(counts);
  const n = complete.length;
  return {
    planned: rows.length,
    scored: n,
    excludedAtLimit: rows.length - n,
    corpWins: { pre_stage_2: referenceWins, uniform: candidateWins },
    corpWinPct: n
      ? {
          pre_stage_2: (100 * referenceWins) / n,
          uniform: (100 * candidateWins) / n,
        }
      : null,
    winnersFromReferenceToCandidate: frequencies(
      complete.map((p) => p.pre_stage_2.winner + "/" + p.uniform.winner),
    ),
    counts,
    score95,
    lossBoundaryPp,
    stopForLoss: score95 ? score95.upperPp < lossBoundaryPp : null,
  };
}

function checkPlan(plan: Manifest, digest: string, files: string[]) {
  assert.equal(plan.digest, digest, "meister:unexpected_plan");
  assert.equal(
    hash({ ...designStarts("compare", N, plan.salt), version: plan.version }),
    digest,
    "meister:design",
  );
  const starts = plan.starts.map((d) => d.start);
  for (const key of ["id", "seed", "simulationRngSeed"] as const)
    assert.equal(
      new Set(starts.map((s) => s[key])).size,
      N,
      "meister:duplicate_" + key,
    );
  const cells = Object.values(
    frequencies(starts.map((s) => s.corp + "/" + s.runner)),
  );
  assert(
    cells.length === 32 && cells.every((n) => n === 6),
    "meister:unbalanced",
  );
  assert(!files.includes(filename), "meister:already_evaluated");
  const failures = files.filter(
    (f) => f === "STOP.json" || f.endsWith(".failure"),
  );
  assert(!failures.length, "meister:technical_stop:" + failures.join(","));
  // No result file is opened before the complete fixed sample is present.
  const expected = new Set(
    starts.flatMap(({ id }) => [
      id + ".json",
      ...methods.map((m) => id + "-" + m + ".json.gz"),
    ]),
  );
  for (const file of files) {
    if (/^meister-.*\.json(?:\.gz)?$/.test(file))
      assert(expected.delete(file), "meister:unexpected_record:" + file);
  }
  assert(!expected.size, "meister:missing_files:" + expected.size);
}

export function checkRun(g: Run, limit: number) {
  const { result: r, journal } = g;
  assert(
    r.replay === true && r.actions > 0 && r.actions <= limit,
    "meister:replay_or_actions",
  );
  if (r.kind === "game_result") {
    assert(
      ["corp", "runner", "draw"].includes(r.winner) && r.reason,
      "meister:outcome",
    );
  } else {
    assert(
      r.kind === "action_limit" &&
        r.actions === limit &&
        r.winner === "action_limit_reached" &&
        r.reason === undefined,
      "meister:limit",
    );
  }
  assert(
    journal.every(
      (x, i) =>
        x.index === i &&
        x.state &&
        x.input &&
        x.memory &&
        x.after &&
        x.step &&
        x.binding &&
        Number.isInteger(x.random),
    ),
    "meister:journal",
  );
  let previous = -1;
  for (const w of g.windows) {
    const x = journal[w.index];
    assert(
      w.index > previous &&
        x?.side === "corp" &&
        x.action === w.action &&
        x.type === w.type &&
        Number.isFinite(w.elapsed) &&
        w.elapsed >= 0,
      "meister:window:" + w.index,
    );
    previous = w.index;
  }
}

function inspectPair(folder: string, plan: Manifest, i: number) {
  const { start, order } = plan.starts[i]!;
  const a = read(folder, plan, i, "pre_stage_2"),
    b = read(folder, plan, i, "uniform");
  checkRun(a, plan.limit);
  checkRun(b, plan.limit);
  const runs = { pre_stage_2: a, uniform: b };
  const prefix = paired(a, b);
  const receipt = JSON.parse(
    readFileSync(join(folder, start.id + ".json"), "utf8"),
  );
  const expected = {
    plan: plan.digest,
    id: start.id,
    ...prefix,
    result: order.map((method) => {
      assert(method !== "reference");
      return { method, ...runs[method].result };
    }),
  };
  assert.equal(hash(receipt), hash(expected), "meister:receipt");
  // A memory or binding difference can precede a different state or have
  // no effect on any state. Include a trailing unmatched action on either arm.
  let firstStateIndex: number | null = null;
  for (let j = 0; j < Math.max(a.journal.length, b.journal.length); j++) {
    if (a.journal[j]?.state !== b.journal[j]?.state) {
      firstStateIndex = j;
      break;
    }
  }
  if (firstStateIndex === null) {
    const { ms: _a, ...left } = a.result,
      { ms: _b, ...right } = b.result;
    assert.equal(hash(left), hash(right), "meister:inconsistent_outcomes");
  } else {
    assert(
      prefix.first && prefix.first.index <= firstStateIndex,
      "meister:state_before_first_difference",
    );
  }
  const first = prefix.first;
  return {
    id: start.id,
    corp: start.corp,
    runner: start.runner,
    pre_stage_2: a.result,
    uniform: b.result,
    pairedMain: prefix.paired,
    first: first
      ? {
          index: first.index,
          kind: first.kind,
          memoryChanges: first.memoryChanges,
        }
      : null,
    firstStateIndex,
    elapsed: {
      pre_stage_2: a.windows
        .filter((w) => w.type !== "end_turn")
        .map((w) => w.elapsed),
      uniform: b.windows
        .filter((w) => w.type !== "end_turn")
        .map((w) => w.elapsed),
    },
  };
}

function decisionTimes(times: number[]) {
  const n = times.length;
  times.sort((a, b) => a - b);
  const at = (p: number) => (n ? times[Math.ceil(n * p) - 1]! : null);
  return { n, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) };
}

function evaluate(folder: string, digest: string) {
  const plan = load(folder);
  checkPlan(plan, digest, readdirSync(folder));
  const rows = plan.starts.map(({ start }, i) => {
    try {
      return inspectPair(folder, plan, i);
    } catch (cause) {
      throw new Error("meister:invalid_pair:" + start.id, { cause });
    }
  });
  const overall = winSummary(rows, -2);
  function byList(side: "corp" | "runner") {
    return [...new Set(rows.map((r) => r[side]))].map((id) => ({
      id,
      name: plan.decks[id]!.name,
      ...winSummary(
        rows.filter((r) => r[side] === id),
        -5,
      ),
    }));
  }
  const byCorp = byList("corp"),
    byRunner = byList("runner");
  const groups = [overall, ...byCorp, ...byRunner];
  const stateChanges = rows.filter((r) => r.firstStateIndex !== null);
  const firstKind = (row: (typeof rows)[number]) => row.first?.kind ?? "same";
  const arms = Object.fromEntries(
    methods.map((m) => [
      m,
      {
        endReasons: frequencies(
          rows.map((r) => {
            const result = r[m];
            return result.kind === "game_result"
              ? result.winner + "/" + result.reason
              : result.kind;
          }),
        ),
        limitStarts: rows
          .filter((r) => r[m].kind === "action_limit")
          .map((r) => r.id),
        decisionMs: decisionTimes(rows.flatMap((r) => r.elapsed[m])),
      },
    ]),
  );
  return {
    phase: plan.phase,
    digest,
    version: plan.version,
    limit: plan.limit,
    methodology: {
      direction:
        "Corp-Sieg mit uniform minus Corp-Sieg mit pre_stage_2. Unentschieden zählen als kein Corp-Sieg.",
      sample:
        "Einmalige Auswertung von 192 Entwicklungsstarts. Bei Aktionslimit ohne Spielende entfällt das ganze Paar nur aus der Siegwertung. Kein Ersatz.",
      interval:
        "Zweiseitiges gepaartes 95-%-Scoreintervall in Prozentpunkten. Inversion mit P(±1)=(q±d)/2, P(0)=1−q und unter |d|≤q≤1 für jedes d geschätztem q.",
      criticalValue: z95,
      scope:
        "Unabhängige Starts im festgelegten Entwicklungsmix angenommen. Jede Liste ist eine eigene Entwicklungsgruppe. Einzelintervalle ohne Mehrfachkorrektur. Keine Aussage zu ungesehenen Familien oder Gleichwertigkeit.",
      stop: "Stopp bei oberer Intervallgrenze unter −2 Prozentpunkten insgesamt oder unter −5 je Liste. Erst in der Schlussprüfung zählen ein Gewinn von mindestens drei Prozentpunkten und eine Untergrenze über null als Spielstärkenachweis.",
      timing:
        "Simulator ab fertiger Eingabe. Alle Corp-Hauptentscheidungen ohne end_turn einschließlich limitierter Verläufe. Empirische Quantile nach Rang ceil(p×n). Keine Zeitabbrüche.",
      divergence:
        "Erster Unterschied bei gleicher Vorgeschichte und erster verschiedener Zustands-Hash getrennt, Indizes ab null.",
    },
    technicalFailures: 0,
    overall,
    byCorp,
    byRunner,
    stopForLoss: groups.some((g) => g.stopForLoss)
      ? true
      : groups.every((g) => g.scored > 0)
        ? false
        : null,
    arms,
    trajectories: {
      pairedMain: rows.reduce((sum, r) => sum + r.pairedMain, 0),
      first: frequencies(rows.map(firstKind)),
      differentStates: stateChanges.length,
      differentStatesByFirst: frequencies(stateChanges.map(firstKind)),
    },
    pairs: rows.map(({ elapsed, ...p }) => p),
  };
}

if (import.meta.main) {
  const [folder, digest, ...rest] = process.argv.slice(2);
  assert(
    folder && digest && !rest.length,
    "meister-spielvergleich.mts <folder> <plan digest>",
  );
  const report = evaluate(folder, digest);
  const destination = join(folder, filename);
  writeFileSync(destination, JSON.stringify(report, null, 2) + "\n", {
    flag: "wx",
  });
  console.log(destination, report.overall, { stopForLoss: report.stopForLoss });
}
