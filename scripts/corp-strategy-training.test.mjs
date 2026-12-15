import test from "node:test";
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
