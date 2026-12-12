import { expect, it } from "vitest";
import { assertCardSpecContract } from "../../../packages/cards/src/index";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c73_auditor.card-spec";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { toRunnerTurnFromCorpMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { normalHqIceInstallIndex } from "../../../packages/engine/src/game/install/corp-ice-placement";
import {
  base,
  encounterChain,
  apply,
  offer,
  choose,
  chooseValue,
  continueRun,
  currentCondition,
  breakRoutine,
  assertReplay,
  withOptionalDrawAmount,
} from "./fixture";
import { boundPrintedDrawAmount } from "../../../packages/engine/src/game/run/printed-die-reward";

it("registers the bound bilingual card and all normal paid installation positions without changing other ICE", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  expect(cardSpec.identity.cardDefinitionId).toBe(1250);
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c73",
    collectorNumber: "MW-C73",
    rarity: "uncommon",
  });
  expect(cardSpec.engine.characteristics).toMatchObject({
    subtypes: ["sentry"],
    strength: { kind: "fixed", value: 4 },
    numeric: { rezCost: 3 },
  });
  const { state, source } = base();
  const minotaur = addRezzedCorpIceForTest(state, 89, "hq", "auditor-minotaur");
  const wall = addRezzedCorpIceForTest(state, 98, "hq", "auditor-wall");
  const actions = getLegalActions(state, "corp").filter(
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      a.payload?.serverId === "hq",
  );
  expect(actions.map((a) => a.payload?.iceInstallIndex)).toEqual([0, 1, 2]);
  for (const [index, action] of actions.entries()) {
    expect(action.costs).toEqual([{ clicks: 1, credits: 2 }]);
    const after = apply(state, action);
    const order = [minotaur, wall];
    order.splice(index, 0, source);
    expect(after.corp.servers.find((s) => s.id === "hq")!.ice).toEqual(order);
    expect(after.corp.credits).toBe(state.corp.credits - 2);
    expect(after.cardInstances[source]!.rezzed).toBe(false);
    expect(
      getPlayerView(after, "runner").servers.find((s) => s.id === "hq")!.ice[
        index
      ]!.known,
    ).toBe(false);
    const beforeRezCount = getPlayerView(after, "corp")
      .servers.find((s) => s.id === "hq")!
      .ice.find((c) => c.instanceId === minotaur)!.effectiveRunQuote!
      .subroutines.length;
    Object.assign(after.cardInstances[source]!, { rezzed: true, faceup: true });
    expect(
      getPlayerView(after, "corp")
        .servers.find((s) => s.id === "hq")!
        .ice.find((c) => c.instanceId === minotaur)!.effectiveRunQuote!
        .subroutines.length,
    ).toBe(beforeRezCount);
    assertReplay(state, apply(state, action));
  }
  expect(() =>
    normalHqIceInstallIndex(
      state,
      {
        ...actions[0]!,
        payload: { ...actions[0]!.payload, iceInstallIndex: 3 },
      },
      2,
    ),
  ).toThrow();
  const hash = hashState(state);
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: actions[0]!.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
    }).ok,
  ).toBe(false);
  expect(hashState(state)).toBe(hash);
});

it.each(["draw_0", "draw_1"])(
  "counts %s as execution for the following passage, never its own encounter",
  (option) => {
    const f = encounterChain([1250]);
    let s = f.state;
    expect(currentCondition(s)?.status).toBe("not_met");
    s = continueRun(s);
    expect(s.pendingChoice?.source).toBe("printed_subroutine.optional_draw:0");
    const size = s.corp.hq.length;
    s = choose(s, option);
    expect(s.corp.hq.length).toBe(size + (option === "draw_1" ? 1 : 0));
    expect(currentCondition(s)?.status).toBe("not_met");
    s = continueRun(s);
    expect(s.run!.lastIcePassage).toMatchObject({
      iceId: f.iceIds[1],
      kind: "encounter",
      executedSubroutineCount: 2,
    });
    s = continueRun(s);
    expect(s.run!.encounteredIceId).toBe(f.source);
    expect(currentCondition(s)).toMatchObject({
      status: "met",
      passageNumber: 1,
      assumption: "current_encounter",
    });
    s = choose(continueRun(s), "draw_0");
    s = continueRun(s);
    expect(s.run).toBeUndefined();
    expect(s.eventLog.at(-1)!.publicPayload).toBeDefined();
    assertReplay(f.before, s);
  },
);

