import { describe, expect, it } from "vitest";
import {
  RUNNER_RUN_START_EXPOSURE_SOURCE,
  type GameState,
  type ServerId,
} from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoices,
  onrV1Game,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addInstalledRunnerProgramForTest,
  addRezzedCorpRootForTest,
  passRootRezWindowBeforeAccessIfOpen,
} from "../../test-fixtures/index-test-helpers";
function fixture(definitionId: number) {
  const state = toRunnerTurn(onrV1Game(`mw-run-event-${definitionId}`)),
    id = `native_event_${definitionId}`;
  state.runner.grip.push(id);
  state.cardInstances[id] = {
    instanceId: id,
    definitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  state.runner.credits = 30;
  state.corp.credits = 30;
  return { state, id };
}
function play(state: GameState, id: string, serverId: string) {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === "play_event" &&
      a.source === id &&
      a.payload?.serverId === serverId,
  );
}
function access(state: GameState) {
  for (let n = 0; n < 8; n++) {
    state = passRootRezWindowBeforeAccessIfOpen(state);
    if (state.pendingChoice || state.run?.phase === "access" || !state.run)
      return state;
    state = apply(state, "runner", (a) => a.type === "continue_run");
  }
  throw new Error(
    "Native access continuation did not reach its expected boundary",
  );
}
function replay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
}
describe("Crosswire encounter strength", () => {
  it("reduces the encountered ICE once and leaves the same ICE unchanged in a later normal run", () => {
    const f = fixture(680),
      ice = addRezzedCorpIceForTest(f.state, 465, "hq", "crosswire"),
      before = structuredClone(f.state);
    let state = play(f.state, f.id, "hq");
    expect(state.run?.phase).toBe("encounter_ice");
    expect(state.run?.encounteredIceId).toBe(ice);
    expect(state.cardInstances[ice]!.strengthModifier).toBe(0);
    expect(getPlayerView(state, "runner").run?.encounteredIce?.strength).toBe(
      1,
    );
    expect(state.runner.credits).toBe(28);
    expect(state.runner.clicks).toBe(before.runner.clicks - 1);
    replay(before, state);
    for (let n = 0; state.run && n < 8; n++) {
      const actions = getLegalActions(state, "runner");
      const end =
        actions.find((a) => a.type === "jack_out") ??
        actions.find((a) => a.type === "continue_run");
      if (!end) throw new Error("Native run lacks normal ending continuation");
      state = apply(state, "runner", (a) => a.actionId === end.actionId);
    }
    expect(state.run).toBeUndefined();
    expect(state.runner.heap).toContain(f.id);
    expect(state.runner.grip).not.toContain(f.id);
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    expect(state.run?.encounteredIceId).toBe(ice);
    expect(state.run?.encounterIceStrengthDelta).toBeUndefined();
    expect(getPlayerView(state, "runner").run?.encounteredIce?.strength).toBe(
      2,
    );
    replay(before, state);
  });
  it("preserves signed strength when reducing a zero-strength ICE", () => {
    const f = fixture(680);
    addRezzedCorpIceForTest(f.state, 12, "hq", "zero");
    const state = play(f.state, f.id, "hq");
    expect(getPlayerView(state, "runner").run?.encounteredIce?.strength).toBe(
      -1,
    );
  });
});

