import { compareNativeDraw } from "./corp-draw-comparison.test-support";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import {
  knownCorpRdDefinitionCounts,
  readCorpCentralAgendaExposure,
} from "../corp/defense/corp-central-defense-facts-adapter";
import { drawFundingReview } from "./corp-draw-funding";
import {
  putCorpRootInRemote,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  offered,
  nativeInput,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import {
  assessBestFundedCorpScoreProtection,
  type CorpFundedRemoteAccessRiskNeed,
  projectCorpFundedIceInstallRoute,
} from "../runtime/corp-funded-score-protection";

const AGENDA = 588;
const CHEAP = 450;
const EXPENSIVE = 491;
const FORT = "r1";
const STOP_ACCESS = { numerator: 0, denominator: 1 } as const;

function fixture(clicks = 3) {
  const decks = DEMO_DECKS.demo_corp_001;
  const state = act(
    createGameAfterSetup({
      seed: "native-corp-draw-install-funding",
      corpDeck: {
        ...decks,
        cards: [
          // Only the two controlled ICE are in this deck. This binds the
          // complete pre-draw estimate to the two actual native outcomes.
          ...decks.cards.filter(
            ({ id }) => planningCardFactsByDefinitionId(id)?.type !== "ice",
          ),
          { id: CHEAP, quantity: 1 },
          { id: EXPENSIVE, quantity: 1 },
        ],
      },
      runnerDeck: DEMO_DECKS.demo_runner_001,
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const agenda = putCorpRootInRemote(state, AGENDA);
  state.cardInstances[agenda]!.advancementCounters = 1;
  for (const id of state.corp.hq) {
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.corp.rd.push(id);
  }
  state.corp.hq = [];
  state.corp.credits = 4;
  state.corp.clicks = clicks;
  expect(validateGameState(state).ok).toBe(true);
  return { state, agenda };
}

function withTop(before: GameState, definitionId: number) {
  const state = structuredClone(before);
  const index = state.corp.rd.findIndex(
    (id) => state.cardInstances[id]?.definitionId === definitionId,
  );
  expect(index).toBeGreaterThanOrEqual(0);
  [state.corp.rd[0], state.corp.rd[index]] = [
    state.corp.rd[index]!,
    state.corp.rd[0]!,
  ];
  return state;
}

function apply(state: GameState, action: LegalAction) {
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: action.expiresAtStateVersion,
  });
  if (!result.ok) throw Error(result.error.code);
  expect(result.stateHash).toBe(hashState(result.state));
  return result.state;
}

function act(
  state: GameState,
  side: "corp" | "runner",
  match: (a: LegalAction) => boolean,
) {
  return apply(state, offered(state, side, match));
}

function checkReplay(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(after) });
}

const isInstall = (source: string) => (a: LegalAction) =>
  a.type === "install_card" &&
  a.source === source &&
  a.payload?.serverId === FORT &&
  a.payload?.placement === "ice";

function draw(before: GameState, definitionId: number) {
  const drawOffer = offered(before, "corp", (a) => a.type === "draw_card");
  const after = apply(before, drawOffer);
  const fresh = nativeInput(after, "corp");
  const copy = fresh.playerView.own.gripOrHq.find(
    (c) => c.known && c.definitionId === definitionId,
  );
  if (!copy) throw Error("Missing actually drawn copy");
  expect(before.corp.hq).not.toContain(copy.instanceId);
  expect(after.corp.clicks).toBe(before.corp.clicks - 1);
  expect(after.corp.credits).toBe(before.corp.credits);
  expect(after.corp.rd.length).toBe(before.corp.rd.length - 1);
  return { after, fresh, copy };
}

function projectAt(fresh: ReturnType<typeof nativeInput>, agenda: string) {
  const { own, opponent } = fresh.playerView;
  const server = fresh.playerView.servers.find(({ id }) => id === FORT)!;
  const scoreReserve = {
    creditBreakdown: [
      { reserveId: `remaining_advancement:${agenda}`, credits: 2 },
    ],
    hardClickReserve: 0,
  };
  const shared = {
    runnerRig: opponent.rig ?? [],
    runnerCredits: opponent.credits,
  };
  const baseline = assessBestFundedCorpScoreProtection({
    ...shared,
    serverIce: server.ice,
    serverRoot: server.root,
    targetServerId: FORT,
    observedAtStateVersion: fresh.playerView.stateVersion,
    availableCorpCredits: own.credits,
    availableCorpClicks: own.clicks,
    availableCorpAgendaPoints: own.agendaPoints,
    maximumRunnerAccessSuccessProbability: STOP_ACCESS,
    scoreReserve,
  });
  expect(baseline).toMatchObject({
    knowledge: "known",
    fundedProtection: false,
  });
  const need: CorpFundedRemoteAccessRiskNeed = {
    needId: "native-drawn-ice",
    parentProjectId: "native-score-project",
    targetServerId: FORT,
    observedAtStateVersion: fresh.playerView.stateVersion,
    objective: {
      kind: "funded_remote_access_risk" as const,
      maximumRunnerAccessSuccessProbability: STOP_ACCESS,
      policySource: "native_fixture",
    },
    baseline,
    scoreReserve,
  };
  return { own, server, shared, need };
}

