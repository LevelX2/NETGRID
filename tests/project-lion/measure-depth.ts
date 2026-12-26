// node --import tsx tests/project-lion/measure-depth.ts
// Diagnostic, not a normative test of the current corrupt-copy outcomes.
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import type {
  GameState,
  CardInstanceId,
} from "../../packages/shared/src/index";
import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../packages/engine/src/index";
import {
  apply,
  applyChoices,
  moveRunnerCardCopyToGrip,
  moveCorpCardToHq,
  toCorpTurnFromRunnerMain,
  MECHANIC_SMOKE_DECKS,
  setCardCounterForTest,
  toRunnerTurn,
} from "../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS } from "../../packages/shared/src/index";
import { setGripCount } from "../../packages/engine/src/test-fixtures/first-damage-reward-fixture";
import { departure } from "./departure-fixture";
import { markerFixture, start, answer } from "./marker-fixture";
import { paidReturnFixture } from "./paid-return-fixture";

type Move = (s: GameState) => GameState;
const bytes = (value: unknown) =>
  Buffer.byteLength(JSON.stringify(value), "utf8");
const fields = [
  "executionStack",
  "pendingChoice",
  "runnerDrawSequence",
  "pendingFirstDamageRewards",
  "pendingTagDamageReactions",
  "pendingAddTagContinuation",
  "pendingRunTagReceiptRemoval",
  "pendingRunEndCreditRewards",
  "pendingCorpCreditGainReplacement",
  "pendingRunnerOwnDepartureDamage",
  "imminentEvent",
  "eventModificationWindow",
  "replacementWindow",
] as const;

function trace(name: string, initial: GameState) {
  let state = initial;
  const timings: number[] = [];
  let stops = 0,
    peak = 0;
  function step(input: string, move: Move = (s) => answer(s, input)) {
    const before = state;
    const direct = move(before);
    const copy = JSON.parse(JSON.stringify(before)) as GameState;
    assert.deepEqual(validateGameState(copy).errors, []);
    assert.equal(hashState(before), hashState(copy));
    for (const side of ["corp", "runner"] as const)
      assert.equal(
        JSON.stringify(getPlayerView(copy, side)),
        JSON.stringify(getPlayerView(before, side)),
      );
    state = move(copy);
    assert.deepEqual(validateGameState(state).errors, []);
    assert.equal(hashState(state), hashState(direct));
    assert.equal(
      JSON.stringify(state.randomDrawRecords),
      JSON.stringify(direct.randomDrawRecords),
    );
    assert.equal(
      JSON.stringify(state.eventLog),
      JSON.stringify(direct.eventLog),
    );
    assert.equal(state.stateVersion, before.stateVersion + 1);
    // Two calls above warm up this transition. Measure the same move on the same input.
    for (let i = 0; i < 9; i++) {
      const t = performance.now();
      const next = move(before);
      timings.push(performance.now() - t);
      assert.equal(hashState(next), hashState(state));
    }
    const parts: Record<string, number> = {};
    for (const key of fields)
      if (state[key] !== undefined) parts[key] = bytes(state[key]);
    if (state.run?.startDamage)
      parts.startDamage = bytes(state.run.startDamage);
    if (state.run?.endAfterPrevention)
      parts.endAfterPrevention = bytes(state.run.endAfterPrevention);
    const depth = state.executionStack?.length ?? 0;
    peak = Math.max(peak, depth);
    if (state.pendingChoice) stops++;
    console.log(
      name,
      before.activeSide,
      input,
      state.stateVersion,
      state.pendingChoice?.side,
      state.pendingChoice?.presentationKey ??
        state.pendingChoice?.source ??
        state.winner ??
        state.phase,
      state.runner.grip.length,
      depth,
      JSON.stringify(parts),
    );
    return state;
  }
  function finish() {
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    assert(replay.ok);
    assert.equal(replay.actualFinalStateHash, hashState(state));
    for (const key of fields) assert.equal(state[key], undefined, key);
    assert.equal(state.run?.startDamage, undefined);
    timings.sort((a, b) => a - b);
    console.log(
      "summary",
      name,
      stops,
      peak,
      hashState(state),
      "median-ms",
      timings[Math.floor(timings.length / 2)]!.toFixed(3),
    );
    return state;
  }
  return { step, finish };
}

