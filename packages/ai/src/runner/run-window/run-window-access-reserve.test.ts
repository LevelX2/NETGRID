import { hostedPaymentCredits } from "../../../../engine/src/game/run/run-duration-payment";
import {
  applyNativeAuditAction,
  expectComparedRunnerActions,
} from "../../test-fixtures/runner-plan-audit.test-support";
import { spendCorpAgendaPoints } from "../../../../engine/src/game/state/corp-agenda-point-cost";
import standardDeckCatalog from "../../../../../data/decks/standard-deck-catalog-1.0.0.json";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "@netgrid/engine";
import type { DeckDefinition, GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction, releaseAiMatchRuntime } from "../../index";
import { buildRunnerEconomyPosture } from "../../runner-economy-posture";
import { assessCurrentAccessWindow } from "./run-window-access";
import type { RunnerRunOrigin } from "../../plans/runner-run-origin-contract";
import { runnerRunRiskContractReassessment } from "./run-window-assessment";
import { completeEncounterBreakerPayment } from "./run-window-encounter-payment";

function deck(id: string): DeckDefinition {
  const d = standardDeckCatalog.decks.find((d) => d.standardDeckId === id);
  if (!d) throw new Error(`Missing deck ${id}`);
  return {
    id,
    name: d.name,
    side: d.side as "runner" | "corp",
    identity: d.identityCardId,
    cards: d.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
  };
}
function step(
  state: GameState,
  type: string,
  sourceDefinition?: number,
  runServer = "hq",
): GameState {
  const actions = getLegalActions(state, state.activeSide).filter(
    (a) =>
      a.type === type &&
      (type !== "start_run" || a.payload?.serverId === runServer) &&
      (sourceDefinition === undefined ||
        state.cardInstances[a.source]?.definitionId === sourceDefinition),
  );
  expect(actions).toHaveLength(1);
  const action = actions[0]!;
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.state;
}
function access({
  target,
  credits,
  dedicated = false,
  free = false,
}: {
  target: number;
  credits: number;
  dedicated?: boolean;
  free?: boolean;
}) {
  const runnerDeck = deck("standard_proteus_runner_breaker_lab_2026_05_25");
  const poltergeist = 260;
  if (dedicated && !runnerDeck.cards.some((card) => card.id === poltergeist)) {
    runnerDeck.cards.push({ id: poltergeist, quantity: 1 });
  }
  const corpDeck = deck("standard_corp_tycho_ice_stack");
  if (!corpDeck.cards.some((c) => c.id === target))
    corpDeck.cards.push({ id: target, quantity: 1 });
  let state = createGameAfterSetup({
    matchId: "access-reserve",
    seed: "access-reserve",
    runnerDeck,
    corpDeck,
  });
  state = step(state, "mandatory_draw");
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(target);
  state = step(state, "end_turn");
  if (free) {
    RealEngineFixtureBuilder.forState(state).withRunnerProgramInstalled(142);
    state.purgeableRunnerVirusCounters = { corp: { crumble: 2 } };
  }
  if (dedicated) {
    RealEngineFixtureBuilder.forState(state)
      .withRunnerCardInGrip(poltergeist)
      .withRunnerCredits(3);
    state = step(state, "install_card", poltergeist);
  }
  state = step(state, "start_run");
  state = step(state, "access_card");
  RealEngineFixtureBuilder.forState(state).withRunnerCredits(credits);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: "access-reserve",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const economy = {
    ...buildRunnerEconomyPosture({ input }),
    desiredCreditReserve: 10,
  };
  const admitted = Object.fromEntries(
    input.legalActions.map((a) => [
      a.actionId,
      { admissible: true, evidenceCodes: [] },
    ]),
  );
  return {
    state,
    input,
    ...assessCurrentAccessWindow(input, economy, undefined, admitted),
  };
}
it("does not label a zero-credit native virus trash as unaffordable when its impact is declined", () => {
  const { input, accessCommitment } = access({
    target: 456,
    credits: 0,
    free: true,
  });
  expect(
    input.legalActions.find((a) => a.type === "trash_accessed_card")?.costs,
  ).toEqual([]);
  expect(accessCommitment).toMatchObject({
    payoff: "known_low_value",
    intendedAction: "decline",
    evidenceCode: "access_window_visible_impact_below_cost",
  });
});
it("retains the reserve reason when a paid native trash would increase its deficit", () => {
  const { input, accessCommitment } = access({ target: 530, credits: 1 });
  expect(
    input.legalActions.find((a) => a.type === "trash_accessed_card")?.costs,
  ).toEqual([{ credits: 1 }]);
  expect(accessCommitment).toMatchObject({
    payoff: "trash_unaffordable",
    intendedAction: "decline",
    evidenceCode: "access_window_trash_deferred_by_bound_reserve",
  });
});

