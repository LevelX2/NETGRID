import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { beforeEach, expect, it } from "vitest";
import type { GameState, Side } from "@netgrid/shared";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { boundCurrentStepProjection } from "../plans/turn-projection";
import {
  bindTurnPlanChoices,
  buildCanonicalLegalActionInvocation,
  buildPlanningStateIdentity,
} from "../plans/turn-planning-contracts";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  CARD,
  access,
  fixture,
  corpDeck,
  runnerDeck,
} from "../../../../tests/maintenance-window/recall-container/fixture";
import {
  apply,
  applyChoice,
  removeEverywhere,
  installRunnerHardwareForTest,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

beforeEach(resetResidentPlanPortfolioMemory);
function inputFor(state: GameState, side: Side) {
  const deck = side === "corp" ? corpDeck : runnerDeck;
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "recall-" + side,
      side,
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
}
function decide(state: GameState, side: Side) {
  const input = inputFor(state, side);
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(
    replayEvents(state, result.state.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(result.state));
  return { state: result.state, decision, action, input };
}
it.each([
  { hardware: [668, 644], selection: "pay" },
  { hardware: [668, 354], selection: "decline" },
])(
  "compares the Runner's cheapest material sacrifice before $selection despite sufficient credits",
  ({ hardware, selection }) => {
    const opened = access(fixture({ hardware }).state);
    const result = decide(opened, "corp");
    expect(result.decision.selectedChoices?.selectedOptionIds).toEqual([
      selection,
    ]);
    expect(
      result.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.ambush_and_bluff");
    expect(result.state.corp.credits).toBe(selection === "pay" ? 0 : 2);
    const candidate = buildActionSemanticCandidates({
      legalActions: result.input.legalActions,
      observerSide: "corp",
      stateVersion: opened.stateVersion,
    }).find((c) => c.actionId === result.action.actionId)!;
    const boundChoices = bindTurnPlanChoices(
      result.action,
      result.decision.selectedChoices,
    );
    if (!boundChoices)
      throw Error("The access payment requires bound choices.");
    const invocation = buildCanonicalLegalActionInvocation({
      stateIdentity: buildPlanningStateIdentity(result.input),
      semanticActionType: candidate.semanticActionType,
      boundChoices,
    });
    expect(
      boundCurrentStepProjection(result.input, candidate, invocation),
    ).toMatchObject({
      liquidCreditCost: selection === "pay" ? 2 : 0,
      boundaryKind: "engine_continuation",
    });
  },
);
it("binds the native Runner sacrifice to its actual run owner and preserves the valuable hardware", () => {
  let { state, source, hardware } = fixture({ hardware: [668, 354] });
  // Controlled run entry: all later decisions use the full native offers.
  const input = inputFor(state, "runner");
  input.legalActions = input.legalActions.filter(
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  input.playerView.legalActions = input.legalActions;
  const start = chooseAiAction(input);
  const started = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: start.actionId!,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!started.ok) throw Error(started.error.message);
  state = started.state;
  for (let i = 0; i < 10 && state.pendingChoice?.side !== "corp"; i++) {
    if (getLegalActions(state, "corp").some((a) => a.type === "decline_rez"))
      state = apply(state, "corp", (a) => a.type === "decline_rez");
    else state = decide(state, "runner").state;
  }
  expect(state.pendingChoice?.side).toBe("corp");
  // The Corp deliberately pays here to exercise the mandatory Runner continuation.
  state = applyChoice(state, "corp", "pay");
  const result = decide(state, "runner");
  expect(result.decision.selectedChoices?.selectedOptionIds).toEqual([
    "target_" + hardware[1],
  ]);
  expect(result.state.runner.heap).toContain(hardware[1]);
  expect(result.state.runner.rig.hardware).toContain(hardware[0]);
  expect(result.state.run?.accessedCardId).toBe(source);
});
function quietCorpBoard(state: GameState) {
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withRunnerCredits(0)
    .withRunnerGripSize(0) // The legal HQ alternative cannot reveal any Runner cards.
    .withRezzedCorpIceOnServer("hq", 636)
    .withRezzedCorpIceOnServer("rd", 654);
  for (const id of [628, 663, 669, 684]) builder.withCorpCardInHq(id);
}
it("uses the native economy owner for active self-recycling", () => {
  const { state, source } = fixture({
    rezzed: true,
    runnerTurn: false,
    credits: 0,
  });
  quietCorpBoard(state);
  const result = decide(state, "corp");
  expect(result.action.type).toBe("activated_card_ability");
  expect(result.action.source).toBe(source);
  expect(
    result.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.economy");
  expect(result.state.corp.credits).toBe(2);
  expect(result.state.corp.archives).toContain(source);
});
it("prepares a native installation and rez before recycling", () => {
  let { state, source } = fixture({ runnerTurn: false, credits: 2 });
  quietCorpBoard(state);
  installRunnerHardwareForTest(state, 668);
  installRunnerHardwareForTest(state, 644);
  removeEverywhere(state, source);
  state.corp.hq.push(source);
  state.cardInstances[source]!.zone = { side: "corp", zone: "hq" };
  const installed = decide(state, "corp");
  expect(installed.action.type).toBe("install_card");
  expect(installed.action.source).toBe(source);
  expect(
    installed.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.ambush_and_bluff");
  state = installed.state;
  const rezzed = decide(state, "corp");
  expect(rezzed.action.type).toBe("rez_card");
  expect(rezzed.action.source).toBe(source);
  expect(
    rezzed.decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.economy");
  expect(rezzed.state.corp.credits).toBe(2);
  const recycled = decide(rezzed.state, "corp");
  expect(recycled.action.type).toBe("activated_card_ability");
  expect(recycled.state.corp.archives).toContain(source);
  expect(recycled.state.corp.credits).toBe(4);
});
