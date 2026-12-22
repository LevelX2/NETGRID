import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  apply,
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  putCorpIceCopyOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expect, it } from "vitest";
import cp from "../../../../../data/scenarios/ai-decision-checkpoints/cp-d153-12-cashout-for-rd-d185.json";
import type { AiDecisionCheckpointV1 } from "../../evaluation/decision-checkpoints/checkpoint-types";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import {
  buildRunnerEconomyPosture,
  evaluateRunnerRunTargets,
  quoteRunnerRunAfterGuaranteedBankCashouts,
} from "../../runner-run-target-evaluation";
import { assessRunnerRunFundingAdmission } from "../../runtime/runner-run-funding-admission";
import { creditBankFundsKnownUrgentRun } from "./credit-bank-known-run-funding";
import { runnerCreditBankRunFundingClickCapacity } from "./credit-bank-basic-run-funding";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";

function params() {
  const fixture = structuredClone(cp) as unknown as AiDecisionCheckpointV1;
  const state = fixture.engine.testOnlyGameState;
  state.eventLog = structuredClone(fixture.engine.eventPrefix);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: fixture.deckSnapshot,
  });
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const economy = buildRunnerEconomyPosture({ input });
  const targets = evaluateRunnerRunTargets({ input });
  const remote = currentOffer(input, "start_run", "r1");
  const target = targets.find((entry) => entry.actionId === remote.actionId)!;
  const admission = assessRunnerRunFundingAdmission({
    input,
    target,
    runTargets: targets,
    economy,
  });
  const cashOutActionIds = candidates
    .filter((candidate) => candidate.planOwnerBinding?.route === "cash_out")
    .map((candidate) => candidate.actionId);
  return {
    input,
    candidates,
    economy,
    target,
    admission,
    cashOutActionIds,
    quoteAfterCashouts: (
      target: (typeof targets)[number],
      ids: readonly string[],
    ) =>
      quoteRunnerRunAfterGuaranteedBankCashouts({
        input,
        deckCapabilities: input.ownDeckCapabilities!,
        fundingCandidates: ids.map(
          (id) => candidates.find((candidate) => candidate.actionId === id)!,
        ),
        runActionId: target.actionId,
        targetServerId: target.targetServerId,
      }),
  };
}

it("quotes the complete funded payoff before rejecting an unfunded negative-score route", () => {
  const p = params(),
    before = JSON.stringify(p);
  expect(p.target.score).toBeLessThan(0);
  expect(p.target.pathPassability).toBe("blocked_unpayable");
  const route = creditBankFundsKnownUrgentRun(p);
  expect(JSON.stringify(p)).toBe(before);
  expect(route?.runFunding).toMatchObject({
    parentPlanInstanceId: expectedPlanId(
      "runner.contest_remote",
      `remote:${p.target.targetServerId}`,
    ),
    runActionId: p.target.actionId,
    stateVersion: p.input.playerView.stateVersion,
    routeAssessment: {
      status: "covered_guaranteed",
      totalClickCost: 1,
      firstStepActionId: p.cashOutActionIds[0],
    },
  });
});

it.each([
  "missing",
  "wrong_action",
  "wrong_server",
  "unpaid",
  "unknown_ice",
  "conditional",
  "trace",
  "damage",
  "no_payoff",
  "steal_unfunded",
  "no_score",
])("rejects an incomplete or unsafe funded consumer quote: %s", (fault) => {
  const p = params();
  expect(creditBankFundsKnownUrgentRun(p)).toBeDefined();
  const funded = structuredClone(
    p.quoteAfterCashouts(p.target, p.cashOutActionIds)!,
  );
  if (fault === "wrong_action") funded.actionId = "other-run";
  if (fault === "wrong_server") funded.targetServerId = "hq";
  if (fault === "unpaid") funded.routeQuote!.fundingGap = 1;
  if (fault === "unknown_ice") funded.routeQuote!.unknownIceCount = 1;
  if (fault === "conditional")
    funded.routeQuote!.conditionalReasons.push("unknown_ice_on_route");
  if (fault === "trace") funded.visibleTraceTagHazardUnavoidable = true;
  if (fault === "damage") funded.unavoidableVisibleIceHazardCount = 1;
  if (fault === "no_payoff")
    funded.knownAccessState = "known_no_current_payoff";
  if (fault === "steal_unfunded") funded.accessPayoffContestable = false;
  if (fault === "no_score") funded.score = 0;
  p.quoteAfterCashouts = () => (fault === "missing" ? undefined : funded);
  expect(creditBankFundsKnownUrgentRun(p)).toBeUndefined();
});

