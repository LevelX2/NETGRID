import { describe, it, expect, afterEach } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { setCorpRunBudgetForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { removeEverywhere } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { assessMobileIceRunDefense } from "./mobile-ice-run-defense";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

function fixture(credits = 3, runnerCredits = 22, useInsideJob = false) {
  const state = createGameAfterSetup({
    seed: "sp431-current-terminal-move",
    runnerDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.runner,
      cards: [
        { id: 251, quantity: 3 },
        { id: 320, quantity: 8 },
        ...(useInsideJob ? [{ id: 306, quantity: 1 }] : []),
      ],
    },
    corpDeck: {
      ...ORIGINALSET_DEFAULT_DECKS.corp,
      cards: [
        { id: 15, quantity: 3 },
        { id: 12, quantity: 3 },
        { id: 8, quantity: 6 },
        { id: 5, quantity: 3 },
      ],
    },
  });
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  state.runner.credits = runnerCredits;
  state.runner.clicks = 3;
  state.corp.credits = credits;
  const scoredTheorem = Object.values(state.cardInstances).filter(
    (c) => c.definitionId === 8,
  )[1]!;
  const scoredRemaps = Object.values(state.cardInstances).filter(
    (c) => c.definitionId === 5,
  );
  for (const [card, side] of [
    [scoredTheorem, "runner"],
    [scoredRemaps[0]!, "runner"],
    [scoredRemaps[1]!, "corp"],
    [scoredRemaps[2]!, "corp"],
  ] as const) {
    removeEverywhere(state, card.instanceId);
    card.zone = { side, zone: "scoreArea" };
    card.faceup = true;
    state[side].scoreArea.push(card.instanceId);
  }
  const glacs = Object.values(state.cardInstances).filter(
    (c) => c.definitionId === 15,
  );
  const dead = Object.values(state.cardInstances).find(
    (c) => c.definitionId === 12,
  )!;
  const agenda = Object.values(state.cardInstances).find(
    (c) => c.definitionId === 8,
  )!;
  const krash = Object.values(state.cardInstances).find(
    (c) => c.definitionId === 251,
  )!;
  for (const c of [glacs[0]!, glacs[1]!, dead, agenda, krash])
    removeEverywhere(state, c.instanceId);
  for (const [c, server] of [
    [glacs[0]!, "r1"],
    [glacs[1]!, "r2"],
    [dead, "r2"],
  ] as const) {
    c.zone = { side: "corp", zone: "serverIce", serverId: server };
    c.rezzed = true;
    c.faceup = true;
  }
  agenda.zone = { side: "corp", zone: "serverRoot", serverId: "r2" };
  agenda.advancementCounters = 1;
  krash.zone = { side: "runner", zone: "rig" };
  krash.faceup = true;
  state.runner.rig.programs.push(krash.instanceId);
  state.corp.servers.push(
    {
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      root: [],
      ice: [glacs[0]!.instanceId],
    },
    {
      id: "r2",
      kind: "remote",
      label: "Remote 2",
      root: [agenda.instanceId],
      ice: [dead.instanceId, glacs[1]!.instanceId],
    },
  );
  let insideJobId: string | undefined;
  if (useInsideJob) {
    const insideJob = Object.values(state.cardInstances).find(
      (card) => card.definitionId === 306,
    )!;
    insideJobId = insideJob.instanceId;
    removeEverywhere(state, insideJobId);
    insideJob.zone = { side: "runner", zone: "grip" };
    state.runner.grip.push(insideJobId);
  }
  const start = getLegalActions(state, "runner").find(
    (a) =>
      a.payload?.serverId === "r2" &&
      (insideJobId
        ? a.type === "play_event" && a.source === insideJobId
        : a.type === "start_run"),
  )!;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: start.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "sp431-start",
  });
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return { state: result.state, source: glacs[0]!.instanceId };
}
function inputFor(state: GameState) {
  const raw = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "sp431",
    decisionId: `sp431:${state.matchId}:${state.stateVersion}`,
    ownDeckSnapshot: {
      deckSnapshotId: "sp431-current-terminal-corp",
      side: "corp",
      cards: [
        { cardId: 15, quantity: 3 },
        { cardId: 12, quantity: 3 },
        { cardId: 8, quantity: 6 },
        { cardId: 5, quantity: 3 },
      ],
    },
  });
  return { ...raw, ...buildAiDecisionInputDto(raw) };
}
function move(input: ReturnType<typeof inputFor>) {
  return input.legalActions.find(
    (a) =>
      a.payload?.fortRunWindowAbility ===
        "move_self_to_outermost_position_on_other_fort" &&
      a.payload?.serverId === "r1" &&
      a.payload?.targetServerId === "r2",
  )!;
}
function apply(state: GameState, action: LegalAction) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `sp431:${state.stateVersion}`,
  });
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  expect(validateGameState(r.state)).toEqual({ ok: true, errors: [] });
  return r.state;
}
function terminalHqFixture(corpCredits = 3, runnerCredits = 4) {
  const { state, source } = fixture(corpCredits, runnerCredits);
  // Arrange the public resources and Corp-private HQ of native G26 D446;
  // the run itself and both movement/rez transitions use real LegalActions.
  delete state.run;
  state.activeSide = "runner";
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  const remote = state.corp.servers.find((s) => s.id === "r2")!;
  const agenda = state.cardInstances[remote.root[0]!]!;
  removeEverywhere(state, agenda.instanceId);
  // The leave transition clears counters by replacing the installed instance.
  // Continue with the current state entry rather than the old object reference.
  state.cardInstances[agenda.instanceId]!.zone = { side: "corp", zone: "hq" };
  state.corp.hq.push(agenda.instanceId);
  const runnerRemap = state.runner.scoreArea.find(
    (id) => state.cardInstances[id]!.definitionId === 5,
  )!;
  removeEverywhere(state, runnerRemap);
  state.cardInstances[runnerRemap]!.zone = { side: "corp", zone: "archives" };
  state.corp.archives.push(runnerRemap);
  const extraScore = Object.values(state.cardInstances).find(
    (c) =>
      c.definitionId === 8 &&
      c.zone.zone !== "scoreArea" &&
      c.instanceId !== agenda.instanceId,
  )!;
  removeEverywhere(state, extraScore.instanceId);
  extraScore.zone = { side: "runner", zone: "scoreArea" };
  extraScore.faceup = true;
  state.runner.scoreArea.push(extraScore.instanceId);
  state.cardInstances[source]!.rezzed = false;
  state.cardInstances[source]!.faceup = false;
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const start = getLegalActions(state, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  )!;
  return { state: apply(state, start), source };
}
afterEach(resetResidentPlanPortfolioMemory);
describe("SP-431 Defense-owned current terminal mobile-ICE route", () => {
  it("completes a real move and point-paid rez before terminal HQ access", () => {
    const { state, source } = terminalHqFixture();
    const input = inputFor(state);
    expect(state.cardInstances[source]!.rezzed).toBe(false);
    expect(state.corp.credits).toBe(3);
    expect(input.playerView.own.agendaPoints).toBe(4);
    expect(
      getPlayerView(state, "runner").servers.find((s) => s.id === "r1")!.ice[0]!
        .known,
    ).toBe(false);
    expect(input.playerView.opponent.agendaPoints).toBe(6);
    const action = input.legalActions.find(
      (a) => a.source === source && a.payload?.targetServerId === "hq",
    )!;
    const quote = JSON.parse(
      action.payload!.corpMobileIceMoveQuoteJson as string,
    );
    expect(quote.continuation).toMatchObject({
      requiresRez: true,
      rezCredits: 0,
      mandatoryAgendaPoints: 1,
      corpCreditsAfterDefense: 2,
      corpAgendaPointsAfterDefense: 3,
    });
    // Before the producer/owner correction this offered move had no quote,
    // and the productive chooser declined the current terminal HQ run.
    const moved = apply(state, action);
    expect(moved.corp.servers.find((server) => server.id === "hq")!.ice.at(-1))
      .toBe(source);
    expect(moved.corp.servers.find((server) => server.id === "r1")!.ice)
      .not.toContain(source);
    expect(moved.cardInstances[source]!.rezzed).toBe(false);
    const rezInput = inputFor(moved);
    const rez = rezInput.legalActions.find(
      (a) => a.type === "rez_ice" && a.source === source,
    )!;
    expect(rez).toBeDefined();
    const rezDecision = chooseAiAction(rezInput);
    expect(rezDecision.actionId).toBe(rez.actionId);
    const rezzed = apply(moved, rez);
    expect(rezzed.cardInstances[source]!.rezzed).toBe(true);
    expect(getPlayerView(rezzed, "corp").own.agendaPoints).toBe(3);
    expect(rezzed.corp.credits).toBe(2);
    expect(
      getPlayerView(rezzed, "corp")
        .servers.find((s) => s.id === "hq")!
        .ice.map((c) => c.effectiveRunQuote),
    ).toEqual(quote.afterIce.map((c: any) => c.effectiveRunQuote));
    resetResidentPlanPortfolioMemory();
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(action.actionId);
    expect(
      decision.decisionDebug!.planFirstDecision!.portfolio.find(
        (instance) =>
          instance.instanceId ===
          decision.decisionDebug!.planFirstDecision!.rootPlanInstanceId,
      )?.moduleId,
    ).toBe("corp.defend_servers");
    expect(
      rezDecision.decisionDebug!.planFirstDecision!.portfolio.find(
        (instance) =>
          instance.instanceId ===
          rezDecision.decisionDebug!.planFirstDecision!.rootPlanInstanceId,
      )?.moduleId,
    ).toBe("corp.defend_servers");
    for (const d of [decision, rezDecision]) {
      expect(d.fallbackUsed).toBe(false);
      expect(
        d.decisionDebug!.planFirstDecision!.portfolio.find(
          (instance) =>
            instance.instanceId ===
            d.decisionDebug!.planFirstDecision!.leafExecutorInstanceId,
        )?.moduleId,
      ).toBe("corp.defend_servers");
      expect(d.decisionDebug!.planFirstDecision!.selectedStep).toBeDefined();
      expect(d.decisionDebug!.planFirstDecision!.route).toBeDefined();
    }
  });
  it("holds an HQ move when the Runner can fund its complete post-rez path", () => {
    const { state, source } = terminalHqFixture(3, 50),
      input = inputFor(state);
    const action = input.legalActions.find(
      (a) => a.source === source && a.payload?.targetServerId === "hq",
    )!;
    expect(assessMobileIceRunDefense(input, action)).toMatchObject({
      productive: false,
      evidenceCode: "corp_mobile_ice_does_not_prove_terminal_access_block",
    });
    expect(chooseAiAction(input).actionId).not.toBe(action.actionId);
  });
  it("does not infer terminal HQ material from hidden R&D or the deck list", () => {
    const { state, source } = terminalHqFixture();
    for (const id of state.corp.hq.filter(
      (id) => state.cardInstances[id]!.definitionId === 8,
    )) {
      removeEverywhere(state, id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      state.corp.rd.push(id);
    }
    const input = inputFor(state),
      action = input.legalActions.find(
        (a) => a.source === source && a.payload?.targetServerId === "hq",
      )!;
    expect(assessMobileIceRunDefense(input, action)).toMatchObject({
      productive: false,
      evidenceCode: "corp_mobile_ice_has_no_bound_current_terminal_agenda",
    });
  });
  it.each([1, 3])(
    "uses a real Engine move and quote with %i Corp credits",
    (credits) => {
      const { state } = fixture(credits),
        input = inputFor(state),
        action = move(input);
      expect(action).toBeDefined();
      expect(action.payload?.corpMobileIceMoveQuoteJson).toBeTypeOf("string");
      expect(assessMobileIceRunDefense(input, action)).toMatchObject({
        productive: true,
        serverId: "r2",
      });
      const decision = chooseAiAction(input);
      expect(decision.actionId).toBe(action.actionId);
      expect(decision.fallbackUsed).toBe(false);
      const pf = decision.decisionDebug!.planFirstDecision!;
      expect(
        pf.portfolio.find(
          (instance) => instance.instanceId === pf.rootPlanInstanceId,
        )?.moduleId,
      ).toBe("corp.defend_servers");
      expect(
        pf.portfolio.find(
          (instance) => instance.instanceId === pf.leafExecutorInstanceId,
        )?.moduleId,
      ).toBe("corp.defend_servers");
      expect(pf.selectedStep).toBeDefined();
      expect(pf.route).toBeDefined();
      const quote = JSON.parse(
          action.payload!.corpMobileIceMoveQuoteJson as string,
        ),
        after = apply(state, action);
      const actual = getPlayerView(after, "corp").servers.find(
        (s) => s.id === "r2",
      )!.ice;
      expect(actual.map((c) => c.effectiveRunQuote)).toEqual(
        quote.afterIce.map((c: any) => c.effectiveRunQuote),
      );
      expect(after.corp.credits).toBe(credits - 1);
    },
  );
  it("holds movement when the Runner can still fund the resulting complete path", () => {
    const { state } = fixture(3, 50),
      input = inputFor(state),
      action = move(input);
    expect(assessMobileIceRunDefense(input, action)).toMatchObject({
      productive: false,
      evidenceCode: "corp_mobile_ice_does_not_prove_terminal_access_block",
    });
    expect(chooseAiAction(input).actionId).not.toBe(action.actionId);
  });
  it.each([
    { runnerCredits: 24, productive: false },
    { runnerCredits: 16, productive: true },
  ])(
    "compares both actual Inside Job paths with $runnerCredits starting credits",
    ({ runnerCredits, productive }) => {
      const { state } = fixture(3, runnerCredits, true);
      const input = inputFor(state);
      const action = move(input);
      expect(action.payload?.corpMobileIceMoveQuoteJson).toBeTypeOf("string");
      expect(input.playerView.run?.bypassFirstIceRemaining).toBe(true);
      expect(assessMobileIceRunDefense(input, action)).toMatchObject({
        productive,
        serverId: "r2",
      });
      const decision = chooseAiAction(input);
      expect(decision.actionId === action.actionId).toBe(productive);
      expect(decision.fallbackUsed).toBe(false);
    },
  );
  it("does not abandon an agenda on the origin fort", () => {
    const { state } = fixture(),
      spare = Object.values(state.cardInstances).find(
        (c) => c.definitionId === 8 && c.zone.zone !== "serverRoot",
      )!;
    removeEverywhere(state, spare.instanceId);
    spare.zone = { side: "corp", zone: "serverRoot", serverId: "r1" };
    state.corp.servers.find((s) => s.id === "r1")!.root.push(spare.instanceId);
    const input = inputFor(state);
    expect(assessMobileIceRunDefense(input, move(input))).toMatchObject({
      productive: false,
    });
  });
  it("requires a non-reserved credit to offer the Glacier move", () => {
    const { state, source } = terminalHqFixture();
    setCorpRunBudgetForTest(state, "install_rez", 3);
    const before = hashState(state);
    expect(
      getLegalActions(state, "corp").some(
        (a) => a.source === source && a.payload?.targetServerId === "hq",
      ),
    ).toBe(false);
    expect(hashState(state)).toBe(before);
  });

  it("funds Glacier movement from run credits and preserves the install/rez reserve", () => {
    const { state, source } = terminalHqFixture();
    setCorpRunBudgetForTest(state, "run", 1);
    setCorpRunBudgetForTest(state, "install_rez", 3);
    state.corp.credits += 1;
    const before = hashState(state);
    const input = inputFor(state);
    const action = input.legalActions.find(
      (a) => a.source === source && a.payload?.targetServerId === "hq",
    )!;
    const quote = JSON.parse(
      action.payload!.corpMobileIceMoveQuoteJson as string,
    );
    expect(hashState(state)).toBe(before);
    const moved = apply(state, action);
    const rez = getLegalActions(moved, "corp").find(
      (a) => a.type === "rez_ice" && a.source === source,
    )!;
    const paid = apply(moved, rez);
    expect(paid.run?.corpRunTemporaryCredits?.remaining).toBe(0);
    expect(paid.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    expect(paid.corp.credits).toBe(3);
    expect(quote).toMatchObject({
      corpGeneralCreditsBeforeMove: 1,
      corpCreditsAfterMove: moved.corp.credits,
      continuation: {
        mandatoryAgendaPoints: 1,
        corpAgendaPointsAfterDefense: 3,
        corpCreditsAfterDefense: paid.corp.credits,
        corpGeneralCreditsAfterDefense: 0,
      },
    });
    const publicEvents = paid.eventLog
      .slice(state.eventLog.length)
      .map((e) => e.publicPayload);
    for (const visible of [publicEvents, getPlayerView(paid, "runner")]) {
      expect(JSON.stringify(visible)).not.toMatch(
        /corpMobileIceMoveQuoteJson|corpGeneralCreditsAfterDefense|corpGeneralCreditsBeforeMove/,
      );
    }
    expect(assessMobileIceRunDefense(input, action)?.productive).toBe(true);
    expect(
      replayEvents(state, paid.eventLog.slice(state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(paid));
  });

  it("keeps unfunded movement unavailable", () => {
    const { state } = fixture(0),
      input = inputFor(state);
    expect(move(input)).toBeUndefined();
  });
  it("does not claim protection when an unrezzed movement source cannot pay its mandatory point", () => {
    const { state, source } = fixture();
    state.cardInstances[source]!.rezzed = false;
    for (const id of state.corp.scoreArea)
      state.cardInstances[id]!.agendaPointsSpent = 2;
    const input = inputFor(state),
      action = move(input);
    expect(action).toBeDefined();
    expect(action.payload?.corpMobileIceMoveQuoteJson).toBeUndefined();
    expect(assessMobileIceRunDefense(input, action)).toMatchObject({
      productive: false,
      evidenceCode: "corp_mobile_ice_requires_complete_current_move_quote",
    });
  });
  it("keeps nonterminal agenda allocation outside the current terminal response", () => {
    const { state } = fixture(),
      scored = state.runner.scoreArea.find(
        (id) => state.cardInstances[id]?.definitionId === 5,
      )!;
    removeEverywhere(state, scored);
    state.cardInstances[scored]!.zone = { side: "corp", zone: "archives" };
    state.corp.archives.push(scored);
    const input = inputFor(state);
    expect(input.playerView.opponent.agendaPoints).toBe(3);
    expect(assessMobileIceRunDefense(input, move(input))).toMatchObject({
      productive: false,
      evidenceCode: "corp_mobile_ice_has_no_bound_current_terminal_agenda",
    });
  });
  it.each(["state", "action", "target", "json", "payment", "reserve", "ice"])(
    "fails closed on a broken quote binding: %s",
    (broken) => {
      const { state } = fixture(),
        input = inputFor(state),
        action = move(input),
        q = JSON.parse(action.payload!.corpMobileIceMoveQuoteJson as string);
      if (broken === "state") q.stateVersion--;
      if (broken === "action") q.actionId = "another-action";
      if (broken === "target") q.targetServerId = "hq";
      if (broken === "payment") q.continuation.corpAgendaPointsAfterDefense--;
      if (broken === "reserve") q.continuation.corpGeneralCreditsAfterDefense = q.corpCreditsAfterMove + 1;
      if (broken === "ice")
        q.afterIce[0] = { known: true, rezzed: true, type: "ice" };
      action.payload!.corpMobileIceMoveQuoteJson =
        broken === "json" ? "{" : JSON.stringify(q);
      expect(() => assessMobileIceRunDefense(input, action)).toThrow(
        PlanResolutionFailure,
      );
    },
  );
});
