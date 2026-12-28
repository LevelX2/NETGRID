import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { hash } from "../corp-paired-decks.mts";
import {
  readGame,
  series,
  pairedGames,
  type Game,
} from "../lib/corp-decision-series.mts";
import type { PrivateCorpReport } from "../corp-decision-report.mts";

const folder = "docs/Berichte/Projekt-Meister/B2.1";
const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const { digest, ...plan } = read(join(folder, "Manifest.json"));
assert.equal(hash(plan), digest);
const prefix = process.argv[2];
assert(prefix && /^[A-Za-z0-9-]+$/.test(prefix));
const save = (suffix: string, value: unknown) =>
  writeFileSync(
    join(folder, prefix + "-" + suffix + ".json"),
    JSON.stringify(value),
    { flag: "wx" },
  );
type Report = PrivateCorpReport & { digest: string };
type Side = "standard" | "maestro";
type Deal = {
  start: {
    id: string;
    corp: string;
    runner: string;
    seed: string;
    simulationRngSeed: string;
  };
  binding: string;
  deckHashes: { corp: string; runner: string };
  pilot: boolean;
  first: Side;
};
const deals: Deal[] = plan.deals.filter((s: Deal) => !s.pilot);
assert.equal(deals.length, 80);
const pairRows: Record<string, unknown>[] = [],
  screens: Record<string, unknown>[] = [];
const incomplete: Record<string, unknown>[] = [];
const modes = ["standard", "maestro"] as const;
const samples: { deal: Deal; mode: Side; game: Game; times: number[] }[] = [];
function readBound(deal: Deal, mode: Side) {
  const sub = join(folder, deal.start.id.slice(-3));
  assert.deepEqual(read(join(sub, "Start.json")), deal);
  const rec = read(join(sub, mode + ".json"));
  assert.equal(rec.manifest, digest);
  assert.equal(rec.mode, mode);
  const r: Report = read(join(rec.path, "Entscheidungen.json"));
  assert.equal(r.version, plan.version);
  assert.equal(r.start, deal.start.id);
  assert.equal(r.start, r.matchId);
  assert.deepEqual(r.decks, deal.deckHashes);
  assert.equal(
    r.startBinding,
    hash([
      deal.start.seed,
      deal.start.simulationRngSeed,
      deal.deckHashes.corp,
      deal.deckHashes.runner,
    ]),
  );
  assert.equal(r.startBinding, deal.binding);
  assert.equal(r.standard, mode === "standard");
  assert.equal(r.digest, rec.digest);
  const { digest: proof, ...body } = r;
  assert.equal(hash(body), proof);
  assert.equal(r.actions, rec.actions);
  assert.equal(r.termination, rec.outcome);
  assert.equal(r.limit, plan.maxActions);
  assert(
    r.replay?.baseline &&
      r.replay.details &&
      r.actions === r.audit?.steps.length,
  );
  assert.equal(r.mainDecisionMs?.length, r.windows.length);
  r.windows.forEach((w, i) => {
    const t = r.mainDecisionMs![i]!;
    assert(t.index === w.index && Number.isFinite(t.ms) && t.ms >= 0);
  });
  return r;
}

