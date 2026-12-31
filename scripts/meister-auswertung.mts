// Offline only. Compare the full native prefix, retain per-window denominators,
// and count an action-limit record separately from completed games.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { beatsHeldDraw, beatsOtherDraw } from "../packages/ai/src/simulation/corp-hand-outlook";
import { reviewPlanSwitch } from "../packages/ai/src/simulation/corp-plan-ranking";
import { hash } from "./corp-paired-decks.mts";
import type { Window } from "./meister-zwischen/capture.mts";
import { load, modes } from "./meister-zwischen/design.mts";
import { paired, read } from "./meister-zwischen/pair.mts";

type Choice = NonNullable<Window["choice"]>;
const unique = (values: unknown[]) => new Set(values).size;
function frequency(values: string[]) {
  const count: Record<string, number> = Object.create(null);
  for (const key of values) count[key] = (count[key] ?? 0) + 1;
  return count;
}

function command(c: Choice, i: number) {
  const b = c.bindings[i]!;
  // H has no schedule. Retain the actual investment attached to the command.
  const a = c.options[i]!.campaign?.investmentAllocation;
  return JSON.stringify([
    b.action,
    b.invocation,
    b.allocationSource,
    a?.divertedCredits,
  ]);
}

function explainGap(c: Choice) {
  const o = c.options[c.reference]!,
    p = o.outlook,
    q = c.competition!;
  if (q.rows?.some((r) => r.index === c.reference)) return "priced";
  if (o.requiresProjectQuote) return "project_quote";
  if (o.replacesAsset) return "asset_loss";
  if (o.rootActivation === "unpriced" && !p?.steps[0]?.inactiveRoot)
    return "activation";
  if (o.campaign?.investmentAllocation) return "allocation";
  const effect = o.punish?.route?.outcome;
  if (
    effect &&
    (effect.creditsLost > 0 ||
      effect.damage > 0 ||
      effect.hardwareLost > 0 ||
      effect.tags > 0 ||
      p?.stop !== "turn_complete")
  )
    return "punish_effect";
  if (o.provider === "ambush" || o.role === "ambush")
    return "conditional_access";
  if (!p) return "missing_projection";
  if (p.limited) return "limited";
  if (p.stop !== "turn_complete" && p.stop !== "game_over") return p.stop;
  if (p.stop === "turn_complete") {
    if (!p.after.attack || p.after.window !== "measured")
      return "window_" + p.after.window;
    if (p.after.free < 0) return "funds";
  }
  if (!q.rows?.length) return "comparison_" + q.reason;
  return "unpriced";
}

// Verify changes without an ordinary reference price against the original
// draw assessment. The recorder already verifies search-specific receipts.
function drawProof(c: Choice) {
  const q = c.competition;
  if (!q || !("drawReview" in q) || !q.drawReview) return;
  if (
    q.reason === "conditional_draw" &&
    beatsOtherDraw(q.drawReview.draws, c.reference, c.selected)
  )
    return "beatsOtherDraw";
  const retained =
    "tieBreak" in q && q.tieBreak?.method === "retained_plan"
      ? q.tieBreak.selected
      : undefined;
  if (
    q.reason === "change" &&
    beatsHeldDraw(q.drawReview, c.reference, q.leaders, q.rows, retained)
  )
    return "beatsHeldDraw";
}