it.each(["source", "price"])("rejects %s drift in the exact current credit-replacement choice before gaining credits", drift => {
  const f=fixture(681),state=access(play(f.state,f.id,"hq"));
  if(drift==="source")state.pendingChoice!.sourceCardInstanceId="foreign_source";
  if(drift==="price")state.pendingChoice!.options.find(option=>option.id==="gain_credits")!.value=5;
  const action=getLegalActions(state,"runner")[0]!,before=hashState(state);
  const result=applyAction(state,{matchId:state.matchId,side:"runner",actionId:action.actionId,clientKnownStateVersion:state.stateVersion,selectedChoices:{choiceId:state.pendingChoice!.choiceId,selectedOptionIds:["gain_credits"]}});
  expect(result.ok).toBe(false);expect(hashState(state)).toBe(before);
});
describe("Data Sampling selected-fort access", () => {
  it.each(["hq", "rd"] as const)(
    "offers only central targets and adds one stored access at %s",
    (server) => {
      const f = fixture(682),
        before = structuredClone(f.state);
      expect(
        getLegalActions(f.state, "runner")
          .filter((a) => a.source === f.id)
          .map((a) => a.payload?.serverId)
          .sort(),
      ).toEqual(["hq", "rd"]);
      const state = access(play(f.state, f.id, server));
      expect(state.run).toMatchObject({
        attackedServerId: server,
        successful: true,
        accessCount: 2,
        successfulRunEffectTargetServerId: server,
      });
      expect(state.runner.credits).toBe(29);
      replay(before, state);
    },
  );
  it("loses only the event benefit when a genuine Deflector redirects its HQ run to a remote", () => {
    const f = fixture(682);
    addRezzedCorpRootForTest(f.state, 7, "r1", "agenda");
    addRezzedCorpIceForTest(f.state, 18, "hq", "deflector");
    const before = structuredClone(f.state);
    let state = play(f.state, f.id, "hq");
    state = apply(state, "runner", (a) => a.type === "continue_run");
    expect(state.run?.attackedServerId).toBe("r1");
    state = access(state);
    expect(state.run?.accessCount).toBe(1);
    expect(state.run?.successful).toBe(true);
    replay(before, state);
  });
});
describe("Cashout source disposition and optional total replacement", () => {
  it("does not open Records Vault's preaccess reaction when all accesses are replaced", () => {
    const f = fixture(681);
    const vault = addRezzedCorpRootForTest(f.state, 674, "r1", "records_vault");
    const before = structuredClone(f.state);
    let state = access(play(f.state, f.id, "hq"));
    expect(state.pendingChoice?.side).toBe("runner");
    expect(state.corpHandArchiveSequence).toBeUndefined();
    state = applyChoices(state, "runner", ["gain_credits"]);
    expect(state.run).toBeUndefined();
    expect(state.pendingChoice).toBeUndefined();
    expect(state.corpHandArchiveSequence).toBeUndefined();
    expect(state.corp.hq).toEqual(before.corp.hq);
    expect(state.cardInstances[vault]!.maintenance).toBeUndefined();
    expect(state.runner.credits).toBe(before.runner.credits + 3);
    replay(before, state);
  });
  it.each([0, 1])(
    "opens Records Vault exactly once after declining Cashout, choosing %s HQ cards",
    (count) => {
      const f = fixture(681);
      const vault = addRezzedCorpRootForTest(f.state, 674, "r1", "records_vault");
      const before = structuredClone(f.state);
      let state = access(play(f.state, f.id, "hq"));
      state = applyChoices(state, "runner", ["access"]);
      expect(state.pendingChoice?.side).toBe("corp");
      expect(state.pendingChoice?.source).toContain("corp_hand_archive.hq_before_access");
      expect(state.run?.breach).toBeUndefined();
      expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
      state = applyChoices(state, "corp", state.corp.hq.slice(0, count));
      expect(state.pendingChoice).toBeUndefined();
      expect(state.corpHandArchiveSequence).toBeUndefined();
      expect(state.run?.breach).toBeDefined();
      expect(state.run?.corpHqBeforeAccessDecidedSourceIds).toEqual([vault]);
      expect(state.cardInstances[vault]!.maintenance === true).toBe(count > 0);
      expect(state.corp.hq).toHaveLength(before.corp.hq.length);
      replay(before, state);
    },
  );
  it("removes the played source immediately and can forgo stored, additional and root accesses for three credits", () => {
    const f = fixture(681);
    addRezzedCorpRootForTest(f.state, 28, "hq", "root");
    const before = structuredClone(f.state);
    let state = access(play(f.state, f.id, "hq"));
    expect(state.cardInstances[f.id]!.zone).toMatchObject({
      side: "special",
      zone: "removed_from_game",
    });
    expect(state.runner.heap).not.toContain(f.id);
    expect(state.runner.credits).toBe(30);
    expect(state.run?.breach).toBeUndefined();
    expect(state.pendingChoice?.source).toContain(
      "successful_run.credit_gain_replacement:",
    );
    expect(getPlayerView(state, "runner").pendingChoice).toMatchObject({
      presentationKey: "successful_run_credit_replacement",
      sourceCardInstanceId: f.id,
      sourceCardDefinitionId: 681,
    });
    state = applyChoices(state, "runner", ["gain_credits"]);
    expect(state.run).toBeUndefined();
    expect(state.runner.credits).toBe(33);
    expect(state.corp.credits).toBe(before.corp.credits);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      accessSkipped: true,
    });
    replay(before, state);
  });
  it("can decline and retain the normal central and root breach", () => {
    const f = fixture(681);
    const root = addRezzedCorpRootForTest(f.state, 28, "rd", "root"),
      before = structuredClone(f.state);
    let state = access(play(f.state, f.id, "rd"));
    state = applyChoices(state, "runner", ["access"]);
    expect(state.runner.credits).toBe(30);
    expect(
      state.run?.breach?.queue.some((e) => e.cardInstanceId === root),
    ).toBe(true);
    expect(state.run?.successfulRunAccessReplacement).toBeUndefined();
    replay(before, state);
  });
  it("does not offer the replacement after a real redirect to a remote", () => {
    const f = fixture(681);
    addRezzedCorpRootForTest(f.state, 7, "r1", "agenda");
    addRezzedCorpIceForTest(f.state, 18, "hq", "deflector");
    const before = structuredClone(f.state);
    let state = play(f.state, f.id, "hq");
    state = apply(state, "runner", (a) => a.type === "continue_run");
    state = access(state);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.run?.attackedServerId).toBe("r1");
    expect(state.runner.credits).toBe(30);
    expect(state.run?.breach?.queue.length).toBeGreaterThan(0);
    replay(before, state);
  });
});

