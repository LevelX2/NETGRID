import test from "node:test";
import { createHash } from "node:crypto";
import {
  scoreSlack,
  displacesScore,
  taskRule,
} from "./lib/corp-task-timing.mjs";
import { inspectCorpWindows } from "./lib/corp-strategy-inspection.mjs";
import {
  fitCorpModel,
  fitTaskModel,
  corpEvaluator,
  METHODS,
} from "./lib/corp-strategy-model.mjs";
import {
  pairedResult,
  verifySplit,
  compareTasks,
  summarize,
  signTest,
} from "./lib/corp-strategy-comparison.mjs";
import assert from "node:assert/strict";
import {
  candidates,
  familyFolds,
  compareCorpBranches,
  checkHistory,
  verifyControl,
} from "./lib/corp-strategy-pairs.mjs";
import { checkCorpTrainingInput } from "./lib/corp-training-input.mjs";

function option(role, use, site = null) {
  const band = { minimum: 0, maximum: 0 };
  return {
    role,
    provider: role,
    investment: use,
    site,
    immediate: { clicks: 1, credits: 0, agendaPoints: 0 },
    score: null,
    remote: null,
    defense: null,
    protection: null,
    economy: null,
    funding: null,
    hand: null,
    ambush: null,
    virus: null,
    punish: null,
    horizon: "current_turn",
    forecast: {
      steps: [{ role, provider: role, use }],
      remainingCredits: band,
      remainingClicks: band,
      reserve: null,
      boundary: "turn_capacity_exhausted",
      benefits: [],
      values: {},
    },
  };
}
function request() {
  const position = Object.fromEntries(
    "centralPressureEvents clicks corpCredits corpPoints hqAgendas hqCards hqIce hqOperations hqPressure ice installRezOnlyCredits installedAgendas installedCardsKnownToRunner rdCards rdPressure remoteEventShare remoteForts remotePressure remotePressureEvents rezzedIce runnerCredits runnerEventPlays runnerHandSize runnerInstalls runnerPoints runnerRunStarts runnerTags turnSerial visibleBreakers visibleRigCards"
      .split(" ")
      .map((k) => [k, 0]),
  );
  position.clicks = 1;
  return {
    schema: "corp-strategy-options-v2",
    context: {
      position,
      pointsToWin: 7,
      deck: {
        automatic: {
          primary: ["corp.remote_scoring"],
          secondary: [],
          opportunities: [],
        },
        external: null,
        reviewed: null,
      },
      tools: [],
      intent: {
        active: "corp.remote_scoring",
        phase: "pressure",
        decisions: 2,
        reserve: {
          kind: "credits",
          required: 1,
          available: 0,
          satisfied: false,
        },
      },
    },
    alternatives: [
      option("economy", "gain_credit"),
      option("hand", "draw_card"),
    ],
  };
}
test("task sampling detects a funded deadline before immediate clicks run out", () => {
  const x = request();
  x.context.position.clicks = 3;
  const money = x.alternatives[0],
    score = option("score", "install_card", "new");
  x.alternatives[1] = score;
  score.protection = {
    funded: true,
    protectsScore: true,
    access: { numerator: 0, denominator: 1 },
    requiredClicks: 0,
    requiredCredits: 4,
    rez: 1,
  };
  score.score = {
    afterDefense: { clicks: 2, credits: 4 },
    fundingGap: 0,
    credits: 4,
    advances: 4,
    timing: {
      agendaCredits: 0,
      agendaClicks: 1,
      advancesRequired: 4,
      maximumNow: 2,
      guaranteedNext: 3,
    },
  };
  assert.equal(scoreSlack(score), 0);
  assert(displacesScore(x, money));
  const rule = taskRule(() =>
    [0, -12].map((opportunity) => ({
      value: opportunity,
      components: { opportunity },
    })),
  );
  assert.deepEqual(rule(x), [-12, -12]);
  score.score.afterDefense.credits = 3;
  assert.equal(scoreSlack(score), null);
  score.score.afterDefense.credits = 4;
  score.score.timing.guaranteedNext = 2;
  assert.equal(scoreSlack(score), null);
  score.score.timing.guaranteedNext = 4;
  assert.equal(scoreSlack(score), 1);
  assert(!displacesScore(x, money));
  score.score.timing.guaranteedNext = 3;
  score.score.afterDefense = null;
  assert(!displacesScore(x, money));
});
function branch(mode = "R") {
  const x = request(),
    sel = mode === "R" ? 0 : 1;
  const bindings = x.alternatives.map((_, j) => ({
    action: "act" + j,
    candidate: "candidate" + j,
    root: "root" + j,
    plan: "plan" + j,
    step: "step" + j,
    invocation: "inv" + j,
    line: "line" + j,
    need: null,
    projected: ["candidate" + j],
  }));
  const b = bindings[sel],
    stateVersion = 2;
  const choice = {
    reference: 0,
    selected: sel,
    options: x.alternatives,
    bindings,
    block: null,
    version: stateVersion,
    index: 1,
    values: [0, sel],
  };
  const resolution = {
    kind: "plan",
    actionId: b.action,
    planId: b.plan,
    candidateId: b.candidate,
    stateVersion,
    stepId: b.step,
  };
  const entry = {
    i: 1,
    side: "corp",
    turn: 0,
    action: b.action,
    before: {
      version: stateVersion,
      ...Object.fromEntries(
        ["random", "history", "position", "input"].map((k) => [
          k,
          "a".repeat(64),
        ]),
      ),
    },
    plan: {
      rootPlanInstanceId: b.root,
      leafExecutorInstanceId: b.plan,
      selectedStep: { stepId: b.step },
      executionOrigin: {
        side: "corp",
        timingPoint: "corp_action.main",
        stateVersion,
        rootPlanInstanceId: b.root,
        leafPlanInstanceId: b.plan,
      },
    },
  };
  return {
    initial: {},
    config: {},
    entries: [{ i: 0, plan: { commitment: "existing" } }, entry],
    hashes: ["first", b.action],
    commands: [
      { kind: "direct", command: { actionId: "mandatory_draw" } },
      { kind: "direct", command: { actionId: b.action } },
    ],
    proof: {
      replay: true,
      termination: "game_result",
      mode,
      winner: sel ? "runner" : "corp",
      seed: "development",
      hash: b.action,
    },
    main: [
      {
        i: 1,
        kind: "plan",
        turn: 0,
        block: null,
        x,
        resolution,
        choice,
        change: sel === 1,
        legal: bindings.map((t) => ({
          id: t.action,
          source: "basic_action",
          fromHand: false,
        })),
      },
    ],
  };
}
test("a scarce click, not two unconstrained actions or a mandatory window, admits a pair", () => {
  const r = branch(),
    w = r.main[0];
  assert.equal(candidates(r.proof, r.main).chosen.key, "click");
  w.x.context.position.clicks = 2;
  assert.equal(candidates(r.proof, r.main).chosen, null);
  w.x.context.position.clicks = 1;
  w.block = "retained";
  assert.equal(candidates(r.proof, r.main).chosen, null);
});
test("target competition needs the same physical hand card and distinct sites", () => {
  const r = branch(),
    w = r.main[0];
  w.x.context.position.clicks = 3;
  w.x.alternatives = w.choice.options = ["hq", "rd"].map((s) =>
    option("hand", "install_card", s),
  );
  for (const item of w.legal) {
    item.source = "one";
    item.fromHand = true;
  }
  assert.equal(candidates(r.proof, r.main).chosen.key, "card");
  w.legal[1].source = "other";
  assert.equal(candidates(r.proof, r.main).chosen, null);
});
test("pre-choice inputs reject added fields in the context or a future outcome within a forecast", () => {
  const input = request();
  input.alternatives[1].forecast.values.terminal_outcome = 12;
  checkCorpTrainingInput(input);
  for (const edit of [
    (x) => (x.alternatives[1].forecast.values.finalWinner = 1),
    (x) => (x.seed = "foreign"),
    (x) => (x.context.position.opponentDeck = []),
    (x) => (x.alternatives[1].forecast.steps[0].winner = "corp"),
    (x) => (x.context.deck.automatic.primary[0] = "standard_corp_test"),
    (x) => (x.alternatives[0].immediate.clicks = NaN),
  ]) {
    const x = structuredClone(input);
    edit(x);
    assert.throws(() => checkCorpTrainingInput(x), /corp_training:/);
  }
});
test("only played alternatives receive the signed result, including ties and both row orders", () => {
  const r = branch(),
    a = branch("A");
  const labels = new Set();
  for (let seed = 0; seed < 20; seed++) {
    r.proof.seed = a.proof.seed = String(seed);
    const c = compareCorpBranches(r, a);
    assert.equal(c.firstDifferentCommand, 1);
    assert.deepEqual(
      [...c.label.pair].sort(),
      [r.main[0].choice.selected, a.main[0].choice.selected].sort(),
    );
    assert.equal(c.label.value, c.label.pair[0] === 0 ? 1 : -1);
    labels.add(c.label.value);
  }
  assert.equal(labels.size, 2);
  a.proof.winner = "corp";
  assert.equal(compareCorpBranches(r, a).label.value, 0);
});
test("a changed prefix, commitment, competitor, selection or executor blocks export", () => {
  for (const edit of [
    (a) => (a.hashes[0] = "drift"),
    (a) => (a.entries[0].plan.commitment = "drift"),
    (a) => (a.entries[1].before.position = "b".repeat(64)),
    (a) => (a.main[0].choice.bindings[0].site = "hq"),
    (a) => (a.main[0].x.context.position.hqCards = 4),
    (a) => (a.main[0].resolution.planId = "other"),
    (a) => (a.main[0].choice.values = [0, 0]),
    (a) => (a.entries[1].plan.executionOrigin.side = "runner"),
    (a) => a.main.push(a.main[0]),
  ]) {
    const a = branch("A");
    edit(a);
    assert.throws(() => compareCorpBranches(branch(), a));
  }
  const incomplete = branch();
  incomplete.proof.replay = false;
  assert.throws(() => checkHistory(incomplete), /corp_training:incomplete/);
  assert.throws(() => verifyControl(branch(), branch("A")));
});
test("an aborted, unreplayed or undecided branch never supplies a zero target", () => {
  for (const change of [
    { replay: false },
    { termination: "limit" },
    { winner: null },
  ]) {
    const r = branch(),
      a = branch("A");
    Object.assign(a.proof, change);
    assert.throws(() => compareCorpBranches(r, a), /corp_training:incomplete/);
    Object.assign(r.proof, change);
    assert.throws(
      () => compareCorpBranches(r, branch("A")),
      /corp_training:incomplete/,
    );
  }
});
test("competition for cash requires two affordable uses and an insufficient shared budget", () => {
  const r = branch(),
    w = r.main[0],
    p = w.x.context.position;
  p.clicks = 3;
  w.x.alternatives[0].immediate.credits = 2;
  w.x.alternatives[1].immediate.credits = 3;
  p.corpCredits = 2;
  assert.equal(candidates(r.proof, r.main).chosen, null);
  p.corpCredits = 4;
  assert.equal(candidates(r.proof, r.main).chosen.key, "credit");
  p.corpCredits = 5;
  assert.equal(candidates(r.proof, r.main).chosen, null);
});
test("earmarking the same credit without a distinct follow-up stays outside supervised rows", () => {
  const r = branch(),
    a = branch("A");
  for (const v of [r, a]) {
    const w = v.main[0];
    w.choice.bindings[1].need = "score";
    w.choice.bindings[1].action =
      w.legal[1].id =
      v.commands[1].command.actionId =
      v.entries[1].action =
      w.resolution.actionId =
      v.proof.hash =
      v.hashes[1] =
        "act0";
    w.x.alternatives[0].funding = {
      kind: "income",
      gain: 1,
      balance: 1,
      target: null,
      remaining: null,
    };
    w.x.alternatives[1].funding = {
      kind: "score",
      gain: 1,
      balance: 1,
      target: 1,
      remaining: 0,
    };
  }
  a.proof.winner = r.proof.winner;
  assert.equal(candidates(r.proof, r.main).chosen.key, "claim");
  assert.equal(candidates(r.proof, r.main, "role-first-v1").chosen, null);
  assert.deepEqual(compareCorpBranches(r, a), {
    status: "identical",
    firstDifferentCommand: null,
    label: null,
  });
  const extend = (v, action, root, turn) => {
    v.commands.push({ kind: "direct", command: { actionId: action } });
    v.entries.push({ side: "corp", turn, plan: { rootPlanInstanceId: root } });
    v.hashes.push(action);
    v.proof.hash = action;
  };
  extend(r, "first", "other", 2);
  extend(a, "second", "other", 2);
  assert.deepEqual(compareCorpBranches(r, a), {
    status: "unproven_claim",
    firstDifferentCommand: 2,
    label: null,
  });
  a.entries[2].plan.rootPlanInstanceId = "root1";
  assert.equal(compareCorpBranches(r, a).status, "continued_claim");
  assert.equal(compareCorpBranches(r, a).label.value, 0);
  r.entries[2].turn = a.entries[2].turn = 4;
  assert.deepEqual(compareCorpBranches(r, a), {
    status: "outside_horizon",
    firstDifferentCommand: 2,
    label: null,
  });
});