it("retains the run click and requires an admitted parent", () => {
  const p = params();
  expect(creditBankFundsKnownUrgentRun(p)).toBeDefined();
  p.input.playerView.own.clicks = 1;
  expect(creditBankFundsKnownUrgentRun(p)).toBeUndefined();
  p.input.playerView.own.clicks = 4;
  p.admission.admitted = false;
  expect(creditBankFundsKnownUrgentRun(p)).toBeUndefined();
});

it("reserves the actual number of clicks for the current target run", () => {
  const { input, target } = params();
  const action = input.legalActions.find(
    (offer) => offer.actionId === target.actionId,
  )!;
  input.playerView.own.clicks = 2;
  action.costs = [];
  expect(runnerCreditBankRunFundingClickCapacity(input, target.actionId)).toBe(
    2,
  );
  action.costs = [{ clicks: 2 }];
  expect(runnerCreditBankRunFundingClickCapacity(input, target.actionId)).toBe(
    0,
  );
  action.expiresAtStateVersion--;
  expect(
    runnerCreditBankRunFundingClickCapacity(input, target.actionId),
  ).toBeUndefined();
});

it.each(["broker", "basic_credit"] as const)(
  "checks the quoted reserve against two native Wall payments (%s)",
  (source) => {
    const runnerDeck = {
      id: "tq17-native-runner",
      name: "Synthetic Broker and Dwarf",
      side: "runner" as const,
      identity: 587,
      cards: [
        { id: 366, quantity: 1 },
        { id: 233, quantity: 1 },
        { id: 1046, quantity: 8 },
      ],
    };
    let initial = createGameAfterSetup({
      seed: "tq17-double-wall",
      runnerDeck,
      corpDeck: {
        id: "tq17-native-corp",
        name: "Synthetic double Wall",
        side: "corp",
        identity: 588,
        cards: [
          { id: 444, quantity: 2 },
          { id: 432, quantity: 8 },
        ],
      },
    });
    initial = apply(initial, "corp", (a) => a.type === "mandatory_draw");
    initial = toRunnerTurnFromCorpMain(initial);
    const broker = installRunnerResourceForTest(initial, 366);
    const dwarf = installRunnerProgramForTest(initial, 233);
    initial.cardInstances[broker]!.counters = { bit: 3 };
    const agenda = putCorpRootInRemote(initial, 432);
    const walls = [0, 1].map(() => {
      const wall = putCorpIceCopyOnServer(initial, "r1", 444);
      Object.assign(initial.cardInstances[wall]!, {
        faceup: true,
        rezzed: true,
      });
      return wall;
    });
    initial.runner.credits = 0;
    initial.runner.clicks = 2;
    expect(validateGameState(initial)).toEqual({ ok: true, errors: [] });
    const inputFor = (state: typeof initial) =>
      buildAiDecisionInput(state, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: runnerDeck.id,
          side: "runner",
          cards: runnerDeck.cards.map(({ id, quantity }) => ({
            cardId: id,
            quantity,
          })),
        },
      });
    const input = inputFor(initial);
    const run = currentOffer(input, "start_run", "r1");
    const unfunded = evaluateRunnerRunTargets({ input }).find(
      (t) => t.actionId === run.actionId,
    )!;
    expect(unfunded.pathPassability).toBe("blocked_unpayable");
    const withdrawals = input.legalActions.filter(
      (a) =>
        a.source === broker &&
        a.payload?.cardImplementationAbilityKey === "withdraw_credits",
    );
    expect(withdrawals).toHaveLength(1);
    const withdrawal = withdrawals[0]!;
    expect(withdrawal.expiresAtStateVersion).toBe(
      input.playerView.stateVersion,
    );
    expect(withdrawal.costs).toEqual([{ clicks: 1 }]);
    // Printed rules: one credit per wall to break, no pump at strength 3.
    // The scenario sets three stored credits, so the complete path leaves one.
    if (source === "broker") {
      const candidates = buildActionSemanticCandidates({
        legalActions: input.legalActions,
        observerSide: "runner",
        stateVersion: input.playerView.stateVersion,
        visibleSourceDefinitionsByInstanceId:
          visibleSourceDefinitionsByInstanceId(input.playerView),
        cardSemanticProfilesByDefinitionId:
          buildActionCardSemanticProfilesByDefinitionId(),
      });
      const quote = quoteRunnerRunAfterGuaranteedBankCashouts({
        input,
        deckCapabilities: input.ownDeckCapabilities!,
        fundingCandidates: candidates.filter(
          (candidate) => candidate.actionId === withdrawal.actionId,
        ),
        runActionId: run.actionId,
        targetServerId: "r1",
      });
      expect(quote).toMatchObject({
        actionId: run.actionId,
        targetServerId: "r1",
        pathPassability: "reachable",
        pathCost: 2,
        creditsAfterRun: 1,
        routeQuote: { fundingGap: 0 },
      });
    }
    const funding =
      source === "broker" ? withdrawal : currentOffer(input, "gain_credit");
    let state = apply(
      initial,
      "runner",
      (a) => a.actionId === funding.actionId,
    );
    expect(state.runner.credits).toBe(source === "broker" ? 3 : 1);
    expect(state.runner.clicks).toBe(1);
    expect(state.cardInstances[broker]!.counters?.bit ?? 0).toBe(
      source === "broker" ? 0 : 3,
    );
    const runAfterFunding = currentOffer(inputFor(state), "start_run", "r1");
    state = apply(
      state,
      "runner",
      (a) => a.actionId === runAfterFunding.actionId,
    );
    expect(state.run?.attackedServerId).toBe("r1");
    expect(state.runner.clicks).toBe(0);
    const paidWalls: string[] = [];
    for (let step = 0; state.run && step < 24; step++) {
      const legal = getLegalActions(state, state.activeSide);
      const access = legal.find((a) => a.type === "access_card");
      if (access) {
        expect(source).toBe("broker");
        state = apply(state, "runner", (a) => a.actionId === access.actionId);
        expect(state.run?.accessedCardId).toBe(agenda);
        state = apply(state, "runner", (a) => a.type === "steal_agenda");
        break;
      }
      const pay = legal.find(
        (a) => a.type === "break_subroutine" && a.source === dwarf,
      );
      const next =
        pay ??
        legal.find(
          (a) => a.type === "continue_run" || a.type === "decline_rez",
        );
      expect(next, state.timingPoint).toBeDefined();
      const credits = state.runner.credits;
      if (pay) {
        expect(pay.costs).toEqual([{ credits: 1 }]);
        expect(walls).toContain(state.run?.encounteredIceId);
        paidWalls.push(state.run!.encounteredIceId!);
      }
      state = apply(
        state,
        state.activeSide,
        (a) => a.actionId === next!.actionId,
      );
      expect(state.runner.credits).toBe(credits - (pay ? 1 : 0));
    }
    expect(paidWalls).toEqual(
      source === "broker" ? [...walls].reverse() : [walls[1]],
    );
    expect(state.runner.credits).toBe(source === "broker" ? 1 : 0);
    expect(state.runner.scoreArea.includes(agenda)).toBe(source === "broker");
    expect(state.run).toBeUndefined();
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  },
);