function installedLamp() {
  const f = fixture(679);
  f.state = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === f.id,
  );
  return f;
}
function unrezzedIce(
  state: GameState,
  definition: number,
  server: Exclude<ServerId, "new_remote"> = "hq",
  suffix = "ice",
) {
  const id = addRezzedCorpIceForTest(state, definition, server, suffix);
  state.cardInstances[id]!.rezzed = false;
  state.cardInstances[id]!.faceup = false;
  return id;
}
function finishExposureReview(state: GameState) {
  if (
    state.pendingChoice?.source.startsWith(
      "p3_36.expose_installed_card_review:",
    )
  )
    return applyChoices(state, "runner", ["done"]);
  throw Error("Missing normal expose review");
}
describe("Arc Lamp real run-start exposure", () => {
  it("binds two attacked-fort ICE before paying once, runs normal review twice, then approaches without a second Run action", () => {
    const f = installedLamp(),
      inner = unrezzedIce(f.state, 465, "hq", "inner"),
      outer = unrezzedIce(f.state, 12, "hq", "outer");
    unrezzedIce(f.state, 18, "rd", "other");
    addRezzedCorpRootForTest(f.state, 28, "hq", "root");
    const before = structuredClone(f.state),
      clicks = f.state.runner.clicks,
      credits = f.state.runner.credits;
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    expect(state.run?.approachedIceId).toBeUndefined();
    expect(state.run?.encounteredIceId).toBeUndefined();
    expect(state.pendingChoice?.options.map((o) => o.value)).toEqual([
      inner,
      outer,
    ]);
    const view = getPlayerView(state, "runner");
    expect(
      view.servers
        .find((s) => s.id === "hq")!
        .ice.every((c) => c.known === false),
    ).toBe(true);
    state = applyChoices(
      state,
      "runner",
      state.pendingChoice!.options.map((o) => o.id),
    );
    expect(state.runner.credits).toBe(credits - 1);
    expect(state.runner.clicks).toBe(clicks - 1);
    expect(state.cardInstances[f.id]!.maintenance).toBeDefined();
    expect(state.pendingChoice?.source).toContain(
      "p3_36.expose_installed_card_review:",
    );
    expect(state.run?.approachedIceId).toBeUndefined();
    state = finishExposureReview(state);
    expect(state.pendingChoice?.source).toContain(`:${outer}:`);
    state = finishExposureReview(state);
    expect(state.run?.runStartExposure).toBeUndefined();
    expect(state.run?.approachedIceId).toBe(outer);
    expect(state.run?.encounteredIceId).toBeUndefined();
    expect(state.runner.clicks).toBe(clicks - 1);
    replay(before, state);
  });
  it("can decline without a maintenance or credit payment", () => {
    const f = installedLamp(),
      ice = unrezzedIce(f.state, 465),
      before = structuredClone(f.state);
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    state = applyChoices(state, "runner", []);
    expect(state.runner.credits).toBe(before.runner.credits);
    expect(state.cardInstances[f.id]!.maintenance).toBeUndefined();
    expect(state.run?.approachedIceId).toBe(ice);
    replay(before, state);
  });
  it.each([
    "credits", "source", "target", "quote_price", "quote_capability",
    "quote_version", "quote_range", "quote_source", "quote_run",
    "quote_fort", "choice_family",
  ] as const)(
    "rejects current %s drift before either run-start payment",
    (drift) => {
      const f = installedLamp(),
        ice = unrezzedIce(f.state, 465);
      let state = apply(
        f.state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      );
      const option = state.pendingChoice!.options[0]!.id;
      if (drift === "credits") state.runner.credits = 0;
      if (drift === "source") state.cardInstances[f.id]!.maintenance = true;
      if (drift === "target") state.cardInstances[ice]!.rezzed = true;
      const quote = state.pendingChoice!.runnerRunStartExposure!;
      if (drift === "quote_run") quote.runId++;
      if (drift === "quote_fort") quote.serverId = "archives";
      if (drift === "choice_family") {
        state.pendingChoice!.source = "corp.rez_ice_subtype";
        const visible = getPlayerView(state, "runner").pendingChoice!;
        expect(visible.options.some((entry) => entry.value === ice)).toBe(false);
      }
      if (drift === "quote_price") quote.creditCost++;
      if (drift === "quote_capability") quote.sourceAbilityId = 99999999;
      if (drift === "quote_version") quote.stateVersion--;
      if (drift === "quote_range") quote.maxTargets++;
      if (drift === "quote_source") quote.sourceCardInstanceId = "other";
      const action = getLegalActions(state, "runner")[0]!,
        before = hashState(state);
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: {
          choiceId: state.pendingChoice!.choiceId,
          selectedOptionIds: [option],
        },
      });
      expect(result.ok).toBe(false);
      expect(hashState(state)).toBe(before);
    },
  );
  it("does not create a run-start window for a maintained source or an empty attacked fort", () => {
    const f = installedLamp();
    unrezzedIce(f.state, 465, "rd");
    const state = apply(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    expect(state.pendingChoice?.source).not.toBe(RUNNER_RUN_START_EXPOSURE_SOURCE);
    expect(state.run?.runStartExposure).toBeUndefined();
  });
  it("exposes only an unrezzed ICE in the main phase and pays the normal action and credit", () => {
    const f = installedLamp(),
      ice = unrezzedIce(f.state, 465),
      root = addRezzedCorpRootForTest(f.state, 28, "hq", "root");
    f.state.cardInstances[root]!.rezzed = false;
    f.state.cardInstances[root]!.faceup = false;
    const actions = getLegalActions(f.state, "runner").filter(
      (a) => a.type === "activated_card_ability" && a.source === f.id,
    );
    expect(actions).toHaveLength(1);
    expect(actions[0]!.payload).toMatchObject({
      targetServerId: "hq",
      targetIceIndex: 0,
    });
    expect(JSON.stringify(actions)).not.toContain(ice);
    const before = structuredClone(f.state),
      state = apply(
        f.state,
        "runner",
        (a) => a.actionId === actions[0]!.actionId,
      );
    expect(state.runner.credits).toBe(before.runner.credits - 1);
    expect(state.runner.clicks).toBe(before.runner.clicks - 1);
    expect(state.cardInstances[f.id]!.maintenance).toBeUndefined();
    expect(state.pendingChoice?.source).toContain(
      "p3_36.expose_installed_card_review:",
    );
    replay(before, state);
  });
});