function learningInput() {
  const x = request();
  for (const goal of ["find_material", "fund_setup"]) {
    x.context.deck.automatic.opportunities.push({
      goal,
      budget: [],
      minCopies: 1,
      missing: [],
      reconsider: [],
      scarce: [],
      sharesToolsWith: [],
    });
    x.context.tools.push({
      goal,
      groups: [{ inDeck: 2, inHand: 1, name: "economy" }],
    });
  }
  return x;
}

test("the prospective draw prefers another strategic role across windows and inside a window", () => {
  const r = branch(),
    w = r.main[0],
    other = structuredClone(w);
  w.x.alternatives[1].role = w.x.alternatives[1].forecast.steps[0].role =
    "economy";
  other.i = other.choice.index = 8;
  const add = structuredClone(other.x.alternatives[0]);
  add.investment = "income";
  other.x.alternatives.push(add);
  other.choice.bindings.push({
    ...other.choice.bindings[0],
    action: "act2",
    candidate: "candidate2",
    projected: ["candidate2"],
  });
  other.legal.push({ id: "act2", source: "basic_action", fromHand: false });
  for (let n = 0; n < 15; n++) {
    const g = { seed: String(n) };
    const pick = candidates(g, [w, other], "role-first-v1");
    assert.equal(pick.chosen.i, 8);
    assert.equal(pick.chosen.j, 1);
    assert.equal(candidates(g, [w], "role-first-v1").chosen.tier, 1);
  }
  assert.throws(
    () => candidates(r.proof, r.main, "unknown"),
    /unknown_sampling/,
  );
});
test("task estimators enforce a separate feature version and a unique representative per role", () => {
  const input = learningInput(),
    rule = () => [0, 1];
  const model = fitTaskModel(
    [{ input, target: { pair: [0, 1], value: 1, weight: 1 } }],
    rule,
  );
  assert.equal(model.linear.length, 62);
  assert.equal(model.net.w.length, 8);
  assert.equal(corpEvaluator(model, rule)(input).network.length, 2);
  assert.throws(
    () =>
      corpEvaluator({ ...model, schema: "corp-strategic-estimator-v1" }, rule),
    /invalid_model/,
  );
  const r = branch();
  assert(candidates(r.proof, r.main, "tasks-v1").chosen);
  const [a, b] = r.main[0].x.alternatives;
  b.role = b.forecast.steps[0].role = a.role;
  assert.throws(
    () => candidates(r.proof, r.main, "tasks-v1"),
    /duplicate_task/,
  );
  assert.throws(
    () => corpEvaluator(model, rule)(r.main[0].x),
    /duplicate_task/,
  );
});
test("shared scorers learn a difference, respect swaps and reject malformed artifacts", () => {
  const input = learningInput();
  const rule = (x) => x.alternatives.map((o) => (o.role === "hand" ? 1 : 0));
  const train = (pair, value) =>
    fitCorpModel([{ input, target: { pair, value, weight: 1 } }], rule);
  const model = train([0, 1], 1);
  assert.deepEqual(model, train([0, 1], 1));
  const predict = corpEvaluator(JSON.parse(JSON.stringify(model)), rule);
  const result = predict(input);
  const reversed = structuredClone(input);
  reversed.alternatives.reverse();
  const p = predict(reversed);
  const flipped = corpEvaluator(train([1, 0], -1), rule)(input);
  for (const k of METHODS) {
    assert(result[k].every(Number.isFinite));
    assert.deepEqual([...result[k]].reverse(), p[k]);
    assert(Math.abs(result[k][0] - flipped[k][0]) < 1e-10);
  }
  for (const k of ["linear", "network"]) assert(result[k][0] > result[k][1]);
  assert.equal(result.hybrid[1], (result.rule[1] + result.network[1]) / 2);
  model.net.w[0][0] = NaN;
  assert.throws(() => corpEvaluator(model, rule), /invalid_model/);
  assert.deepEqual(predict(input), result);
  assert.throws(() => train([0, 0], 1), /invalid_pair/);
  assert.throws(() => train([0, 1], 2), /invalid_pair/);
  assert.throws(() => fitCorpModel([], rule), /no_examples/);
  const leak = structuredClone(input);
  leak.context.runnerDeck = "forbidden";
  assert.throws(() => predict(leak), /corp_training:/);
});
test("score only the observed pair, preserve reference ties and count neutral outcomes", () => {
  const result = pairedResult([1, 1, 99], 0, 1, 0, 1);
  assert.deepEqual(result, { change: false, win: 0, delta: 0, error2: 1 });
  const rows = [
    [0, 1],
    [1, 1],
    [1, 0],
  ].map(([ref, alt]) => ({
    ref,
    alt,
    results: Object.fromEntries(
      METHODS.map((m) => [m, pairedResult([0, 1], 0, 1, ref, alt)]),
    ),
  }));
  const agg = summarize(rows);
  assert.equal(agg.n, 3);
  assert.equal(agg.signals, 2);
  assert.equal(agg.byMethod.network.gains, 1);
  assert.equal(agg.byMethod.network.losses, 1);
  assert.equal(agg.byMethod.network.effect, 0);
  assert.equal(agg.byMethod.network.changes, 3);
  assert.equal(signTest(4, 0), 0.125);
  assert.equal(signTest(0, 0), 1);
  assert.equal(summarize([]).byMethod.hybrid.effect, null);
  assert.throws(() => pairedResult([0], 0, 1, 0, 1), /pair_scores/);
});

