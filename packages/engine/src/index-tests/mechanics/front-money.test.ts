import { describe, expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
  replayEvents,
  validateGameState,
  applyAction,
} from "../../index";
import {
  apply,
  fixture,
  sourceActions,
  strong,
  placeCorpRoot,
  finishEmptyArchivesRun,
} from "../../../../../tests/maintenance-window/front-money/fixture";
import {
  runnerDeck,
  corpDeck,
} from "../../../../../tests/maintenance-window/front-money/fixture";
import { moveRunnerCardToGrip } from "../../test-fixtures/mechanic-smoke-fixtures";

describe("Front Money normal source income and prepaid run", () => {
  it("removes a genuinely prohibited target while keeping other legal run targets", () => {
    const { state, source } = fixture(0, runnerDeck, {
      ...corpDeck,
      cards: [...corpDeck.cards, { id: 580, quantity: 1 }],
    });
    state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      root: [],
      ice: [],
    });
    placeCorpRoot(state, 580, "r1");
    state.corpTurnFlags!.fortActivityServerIdsSinceCorpTurnStart = [];
    expect(
      sourceActions(state, source)
        .filter((a) => a.runnerPrepaidRunQuote)
        .map((a) => a.payload?.serverId),
    ).toEqual(["hq", "rd", "archives"]);
    state.corpTurnFlags!.fortActivityServerIdsSinceCorpTurnStart = ["r1"];
    expect(strong(state, source, "r1")).toBeDefined();
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  });
  it.each([true, false])(
    "keeps uniqueness in maintenance through the paid native cleanup, keep old=%s",
    (keepOld) => {
      let { state, source } = fixture(6);
      state = finishEmptyArchivesRun(apply(state, strong(state, source)));
      const duplicate = Object.values(state.cardInstances).find(
        (c) => c.definitionId === 651 && c.instanceId !== source,
      )!;
      state.runner.stack = state.runner.stack.filter(
        (id) => id !== duplicate.instanceId,
      );
      state.runner.heap = state.runner.heap.filter(
        (id) => id !== duplicate.instanceId,
      );
      state.runner.grip = state.runner.grip.filter(
        (id) => id !== duplicate.instanceId,
      );
      state.runner.grip.push(duplicate.instanceId);
      duplicate.zone = { side: "runner", zone: "grip" };
      const before = structuredClone(state);
      const install = getLegalActions(state, "runner").find(
        (a) => a.type === "install_card" && a.source === duplicate.instanceId,
      )!;
      state = apply(state, install);
      expect(state.runner.credits).toBe(before.runner.credits - 4);
      expect(state.runner.clicks).toBe(before.runner.clicks - 1);
      expect(state.pendingChoice?.source).toBe("rules.unique_cleanup");
      const kept = keepOld ? source : duplicate.instanceId;
      const removed = keepOld ? duplicate.instanceId : source;
      const option = state.pendingChoice!.options.find(
        (o) => o.value === kept,
      )!;
      const resolve = getLegalActions(state, "runner").find(
        (a) => a.type === "resolve_choice",
      )!;
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: resolve.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: {
          choiceId: state.pendingChoice!.choiceId,
          selectedOptionIds: [option.id],
        },
      });
      if (!result.ok) throw Error(JSON.stringify(result.error));
      state = result.state;
      expect(state.runner.rig.resources).toContain(kept);
      expect(state.runner.rig.resources).not.toContain(removed);
      expect(state.runner.heap).toContain(removed);
      expect(state.cardInstances[kept]!.maintenance === true).toBe(keepOld);
      expect(
        sourceActions(state, kept).some((a) => a.type === "repair_card"),
      ).toBe(keepOld);
      expect(state.pendingChoice).toBeUndefined();
      expect(
        replayEvents(before, state.eventLog.slice(before.eventLog.length)),
      ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    },
  );
  it.each([1, 5])(
    "keeps a mandatory, already-paid run continuation through normal bank support at %i tax",
    (tax) => {
      let { state, source } = fixture(6, {
        ...runnerDeck,
        cards: [...runnerDeck.cards, { id: 191, quantity: 1 }],
      });
      const bank = moveRunnerCardToGrip(state, 191);
      state = apply(
        state,
        getLegalActions(state, "runner").find(
          (a) => a.type === "install_card" && a.source === bank,
        )!,
      );
      state.runner.credits = 0;
      state.runner.clicks = 4;
      for (let n = 0; n < tax; n++) placeCorpRoot(state, 544, "hq", n);
      const before = state;
      state = apply(state, strong(state, source, "hq"));
      expect(state.runner.credits).toBe(4);
      expect(state.runner.clicks).toBe(3);
      expect(state.cardInstances[source]!.maintenance).toBe(true);
      expect(state.run).toBeUndefined();
      expect(
        state.runnerCostPenaltySupportWindow?.prepaidRunContinuation,
      ).toMatchObject({ sourceCardInstanceId: source, targetServerId: "hq" });
      expect(
        getLegalActions(state, "runner").some(
          (a) =>
            a.type === "end_turn" ||
            a.type === "gain_credit" ||
            a.type === "repair_card",
        ),
      ).toBe(false);
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
      state = apply(
        state,
        getLegalActions(state, "runner").find((a) => a.source === bank)!,
      );
      expect(state.runner.credits).toBe(7);
      const resume = getLegalActions(state, "runner").find(
        (a) => a.runnerPrepaidRunQuote?.stage === "run_payment_continuation",
      )!;
      expect(resume.costs).toEqual([]);
      state = apply(state, resume);
      expect(state.run?.attackedServerId).toBe("hq");
      expect(state.runner.credits).toBe(7 - tax);
      expect(state.runner.clicks).toBe(3);
      expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
      expect(state.cardInstances[source]!.maintenance).toBe(true);
      expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
      const replay = replayEvents(
        before,
        state.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(state));
    },
  );
  it("offers real source-bound target routes without mutating the board during the quote", () => {
    const { state, source } = fixture(0),
      before = hashState(state);
    const actions = sourceActions(state, source),
      runs = actions.filter((a) => a.runnerPrepaidRunQuote);
    expect(runs.map((a) => a.payload?.serverId)).toEqual([
      "hq",
      "rd",
      "archives",
    ]);
    expect(new Set(runs.map((a) => a.actionId)).size).toBe(3);
    expect(runs[0]!.costs).toEqual([
      { clicks: 1 },
      { maintenanceSourceCardId: source },
    ]);
    expect(runs[0]!.runnerPrepaidRunQuote).toMatchObject({
      creditedGain: 4,
      creditsBeforeActivation: 0,
      guaranteedNormalCreditsAfterStart: 4,
    });
    expect(
      actions.find((a) => a.payload?.gainCreditsAmount === 2),
    ).toBeDefined();
    expect(hashState(state)).toBe(before);
  });
  it("gains two normally without shutting down or creating a run", () => {
    const { state, source } = fixture(0);
    const next = apply(
      state,
      sourceActions(state, source).find(
        (a) => a.payload?.gainCreditsAmount === 2,
      )!,
    );
    expect(next.runner.credits).toBe(2);
    expect(next.runner.clicks).toBe(state.runner.clicks - 1);
    expect(next.cardInstances[source]!.maintenance).toBeUndefined();
    expect(next.run).toBeUndefined();
  });
  it("pays one source action and shutdown, then gains four and actually starts the exact run, with replay", () => {
    const { state, source } = fixture(0),
      action = strong(state, source, "hq");
    const next = apply(state, action);
    expect(next.cardInstances[source]!.maintenance).toBe(true);
    expect(next.runner.credits).toBe(4);
    expect(next.runner.clicks).toBe(state.runner.clicks - 1);
    expect(next.run?.attackedServerId).toBe("hq");
    expect(next.runnerTurnFlags!.runAttemptsThisTurn).toBe(
      (state.runnerTurnFlags!.runAttemptsThisTurn ?? 0) + 1,
    );
    expect(next.eventLog.at(-1)!.publicPayload.resolvedEffects).toContainEqual(
      expect.objectContaining({ kind: "start_run", serverId: "hq" }),
    );
    expect(validateGameState(next).ok).toBe(true);
    const replay = replayEvents(
      state,
      next.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(next));
  });
  it("uses gained credits for the ordinary initiation tax and applies the ordinary tag loss after it", () => {
    const { state, source } = fixture(0);
    placeCorpRoot(state, 544, "hq");
    placeCorpRoot(state, 544, "rd", 1);
    placeCorpRoot(state, 30, "archives");
    state.runner.tags = 1;
    const action = strong(state, source);
    expect(action.runnerPrepaidRunQuote).toMatchObject({
      runStartCreditCost: 2,
      runStartCreditLoss: 1,
      guaranteedNormalCreditsAfterStart: 1,
    });
    const next = apply(state, action);
    expect(next.runner.credits).toBe(1);
    expect(next.runner.clicks).toBe(state.runner.clicks - 1);
    expect(
      next.eventLog.slice(state.eventLog.length).map((e) => e.publicPayload),
    ).toContainEqual(expect.objectContaining({ runStartTaxCredits: 2 }));
  });
  it("has no partial gain, shutdown or action payment when all target routes are unaffordable", () => {
    const { state, source } = fixture(0);
    // Synthetic five-source boundary, not a claim that a five-copy deck is legal.
    for (let n = 0; n < 5; n++) placeCorpRoot(state, 544, "hq", n);
    const before = hashState(state);
    expect(
      sourceActions(state, source).some((a) => a.runnerPrepaidRunQuote),
    ).toBe(false);
    expect(
      sourceActions(state, source).find(
        (a) => a.payload?.gainCreditsAmount === 2,
      ),
    ).toBeDefined();
    expect(hashState(state)).toBe(before);
    expect(state.cardInstances[source]!.maintenance).toBeUndefined();
  });
  it.each(["required_actions_pending", "credit_payment_pending"])(
    "does not turn the %s run lock into an income-only overdrive",
    (kind) => {
      const { state, source } = fixture(0);
      if (kind === "required_actions_pending")
        state.runnerTurnFlags!.runLockActionsPending = 2;
      else state.runnerTurnFlags!.runnerRunLockCreditCost = 1;
      expect(
        sourceActions(state, source).some((a) => a.runnerPrepaidRunQuote),
      ).toBe(false);
    },
  );
  it("keeps all abilities off in maintenance and charges the real repair before another finite cycle", () => {
    const { state, source } = fixture(6);
    const first = apply(state, strong(state, source));
    let ended = finishEmptyArchivesRun(first);
    expect(sourceActions(ended, source).map((a) => a.type)).toEqual([
      "repair_card",
    ]);
    const repaired = apply(ended, sourceActions(ended, source)[0]!);
    expect(repaired.runner.credits).toBe(7);
    expect(repaired.runner.clicks).toBe(1);
    expect(repaired.cardInstances[source]!.maintenance).toBeUndefined();
    const second = apply(repaired, strong(repaired, source));
    expect(second.runner.credits).toBe(11);
    expect(second.runner.clicks).toBe(0);
    expect(second.cardInstances[source]!.maintenance).toBe(true);
    const replay = replayEvents(
      state,
      second.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(second));
  });
  it("rejects stale versions and a shut-down source before any activation", () => {
    const { state, source } = fixture(0),
      action = strong(state, source);
    const before = hashState(state);
    const stale = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion - 1,
    });
    expect(stale.ok).toBe(false);
    expect(hashState(state)).toBe(before);
    state.cardInstances[source]!.maintenance = true;
    const inactive = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(inactive.ok).toBe(false);
    expect(state.runner.credits).toBe(0);
  });
  it("keeps the private rule receipt out of both normal public offers", () => {
    const { state } = fixture();
    for (const side of ["runner", "corp"] as const)
      expect(
        JSON.stringify(buildMatchPlayerOffer(getPlayerView(state, side))),
      ).not.toContain("runnerPrepaidRunQuote");
  });
});