it.each([
  { target: 530, price: 1, cash: 0, remaining: 1 },
  { target: 521, price: 4, cash: 2, remaining: 0 },
])(
  "compares and executes access to $target with $cash free credits and two restricted credits",
  ({ target, price, cash, remaining }) => {
    const { state, input, accessCommitment, actionAssessments } = access({
      target,
      credits: cash,
      dedicated: true,
    });
    const trash = input.legalActions.find(
      (action) => action.type === "trash_accessed_card",
    )!;
    expect(trash.payload).toMatchObject({
      accessTrashTotalCost: price,
      poltergeistRecurringCreditsAvailable: 2,
    });
    expect(accessCommitment).toMatchObject({
      payoff: "trash_affordable",
      intendedAction: "trash",
      trashBudget: cash,
    });
    const result = chooseAiAction(input);
    releaseAiMatchRuntime(state.matchId);
    const decline = input.legalActions.find((a) => a.type === "decline_trash")!;
    const [head] = expectComparedRunnerActions(
      result,
      "runner.convert_run_window",
      cash > 0 ? [trash, decline] : [trash],
    );
    expect(result.actionId).toBe(trash.actionId);
    // Paying solely from the program preserves as much cash as declining.
    // The planner should compare them before pruning the weaker line.
    if (cash === 0) {
      const planning = result.decisionDebug!.planFirstDecision!.turnPlanning!;
      const alternative = planning.heads.find(
        (h) => h.actionId === decline.actionId,
      )!;
      expect(alternative.witnessValid).toBe(true);
      expect(planning.pruneEvents).toContainEqual(
        expect.objectContaining({
          candidateId: alternative.candidateId,
          reasonCode: "dominated_in_partition",
        }),
      );
    }
    expect(head!.assessment!.stepValue).toBeGreaterThan(
      actionAssessments[trash.actionId]!.value!,
    );
    const program = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]?.definitionId === 260,
    )!;
    const after = applyNativeAuditAction(state, trash);
    expect(hostedPaymentCredits(state, program)).toBe(2);
    expect(hostedPaymentCredits(after, program)).toBe(remaining);
    expect(after.runner.credits).toBe(0);
    expect(after.corp.archives).toContain(state.run!.accessedCardId);
    const skipped = applyNativeAuditAction(state, decline);
    expect(skipped.runner.credits).toBe(cash);
    expect(hostedPaymentCredits(skipped, program)).toBe(2);
    expect(skipped.corp.archives).not.toContain(state.run!.accessedCardId);
  },
);