function tie(c: Choice, commands: (string | number)[]) {
  const q = c.competition!;
  if (q.reason !== "tie") return;
  const leaders = q.leaders.map((i) => {
    const row = q.rows?.find((x) => x.index === i),
      end = c.options[i]?.outlook;
    assert(row, "tie without priced leader");
    // Match by slot and visit, never assign another binding's best endpoint.
    const short = row.endings?.find((e) => e.visit === end?.endVisit);
    return {
      total: row.total,
      slot: i,
      action: c.bindings[i]!.action,
      command: commands[i],
      stop: end?.stop,
      verified:
        !!end &&
        (!row.endings?.length ||
          (!!short && Math.abs(short.total - row.total) < 1e-8)),
      resources: [end?.after.free, end?.after.cash, end?.after.clicks],
      score: [
        end?.after.points,
        end?.after.progress,
        row.schedule?.kind,
        row.schedule?.points,
        row.schedule?.funding,
      ],
      access: [
        row.attack.hq,
        row.attack.rd,
        row.attack.remote,
        row.attack.maximum,
        row.attack.terminal,
        row.attack.exposure,
        end?.after.attack?.rez,
        row.schedule?.access,
      ],
      metrics: [row.components, row.fort, row.hold, row.economicOpportunity],
    };
  });
  const varies = (key: "resources" | "access" | "score" | "metrics") =>
    unique(leaders.map((l) => hash(l[key]))) > 1;
  const incumbent = q.rows?.find((x) => x.index === c.reference);
  const higher =
    !!incumbent && leaders.every((l) => l.total > incumbent.total + 1e-9);
  // A higher linear tie may contain no permissible improvements. Run the
  // same veto against all prices, including the competing holds. Serialized
  // diagnostics cannot certify attack object identity. Flag a case if the
  // central-loss exception would depend on restoring such a reference.
  const switches = higher
    ? q.leaders.map((i) => {
        const row = q.rows!.find((r) => r.index === i)!;
        const turn = q.basis !== "agenda";
        const context = {
          pointsNeeded: "switchThreshold" in q ? q.switchThreshold : undefined,
          independentActions: turn && !!c.independentComparison,
          freeComparison: !c.block && !c.preStage2,
        };
        const review = reviewPlanSwitch(row, incumbent, q.rows!, context);
        if (
          review.reason === "increased_risk" &&
          context.pointsNeeded !== undefined &&
          turn
        ) {
          const linked = [row, incumbent].map((r) => {
            const attack = c.options[r.index]?.outlook?.after.attack;
            if (!attack || hash(attack) !== hash(r.attack)) return r;
            return { ...r, attack };
          });
          const check = reviewPlanSwitch(linked[0]!, linked[1]!, q.rows!, {
            ...context,
            centralOptions: c.options,
          });
          if (check.reason !== review.reason) return "unverified_identity";
        }
        return review.reason;
      })
    : [];
  return {
    actions: unique(leaders.map((l) => l.action)),
    commands: unique(leaders.map((l) => l.command)),
    prior: leaders.some((l) => l.slot === c.reference),
    better: higher,
    switches,
    endpoints: leaders.every(
      (l) =>
        l.verified && (l.stop === "turn_complete" || l.stop === "game_over"),
    ),
    score: varies("score"),
    access: varies("access"),
    resources: varies("resources"),
    other: varies("metrics"),
    leaders: leaders.map((l) => l.slot),
  };
}

function classify(w: Window) {
  const c = w.choice,
    q = c?.competition;
  const ids = c?.bindings.map((_, i) => command(c, i)) ?? [];
  const commands = c?.commandGroups ?? ids;
  const reviews = c?.actionReviews;
  const reason = q?.reason ?? c?.block ?? "missing";
  const base = {
    index: w.index,
    kind: w.kind,
    type: w.type,
    reason,
    elapsed: w.elapsed,
    compare: q?.reason,
    block: c?.block,
    independent: !!c?.independentComparison,
    free: false,
    missing: !c,
    missingReviews: !reviews,
    owner: w.executor,
  };
  if (!c) return base;
  const s = c.bindings[c.selected]!,
    r = c.bindings[c.reference]!,
    o = c.options[c.reference]!,
    p = o.outlook,
    action = reviews?.find((a) => a.action === r.action);
  assert(s && r && c.bindings.length === c.options.length);
  const reviewed = c.bindings.every((b, i) =>
    reviews?.some((x) => x.action === b.action && x.slots.includes(i)),
  );
  const count = unique(commands);
  const required = w.referenceLine?.obligations.requiredObligationIds.filter(
    (id) => !id.startsWith("priority-band:"),
  );
  const named = required?.map((id) => id.split(":")[0]!) ?? [];
  const duty = named.length
    ? named.join("+")
    : r.priority === "P1"
      ? "P1"
      : o.defense?.kind === "generic" && o.defense.pressure === "terminal"
        ? "terminal"
        : !w.referenceLine
          ? "missing_line"
          : "other";
  const changed = c.selected !== c.reference;
  const missing = q && !q.rows?.some((t) => t.index === c.reference);
  const proof = q
    ? [
        "scoreOverSearch",
        "measuredSearch",
        "iceSearch",
        "drawOrder",
        "drawReview",
      ].filter((key) => Object.hasOwn(q, key))
    : [];
  const draw = drawProof(c);
  if (draw) proof.push(draw);
  return {
    ...base,
    bindings: c.bindings.length,
    commands: count,
    actions: unique(c.bindings.map((b) => b.action)),
    reviewed,
    shared: c.bindings.length > count,
    allocations: c.options.filter((o) => !!o.campaign?.investmentAllocation)
      .length,
    sourceOpen:
      !c.commandGroups &&
      c.options.some(
        (o, i) =>
          o.campaign?.investmentAllocation && ids.indexOf(ids[i]!) !== i,
      ),
    commandIdentity: c.commandGroups
      ? c.commandGroups.every((id, i) => id === ids.indexOf(ids[i]!))
      : undefined,
    free: !!q && !c.block && count >= 2 && reviewed,
    slotChanged: changed,
    bindingChanged:
      r.candidate !== s.candidate ||
      r.root !== s.root ||
      r.plan !== s.plan ||
      r.step !== s.step ||
      r.need !== s.need ||
      r.invocation !== s.invocation ||
      r.line !== s.line,
    commandChanged: commands[c.selected] !== commands[c.reference],
    actionChanged: w.action !== r.action,
    executed: w.action === s.action,
    priority: r.priority,
    need: !!r.need,
    site: r.site,
    role: o.role,
    provider: o.provider,
    defense: o.defense?.kind,
    phase: o.defense?.phase,
    named,
    duty,
    review: action?.reason,
    reviewedActionCount: reviews?.length,
    reviews: frequency((reviews ?? []).map((x) => x.reason)),
    excluded: frequency(c.rejected.map((x) => x.reason)),
    gap: q ? explainGap(c) : undefined,
    proof,
    hidden: !!missing,
    priceCount: q?.rows?.length ?? 0,
    conditional:
      !!action &&
      "conditionalValue" in action &&
      action.conditionalValue !== undefined,
    scope: q && "comparisonScope" in q ? q.comparisonScope : undefined,
    rejectedHigher:
      q && "switchExcluded" in q ? q.switchExcluded?.length : undefined,
    excludedEnds: q?.rows?.flatMap((t) =>
      (t.endings ?? []).flatMap((e) =>
        e.excluded ? [{ index: t.index, ...e.excluded }] : [],
      ),
    ),
    limited: p?.limited,
    stop: p?.stop,
    window: p?.after.window,
    attack: !!p?.after.attack,
    freeCredits: p?.after.free,
    overload: p?.after.overload,
    referenceTotal: q?.rows?.find((x) => x.index === c.reference)?.total,
    selectedTotal: q?.rows?.find((x) => x.index === c.selected)?.total,
    tie: q ? tie(c, commands) : undefined,
  };
}