it("replaces a successful earlier passage with a fully broken passage and independently breaks either Auditor subroutine", () => {
  const f = encounterChain([1250, 1250], { breaker: true });
  let s = choose(continueRun(f.state), "draw_0");
  s = continueRun(s);
  s = continueRun(s);
  expect(currentCondition(s)?.status).toBe("met");
  s = breakRoutine(s, 0);
  s = breakRoutine(s, 1);
  s = continueRun(s);
  expect(s.run!.lastIcePassage).toMatchObject({
    iceId: f.iceIds[1],
    executedSubroutineCount: 0,
    passageNumber: 2,
  });
  s = continueRun(s);
  expect(currentCondition(s)?.status).toBe("not_met");
  s = breakRoutine(s, 1);
  s = choose(continueRun(s), "draw_0");
  s = continueRun(s);
  expect(s.run!.lastIcePassage).toMatchObject({
    iceId: f.source,
    executedSubroutineCount: 1,
  });
  assertReplay(f.before, s);
});

it("replaces an executed passage with unrezzed ICE without leaking its identity", () => {
  const f = encounterChain([98, 1250], { unrezzed: [1] });
  let s = choose(continueRun(f.state), "draw_0");
  s = continueRun(s);
  s = continueRun(s);
  expect(s.timingPoint).toBe("run.approach_ice");
  s = apply(s, offer(s, "corp", "decline_rez"));
  expect(s.run!.lastIcePassage).toMatchObject({
    iceId: f.iceIds[1],
    kind: "unrezzed",
    executedSubroutineCount: 0,
    passageNumber: 2,
  });
  s = continueRun(s);
  expect(currentCondition(s)?.status).toBe("not_met");
  expect(
    getPlayerView(s, "runner").servers.find((x) => x.id === "hq")!.ice[1]!
      .known,
  ).toBe(false);
  assertReplay(f.before, s);
});

it("retains the last actual passage across native Vortex redirection and re-encounters of the same Auditor", () => {
  const f = encounterChain([19, 1250], { breaker: true });
  let s = choose(continueRun(f.state), "draw_0");
  s = continueRun(s);
  const passage = structuredClone(s.run!.lastIcePassage);
  s = continueRun(s);
  s = continueRun(s);
  expect(s.pendingChoice?.source).toContain("classic_deflector");
  s = choose(s, "server_hq");
  expect(s.run!.encounteredIceId).toBe(f.iceIds[2]);
  expect(s.run!.lastIcePassage).toEqual(passage);
  expect(currentCondition(s)?.status).toBe("met");
  s = breakRoutine(s, 0);
  s = breakRoutine(s, 1);
  s = continueRun(s);
  expect(s.run!.lastIcePassage).toMatchObject({
    iceId: f.iceIds[2],
    passageNumber: 2,
    executedSubroutineCount: 0,
  });
  s = continueRun(s);
  s = continueRun(s);
  s = choose(s, "server_hq");
  expect(currentCondition(s)?.status).toBe("not_met");
  assertReplay(f.before, s);
});

