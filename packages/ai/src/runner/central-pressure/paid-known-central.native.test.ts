import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type {
  AiDecision,
  AiDifficulty,
  DeckDefinition,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import catalog from "../../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { definitionFor } from "../../../../engine/src/game/state/card-server-lookup";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { addRezzedCorpRootForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { mergedPublicHistory } from "../../public-event-history";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import {
  runnerCentralProbeLiquidCost,
  runPurposeForEvaluation,
} from "../../plans/runner-run-purpose";

function resetPlans() {
  resetResidentPlanPortfolioMemory();
  releaseAiMatchRuntime("serie43-r2-central-synthetic");
}
afterEach(resetPlans);
function deck(id: string): DeckDefinition {
  const d = catalog.decks.find((d) => d.standardDeckId === id)!;
  return {
    id,
    side: d.side as DeckDefinition["side"],
    name: d.name,
    identity: d.identityCardId,
    cards: d.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
  };
}
const runner = deck("standard_runner_rd_express");
const corp = deck("standard_corp_chrome_rush_bureau");
function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: AiDecision["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}
function position(cash = 45) {
  let state = createGameAfterSetup({
    seed: "serie43-r2-central-synthetic",
    matchId: "serie43-r2-central-synthetic",
    runnerDeck: runner,
    corpDeck: corp,
    agendaPointsToWin: 7,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  // Controlled, public current position: place exactly five agenda points in
  // the Runner's score area, below the winning threshold. Not a game replay.
  const agendas = Object.values(state.cardInstances).filter(
    (c) =>
      c.owner === "corp" &&
      (definitionFor(state, c.instanceId).agendaPoints ?? 0) > 0,
  );
  const combinations = new Map<number, typeof agendas>([[0, []]]);
  for (const card of agendas) {
    const points = definitionFor(state, card.instanceId).agendaPoints!;
    for (const [sum, cards] of [...combinations])
      if (sum + points <= 5 && !combinations.has(sum + points))
        combinations.set(sum + points, [...cards, card]);
  }
  const scored = combinations.get(5);
  expect(scored).toBeDefined();
  for (const card of scored!) {
    removeFromAllZones(state, card.instanceId);
    state.runner.scoreArea.push(card.instanceId);
    Object.assign(card, {
      controller: "runner",
      zone: { side: "runner", zone: "scoreArea" },
      faceup: true,
      rezzed: false,
    });
  }
  const b = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(182)
    .withRunnerCardInGrip(314)
    .withRunnerCardInGrip(161)
    .withRunnerCardInGrip(180)
    .withRunnerCardInGrip(252)
    .withRezzedCorpIceOnServer("hq", 491)
    .withRezzedCorpIceOnServer("rd", 444)
    .withCorpIceOnServer("rd", 473)
    .withRunnerProgramInstalled(141)
    .withRunnerProgramInstalled(226)
    .withRunnerCredits(cash)
    .withCorpCredits(10);
  for (const id of [432, 517, 509, 524, 546]) b.withCorpCardInHq(id);
  // Recreate only the public cadence: a real prior remote run and trash,
  // not a fabricated history nor a rerun of the laboratory game.
  const asset = Object.values(state.cardInstances).find(
    (c) =>
      c.owner === "corp" &&
      c.zone.zone === "rd" &&
      definitionFor(state, c.instanceId).type === "asset" &&
      (definitionFor(state, c.instanceId).trashCost ?? 100) <= 4,
  )!;
  expect(asset).toBeDefined();
  b.withCorpRemoteRoot("r1", asset.definitionId);
  state.runner.memoryUsed = 2;
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "end_turn")!,
  );
  state.runner.credits =
    cash + definitionFor(state, asset.instanceId).trashCost!;
  const start = getLegalActions(state, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  )!;
  state = apply(state, start);
  for (let n = 0; n < 8 && state.run; ++n) {
    const actions = getLegalActions(state, state.activeSide);
    const action =
      actions.find((a) => a.type === "trash_accessed_card") ??
      actions.find((a) => a.type === "access_card") ??
      actions.find((a) => a.type === "continue_run") ??
      actions.find((a) => a.type === "decline_rez");
    if (!action)
      throw new Error(`Missing remote continuation ${state.timingPoint}`);
    state = apply(state, action);
  }
  expect(state.run).toBeUndefined();
  expect(state.runner.clicks).toBe(3);
  expect(state.runner.credits).toBe(cash);
  expect(validateGameState(state)).toMatchObject({ ok: true });
  return state;
}
function runnerInput(state: GameState, difficulty: AiDifficulty = "hard") {
  return buildAiDecisionInput(state, "runner", {
    difficulty,
    ownDeckSnapshot: {
      deckSnapshotId: runner.id,
      side: "runner",
      cards: runner.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
}
function inspect(state: GameState, difficulty: AiDifficulty = "hard") {
  const input = runnerInput(state, difficulty);
  const targets = evaluateRunnerRunTargets({ input });
  const decision = chooseAiAction(input);
  const plan = decision.decisionDebug!.planFirstDecision!;
  const hq = input.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  )!;
  const rd = input.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  )!;
  const quotes = [hq, rd].map(
    (a) => targets.find((t) => t.actionId === a.actionId)!,
  );
  return { input, decision, plan, hq, rd, quotes };
}

function basicHeads(result: ReturnType<typeof inspect>) {
  const { plan, hq, rd } = result;
  return plan
    .turnPlanning!.heads.filter(
      (h) =>
        h.moduleId === "runner.pressure_central" &&
        (h.actionId === hq.actionId || h.actionId === rd.actionId),
    )
    .map((h) => h.actionId)
    .sort();
}
function assertReplay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toMatchObject({ ok: true });
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok && replay.actualFinalStateHash).toBe(hashState(after));
}