it("keeps Expose Prevention inside the paid two-target run-start sequence", () => {
  const f = installedLamp();
  unrezzedIce(f.state, 465, "hq", "inner");
  unrezzedIce(f.state, 12, "hq", "outer");
  const department = addRezzedCorpRootForTest(f.state, 114, "r1", "department"),
    before = structuredClone(f.state);
  let state = apply(
    f.state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  state = applyChoices(
    state,
    "runner",
    state.pendingChoice!.options.map((o) => o.id),
  );
  expect(state.activeSide).toBe("corp");
  expect(state.pendingChoice?.source).toContain("corp.expose_prevention:");
  state = applyChoices(state, "corp", [`department_${department}`]);
  expect(state.corp.credits).toBe(before.corp.credits - 1);
  expect(state.activeSide).toBe("corp");
  expect(state.pendingChoice?.source).toContain("corp.expose_prevention:");
  state = applyChoices(state, "corp", ["pass"]);
  state = finishExposureReview(state);
  expect(state.run?.runStartExposure).toBeUndefined();
  expect(state.cardInstances[f.id]!.maintenance).toBe(true);
  replay(before, state);
});
it("repairs the paid source in the next normal main window without recovering MU or charging twice", () => {
  const f = installedLamp();
  unrezzedIce(f.state, 465);
  const before = structuredClone(f.state),
    mu = before.runner.memoryUsed;
  let state = apply(
    f.state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  state = applyChoices(state, "runner", [state.pendingChoice!.options[0]!.id]);
  state = finishExposureReview(state);
  expect(
    getLegalActions(state, "runner").some((a) => a.type === "repair_card"),
  ).toBe(false);
  state = apply(state, "corp", (a) => a.type === "decline_rez");
  state = apply(state, "runner", (a) => a.type === "jack_out");
  const credits = state.runner.credits,
    clicks = state.runner.clicks;
  state = apply(
    state,
    "runner",
    (a) => a.type === "repair_card" && a.source === f.id,
  );
  expect(state.runner.credits).toBe(credits - 1);
  expect(state.runner.clicks).toBe(clicks - 1);
  expect(state.runner.memoryUsed).toBe(mu);
  expect(state.cardInstances[f.id]!.maintenance).toBeUndefined();
  replay(before, state);
});
it("never retroactively triggers a Lamp installed through Hot-Plug Bay after run start", () => {
  const f = fixture(650);
  f.state = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === f.id,
  );
  const lamp = "midrun_lamp";
  f.state.runner.grip.push(lamp);
  f.state.cardInstances[lamp] = {
    instanceId: lamp,
    definitionId: 679,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  addRezzedCorpIceForTest(f.state, 465, "hq", "known");
  const before = structuredClone(f.state);
  let state = apply(
    f.state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  expect(state.run?.preEncounterInstallWindow).toBeDefined();
  state = apply(
    state,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.payload?.cardId === lamp &&
      a.payload?.preEncounterInstallSourceId === f.id,
  );
  expect(state.runner.rig.programs).toContain(lamp);
  expect(state.run?.runStartExposure).toBeUndefined();
  state = apply(
    state,
    "runner",
    (a) =>
      a.type === "continue_run" &&
      a.payload?.preEncounterInstallContinue === true,
  );
  expect(state.run?.phase).toBe("encounter_ice");
  expect(state.pendingChoice).toBeUndefined();
  replay(before, state);
});
it("retains a separate optional run-start opportunity for each physical Lamp", () => {
  const f = installedLamp(),
    other = "second_lamp";
  f.state.runner.grip.push(other);
  f.state.cardInstances[other] = {
    ...f.state.cardInstances[f.id]!,
    instanceId: other,
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
  };
  f.state = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === other,
  );
  unrezzedIce(f.state, 465);
  const before = structuredClone(f.state);
  let state = apply(
    f.state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  const first = state.pendingChoice!.sourceCardInstanceId;
  state = applyChoices(state, "runner", []);
  expect(state.pendingChoice?.source).toBe(RUNNER_RUN_START_EXPOSURE_SOURCE);
  expect(state.pendingChoice?.sourceCardInstanceId).not.toBe(first);
  state = applyChoices(state, "runner", []);
  expect(state.run?.runStartExposure).toBeUndefined();
  replay(before, state);
});
it("forgoes additional stored and root accesses and retains no credit reward after a failed run", () => {
  const f = fixture(681);
  const rdi = "rdi";
  f.state.runner.grip.push(rdi);
  f.state.cardInstances[rdi] = {
    instanceId: rdi,
    definitionId: 351,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  f.state = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === rdi,
  );
  addRezzedCorpRootForTest(f.state, 28, "rd", "root");
  const before = structuredClone(f.state);
  let state = access(play(f.state, f.id, "rd"));
  expect(state.run?.accessCount).toBe(2);
  state = applyChoices(state, "runner", ["gain_credits"]);
  expect(state.run).toBeUndefined();
  expect(state.runner.credits).toBe(before.runner.credits + 3);
  expect(
    state.eventLog.filter((e) => e.publicPayload.actionType === "access_card")
      .length,
  ).toBe(
    before.eventLog.filter((e) => e.publicPayload.actionType === "access_card")
      .length,
  );
  replay(before, state);
  const failed = fixture(681);
  addRezzedCorpIceForTest(failed.state, 444, "hq", "etr");
  const start = structuredClone(failed.state);
  let ended = play(failed.state, failed.id, "hq");
  ended = apply(ended, "runner", (a) => a.type === "continue_run");
  expect(ended.run).toBeUndefined();
  expect(ended.runner.credits).toBe(30);
  expect(ended.cardInstances[failed.id]!.zone).toMatchObject({
    side: "special",
    zone: "removed_from_game",
  });
  replay(start, ended);
});

it("finishes the actual mandatory run-start ordering before offering optional Lamp exposure", () => {
  const f = installedLamp();
  addInstalledRunnerProgramForTest(f.state, 214, "boon");
  addInstalledRunnerProgramForTest(f.state, 145, "legacy");
  f.state.runner.memoryUsed = 3;
  unrezzedIce(f.state, 465);
  const before = structuredClone(f.state);
  let state = apply(
    f.state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  expect(state.pendingChoice?.source).toContain("runner_run_start.order:");
  expect(state.run?.runStartExposure?.stage).toBe("awaiting_start_effects");
  state = applyChoices(state, "runner", [state.pendingChoice!.options[0]!.id]);
  expect(state.pendingRunStartSourceOrder).toBeUndefined();
  expect(state.pendingChoice?.source).toBe(RUNNER_RUN_START_EXPOSURE_SOURCE);
  expect(
    Object.keys(state.run?.runStartRandomStrengthByBreaker ?? {}),
  ).toHaveLength(2);
  expect(state.run?.runStartExposure?.stage).toBe("optional_exposure");
  state = applyChoices(state, "runner", []);
  replay(before, state);
});