for (const protect of [false, true]) {
  const initial = markerFixture({
    count: 0,
    hand: 2,
    ice: false,
    tax: true,
    agendas: [724, 724],
    ...(protect ? { hardware: 340 } : {}),
  });
  initial.agendaPointsToWin = 7;
  const t = trace(protect ? "T340" : "T", initial);
  t.step("draw_card", (s) => apply(s, "runner", (a) => a.type === "draw_card"));
  const received = t.step("take_tag");
  if (!protect) {
    damageProbe(
      "T-resumeTurn",
      initial,
      received,
      "draw",
      (s) => (s.pendingFirstDamageRewards!.resumeTurn = "runner_end"),
    );
    const broken = structuredClone(received);
    broken.pendingFirstDamageRewards!.resumeTurn = "runner_end";
    assert.ok(validateGameState(broken).errors.includes("tag_damage_turn_return_invalid"));
    assert.throws(() => answer(broken, "draw"), /tag_damage_turn_return_invalid/);
  }
  if (protect) t.step("pass");
  t.step("draw");
  t.step("pay_credit");
  if (protect) t.step("pass");
  const end = t.finish();
  assert.equal(end.winner, null);
  assert.equal(end.runner.grip.length, 0);
  assert.equal(end.runner.tags, 1);
  assert.equal(end.runner.credits, initial.runner.credits - 1);
}

for (const twice of [false, true]) {
  const initial = markerFixture({
    hand: 5,
    agendas: twice ? [64, 724, 724] : [64, 724],
    tax: true,
  });
  if (!twice) initial.agendaPointsToWin = 7;
  setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
  const id = initial.corp.scoreArea[0]!;
  const m = trace(twice ? "M99" : "M7", initial);
  m.step("start_run", start);
  m.step("marker_cerberus");
  m.step(`replace_${id}_0`);
  m.step("draw");
  const window = m.step("take_tag");
  if (!twice) {
    const probe = (name: string, edit: (s: GameState) => void) =>
      damageProbe(name, initial, window, `replace_${id}_1`, edit);
    probe("M-source", (s) => (s.imminentEvent!.source.definitionId = 439));
    probe(
      "M-phase",
      (s) => (s.imminentEvent!.payload.pdcaReturnPhase = "runner_action_phase"),
    );
    probe(
      "M-window",
      (s) => (s.imminentEvent!.modificationWindowId = s.stateVersion - 1),
    );
    probe("M-version", (s) => s.pendingChoice!.stateVersion--);
    probe("M-third", (s) =>
      s.executionStack!.push({ ...s.executionStack![1]! }),
    );
    probe("M-amount", (s) => (s.imminentEvent!.payload.amount = 90));
    probe("M-type", (s) => (s.imminentEvent!.payload.damageType = "core"));
    probe("M-order", (s) => s.executionStack!.reverse());
    probe("M-caller", (s) => delete s.pendingTagDamageReactions);
  }
  m.step(`replace_${id}_1`);
  if (twice) m.step(`replace_${id}_2`);
  m.step("marker_mastiff");
  m.step(`replace_${id}_1`);
  m.step(`replace_${id}_0`);
  const end = m.finish();
  assert.equal(end.runner.grip.length, 1);
  assert.equal(end.runner.tags, 1);
  assert.equal(end.cardInstances[id]!.counters?.pdca, twice ? 4 : 2);
  assert.ok(end.run?.approachedIceId);
}