// The original recorded case was on normal; the controlled synthetic
// countercase is checked on both current Normal and Hard profiles.
it.each(["normal", "hard"] as const)(
  "compares both paid central probes two points from victory, then executes the selected legal route (%s)",
  (difficulty) => {
    const state = position();
    const result = inspect(state, difficulty);
    const { input, decision, plan, hq, rd, quotes } = result;
    expect(input.playerView.own).toMatchObject({
      agendaPoints: 5,
      credits: 45,
      clicks: 3,
    });
    expect(
      mergedPublicHistory(input).some(
        (e) =>
          e.publicPayload.actionType === "trash_accessed_card" &&
          e.publicPayload.serverId === "r1" &&
          e.turnSerial === input.playerView.turnSerial,
      ),
    ).toBe(true);
    expect(quotes[0]).toMatchObject({
      score: 180,
      pathPassability: "reachable",
      recommendation: "run_now",
      pathCost: 2,
      routeQuote: {
        reachability: "guaranteed_access",
        unknownIceCount: 0,
        fundingGap: 0,
      },
      creditsAfterRun: 43,
    });
    expect(quotes[1]).toMatchObject({
      score: 180,
      pathPassability: "reachable",
      recommendation: "run_now",
      pathCost: 3,
      routeQuote: {
        reachability: "conditional_access",
        unknownIceCount: 1,
        fundingGap: 0,
      },
      prerunReserveQuote: {
        status: "satisfied",
        creditGap: 0,
        handBufferGap: 0,
      },
      creditsAfterRun: 42,
    });
    for (const q of quotes) {
      expect(runPurposeForEvaluation(q)).toBe("information");
      expect(runnerCentralProbeLiquidCost(q)).toBeGreaterThan(1);
    }
    expect(basicHeads(result)).toEqual([hq.actionId, rd.actionId].sort());
    const chosen = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(chosen).toBeDefined();
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(plan.selectedPlan?.moduleId).toBe("runner.pressure_central");
    expect(plan.route).toMatchObject({
      actionId: chosen.actionId,
      stateVersion: state.stateVersion,
    });
    const next = apply(state, chosen, decision.selectedChoices);
    // The actual free winner is allowed to be a different eligible card run;
    // the two ordinary basic routes were nevertheless genuinely compared.
    expect(["hq", "rd"]).toContain(next.run?.attackedServerId);
    expect(next.runner.clicks).toBe(state.runner.clicks - 1);
    assertReplay(state, next);
  },
);

it("retains funding and additional unknown-ICE limits on actual native offers", () => {
  const cash = inspect(position(1));
  expect(
    cash.quotes.every(
      (q) =>
        q.pathPassability !== "reachable" ||
        q.routeQuote!.fundingGap > 0 ||
        q.prerunReserveQuote?.status === "blocked",
    ),
  ).toBe(true);
  expect(basicHeads(cash)).toEqual([]);
  resetPlans();
  const risk = position();
  RealEngineFixtureBuilder.forState(risk).withCorpIceOnServer("rd", 464);
  const result = inspect(risk);
  expect(result.quotes[1]?.routeQuote?.unknownIceCount).toBe(2);
  expect(basicHeads(result)).toEqual([result.hq.actionId]);
});