test("an internal ICE comparison differs from two independent strategic entries", () => {
  const g = branch();
  const route = { ice: "ice", fort: "hq", action: "A", rezCredits: 3 };
  const install = { ...route, action: "B", fort: "remote", reserveCredits: 2 };
  const projection = {
    ice: "ice",
    funded: true,
    preserves: true,
    effect: "satisfied",
  };
  const central = { ...projection, actionId: "A", purpose: "central" };
  const protection = { ...projection, actionId: "B", project: "work" };
  g.main[0].block = "priority";
  g.proof.pick = candidates(g.proof, g.main, "role-first-v1");
  const domain = {
    legalIce: [{ actionId: "A", fort: "hq" }],
    defense: [central],
    protection: [protection],
    central: { hq: { threat: "material" } },
    final: [{ project: "work" }],
    band: {
      decision: {
        project: "work",
        kind: "generic",
        reason: "priority",
        scoreInstall: install,
        centrals: [route],
      },
    },
    search: {
      heads: [
        {
          root: "corp.defend_servers",
          candidate: "c",
          actionId: "A",
          priority: "P3",
        },
      ],
      strategicChoice: {
        block: "priority",
        options: [],
        bindings: [],
        rejected: [],
      },
    },
  };
  g.probes = [{ i: 1, domain }];
  const first = inspectCorpWindows([g]);
  assert.equal(first.clashes.length, 1);
  assert.equal(first.clashes[0].funded, true);
  assert.equal(first.clashes[0].joined, false);
  assert.equal(first.counts.centralVsFort, 0);
  domain.search.heads.push({
    root: "corp.score_agenda",
    rootKey: "work",
    actionId: "B",
    candidate: "w",
    priority: "P4",
  });
  domain.search.strategicChoice.bindings.push({ candidate: "c" });
  const pair = inspectCorpWindows([g]);
  assert.equal(pair.clashes[0].joined, true);
  assert.equal(pair.pairedBlocks.priority, 1);
  assert.equal(pair.counts.centralVsFort, 0);
  domain.protection = [];
  assert.throws(() => inspectCorpWindows([g]), /missing_projection/);
});