{
  const { state, initial, cash } = paidReturnFixture();
  const p = trace("P", state);
  console.log(
    "P initial",
    state.stateVersion,
    bytes(state.pendingRunEndCreditRewards),
    bytes(state.pendingRunEndCreditRewards!.suspendedChoice),
  );
  damageProbe(
    "P-remaining",
    initial,
    state,
    "redirect_1",
    (s) => (s.pendingRunEndCreditRewards!.remaining = []),
  );
  damageProbe("P-options", initial, state, "redirect_1", (s) =>
    s.pendingRunEndCreditRewards!.suspendedChoice!.options.shift(),
  );
  const inflated = structuredClone(state);
  inflated.pendingRunEndCreditRewards!.remaining[0]!.amount = 5;
  assert.ok(validateGameState(inflated).errors.includes("run_end_credit_progress_invalid"));
  assert.throws(() => answer(inflated, "redirect_1"), /run_end_credit_progress_invalid/);
  const truncated = structuredClone(state);
  truncated.pendingRunEndCreditRewards!.remaining = [];
  assert.ok(validateGameState(truncated).errors.includes("run_end_credit_progress_invalid"));
  assert.throws(() => answer(truncated, "redirect_1"), /run_end_credit_progress_invalid/);
  p.step("redirect_1");
  p.step("redirect_0");
  p.step("draw");
  const end = p.finish();
  assert.equal(end.corp.credits, cash + 3);
  assert.equal(
    replayEvents(initial, end.eventLog.slice(initial.eventLog.length))
      .actualFinalStateHash,
    hashState(end),
  );
}

// Preserve the original and report import/answer/replay separately for each isolated edit.
function damageProbe(
  name: string,
  initial: GameState,
  pause: GameState,
  option: string,
  edit: (s: GameState) => void,
) {
  const copy = structuredClone(pause);
  edit(copy);
  const errors = validateGameState(copy).errors;
  if (/^(D[12]|M-phase|T-resumeTurn)/.test(name)) assert.ok(errors.length, name);
  const before = hashState(copy),
    random = copy.randomCounter;
  let next: GameState;
  try {
    next = answer(copy, option);
  } catch (e) {
    assert.equal(hashState(copy), before);
    assert.equal(copy.randomCounter, random);
    console.log("copy", name, errors, "reject", String(e).slice(0, 100));
    return;
  }
  assert(!/^(D[12]|M-phase|T-resumeTurn)/.test(name), name);
  const replay = replayEvents(
    initial,
    next.eventLog.slice(initial.eventLog.length),
  );
  console.log(
    "copy",
    name,
    errors,
    "accepted",
    next.winner,
    next.runner.grip.length,
    next.runner.coreDamage,
    next.randomCounter - random,
    validateGameState(next).errors,
    "same-replay",
    replay.ok && replay.actualFinalStateHash === hashState(next),
  );
}