it("does not invite a second unchanged same-target contact after a native jack-out", () => {
  let state = position();
  const before = structuredClone(state);
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    )!,
  );
  let stopped = false;
  for (let n = 0; n < 6 && state.run; ++n) {
    const actions = getLegalActions(state, state.activeSide);
    const jack = actions.find((a) => a.type === "jack_out");
    const action =
      jack ??
      actions.find((a) => a.type === "decline_rez") ??
      actions.find((a) => a.type === "continue_run");
    expect(action).toBeDefined();
    state = apply(state, action!);
    if (jack) {
      stopped = true;
      break;
    }
  }
  expect(stopped).toBe(true);
  expect(state.run).toBeUndefined();
  assertReplay(before, state);
  resetPlans();
  const result = inspect(state);
  expect(result.quotes[1]).toMatchObject({
    pathPassability: "reachable",
    pathCost: 3,
  });
  expect(basicHeads(result)).toEqual([result.hq.actionId]);
});

it("retains the unchanged known-no-payoff R&D veto after an actual controlled access", () => {
  let state = position();
  // Control the accessed card only for this native history fixture. The Bot
  // never receives its identity before access, and no original game is used.
  const top = state.corp.rd.find(
    (id) => definitionFor(state, id).type === "ice",
  )!;
  expect(top).toBeDefined();
  state.corp.rd = [top, ...state.corp.rd.filter((id) => id !== top)];
  const before = structuredClone(state);
  const start = runnerInput(state);
  const rd = start.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  )!;
  // Controlled initial head, not a claim about the free winner.
  start.legalActions = [rd];
  const decision = chooseAiAction(start);
  expect(decision.actionId).toBe(rd.actionId);
  state = apply(state, rd, decision.selectedChoices);
  let accessed = false;
  for (let n = 0; n < 24 && state.run; ++n) {
    if (state.activeSide === "corp") {
      const decline = getLegalActions(state, "corp").find(
        (a) => a.type === "decline_rez",
      )!;
      expect(decline).toBeDefined();
      state = apply(state, decline);
      continue;
    }
    const input = runnerInput(state),
      selected = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === selected.actionId,
    )!;
    expect(action).toBeDefined();
    accessed ||= action.type === "access_card";
    state = apply(state, action, selected.selectedChoices);
  }
  expect(accessed).toBe(true);
  expect(state.run).toBeUndefined();
  assertReplay(before, state);
  resetPlans();
  const result = inspect(state);
  expect(result.quotes[1]?.knownAccessState).toBe("known_no_current_payoff");
  expect(basicHeads(result)).not.toContain(result.rd.actionId);
});

it("keeps route admission and the chosen action identical when concealed HQ and R&D contents are exchanged", () => {
  const original = position(),
    altered = structuredClone(original);
  const deckAgenda = altered.corp.rd.find(
    (id) => definitionFor(altered, id).type === "agenda",
  )!;
  const handNonAgenda = altered.corp.hq.find(
    (id) => definitionFor(altered, id).type !== "agenda",
  )!;
  expect(deckAgenda && handNonAgenda).toBeTruthy();
  const first = altered.cardInstances[deckAgenda]!,
    second = altered.cardInstances[handNonAgenda]!;
  expect(first.faceup || second.faceup).toBe(false);
  [first.definitionId, second.definitionId] = [
    second.definitionId,
    first.definitionId,
  ];
  expect(validateGameState(altered)).toMatchObject({ ok: true });
  const a = inspect(original);
  resetPlans();
  const b = inspect(altered);
  expect(basicHeads(b)).toEqual(basicHeads(a));
  expect(basicHeads(a)).toEqual([a.hq.actionId, a.rd.actionId].sort());
  expect(b.decision.actionId).toBe(a.decision.actionId);
  expect(
    b.quotes.map((q) => [
      q.targetServerId,
      q.score,
      q.pathCost,
      q.creditsAfterRun,
      q.knownAccessState,
    ]),
  ).toEqual(
    a.quotes.map((q) => [
      q.targetServerId,
      q.score,
      q.pathCost,
      q.creditsAfterRun,
      q.knownAccessState,
    ]),
  );
});

it("does not assume first contact from a clipped public history", () => {
  const state = position();
  const input = runnerInput(state);
  const turn = input.playerView.turnSerial;
  // Control the native-derived DTO only: omit the preceding turn/version
  // anchor, not a current same-target attempt or a hidden identity.
  input.playerView.publicEvents = input.playerView.publicEvents.filter(
    (e) => e.turnSerial === turn,
  );
  input.eventTail = input.eventTail?.filter((e) => e.turnSerial === turn);
  const decision = chooseAiAction(input);
  const heads = decision.decisionDebug!.planFirstDecision!.turnPlanning!.heads;
  const ids = input.legalActions
    .filter(
      (a) =>
        a.type === "start_run" &&
        (a.payload?.serverId === "hq" || a.payload?.serverId === "rd"),
    )
    .map((a) => a.actionId);
  expect(
    heads.filter(
      (h) =>
        h.moduleId === "runner.pressure_central" && ids.includes(h.actionId),
    ),
  ).toEqual([]);
});

