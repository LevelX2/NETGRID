import assert from "node:assert/strict";
import { displacesScore } from "./corp-task-timing.mjs";
import { createHash } from "node:crypto";
import { checkCorpTrainingInput } from "./corp-training-input.mjs";
const hash = (s) => createHash("sha256").update(s).digest("hex");
const equal = (a, b, message) =>
  assert.equal(
    hash(JSON.stringify(a)),
    hash(JSON.stringify(b)),
    "corp_training:" + message,
  );

// There is exactly one sampling unit per original game. Only its present
// resources, executable offers and predetermined seed enter the draw.
export function candidates(g, windows, sampling = "scarcity-v1") {
  assert(
    ["scarcity-v1", "role-first-v1", "tasks-v1"].includes(sampling),
    "corp_training:unknown_sampling",
  );
  const all = [];
  for (const w of windows) {
    if (w.block !== null) continue;
    checkCorpTrainingInput(w.x);
    const c = w.choice;
    assert.equal(c.reference, c.selected);
    assert.equal(c.index, w.i);
    assert.equal(c.block, null);
    assert.equal(w.kind, "plan");
    equal(c.options, w.x.alternatives, "changed_offers");
    assert(
      c.options.length === c.bindings.length &&
        c.bindings.length === w.legal.length,
    );
    for (const [j, l] of c.bindings.entries()) {
      assert(
        l.action &&
          l.candidate &&
          l.root &&
          l.plan &&
          l.step &&
          l.invocation &&
          l.line &&
          l.projected[0] === l.candidate,
        "corp_training:binding",
      );
      assert.equal(l.action, w.legal[j].id, "corp_training:legal_offer");
    }
    const { reference: r, bindings: b, options: o } = w.choice,
      p = w.x.context.position;
    const tasks = sampling === "tasks-v1";
    if (tasks)
      assert.equal(
        new Set(o.map((v) => v.role)).size,
        o.length,
        "corp_training:duplicate_task",
      );
    const byKind = [[], []];
    for (let j = 0; j < o.length; j++) {
      if (j === r) continue;
      const a = o[r],
        u = o[j],
        i = a.immediate,
        k = u.immediate;
      if (
        b[r].candidate === b[j].candidate ||
        !b[j].projected.length ||
        !b[r].projected.length
      )
        throw Error("missing_binding");
      const same = b[r].action === b[j].action;
      const sameCard =
        !same &&
        a.site !== u.site &&
        a.investment === "install_card" &&
        u.investment === "install_card" &&
        w.legal[j].fromHand &&
        w.legal[j].source === w.legal[r].source;
      const clicks =
        i.clicks + k.clicks > p.clicks &&
        Math.max(i.clicks, k.clicks) <= p.clicks;
      const cash =
        i.credits + k.credits > p.corpCredits &&
        Math.max(i.credits, k.credits) <= p.corpCredits &&
        !a.funding &&
        !u.funding;
      const claim =
        same &&
        a.funding &&
        u.funding &&
        a.funding.gain > 0 &&
        u.funding.gain > 0 &&
        b[r].root !== b[j].root &&
        b[r].need !== b[j].need &&
        ((a.funding.target != null && a.funding.target > p.corpCredits) ||
          (u.funding.target != null && u.funding.target > p.corpCredits));
      if (tasks) {
        if (same) continue;
        if (
          displacesScore({ context: w.x.context, alternatives: [a, u] }, a) ||
          displacesScore({ context: w.x.context, alternatives: [a, u] }, u)
        ) {
          byKind[0].push({ i: w.i, r, j, key: "deadline" });
          continue;
        }
      }
      const key = same
        ? claim
          ? "claim"
          : null
        : sameCard
          ? "card"
          : clicks
            ? "click"
            : cash
              ? "credit"
              : null;
      if (key) {
        // Choose the stratum before drawing either the opponent or the window.
        if (sampling === "role-first-v1" && same) continue;
        const tier = tasks
          ? 1
          : sampling === "role-first-v1"
            ? Number(a.role === u.role)
            : Number(same);
        byKind[tier].push({ i: w.i, r, j, key });
      }
    }
    for (const [tier, rows] of byKind.entries())
      if (rows.length) {
        const ranked = rows
          .map((t) => ({
            ...t,
            rank: hash(g.seed + "|option|" + w.i + "|" + t.j),
          }))
          .sort((a, b) => a.rank.localeCompare(b.rank, "en"));
        all.push({
          ...ranked[0],
          tier,
          eligible: rows.length,
          windowRank: hash(g.seed + "|window|" + w.i),
        });
      }
  }
  const sorted = all.sort(
    (a, b) => a.tier - b.tier || a.windowRank.localeCompare(b.windowRank, "en"),
  );
  return {
    chosen: sorted[0] ?? null,
    all,
    flip: parseInt(hash(g.seed + "|order")[0], 16) % 2 === 1,
  };
}