function screen(deal: Deal, r: Report) {
  return r.windows.map((w, i) => {
    const d = w.decision,
      c = d?.competition;
    const prev = r.windows[i - 1];
    const executedHead = (x: typeof w) => {
      const r = x.execution.resolution;
      return r.kind === "plan"
        ? x.observation.heads.find(
            (h) =>
              h.candidate === r.candidateId && h.action === x.execution.action,
          )
        : undefined;
    };
    const head = executedHead(w);
    const prevHead = prev && executedHead(prev);
    const selected = d?.options.find((x) => x.index === d.selected);
    const source = d?.options.find((x) => x.index === d.reference);
    const different = !!(
      selected &&
      source &&
      selected.binding.action !== source.binding.action
    );
    const projects = new Set(
      w.scoreRoutes.filter((x) => x.feasible).map((x) => x.agenda),
    );
    const multi = projects.size > 1;
    const alternative = d?.options.some(
      (x) =>
        x.goal === "score" &&
        x.command === "install_card" &&
        x.binding.action !== w.execution.action,
    );
    const afterFunding = !!(
      prevHead?.need &&
      prevHead.executor === "corp.economy" &&
      prev?.turn === w.turn
    );
    return {
      start: r.start,
      variant: r.standard ? "Oldboy" : "H",
      corp: deal.start.corp,
      runner: deal.start.runner,
      index: w.index,
      turn: w.turn,
      clicks: w.clicks,
      credits: w.credits,
      executed: w.execution.command,
      action: w.execution.action,
      beneficiary: head?.beneficiary,
      executor: head?.executor,
      afterFunding,
      previousNeed: afterFunding ? prevHead?.need : null,
      differentRoot:
        afterFunding && head !== undefined && prevHead?.root !== head.root,
      switched:
        afterFunding &&
        head !== undefined &&
        prevHead?.root !== head.root &&
        w.clicks > 0 &&
        w.execution.command !== "end_turn" &&
        (d?.options.length ?? 0) > 1 &&
        !d?.block,
      prevScoreProjectReoffered:
        afterFunding &&
        !!prevHead &&
        w.observation.heads.some(
          (h) =>
            h.root === prevHead.root && h.beneficiary === "corp.score_agenda",
        ),
      multi,
      alternative: !!alternative,
      reason: c?.reason,
      block: d?.block,
      reference: d?.reference,
      selected: d?.selected,
      leaders: c?.leaders,
      different,
      priceable: !!c?.rows,
      tieOutside:
        c?.reason === "tie" &&
        d?.reference !== undefined &&
        d.reference !== null &&
        c.leaders.length > 0 &&
        !c.leaders.some((x) => x === d.reference),
      options: d?.options.map((x) => [
        x.index,
        x.goal,
        x.provider,
        x.command,
        x.binding.site,
        x.after?.free,
      ]),
    };
  });
}
const quantile = (a: number[], p: number) => {
  const sorted = [...a].sort((a, b) => a - b);
  if (!a.length) return null;
  if (p === 0.5 && a.length % 2 === 0)
    return (sorted[a.length / 2 - 1]! + sorted[a.length / 2]!) / 2;
  return sorted[Math.ceil(a.length * p) - 1];
};
for (const deal of deals) {
  const n = deal.start.id.slice(-3);
  const missing = modes.filter(
    (b) => !existsSync(join(folder, n, b + ".json")),
  );
  if (missing.length) {
    incomplete.push({ n, missing });
    continue;
  }
  try {
    const old = readBound(deal, "standard"),
      h = readBound(deal, "maestro");
    if ([old, h].some((r) => r.termination !== "game_result")) {
      incomplete.push({
        n,
        outcomes: [old, h].map((r) => [
          r.termination,
          r.actions,
          r.result?.winner,
        ]),
      });
      continue;
    }
    const a = readGame(old),
      b = readGame(h);
    pairedGames([a, b]);
    const oldRows = screen(deal, old),
      hRows = screen(deal, h);
    const steps = old.audit!.steps,
      hs = h.audit!.steps;
    let at = 0;
    while (at < steps.length && at < hs.length && steps[at] === hs[at]) at++;
    const same = at === steps.length && at === hs.length;
    if (same) assert.equal(old.finalHash, h.finalHash);
    const left = old.audit!.windows.find((x) => x.index === at)?.executed;
    const right = h.audit!.windows.find((x) => x.index === at)?.executed;
    pairRows.push({
      n,
      corp: deal.start.corp,
      runner: deal.start.runner,
      first: deal.first,
      old: a.result,
      h: b.result,
      identical: same,
      firstDifference: same ? null : at,
      sameInput: left && right ? left.input === right.input : null,
      firstActions: [left?.action, right?.action],
      bound: [a.digest, b.digest],
    });
    samples.push(
      {
        deal,
        mode: "standard",
        game: a,
        times: old.mainDecisionMs!.map((t) => t.ms),
      },
      {
        deal,
        mode: "maestro",
        game: b,
        times: h.mainDecisionMs!.map((t) => t.ms),
      },
    );
    screens.push(...oldRows, ...hRows);
  } catch (e) {
    incomplete.push({ n, error: String(e).slice(0, 320) });
  }
}
save("Status", incomplete);
if (samples.length) {
  const complete = series(samples.map((s) => s.game));
  const summary = (group: typeof samples) =>
    modes.map((mode) => {
      const plays = group.filter((s) => s.mode === mode),
        times = plays.flatMap((s) => s.times);
      return {
        mode,
        played: plays.length,
        wins: plays.filter((s) => s.game.result.winner === "corp").length,
        points: plays.reduce((n, s) => n + s.game.result.points.corp, 0),
        stolen: plays.reduce((n, s) => n + s.game.result.stolenPoints, 0),
        median: quantile(times, 0.5),
        p95: quantile(times, 0.95),
      };
    });
  const decks = [
    ...new Set(deals.flatMap((d) => [d.start.corp, d.start.runner])),
  ].map((id) => {
    const group = samples.filter(
      (s) => s.deal.start.corp === id || s.deal.start.runner === id,
    );
    return {
      id,
      outcomes: summary(group),
      variants: group.length ? series(group.map((s) => s.game)).variants : [],
    };
  });
  const totals = summary(samples);
  save("Paare", pairRows);
  save("Sichtung", screens);
  save("Entscheidungen", complete.games);
  save("Vergleich", {
    manifest: digest,
    version: plan.version,
    pairs: complete.pairs,
    totals,
    variants: complete.variants,
    decks,
  });
  console.log(complete.pairs, totals);
}
console.log(
  "Incomplete",
  incomplete.length,
  incomplete.filter((x) => x.error).slice(0, 3),
);
if (incomplete.some((x) => x.error)) process.exitCode = 1;