it("retains a cheaper competing remote as a possible free winner", () => {
  const state = position();
  const agenda = state.corp.rd.find(
    (id) => definitionFor(state, id).type === "agenda",
  )!;
  expect(agenda).toBeDefined();
  const definition = definitionFor(state, agenda);
  RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot(
    "r2",
    definition.id,
    definition.advancementRequirement ?? 4,
    { faceup: true },
  );
  expect(validateGameState(state)).toMatchObject({ ok: true });
  const result = inspect(state);
  const remote = result.input.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === "r2",
  )!;
  expect(remote).toBeDefined();
  expect(basicHeads(result)).toEqual(
    [result.hq.actionId, result.rd.actionId].sort(),
  );
  expect(result.decision.actionId).toBe(remote.actionId);
  const next = apply(state, remote, result.decision.selectedChoices);
  expect(next.run?.attackedServerId).toBe("r2");
  assertReplay(state, next);
});

function observedStartCost(
  costs: ReturnType<typeof getLegalActions>[number]["costs"],
) {
  return {
    clicks: costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0),
    credits: costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
    otherCosts: costs.flatMap(({ clicks, credits, ...other }) =>
      Object.values(other).filter((value) => value !== undefined),
    ),
  };
}

it("does not extend paid-probe admission to separately quoted native start loss or toll", () => {
  // Native producers: a visible Street Enforcer and a scored Net Matrix
  // Technology independently quote start costs outside the basic click cost.
  const lossSource = position();
  lossSource.runner.tags = 2;
  addRezzedCorpRootForTest(lossSource, 30, "hq", "serie43-loss");
  expect(validateGameState(lossSource)).toMatchObject({ ok: true });
  const lossOffer = getLegalActions(lossSource, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  )!;
  expect(observedStartCost(lossOffer.costs)).toEqual({
    clicks: 1,
    credits: 0,
    otherCosts: [],
  });
  expect(lossOffer.payload?.runStartLossCredits).toBe(2);

  const tollSource = position();
  tollSource.runner.tags = 2;
  const scored = addRezzedCorpRootForTest(
    tollSource,
    1106,
    "r3",
    "serie43-toll",
  );
  removeFromAllZones(tollSource, scored);
  tollSource.corp.scoreArea.push(scored);
  Object.assign(tollSource.cardInstances[scored]!, {
    zone: { side: "corp", zone: "scoreArea" },
    faceup: true,
    rezzed: false,
  });
  expect(validateGameState(tollSource)).toMatchObject({ ok: true });
  const tollOffer = getLegalActions(tollSource, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  )!;
  expect(observedStartCost(tollOffer.costs)).toEqual({
    clicks: 1,
    credits: 0,
    otherCosts: [],
  });
  expect(tollOffer.payload).toMatchObject({
    scoredRunStartTollForecastCredits: 2,
    scoredRunStartTollForecastUnpayable: false,
  });

  // Controlled, native-derived offer damage: change ONLY the independent
  // cost field on the otherwise identical current HQ offer. This isolates
  // the new admission predicate from other strategic effects of the cards.
  const lossCredits = lossOffer.payload?.runStartLossCredits;
  const tollCredits = tollOffer.payload?.scoredRunStartTollForecastCredits;
  if (typeof lossCredits !== "number" || typeof tollCredits !== "number") {
    throw new Error("Missing numeric native start loss or toll");
  }
  const payloads: Record<string, string | number | boolean>[] = [
    { runStartLossCredits: lossCredits },
    {
      scoredRunStartTollForecastCredits: tollCredits,
      scoredRunStartTollForecastUnpayable: false,
    },
    { runStartLossCredits: -1 },
    { scoredRunStartTollForecastCredits: -1 },
  ];
  for (const payload of payloads) {
    resetPlans();
    const state = position(),
      input = runnerInput(state);
    const hq = input.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    )!;
    const rd = input.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    )!;
    const changed = { ...hq, payload: { ...hq.payload, ...payload } };
    input.legalActions = input.legalActions.map((a) =>
      a.actionId === hq.actionId ? changed : a,
    );
    input.playerView.legalActions = input.playerView.legalActions.map((a) =>
      a.actionId === hq.actionId ? changed : a,
    );
    const decision = chooseAiAction(input);
    const heads =
      decision.decisionDebug!.planFirstDecision!.turnPlanning!.heads.filter(
        (h) => h.moduleId === "runner.pressure_central",
      );
    expect(
      heads.some((h) => h.actionId === hq.actionId),
      JSON.stringify(payload),
    ).toBe(false);
    expect(heads.some((h) => h.actionId === rd.actionId)).toBe(true);
  }
});