test("reject reused training families and seeds before the model is frozen", () => {
  const starts = Array.from({ length: 320 }, (_, i) => ({
    n: i + 1,
    matchId: "m" + i,
    seed: "s" + i,
    simulationRngSeed: "a" + i,
    ...(i < 240
      ? { stage: "train", corp: "C1", runner: "R1" }
      : { stage: "validation", corp: "V1", runner: "W1" }),
  }));
  const series = { sampling: "tasks-v1", starts };
  verifySplit(series);
  starts[240].corp = "C1";
  assert.throws(() => verifySplit(series), /family/);
  starts[240].corp = "V1";
  starts[319].seed = starts[1].seed;
  assert.throws(() => verifySplit(series), /origin/);
});
test("a third recommendation never acquires the played alternative's result", () => {
  const input = learningInput();
  input.alternatives.push(option("score", "install_card", "new"));
  const validation = {
    samples: [{ input }],
    used: [
      {
        n: 241,
        corp: "V1",
        runner: "W1",
        R: { winner: "runner" },
        A: { winner: "corp" },
        draw: { chosen: { i: 5, r: 0, j: 1, key: "deadline" } },
      },
    ],
  };
  const predicted = {
    n: 241,
    index: 5,
    ref: 0,
    pair: 1,
    input: createHash("sha256").update(JSON.stringify(input)).digest("hex"),
    scores: Object.fromEntries(METHODS.map((m) => [m, [0, -1, 1]])),
    best: Object.fromEntries(METHODS.map((m) => [m, 2])),
  };
  const result = compareTasks(validation, [predicted]);
  assert.equal(result.outside.linear, 1);
  assert.equal(result.all.byMethod.linear.wins, 0);
  assert.equal(result.runners.W2.n, 0);
  assert.deepEqual(result.recommended, []);
  assert.throws(
    () => compareTasks(validation, [{ ...predicted, pair: 2 }]),
    /changed_target/,
  );
});
test("each fold isolates both deck families and the complete original game", () => {
  const groups = [
    ["c1", "r1"],
    ["c1", "r2"],
    ["c2", "r1"],
    ["c2", "r2"],
  ].map(([corp, runner], i) => ({
    corp,
    runner,
    origin: "g" + i,
    pairing: "p" + i,
  }));
  const ids = groups.map((g) => g.origin);
  assert.deepEqual(familyFolds(groups, ids)[0], {
    pairing: "p0",
    train: [3],
    excluded: [1, 2],
    validation: [0],
  });
  assert.throws(() => familyFolds(groups, ["g1", "g1"]), /duplicate_example/);
  assert.throws(
    () => familyFolds([...groups, groups[0]], ids),
    /duplicate_origin/,
  );
});
