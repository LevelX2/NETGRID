import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../index";
import {
  fixture,
  beginRun,
  select,
  replayMatches,
  finishTraceWithZeroBids,
  action,
  apply,
} from "../../../../../tests/maintenance-window/reactive-trace/fixture";
it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
  "finishes before BOTH payments in %s, with and without automatic success",
  (profile) => {
    for (const crash of [false, true]) {
      const f = fixture(461, crash, profile);
      let state = beginRun(f);
      expect(state.trace).toMatchObject({ status: "start_reaction" });
      expect(state.trace?.corpBid).toBeUndefined();
      expect(state.trace?.runnerBid).toBeUndefined();
      const cash = [state.corp.credits, state.runner.credits],
        tags = state.runner.tags;
      const option = state.pendingChoice!.options.find(
        (o) => o.value === f.transmitter,
      )!;
      expect(option).toBeDefined();
      state = select(state, option.id);
      expect(state.trace).toBeUndefined();
      expect(state.pendingChoice).toBeUndefined();
      expect(state.runner.heap).toContain(f.transmitter);
      expect(state.runner.tags).toBe(tags);
      expect([state.corp.credits, state.runner.credits]).toEqual(cash);
      expect(state.run).toBeDefined();
      expect(state.run?.traceSuccessBySubroutineIndex?.[0]).toBe(false);
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        traceSuccessful: false,
        traceResolvedBeforePayments: true,
        sourceTrashed: true,
        traceBidsRevealed: false,
      });
      for (const field of [
        "corpBid",
        "runnerBid",
        "runnerLink",
        "runnerStrength",
        "traceValue",
      ])
        expect(state.eventLog.at(-1)!.publicPayload[field]).toBeUndefined();
      replayMatches(f.initial, state);
    }
  },
);
it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
  "pass retains the hardware and the normal payment/result flow in %s",
  (profile) => {
    for (const crash of [false, true]) {
      const f = fixture(461, crash, profile),
        start = beginRun(f),
        oldChoice = start.pendingChoice!.choiceId;
      let state = select(start, "pass");
      expect(state.trace?.status).toBe("corp_bid");
      expect(state.trace?.startReactionRunId).toBeUndefined();
      expect(state.pendingChoice!.choiceId).not.toBe(oldChoice);
      expect(state.pendingChoice!.stateVersion).toBe(state.stateVersion);
      expect(state.runner.rig.hardware).toContain(f.transmitter);
      expect(getLegalActions(state, "runner")).toHaveLength(0);
      state = finishTraceWithZeroBids(state);
      const success = crash || profile !== "classic_blind";
      expect(state.runner.tags).toBe(success ? (crash ? 2 : 1) : 0);
      expect(state.runner.rig.hardware).toContain(f.transmitter);
      replayMatches(f.initial, state);
    }
  },
);
it.each([false, true])(
  "a source still in grip does not open a reaction or alter ordinary Trace outcomes (Crash=%s)",
  (crash) => {
    const f = fixture(461, crash, "modern_open", false, {
      withoutTransmitter: true,
    });
    let state = beginRun(f);
    expect(state.trace?.status).toBe("corp_bid");
    expect(state.pendingChoice!.source).not.toContain("trace_start_reaction");
    state = finishTraceWithZeroBids(state);
    expect(state.runner.tags).toBe(crash ? 2 : 1);
    expect(state.runner.grip).toContain(f.transmitter);
    replayMatches(f.initial, state);
  },
);
it("uses the real three-credit installation cost, rejects unaffordable installs and exposes no out-of-window ability", () => {
  const f = fixture();
  expect(f.initial.runner.credits - f.state.runner.credits).toBe(3);
  expect(f.initial.runner.clicks - f.state.runner.clicks).toBe(1);
  const initial = structuredClone(f.initial);
  initial.runner.credits = 2;
  expect(
    getLegalActions(initial, "runner").some(
      (a) => a.type === "install_card" && a.source === f.transmitter,
    ),
  ).toBe(false);
  const state = f.state;
  expect(
    getLegalActions(state, "runner").some(
      (a) => a.type === "trigger_ability" && a.source === f.transmitter,
    ),
  ).toBe(false);
});
it("revalidates side, state, choice and source before paying any self-trash cost", () => {
  const f = fixture(461, true),
    state = beginRun(f),
    offer = action(state, "runner", (a) => a.type === "resolve_choice"),
    choice = state.pendingChoice!,
    hash = hashState(state);
  const selected = choice.options.find((o) => o.value === f.transmitter)!.id;
  for (const delta of [
    { side: "corp" as const },
    { clientKnownStateVersion: state.stateVersion - 1 },
    { selectedChoices: { choiceId: "foreign", selectedOptionIds: [selected] } },
    {
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [`trace_start_failure_${f.crashId}_0`],
      },
    },
    {
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [selected, "pass"],
      },
    },
  ]) {
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: offer.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [selected],
      },
      ...delta,
    });
    expect(result.ok).toBe(false);
    expect(hashState(state)).toBe(hash);
    expect(state.runner.rig.hardware).toContain(f.transmitter);
  }
  const advanced = select(state, "pass");
  const stale = applyAction(advanced, {
    matchId: state.matchId,
    side: "runner",
    actionId: offer.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: [selected],
    },
  });
  expect(stale.ok).toBe(false);
  replayMatches(f.initial, advanced);
});
it.each([0, 2])(
  "distinguishes real Cerberus success from early failure while preserving %s existing identity counters, damage and ETR",
  (existingCounters) => {
    const f = fixture(439, true, "modern_open", false, {
      initialCerberusCounters: existingCounters,
      runnerGripSize: 10,
    });
    const opened = beginRun(f),
      identityId = opened.runner.identity;
    expect(f.state.cardInstances[identityId]!.counters?.cerberus).toBe(
      existingCounters,
    );
    expect(opened.cardInstances[identityId]!.counters?.cerberus).toBe(
      existingCounters,
    );
    // Existing counters cause their real run-start damage in addition to the
    // separate printed three-Net-damage routine before this Trace.
    expect(f.state.runner.grip.length - opened.runner.grip.length).toBe(
      3 + 2 * existingCounters,
    );
    expect(opened.trace).toMatchObject({
      status: "start_reaction",
      subroutineIndex: 1,
    });
    const sacrifice = opened.pendingChoice!.options.find(
      (o) => o.value === f.transmitter,
    )!;
    expect(sacrifice).toBeDefined();

    const prevented = select(opened, sacrifice.id);
    expect(prevented.cardInstances[identityId]!.counters?.cerberus).toBe(
      existingCounters,
    );
    expect(prevented.runner.tags).toBe(0);
    expect(prevented.runner.heap).toContain(f.transmitter);
    expect(prevented.run?.traceSuccessBySubroutineIndex?.[1]).toBe(false);

    const passed = select(opened, "pass");
    expect(passed.trace?.status).toBe("corp_bid");
    const successful = finishTraceWithZeroBids(passed);
    expect(successful.cardInstances[identityId]!.counters?.cerberus).toBe(
      existingCounters + 1,
    );
    expect(successful.run?.traceSuccessBySubroutineIndex?.[1]).toBe(true);
    expect(successful.runner.rig.hardware).toContain(f.transmitter);
    expect(successful.runner.grip.length).toBe(prevented.runner.grip.length);

    for (const branch of [prevented, successful]) {
      expect(branch.trace).toBeUndefined();
      expect(branch.run).toBeDefined();
      const ended = apply(
        branch,
        action(branch, "runner", (a) => a.type === "continue_run"),
      );
      expect(ended.run).toBeUndefined();
      replayMatches(f.initial, ended);
    }
  },
);
it("the sacrificed source supplies no marker or replacement reaction for a later Trace", () => {
  const f = fixture(461, true, "modern_open", false, { secondTrace: true });
  let state = beginRun(f);
  state = select(
    state,
    state.pendingChoice!.options.find((o) => o.value === f.transmitter)!.id,
  );
  for (let n = 0; n < 15 && !state.trace; n++) {
    const side = state.pendingChoice?.side ?? state.activeSide;
    state = apply(
      state,
      action(
        state,
        side,
        (a) => a.type === "rez_ice" || a.type === "continue_run",
      ),
    );
  }
  expect(state.trace?.status).toBe("corp_bid");
  state = finishTraceWithZeroBids(state);
  expect(state.runner.tags).toBe(2);
  replayMatches(f.initial, state);
});
it("does not grant older post-success cancellation a new permission under Crash Space", () => {
  const f = fixture(461, true, "modern_open", false, { backDoor: true });
  let state = beginRun(f);
  expect(
    state.pendingChoice!.options.some((o) => o.value === f.backDoorId),
  ).toBe(false);
  state = select(state, "pass");
  state = finishTraceWithZeroBids(state);
  expect(state.runner.tags).toBe(2);
  expect(state.runner.rig.resources).toContain(f.backDoorId);
  expect(state.runner.rig.hardware).toContain(f.transmitter);
  replayMatches(f.initial, state);
});
it("keeps the current source quote Runner-private and publishes only the real installed sacrifice", () => {
  const f = fixture(461, true),
    state = beginRun(f),
    runner = getPlayerView(state, "runner"),
    corp = getPlayerView(state, "corp");
  expect(
    runner.trace?.startReactionQuote?.options[0]?.sourceCardInstanceId,
  ).toBe(f.transmitter);
  expect(corp.trace?.startReactionQuote).toBeUndefined();
  const hidden = f.other;
  expect(JSON.stringify(corp)).not.toContain(`trace_start_failure_${hidden}`);
  const after = select(
      state,
      state.pendingChoice!.options.find((o) => o.value === f.transmitter)!.id,
    ),
    payload = after.eventLog.at(-1)!.publicPayload;
  expect(state.runner.rig.hardware).toContain(f.transmitter);
  expect(after.runner.rig.hardware).not.toContain(f.transmitter);
  const heapPosition = after.runner.heap.indexOf(f.transmitter);
  expect(heapPosition).toBeGreaterThanOrEqual(0);
  expect(payload.traceFinalFailureSourceCardId).toBe(`heap-${heapPosition + 1}`);
  expect(payload.traceFinalFailureSourceDefinitionId).toBe(644);
  expect(JSON.stringify(payload)).not.toContain(JSON.stringify(f.transmitter));
  expect(JSON.stringify(payload)).not.toContain(hidden);
  replayMatches(f.initial, after);
});
it("offers no early sacrifice during a normal Corp-turn Operation trace outside a Runner run", () => {
  const f = fixture(461, true, "modern_open", false, { operation: true });
  let state = apply(
    f.state,
    action(f.state, "runner", (a) => a.type === "end_turn"),
  );
  state = apply(
    state,
    action(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state = apply(
    state,
    action(
      state,
      "corp",
      (a) => a.type === "play_operation" && a.source === f.operation,
    ),
  );
  expect(state.run).toBeUndefined();
  expect(state.trace?.status).toBe("corp_bid");
  expect(state.trace?.startReactionRunId).toBeUndefined();
  expect(state.pendingChoice?.source).not.toContain("trace_start_reaction");
  expect(state.runner.rig.hardware).toContain(f.transmitter);
  replayMatches(f.initial, state);
});
it("does not derive current quotes from unrelated concealed opponent identities", () => {
  const f = fixture(461, true),
    state = beginRun(f),
    other = structuredClone(state),
    hidden = state.corp.hq[0]!;
  other.cardInstances[hidden]!.definitionId =
    other.cardInstances[hidden]!.definitionId === 111 ? 589 : 111;
  const before = getPlayerView(state, "runner"),
    after = getPlayerView(other, "runner");
  expect(after.trace).toEqual(before.trace);
  expect(before.opponent.handCount).toBe(state.corp.hq.length);
  expect(after.opponent).toEqual(before.opponent);
  expect(after.trace!.startReactionQuote).toEqual(
    before.trace!.startReactionQuote,
  );
});

it.each(["old", "new"] as const)(
  "pays the actual second unique installation before choosing to keep the %s source",
  (keep) => {
    const f = fixture(),
      state = f.state,
      other = state.cardInstances[f.other]!;
    state.runner.stack = state.runner.stack.filter(
      (id) => id !== other.instanceId,
    );
    state.runner.grip = [
      ...state.runner.grip.filter((id) => id !== other.instanceId),
      other.instanceId,
    ];
    other.zone = { side: "runner", zone: "grip" };
    const before = structuredClone(state);
    const installed = apply(
      state,
      action(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === other.instanceId,
      ),
    );
    expect(installed.runner.credits).toBe(before.runner.credits - 3);
    expect(installed.runner.clicks).toBe(before.runner.clicks - 1);
    const survivor = keep === "old" ? f.transmitter : other.instanceId;
    expect(installed.pendingChoice?.source).toContain("unique");
    const resolved = select(
      installed,
      installed.pendingChoice!.options.find((o) => o.value === survivor)!.id,
    );
    expect(
      resolved.runner.rig.hardware.filter((id) =>
        [f.transmitter, other.instanceId].includes(id),
      ),
    ).toEqual([survivor]);
    expect(resolved.runner.heap).toContain(
      keep === "old" ? other.instanceId : f.transmitter,
    );
    expect(resolved.pendingChoice).toBeUndefined();
    replayMatches(before, resolved);
  },
);