function review(before: GameState, agenda: string) {
  const fresh = nativeInput(before, "corp");
  const { need } = projectAt(fresh, agenda);
  const draw = offered(before, "corp", (a) => a.type === "draw_card");
  return drawFundingReview(before)(
    fresh,
    draw.actionId,
    need,
    knownCorpRdDefinitionCounts(fresh),
    agenda,
  );
}

function assess(drawn: ReturnType<typeof draw>, agenda: string) {
  const { after: state, fresh, copy } = drawn;
  const { own, server, shared, need } = projectAt(fresh, agenda);
  const action = fresh.legalActions.find(isInstall(copy.instanceId))!;
  expect(action).toBeDefined();
  expect(action.payload).toMatchObject({
    postInstallRezQuoteCardId: copy.instanceId,
    postInstallRezQuoteTargetServerId: FORT,
    postInstallRezQuoteExpiresAtStateVersion: state.stateVersion,
    postInstallRezQuoteComplete: true,
  });
  const args: Parameters<typeof projectCorpFundedIceInstallRoute>[0] = {
    ...shared,
    need,
    action,
    currentStateVersion: state.stateVersion,
    currentCorpCredits: own.credits,
    currentCorpClicks: own.clicks,
    currentCorpAgendaPoints: own.agendaPoints,
    visibleCorpHand: own.gripOrHq,
    currentServer: server,
    projectedInstallCredits: actionCreditCost(action),
    projectedInstallClicks: actionClickCost(action),
  };
  return { action, args, route: projectCorpFundedIceInstallRoute(args) };
}

function installAndRez(
  drawn: ReturnType<typeof draw>,
  action: LegalAction,
  finalCredit = false,
) {
  const { after, copy } = drawn;
  const installed = apply(after, action);
  expect(installed.corp.credits).toBe(
    after.corp.credits - actionCreditCost(action),
  );
  expect(installed.corp.clicks).toBe(
    after.corp.clicks - actionClickCost(action),
  );
  const prepared = finalCredit
    ? act(
        installed,
        "corp",
        (a) => a.type === "gain_credit" && a.source === "basic_action",
      )
    : installed;
  const runnerTurn = toRunnerTurnFromCorpMain(prepared);
  let state = act(
    runnerTurn,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === FORT,
  );
  const rez = offered(
    state,
    "corp",
    (a) => a.type === "rez_ice" && a.source === copy.instanceId,
  );
  expect(actionCreditCost(rez)).toBe(
    action.payload?.postInstallRezQuoteFinalCredits,
  );
  state = apply(state, rez);
  expect(state.corp.credits).toBe(
    runnerTurn.corp.credits - actionCreditCost(rez),
  );
  state = act(state, "runner", (a) => a.type === "continue_run");
  expect(state.run).toBeUndefined();
  expect(
    state.eventLog
      .slice(runnerTurn.eventLog.length)
      .some((e) => e.publicPayload.runSuccessful === true),
  ).toBe(false);
  return state;
}