// Compare the complete command prefix (including atomic random selections),
// both planning histories, and the checkpoint *before* the first changed plan.
// Never use the chosen action as proof of the plan that generated it.
function verifyPlan(v, w, j) {
  const c = w.choice,
    b = c.bindings[j],
    z = w.resolution,
    e = v.entries[w.i],
    origin = e.plan.executionOrigin;
  assert.equal(w.kind, "plan");
  assert.equal(c.selected, j);
  assert.equal(c.index, w.i);
  assert.equal(c.block, null);
  assert.equal(e.side, "corp");
  assert.equal(e.before.version, c.version);
  assert.equal(e.action, b.action);
  assert.equal(z.actionId, b.action);
  assert.equal(z.candidateId, b.candidate);
  assert.equal(z.planId, b.plan);
  assert.equal(z.stateVersion, c.version);
  assert.equal(e.plan.rootPlanInstanceId, b.root);
  assert.equal(e.plan.leafExecutorInstanceId, b.plan);
  assert.equal(e.plan.selectedStep.stepId, z.stepId);
  assert.equal(origin.side, "corp");
  assert.equal(origin.stateVersion, c.version);
  assert.equal(origin.rootPlanInstanceId, b.root);
  assert.equal(origin.leafPlanInstanceId, b.plan);
  assert.equal(origin.timingPoint, "corp_action.main");
  assert.equal(v.commands[w.i].kind, "direct");
  assert.equal(v.commands[w.i].command.actionId, b.action);
}
function checkResult(p) {
  assert(
    p.replay === true &&
      p.termination === "game_result" &&
      ["corp", "runner"].includes(p.winner),
    "corp_training:incomplete",
  );
}
export function checkHistory(v) {
  const p = v.proof;
  checkResult(p);
  for (const key of ["initial", "commands", "hashes", "journal", "random"])
    assert.equal(
      hash(JSON.stringify(v[key])),
      p[key],
      "corp_training:source:" + key,
    );
  assert.equal(v.hashes.at(-1), p.hash);
  assert.equal(v.entries.length, p.actions);
  assert.equal(v.commands.length, p.actions);
  assert.equal(v.hashes.length, p.actions);
  assert.equal(v.main.length, p.windows);
  assert.equal(v.main.filter((w) => w.block === null).length, p.free);
  assert.equal(v.initial.matchId, p.matchId);
  assert.equal(v.initial.seed, p.seed);
  assert.equal(v.config.simulationRngSeed, p.simulationRngSeed);
  for (const [i, e] of v.entries.entries()) {
    assert.equal(e.i, i);
    const application = v.commands[i];
    if (application.kind === "direct") {
      assert.equal(application.command.matchId, p.matchId);
      assert.equal(application.command.actionId, e.action);
    } else {
      assert(
        [
          "engine_randomized_ice_install_selection",
          "engine_randomized_trace_bid_selection",
          "engine_randomized_turn_plan_selection",
        ].includes(application.kind),
      );
      assert.equal(application.command.quote.matchId, p.matchId);
      assert.equal(application.receipt.matchId, p.matchId);
      assert.equal(application.receipt.side, e.side);
      assert.equal(
        application.receipt.stateVersionBefore,
        application.command.quote.stateVersion,
      );
    }
  }
  let last = -1;
  for (const w of v.main) {
    assert(w.i > last && w.i < v.entries.length, "corp_training:order");
    last = w.i;
    if (w.block !== null) {
      assert(!w.x && !w.choice && !w.change);
      continue;
    }
    const c = w.choice;
    assert.equal(w.change, c.selected !== c.reference);
    verifyPlan(v, w, c.selected);
    if (w.x) {
      assert.equal(w.x.context.position.turnSerial, w.turn);
      assert.equal(w.turn, v.entries[w.i].turn);
      assert.equal(w.x.context.pointsToWin, v.initial.agendaPointsToWin);
      equal(w.x.alternatives, c.options, "input_options");
    }
  }
}
function verifyPrefix(r, a, end) {
  equal(r.initial, a.initial, "initial");
  equal(r.config, a.config, "config");
  for (const k of ["commands", "hashes", "entries"])
    equal(r[k].slice(0, end), a[k].slice(0, end), "prefix_" + k);
  const plans = (v) =>
    v.main
      .filter((w) => w.i < end)
      .map((w) => [
        w.i,
        w.kind,
        w.resolution,
        w.choice?.bindings,
        w.choice?.options,
      ]);
  equal(plans(r), plans(a), "prefix_planning");
}
export function verifyControl(r, k) {
  assert.equal(k.proof.mode, "K");
  assert(!k.main.some((w) => w.x || w.change));
  verifyPrefix(r, k, r.entries.length);
  for (const key of [
    "hash",
    "commands",
    "hashes",
    "random",
    "journal",
    "winner",
    "actions",
  ])
    assert.equal(r.proof[key], k.proof[key], "corp_training:control_" + key);
}
function targetWindow(v, t) {
  const w = v.main.find((w) => w.i === t.i);
  assert(
    w && w.x && w.legal && w.choice.reference === t.r,
    "corp_training:missing_window",
  );
  return w;
}
function claimResult(r, a, t, diff) {
  const w = targetWindow(r, t),
    c = w.choice;
  if (diff === -1) return "identical";
  const entry = a.entries[diff];
  if (entry.turn > w.turn + 2 || entry.side !== "corp")
    return "outside_horizon";
  const follows = (v, j) => {
    const e = v.entries[diff],
      b = c.bindings[j];
    return b.need !== null && e.plan?.rootPlanInstanceId === b.root;
  };
  // A change elsewhere in the game is insufficient evidence for the
  // original earmark. Require an actual continuation by one beneficiary.
  return follows(r, t.r) || follows(a, t.j)
    ? "continued_claim"
    : "unproven_claim";
}
export function compareCorpBranches(r, a, sampling) {
  checkResult(r.proof);
  checkResult(a.proof);
  const sample = candidates(r.proof, r.main, sampling),
    t = sample.chosen;
  assert(
    t && r.proof.mode === "R" && a.proof.mode === "A",
    "corp_training:arms",
  );
  assert(!r.main.some((w) => w.change));
  assert(
    r.main
      .filter((w) => w.x)
      .every((w) => w.choice.values?.every((x) => x === 0)),
  );
  assert.deepEqual(
    a.main.filter((w) => w.change || w.x).map((w) => w.i),
    [t.i],
    "corp_training:other_intervention",
  );
  verifyPrefix(r, a, t.i);
  const w = targetWindow(r, t),
    z = targetWindow(a, t);
  equal(w.x, z.x, "input");
  equal(w.choice.bindings, z.choice.bindings, "bindings");
  equal(w.legal, z.legal, "legal");
  equal(r.entries[t.i].before, a.entries[t.i].before, "checkpoint");
  for (const key of ["position", "input", "random", "history"])
    assert(
      /^[a-f0-9]{64}$/.test(r.entries[t.i].before[key]),
      "corp_training:absent_checkpoint",
    );
  verifyPlan(r, w, t.r);
  verifyPlan(a, z, t.j);
  assert.deepEqual(
    z.choice.values,
    z.x.alternatives.map((_, j) => Number(j === t.j)),
  );
  const diff = r.commands.findIndex(
    (c, i) => JSON.stringify(c) !== JSON.stringify(a.commands[i]),
  );
  if (diff === -1) {
    assert.equal(r.commands.length, a.commands.length);
    assert.equal(r.proof.hash, a.proof.hash);
  }
  if (t.key !== "claim")
    assert.equal(diff, t.i, "corp_training:expected_action_change");
  else assert(diff === -1 || diff > t.i, "corp_training:shared_action");
  const status = t.key === "claim" ? claimResult(r, a, t, diff) : "direct";
  const pair = sample.flip ? [t.j, t.r] : [t.r, t.j];
  const target =
    Number(r.proof.winner === "corp") - Number(a.proof.winner === "corp");
  const label = ["direct", "continued_claim"].includes(status)
    ? {
        pair,
        value: target === 0 ? 0 : sample.flip ? -target : target,
        weight: 1,
      }
    : null;
  return { status, firstDifferentCommand: diff === -1 ? null : diff, label };
}

// For each held pairing, exclude all other occurrences of either family.
// The model consumes row indices only, never deck labels or match ids.
export function familyFolds(groups, examples) {
  const unique = new Set();
  const families = new Map();
  for (const g of groups) {
    assert(
      g.origin && g.corp && g.runner && g.pairing && !unique.has(g.origin),
      "corp_training:duplicate_origin",
    );
    unique.add(g.origin);
    const pair = [g.corp, g.runner];
    if (families.has(g.pairing))
      assert.deepEqual(families.get(g.pairing), pair, "corp_training:pairing");
    families.set(g.pairing, pair);
  }
  assert.equal(
    new Set(examples).size,
    examples.length,
    "corp_training:duplicate_example",
  );
  const lookup = new Map(groups.map((g) => [g.origin, g]));
  return Array.from(families, ([pairing, [corp, runner]]) => {
    const train = [],
      validation = [],
      excluded = [];
    for (const [row, origin] of examples.entries()) {
      const g = lookup.get(origin);
      assert(g, "corp_training:unknown_origin");
      if (g.corp === corp && g.runner === runner) validation.push(row);
      else if (g.corp === corp || g.runner === runner) excluded.push(row);
      else train.push(row);
    }
    return { pairing, train, validation, excluded };
  });
}