const [folder, dest, max] = process.argv.slice(2);
assert(folder && dest);
const plan = load(folder);
// A stopped block and its rechecks retain their original manifest. A range
// or an explicit ordered list of start numbers never skips a missing pair.
const numbers =
  max?.includes(",")
    ? max.split(",").map(Number)
    : plan.starts.map((_, i) => i + 1).slice(0, max === undefined ? plan.pairs : Number(max));
if (max !== undefined && !max.includes(",")) assert.equal(numbers.length, Number(max));
assert(
  numbers.length > 0 &&
    numbers.every((n, i) =>
      Number.isInteger(n) && n > (numbers[i - 1] ?? 0) && n <= plan.pairs,
    ),
);
const [a, b] = modes[plan.phase];
const result = numbers.map((n) => {
  const i = n - 1;
  const { start } = plan.starts[i]!;
  const left = read(folder, plan, i, a),
    right = read(folder, plan, i, b);
  const prefix = paired(left, right);
  const receipt = JSON.parse(
    readFileSync(join(folder, start.id + ".json"), "utf8"),
  );
  assert.equal(receipt.id, start.id);
  assert.equal(receipt.plan, plan.digest);
  assert.equal(receipt.paired, prefix.paired);
  assert.equal(hash(receipt.first), hash(prefix.first));
  // A later game event can differ after the prefix has ended. That is
  // reach, not a second comparison of two decisions at the same position.
  const firstEvent = left.journal.find(
    (x, j) => x.state !== right.journal[j]?.state,
  );
  const completed = [left, right].every((r) => r.result.kind === "game_result");
  const arms = [left, right].map((g) => {
    const windows = g.windows
      .filter((w) => w.type !== "end_turn")
      .map(classify);
    const free = windows.filter((w) => w.free);
    const reasons = frequency(windows.map((w) => w.reason));
    const three = ["tie", "priority", "conditional_reference"].reduce(
      (n, k) => n + (reasons[k] ?? 0),
      0,
    );
    return {
      method: g.method,
      result: g.result,
      all: g.windows.length,
      main: windows.length,
      free: free.length,
      reasons,
      three,
      freeReasons: frequency(free.map((w) => w.reason)),
      windows,
    };
  });
  return {
    id: start.id,
    corp: start.corp,
    runner: start.runner,
    completed,
    paired: prefix.paired,
    first: prefix.first,
    firstEvent: firstEvent?.index,
    arms,
  };
});
writeFileSync(
  dest,
  gzipSync(
    JSON.stringify({
      version: plan.version,
      digest: plan.digest,
      phase: plan.phase,
      planned: plan.pairs,
      numbers,
      read: result.length,
      result,
    }),
  ),
  { flag: "wx" },
);
console.log(
  plan.phase,
  result.length,
  "pairs",
  result.filter((p) => p.completed).length,
  "complete",
);
for (const method of [a, b]) {
  const windows = result.flatMap(
    (p) => p.arms.find((g) => g.method === method)!.windows,
  );
  console.log(
    method,
    windows.length,
    windows.filter((w) => w.free).length,
    frequency(windows.map((w) => w.reason)),
  );
}
