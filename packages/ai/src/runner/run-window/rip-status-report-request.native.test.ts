import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  statusReportFollowupFixture,
  statusReportRequest,
} from "../../../../../tests/cards/status-report-request/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { assessRdFortStrengthSetup } from "../../run-analysis/rd-fort-strength-setup";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";

function inputFor(s: GameState, branch: string) {
  const side = s.activeSide;
  const entries =
    side === "runner"
      ? [
          ...DEMO_DECKS.demo_runner_001.cards,
          { id: statusReportRequest, quantity: 1 },
          { id: 286, quantity: 1 },
          { id: 1178, quantity: 3 },
        ]
      : [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: 588, quantity: 1 },
          { id: 491, quantity: 1 },
          { id: 446, quantity: 1 },
        ];
  return buildAiDecisionInput(s, side, {
    difficulty: "hard",
    profileId: `status-report-${branch}-${side}`,
    ownDeckSnapshot: {
      side,
      deckSnapshotId: `status-report-${side}`,
      cards: [
        ...new Map(
          entries.map(({ id, quantity }) => [id, { cardId: id, quantity }]),
        ).values(),
      ],
    },
  });
}

function nativeDecision(state: GameState, branch: string) {
  const input = inputFor(state, branch);
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  return { action, decision, input };
}

function play(
  state: GameState,
  action: LegalAction,
  branch: string,
  selectedChoices?: ReturnType<
    typeof nativeDecision
  >["decision"]["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: state.activeSide,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `status-${branch}:${state.stateVersion}:${action.actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

it("uses a real no-access HQ setup to turn an unaffordable R&D route into a winning second run", () => {
  const f = statusReportFollowupFixture();
  const before = inputFor(f.state, "before");
  const report = before.legalActions.find(
    (a) => a.type === "play_event" && a.source === f.events[0],
  )!;
  const ordinaryRd = before.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  )!;
  const routes = evaluateRunnerRunTargets({ input: before });
  const reportRoute = routes.find((r) => r.actionId === report.actionId)!;
  const reduction = reportRoute.runActionProjection.accessReplacementFortIceStrengthReduction!;
  expect(assessRdFortStrengthSetup(before, reduction.amount, reportRoute.creditsAfterRun)).toMatchObject({
    opensAccess: true,
    savings: 0,
  });
  expect(
    routes.find((r) => r.actionId === ordinaryRd.actionId)?.routeQuote
      ?.reachability,
  ).not.toBe("guaranteed_access");

  const start = nativeDecision(f.state, "chosen");
  expect(start.action.actionId).toBe(report.actionId);
  let s = play(f.state, start.action, "chosen", start.decision.selectedChoices);
  expect(s.run).toBeUndefined();
  expect(s.runner.credits).toBe(4);
  const followup = nativeDecision(s, "chosen");
  expect(followup.action).toMatchObject({
    type: "start_run",
    payload: { serverId: "rd" },
  });
  s = play(s, followup.action, "chosen", followup.decision.selectedChoices);
  for (let i = 0; s.run && !s.winner && i < 12; i++) {
    const step = nativeDecision(s, "chosen");
    s = play(s, step.action, "chosen", step.decision.selectedChoices);
  }
  expect(s.winner).toBe("runner");
  expect(s.runner.scoreArea).toContain(f.agenda);
  expect(s.runner.credits).toBe(4);
  expect(
    replayEvents(f.state, s.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(s));

  const firstOther = start.decision.decisionDebug?.actionAlternatives?.find(
    (a) => !a.selected && !a.excluded,
  );
  expect(firstOther).toBeDefined();
  const alternateOffer = start.input.legalActions.find(
    (a) => a.actionId === firstOther?.actionId,
  )!;
  let alternative = play(f.state, alternateOffer, "best-other");
  for (let i = 0; alternative.run && !alternative.winner && i < 8; i++) {
    const step = nativeDecision(alternative, "best-other");
    alternative = play(
      alternative,
      step.action,
      "best-other",
      step.decision.selectedChoices,
    );
  }
  expect(alternative.winner).toBeNull();
  expect(
    alternative.temporaryFortIceStrengthModifiersUntilEndOfTurn,
  ).toBeUndefined();
  expect(
    replayEvents(f.state, alternative.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(alternative));

  let unprepared = play(f.state, ordinaryRd, "unchanged-rd");
  for (let i = 0; unprepared.run && !unprepared.winner && i < 8; i++) {
    const step = nativeDecision(unprepared, "unchanged-rd");
    unprepared = play(
      unprepared,
      step.action,
      "unchanged-rd",
      step.decision.selectedChoices,
    );
  }
  expect(unprepared.winner).toBeNull();
  expect(unprepared.runner.scoreArea).not.toContain(f.agenda);
  expect(
    replayEvents(f.state, unprepared.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(unprepared));
});

it("does not spend the Prep on a follow-up supported only by concealed ICE", () => {
  const f = statusReportFollowupFixture();
  Object.assign(f.state.cardInstances[f.rd]!, { faceup: false, rezzed: false });
  const decision = nativeDecision(f.state, "concealed");
  const rd = decision.input.playerView.servers.find(
    (server) => server.id === "rd",
  );
  expect(rd?.ice[0]).toMatchObject({ known: false, rezzed: false });
  expect(rd?.ice[0]?.effectiveRunQuote).toBeUndefined();
  const report = decision.input.legalActions.find(
    (a) => a.type === "play_event" && a.source === f.events[0],
  )!;
  expect(report).toBeDefined();
  expect(decision.action.actionId).not.toBe(report.actionId);
  const reportRoute = evaluateRunnerRunTargets({ input: decision.input }).find(
    (entry) => entry.actionId === report.actionId,
  )!;
  const reduction = reportRoute.runActionProjection.accessReplacementFortIceStrengthReduction!;
  expect(assessRdFortStrengthSetup(decision.input, reduction.amount, reportRoute.creditsAfterRun)).toBeUndefined();
});