for (const n of [1, 2]) {
  const { s, event, ids } = departure(n, n * 2 - 1);
  const d = trace("D" + n, s);
  const open = d.step("play_event", (s) =>
    apply(s, "runner", (a) => a.type === "play_event" && a.source === event),
  );
  const select = (s: GameState, order: CardInstanceId[]) =>
    applyChoices(
      s,
      "runner",
      order.map(
        (id) => s.pendingChoice!.options.find((o) => o.value === id)!.id,
      ),
    );
  const pause = d.step("sell", (s) => select(s, ids));
  assert.equal(pause.runner.credits, s.runner.credits);
  assert(ids.every((id) => pause.runner.heap.includes(id)));
  assert.deepEqual(
    pause.pendingRunnerOwnDepartureDamage!.map((r) => [
      r.sourceCardId,
      r.nextPacket,
    ]),
    ids.map((id, i) => [id, i === 0 ? 1 : 0]),
  );
  const rev = select(open, [...ids].reverse());
  assert.deepEqual(
    rev.pendingRunnerOwnDepartureDamage!.map((r) => r.sourceCardId),
    ids,
  );
  d.step("draw");
  const end = d.finish();
  assert.equal(end.winner, null);
  assert.equal(end.runner.grip.length, 0);
  assert.equal(end.runner.coreDamage, n);
  assert.equal(end.runner.credits, s.runner.credits + 3 * n);
  const last = end.eventLog.at(-1)!.publicPayload;
  const packets = end.eventLog
    .slice(s.eventLog.length)
    .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
    .filter((e) => e.reason === "runner_own_departure_damage");
  assert.deepEqual(
    packets.map((p) => p.damageType),
    Array(n).fill(["core", "meat"]).flat(),
  );
  console.log(
    "D last",
    last.damageAmount,
    last.cardsTrashed,
    last.damageType,
    last.resolvedEffects?.map((p) => [p.damageType, p.amount, p.cardsTrashed]),
  );
  const probe = (key: string, edit: (state: GameState) => void) =>
    damageProbe("D" + n + key, s, pause, "draw", edit);
  probe(
    "rewind",
    (x) => (x.pendingRunnerOwnDepartureDamage![0]!.nextPacket = 0),
  );
  probe("missing", (x) => delete x.pendingRunnerOwnDepartureDamage);
  probe("dup", (x) =>
    x.pendingRunnerOwnDepartureDamage!.push({
      ...x.pendingRunnerOwnDepartureDamage![0]!,
    }),
  );
  if (n === 2) {
    probe("reverse", (x) => x.pendingRunnerOwnDepartureDamage!.reverse());
    probe("drop", (x) => x.pendingRunnerOwnDepartureDamage!.pop());
    probe(
      "foreign",
      (x) => (x.pendingRunnerOwnDepartureDamage![0]!.sourceDefinitionId = 439),
    );
  }
}
// From the opening grip without mutating zones or pools. The control spends
// the same loan at end of turn instead of selling it.
{
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  const runnerDeck = {
    ...runner,
    cards: [
      380, 312, 278, 223, 214, 220, 221, 222, 224, 225, 226, 227, 228, 229, 230,
    ].map((id) => ({ id, quantity: 3 })),
  };
  const initial = createGameAfterSetup({
    seed: "lion3-loan-563",
    runnerDeck,
    corpDeck: corp,
  });
  const card = (def: number) =>
    initial.runner.grip.find(
      (id) => initial.cardInstances[id]!.definitionId === def,
    )!;
  const begin = toRunnerTurn(initial);
  for (const def of [278, 223]) {
    let s = begin;
    for (const d of [380, def])
      s = apply(
        s,
        "runner",
        (a) => a.type === "install_card" && a.source === card(d),
      );
    const sell = apply(
      s,
      "runner",
      (a) => a.type === "play_event" && a.source === card(312),
    );
    const end = applyChoices(sell, "runner", [
      sell.pendingChoice!.options.find((o) => o.value === card(380))!.id,
    ]);
    const control = apply(
      s,
      "runner",
      (a) => a.type === "end_turn" && a.source === card(380),
    );
    assert.equal(s.runner.credits, def === 278 ? 7 : 10);
    assert.equal(control.winner, def === 278 ? "corp" : null);
    if (def === 223) assert.equal(control.runner.credits, 0);
    for (const result of [end, control]) {
      const replay = replayEvents(
        initial,
        result.eventLog.slice(initial.eventLog.length),
      );
      assert(replay.ok);
      assert.equal(replay.actualFinalStateHash, hashState(result));
      assert.deepEqual(validateGameState(result).errors, []);
    }
    console.log(
      "loan",
      def,
      s.runner.credits,
      "sale",
      sell.stateVersion,
      end.stateVersion,
      end.runner.heap.includes(card(380)),
      end.runner.credits,
      end.winner,
      hashState(end),
      "end_turn",
      control.winner,
      control.runner.credits,
    );
  }
}
{
  const initial = markerFixture({
    hand: 5,
    agendas: [64, 724],
    tax: true,
    copies: 2,
    install: [1226],
  });
  initial.agendaPointsToWin = 7;
  setCardCounterForTest(initial, initial.runner.identity, "mastiff", 1);
  const id = initial.corp.scoreArea[0]!;
  const m = trace("M-end", initial);
  m.step("start_run", start);
  m.step("marker_cerberus");
  m.step(`replace_${id}_0`);
  m.step("draw");
  m.step("take_tag");
  m.step("use");
  m.step("draw");
  const held = m.step("take_tag");
  assert.equal(held.run?.endAfterPrevention?.sourceDefinitionId, 1226);
  assert.equal(held.executionStack?.length, 2);
  m.step(`replace_${id}_1`);
  const end = m.finish();
  assert.equal(end.run, undefined);
  assert.equal(end.runner.grip.length, 4);
  assert.equal(end.runner.tags, 1);
}