it("rejects a voluntary trace break that spends the credits needed to reach a bound terminal remote", () => {
  const runnerDeck = deck("standard_runner_deep_market_engine");
  const corpDeck = deck("standard_corp_code_rot_bitte_eintreten_2026_07_16");
  let state = createGameAfterSetup({
    matchId: "paid-terminal-run-reserve",
    seed: "paid-terminal-run-reserve",
    traceRulesProfile: "modern_open",
    runnerDeck,
    corpDeck,
  });
  state = step(state, "mandatory_draw");
  const scoreCards = [405, 409, 419].map((definitionId) => {
    const card = Object.values(state.cardInstances).find(
      (entry) => entry.owner === "corp" && entry.definitionId === definitionId,
    );
    if (!card) throw new Error(`Missing scoring fixture card ${definitionId}`);
    return card;
  });
  for (const card of scoreCards) {
    state.corp.hq = state.corp.hq.filter((id) => id !== card.instanceId);
    state.corp.rd = state.corp.rd.filter((id) => id !== card.instanceId);
    state.corp.scoreArea.push(card.instanceId);
    card.zone = { side: "corp", zone: "scoreArea" };
    card.faceup = true;
  }
  // Five points plus the public two-marker fort establishes the actual
  // terminal deadline; six points alone does not certify this fort's pattern.
  spendCorpAgendaPoints(state, 1);
  RealEngineFixtureBuilder.forState(state).withCorpHqSize(4);
  state = step(state, "end_turn");
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(11)
    .withRunnerProgramInstalled(251)
    .withCorpRemoteRoot("r1", 63, 2)
    .withRezzedCorpIceOnServer("r1", 435)
    .withRezzedCorpIceOnServer("r1", 455);
  state.runner.memoryUsed = 1;
  state = step(state, "start_run", undefined, "r1");
  if (state.activeSide === "corp") state = step(state, "decline_rez");
  if (state.timingPoint === "run.jack_out_window")
    state = step(state, "continue_run");
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  expect(input.playerView.run?.encounteredIce?.title).toBe("Fetch 4.0.1");
  expect(input.playerView.opponent.agendaPoints).toBe(5);
  const origin: RunnerRunOrigin = {
    purpose: "contest",
    accessCommitment: {
      payoff: "score_threat",
      intendedAction: "access",
      knownTargetDefinitionIds: [],
      trashBudget: 0,
      evidenceCode: "terminal_fixture",
    },
    runRiskContract: {
      schemaVersion: "runner-run-risk-contract-v1",
      serverId: "r1",
      observedAtStateVersion: input.playerView.stateVersion,
      runCommitment: "full_path",
      unrezzedIceRisk: 0,
      runnerCreditsAtEntry: 11,
      runnerHandCountAtEntry: input.playerView.own.gripOrHq.length,
      visibleDuringRunRezSupport: false,
      reserveQuote: {
        purpose: "contest",
        status: "not_required",
        riskTolerance: "standard",
        visibleCoverage: "stable_universal",
        knownPathCost: 10,
        creditsAfterKnownPath: 1,
        unknownIceCount: 0,
        unknownIcePositions: [],
        corpRezCredits: input.playerView.opponent.credits,
        requiredCredits: 0,
        creditGap: 0,
        requiredHandBuffer: 0,
        handBufferGap: 0,
        evidence: [],
      },
      evidenceCodes: [],
    },
  };
  const pump = input.legalActions.find((a) => a.type === "pump_breaker");
  if (!pump) throw new Error("Missing native pump offer");
  const paid = completeEncounterBreakerPayment(input, pump);
  expect(paid?.cost).toBe(8);
  expect(runnerRunRiskContractReassessment(input, origin)?.decision).toBe(
    "preserve_continuation",
  );
  expect(runnerRunRiskContractReassessment(input, origin, paid)).toMatchObject({
    decision: "prefer_jack_out",
    paymentLosesKnownTerminalPath: true,
    evidenceCodes: expect.arrayContaining([
      "runner_paid_break_loses_known_terminal_path",
    ]),
  });
  const uncommitted: RunnerRunOrigin = {
    runRiskContract: origin.runRiskContract!,
  };
  const ordinary = runnerRunRiskContractReassessment(input, uncommitted, paid)!;
  expect(ordinary.decision).toBe("prefer_jack_out");
  expect(ordinary.paymentLosesKnownTerminalPath).toBeUndefined();
  expect(ordinary.evidenceCodes).toContain(
    "runner_paid_encounter_loses_known_path_funding",
  );
  // Removing the special commitment does not make the remaining known path
  // affordable after an eight-credit payment.
  expect(ordinary.currentReserveQuote?.creditGap).toBe(0);
  expect(ordinary.evidenceCodes).toEqual(
    expect.arrayContaining([
      expect.stringMatching(
        /^runner_known_path_funding_gap_after_payment:[1-9]\d*$/,
      ),
    ]),
  );
});