it("overwrites an executed passage with a native targeted bypass", () => {
  const f = encounterChain([98, 1250]);
  let s = structuredClone(f.before);
  const event = "auditor-social-engineering";
  s.cardInstances[event] = {
    instanceId: event,
    definitionId: 323,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  s.runner.grip.push(event);
  const before = structuredClone(s);
  s = apply(
    s,
    offer(s, "runner", "play_event", (a) => a.source === event),
  );
  s = chooseValue(s, 2);
  s = chooseValue(s, 3);
  s = chooseValue(s, `hq|${f.iceIds[1]}`);
  // Complete the outer encounter before passing the bypassed middle ICE.
  if (s.run!.phase === "movement") s = continueRun(s);
  s = choose(continueRun(s), "draw_0");
  s = continueRun(s);
  expect(s.run!.lastIcePassage?.executedSubroutineCount).toBe(2);
  s = continueRun(s);
  expect(s.run!.lastIcePassage).toMatchObject({
    iceId: f.iceIds[1],
    kind: "bypassed",
    executedSubroutineCount: 0,
    passageNumber: 2,
  });
  s = continueRun(s);
  expect(currentCondition(s)?.status).toBe("not_met");
  assertReplay(before, s);
});

it("records subroutineless ICE and never carries an earlier run's passage into a new run", () => {
  const f = encounterChain([89]);
  let s = f.state;
  if (s.run!.phase === "encounter_ice") s = continueRun(s);
  expect(s.run!.lastIcePassage).toMatchObject({
    iceId: f.iceIds[1],
    executedSubroutineCount: 0,
  });
  s = continueRun(s);
  expect(currentCondition(s)?.status).toBe("not_met");
  s = choose(continueRun(s), "draw_0");
  s = continueRun(s);
  expect(s.run!.lastIcePassage?.executedSubroutineCount).toBe(2);
  s = apply(s, offer(s, "runner", "jack_out"));
  s = apply(
    s,
    offer(s, "runner", "start_run", (a) => a.payload?.serverId === "hq"),
  );
  expect(s.run!.lastIcePassage).toBeUndefined();
  s = continueRun(s);
  if (s.run!.phase === "encounter_ice") s = continueRun(s);
  s = continueRun(s);
  expect(currentCondition(s)?.status).toBe("not_met");
  assertReplay(f.before, s);
});

it.each([0, 2])(
  "carries a generic optional draw of two through choice and continuation, selected=%s",
  (amount) => {
    const f = encounterChain();
    withOptionalDrawAmount(f.state, f.source, 2);
    const before = structuredClone(f.state);
    let s = continueRun(f.state);
    expect(s.pendingChoice!.options.map((o) => o.value)).toEqual([0, 2]);
    expect(boundPrintedDrawAmount(s)).toBe(2);
    const size = s.corp.hq.length;
    s = choose(s, `draw_${amount}`);
    expect(s.corp.hq.length).toBe(size + amount);
    s = continueRun(s);
    expect(s.run!.lastIcePassage?.executedSubroutineCount).toBe(1);
    assertReplay(before, s);
  },
);

it("rejects a stale draw binding and offers a real decline even with an empty R&D", () => {
  const f = encounterChain();
  withOptionalDrawAmount(f.state, f.source, 2);
  const opened = continueRun(f.state);
  opened.run!.encounterAdditionalSubroutines![0]!.copiedSubroutine!.amount = 3;
  expect(() => boundPrintedDrawAmount(opened)).toThrow(
    "printed_draw_subroutine_stale",
  );
  const empty = encounterChain();
  for (const id of empty.state.corp.rd) {
    empty.state.corp.archives.push(id);
    empty.state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
  }
  empty.state.corp.rd = [];
  const before = structuredClone(empty.state);
  const draw = continueRun(empty.state);
  const declined = choose(draw, "draw_0");
  expect(declined.winner).toBeNull();
  const drawn = choose(draw, "draw_1");
  expect(drawn.winner).toBe("runner");
  assertReplay(before, declined);
  assertReplay(before, drawn);
});

it("opens the ordinary draw choice on Dr. Dreff's temporary unrezzed ICE and resumes without an install or rez", () => {
  const f = base();
  let s = apply(
    f.state,
    offer(
      f.state,
      "corp",
      "install_card",
      (a) => a.source === f.source && a.payload?.serverId === "hq",
    ),
  );
  s = toRunnerTurnFromCorpMain(s);
  addRezzedCorpRootForTest(s, 570, "r1", "auditor-dreff");
  const extra = addCorpCardToHqForTest(s, 1250, "auditor-temporary");
  const before = structuredClone(s);
  s = apply(
    s,
    offer(s, "runner", "start_run", (a) => a.payload?.serverId === "r1"),
  );
  const chosen = s.pendingChoice!.options.find((o) => o.value === extra)!;
  s = choose(s, chosen.id);
  expect(s.cardInstances[extra]!.rezzed).toBe(false);
  expect(currentCondition(s)?.status).toBe("not_met");
  s = choose(continueRun(s), "draw_1");
  s = continueRun(s);
  expect(s.corp.archives).toContain(extra);
  expect(
    s.eventLog
      .slice(before.eventLog.length)
      .some((e) => e.type === "install_card" || e.type === "rez_ice"),
  ).toBe(false);
  assertReplay(before, s);
});