{
  const initial = markerFixture({
    hand: 2,
    count: 0,
    ice: false,
    tax: true,
    copies: 2,
    hardware: 340,
    agendas: [724, 724],
  });
  initial.agendaPointsToWin = 7;
  const t = trace("T-paid", initial);
  const source = initial.runner.rig.resources.find(
    (id) => initial.cardInstances[id]!.definitionId === 732,
  )!;
  t.step("activate", (s) =>
    apply(
      s,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === source,
    ),
  );
  for (const id of [
    "take_tag",
    "pass",
    "draw",
    "pay_credit",
    "decline",
    "pass",
    "pay_credit",
    "take_tag",
  ])
    t.step(id);
  const end = t.finish();
  assert.equal(end.runner.credits, initial.runner.credits - 3);
  assert.equal(end.runner.tags, 2);
  assert.equal(end.runner.grip.length, 2);
}

// Corporate Detective Agency moves both resources before resolving either
// departure. Compare both heap orders with the same simultaneous consequences.
{
  const { demo_runner_001: runner, demo_corp_001: corp } = DEMO_DECKS;
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "lion3-batch",
      runnerDeck: {
        ...runner,
        cards: [
          ...runner.cards.filter((c) => ![732, 1064].includes(c.id)),
          { id: 732, quantity: 1 },
          { id: 1064, quantity: 2 },
        ],
      },
      corpDeck: {
        ...corp,
        cards: [
          ...corp.cards.filter((c) => c.id !== 498),
          { id: 498, quantity: 1 },
        ],
      },
    }),
  );
  state.runner.credits = 40;
  const ids: CardInstanceId[] = [];
  for (const definition of [732, 1064, 1064]) {
    const id = moveRunnerCardCopyToGrip(state, definition);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
    if (definition === 1064) ids.push(id);
  }
  const base = toCorpTurnFromRunnerMain(state);
  const op = moveCorpCardToHq(base, 498);
  base.corp.credits = 12;
  base.runner.tags = 1;
  setGripCount(base, 3);
  assert.deepEqual(validateGameState(base).errors, []);
  const selection = apply(
    base,
    "corp",
    (a) => a.type === "play_operation" && a.source === op,
  );
  assert.equal(selection.pendingChoice?.selectionOrdering, "ordered");
  // Time to Collect protects exactly one of the two targets before either leaves.
  const protectedBase = structuredClone(base);
  const shield = "lion-shield" as CardInstanceId;
  protectedBase.runner.rig.resources.push(shield);
  protectedBase.cardInstances[shield] = {
    instanceId: shield, definitionId: 211, owner: "runner", controller: "runner",
    zone: { side: "runner", zone: "rig" }, faceup: false, rezzed: false,
    advancementCounters: 0, strengthModifier: 0,
  };
  const offered = apply(protectedBase, "corp", a => a.type === "play_operation" && a.source === op);
  const window = applyChoices(offered, "corp", ids.map(id =>
    offered.pendingChoice!.options.find(o => o.value === id)!.id));
  const protect = answer(window, window.eventModificationWindow!.candidates[0]!.candidateId);
  const single = answer(protect, ids[1]!);
  assert(single.runner.rig.resources.includes(ids[1]!));
  assert(single.runner.heap.includes(ids[0]!));
  assert.deepEqual(single.pendingRunnerOwnDepartureDamage?.map(r => r.sourceCardId), [ids[0]]);
  const survived = answer(single, "decline");
  assert.equal(survived.runner.coreDamage, 1);
  assert.equal(survived.runner.grip.length, 1);
  assert.deepEqual(validateGameState(survived).errors, []);
  assert.equal(replayEvents(protectedBase, survived.eventLog.slice(base.eventLog.length)).actualFinalStateHash, hashState(survived));
  const results = new Map<string, unknown>();
  for (const pair of [ids, ids.slice().reverse()]) {
    const pause = applyChoices(
      selection,
      "corp",
      pair.map(
        (id) =>
          selection.pendingChoice!.options.find((o) => o.value === id)!.id,
      ),
    );
    assert.deepEqual(validateGameState(pause).errors, []);
    assert.deepEqual(pause.runner.heap.filter(id => ids.includes(id)), pair);
    assert.equal(pause.eventLog.at(-1)!.publicPayload.runnerInstalledMultiTrashOrdering, "ordered");
    const hit = pause.runner.heap.find(
      (id) => !base.runner.heap.includes(id) && !ids.includes(id),
    )!;
    console.log(
      "ordering",
      selection.eventLog.at(-1)!.publicPayload.runnerInstalledMultiTrashOrdering,
      pause.eventLog.at(-1)!.publicPayload.runnerInstalledMultiTrashOrdering,
      base.randomCounter,
      pause.randomCounter,
      pause.cardInstances[hit]!.definitionId,
    );
    assert.equal(pause.pendingRunnerSale, undefined);
    const missing = structuredClone(pause);
    delete missing.pendingRunnerOwnDepartureDamage;
    assert.ok(validateGameState(missing).errors.includes("runner_departure_progress_invalid"));
    assert.throws(() => answer(missing, "draw"), /runner_departure_progress_invalid/);
    const queue = pause.pendingRunnerOwnDepartureDamage!;
    assert.deepEqual(
      queue.map((row) => row.nextPacket),
      [1, 0],
    );
    assert.deepEqual(
      queue.map((row) => row.sourceCardId),
      ids,
    );
    assert.equal(pause.executionStack?.length ?? 0, 0);
    for (const option of ["draw", "decline"]) {
      const end = answer(JSON.parse(JSON.stringify(pause)), option);
      assert.equal(hashState(end), hashState(answer(pause, option)));
      assert.deepEqual(validateGameState(end).errors, []);
      assert.equal(end.winner, option === "draw" ? null : "corp");
      assert.equal(end.runner.coreDamage, 2);
      assert.equal(end.runner.grip.length, 0);
      assert.equal(end.pendingRunnerOwnDepartureDamage, undefined);
      assert.equal(end.pendingChoice, undefined);
      const packets = end.eventLog
        .slice(base.eventLog.length)
        .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
        .filter((e) => e.reason === "runner_own_departure_damage");
      assert.deepEqual(
        packets.map((p) => p.damageType),
        ["core", "meat", "core", "meat"],
      );
      const replay = replayEvents(
        base,
        end.eventLog.slice(base.eventLog.length),
      );
      assert(replay.ok);
      assert.equal(replay.actualFinalStateHash, hashState(end));
      const result = {
        random: end.randomDrawRecords,
        lost: end.runner.heap.filter(id => !ids.includes(id)),
        packets,
      };
      if (results.has(option)) assert.deepEqual(result, results.get(option));
      results.set(option, result);
      console.log(
        "batch",
        base.stateVersion,
        pause.stateVersion,
        pair,
        queue.map((row) => row.sourceCardId),
        option,
        end.stateVersion,
        end.winner,
        hashState(end),
      );
    }
  }
}