it("binds two actual hidden draw outcomes to different funded protection results at the same fort", () => {
  const { state, agenda } = fixture();
  const cheapBefore = withTop(state, CHEAP);
  const expensiveBefore = withTop(state, EXPENSIVE);
  expect(nativeInput(cheapBefore, "corp")).toEqual(
    nativeInput(expensiveBefore, "corp"),
  );
  const forecast = review(cheapBefore, agenda);
  expect(forecast).toEqual(review(expensiveBefore, agenda));
  const comparison = compareNativeDraw(cheapBefore, agenda, FORT, EXPENSIVE);
  expect(comparison).toEqual(
    compareNativeDraw(expensiveBefore, agenda, FORT, EXPENSIVE),
  );
  expect(comparison).toMatchObject({
    withIce: {
      advance: 2,
      defense: { access: 0, rez: 3, cashAfterRez: 1 },
      scoring: { funded: false, shortBy: 1 },
    },
    withoutIce: { advance: 2, defense: { access: 1 } },
    vsKeep: { accessReduction: 1, reservedAccessReduction: 0 },
  });
  expect(forecast).toMatchObject({
    status: "sampled",
    cases: [
      {
        copies: 1,
        status: "met",
        install: 0,
        rez: 2,
        use: {
          afterCash: 2,
          installClicks: 1,
          accessReduction: 1,
          agendaWindow: "installed",
        },
      },
      {
        copies: 1,
        status: "short",
        install: 0,
        rez: 3,
        reason: "payment_or_reserve",
      },
    ],
  });
  const cheap = draw(cheapBefore, CHEAP);
  const expensive = draw(expensiveBefore, EXPENSIVE);
  const low = assess(cheap, agenda);
  const high = assess(expensive, agenda);
  expect(low.action.costs).toEqual(high.action.costs);
  expect(actionClickCost(low.action)).toBe(1);
  expect(actionCreditCost(low.action)).toBe(0);
  expect(low.action.payload!.postInstallRezQuoteFinalCredits).toBe(2);
  expect(high.action.payload!.postInstallRezQuoteFinalCredits).toBe(3);
  expect(low.route).toMatchObject({
    knowledge: "known",
    effect: "satisfied",
    funded: true,
    creditsAfterDefense: 2,
    after: { protection: { runnerAccessSuccessProbability: STOP_ACCESS } },
    selectedRezCosts: [{ iceInstanceId: cheap.copy.instanceId, credits: 2 }],
  });
  const cheapEnd = installAndRez(cheap, low.action);
  const expensiveEnd = installAndRez(expensive, high.action);
  expect(cheapEnd.corp.credits).toBe(2);
  expect(expensiveEnd.corp.credits).toBe(1);
  // Only after draw and install: the last credit can pay for both the
  // three-credit rez and two advances. Compare against the actual attack.
  const final = comparison.remainingClicks;
  // The protected fort is inaccessible. Four runs on R&D still contribute
  // to the common exposure bound, even though the actual run stops at ICE.
  const rd = readCorpCentralAgendaExposure(expensive.fresh, "rd")!;
  expect(rd.expectedPoints).toBeGreaterThan(0);
  expect(final.choice).toMatchObject({
    status: "known",
    leaders: [{ lane: "install", extraCredit: true }],
  });
  expect(
    final.options.find((o) => o.lane === "install" && o.extraCredit)?.price,
  ).toMatchObject({
    status: "known",
    reserve: 2,
    balance: 0,
    attack: { rez: 3, exposure: 4 * rd.expectedPoints },
    components: { clicks: 0 },
  });
  const fundedEnd = installAndRez(expensive, high.action, true);
  expect(fundedEnd.corp.credits).toBe(2);
  const advance = (a: LegalAction) =>
    a.type === "advance_card" && a.source === agenda;
  const cheapAdvance = act(toCorpTurnFromRunnerMain(cheapEnd), "corp", advance);
  const scored = act(
    act(cheapAdvance, "corp", advance),
    "corp",
    (a) => a.type === "score_agenda" && a.source === agenda,
  );
  expect(scored.corp.scoreArea).toContain(agenda);
  const expensiveAdvance = act(
    toCorpTurnFromRunnerMain(expensiveEnd),
    "corp",
    advance,
  );
  expect(getLegalActions(expensiveAdvance, "corp").some(advance)).toBe(false);
  const advanced = act(toCorpTurnFromRunnerMain(fundedEnd), "corp", advance);
  const fundedScore = act(
    act(advanced, "corp", advance),
    "corp",
    (a) => a.type === "score_agenda" && a.source === agenda,
  );
  expect(fundedScore.corp.scoreArea).toContain(agenda);
  checkReplay(expensiveBefore, fundedScore);
  checkReplay(cheapBefore, scored);
  checkReplay(expensiveBefore, expensiveAdvance);
  // Native payment is legal, but the branch certifies neither protection
  // with the score reserve nor a higher funding frame that preserves it.
  expect(high.route).toMatchObject({
    knowledge: "unknown",
    unknownReason: "post_install_source_rez_reserve_frame_unavailable",
    quoteFailure: {
      source: "reserve",
      reason: "reserve_exceeds_certified_funding",
    },
  });
});

it("crosses the funding threshold with one actual extra credit", () => {
  const { state, agenda } = fixture();
  const before = withTop(state, EXPENSIVE);
  const enriched = act(before, "corp", (a) => a.type === "gain_credit");
  expect(enriched.corp.credits).toBe(before.corp.credits + 1);
  expect(review(enriched, agenda)).toMatchObject({
    status: "sampled",
    cases: [
      { status: "met", rez: 2, use: { afterCash: 3 } },
      { status: "met", rez: 3, use: { afterCash: 2 } },
    ],
  });
  const drawn = draw(enriched, EXPENSIVE);
  const rich = assess(drawn, agenda);
  expect(rich.route).toMatchObject({
    knowledge: "known",
    effect: "satisfied",
    funded: true,
    creditsAfterDefense: 2,
    selectedRezCosts: [{ iceInstanceId: drawn.copy.instanceId, credits: 3 }],
  });
  const defended = installAndRez(drawn, rich.action);
  expect(defended.corp.credits).toBe(2);
  expect(
    projectCorpFundedIceInstallRoute({
      ...rich.args,
      currentStateVersion: defended.stateVersion,
    }),
  ).toMatchObject({
    knowledge: "unknown",
    unknownReason: "state_version_drift",
  });
  checkReplay(before, defended);
});

it("does not mistake the revealed card for an install offer after the last click", () => {
  const { state, agenda } = fixture(1);
  const before = withTop(state, CHEAP);
  expect(review(before, agenda)).toEqual({ status: "no_time" });
  const { after, fresh, copy } = draw(before, CHEAP);
  expect(after.corp.clicks).toBe(0);
  expect(fresh.legalActions.some(isInstall(copy.instanceId))).toBe(false);
  checkReplay(before, after);
});
