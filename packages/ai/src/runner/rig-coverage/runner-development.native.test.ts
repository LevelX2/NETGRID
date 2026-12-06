import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { AiDecision, Side } from "@netgrid/shared";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

function fixture(hiddenRoot = true, needsSentry = false) {
  const runnerDeck = {
    id: "c0b46-native-runner",
    side: "runner" as const,
    name: "Runner development",
    identity: 587,
    cards: [
      [233, 1],
      [254, 1],
      [266, 1],
      [228, 1],
      [283, 1],
      [320, 2],
      [270, 1],
      [373, 2],
      [309, 20],
      [240, 10],
      [351, 2],
      [341, 2],
    ].map(([id, quantity]) => ({ id: id!, quantity: quantity! })),
  };
  const corpDeck = {
    id: "c0b46-native-corp",
    side: "corp" as const,
    name: "Known paths",
    identity: 3,
    cards: [
      [635, 4],
      [444, 4],
      [473, 4],
      [535, 2],
      [588, 3],
      [702, 3],
      [461, 4],
      [502, 20],
    ].map(([id, quantity]) => ({ id: id!, quantity: quantity! })),
  };
  let state = createGameAfterSetup({
    seed: `c0b46-native-${hiddenRoot}-${needsSentry}`,
    runnerDeck,
    corpDeck,
    traceRulesProfile: "modern_open",
  });
  const step = (type: string, side: Side) => {
    const action = getLegalActions(state, side).find((a) => a.type === type);
    if (!action) throw new Error(`Missing native ${type}`);
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  };
  step("mandatory_draw", "corp");
  const builder = RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withRunnerProgramInstalled(233)
    .withRunnerProgramInstalled(254)
    .withRunnerProgramInstalled(266)
    .withRunnerProgramInstalled(283)
    .withRunnerCardInGrip(228)
    .withRezzedCorpIceOnServer("hq", 635)
    .withRezzedCorpIceOnServer("r1", 473)
    .withCorpRemoteAgenda("r1", 1, { faceup: true })
    .withCorpRemoteRoot("r2", 535, 0, { faceup: !hiddenRoot })
    .withRunnerCredits(20)
    .withCorpCredits(20);
  if (needsSentry) builder.withRezzedCorpIceOnServer("hq", 461);
  builder.withCorpHqSize(5);
  state.runner.memoryUsed = 4;
  state.corp.clicks = 0;
  step("end_turn", "corp");
  const input = () =>
    buildAiDecisionInput(state, "runner", {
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
  const apply = (decision: AiDecision) => {
    if (typeof decision.actionId !== "string")
      throw new Error("Native fixture requires a direct LegalAction.");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: decision.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
    return result.event;
  };
  return { state: () => state, input, apply };
}

describe("native useful development and program loss", () => {
  it("does not give reconnaissance an unconditional preservation priority without hidden Roots", () => {
    const game = fixture(false);
    const input = game.input();
    expect(
      input.playerView.servers
        .flatMap((server) => server.root)
        .every((card) => card.known),
    ).toBe(true);
    const install = chooseAiAction(input);
    expect(
      input.legalActions.find((action) => action.actionId === install.actionId),
    ).toMatchObject({
      type: "install_card",
      source: input.playerView.own.gripOrHq.find(
        (card) => card.definitionId === 228,
      )!.instanceId,
    });
    game.apply(install);
    const choiceInput = game.input();
    const choice = chooseAiAction(choiceInput);
    const mouse = input.playerView.own.rig!.find(
      (card) => card.definitionId === 254,
    )!;
    const target = choiceInput.playerView.pendingChoice!.options.find(
      (option) => option.value === mouse.instanceId,
    )!;
    expect(choice.selectedChoices?.selectedOptionIds).toEqual([target.id]);
    game.apply(choice);
    expect(
      game
        .input()
        .playerView.own.rig!.some((card) => card.definitionId === 228),
    ).toBe(true);
    expect(
      game
        .input()
        .playerView.own.rig!.some((card) => card.definitionId === 254),
    ).toBe(false);
  });

  it("binds the speculative Sentry sacrifice before a needed Decoder install and preserves Mouse through its Engine choice", () => {
    const game = fixture();
    const start = structuredClone(game.state());
    const before = game.input();
    const raptor = before.playerView.own.rig!.find(
      (c) => c.definitionId === 266,
    )!;
    const mouse = before.playerView.own.rig!.find(
      (c) => c.definitionId === 254,
    )!;
    const decoder = before.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 228,
    )!;
    const install = chooseAiAction(before);
    expect(
      before.legalActions.find((a) => a.actionId === install.actionId),
    ).toMatchObject({ type: "install_card", source: decoder.instanceId });
    expect(
      install.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.rig_and_coverage");
    const first = game.apply(install);
    const choiceInput = game.input();
    const choice = chooseAiAction(choiceInput);
    const target = choiceInput.playerView.pendingChoice!.options.find(
      (o) => o.value === raptor.instanceId,
    )!;
    expect(choice.selectedChoices?.selectedOptionIds).toEqual([target.id]);
    expect(choice.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
      install.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
    );
    const second = game.apply(choice);
    const installed = game
      .input()
      .playerView.own.rig!.map((card) => card.instanceId);
    expect(installed).toContain(mouse.instanceId);
    expect(installed).toContain(decoder.instanceId);
    expect(installed).not.toContain(raptor.instanceId);
    const replay = replayEvents(start, [first, second]);
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(game.state()));
  });

  it("preserves observed Sentry coverage when a needed Decoder requires memory", () => {
    const game = fixture(true, true),
      input = game.input();
    const decoder = input.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 228,
    )!;
    expect(
      input.legalActions.some(
        (a) => a.type === "install_card" && a.source === decoder.instanceId,
      ),
    ).toBe(true);
    const decision = chooseAiAction(input);
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId)?.source,
    ).toBe(decoder.instanceId);
    game.apply(decision);
    const choiceInput = game.input(),
      choice = chooseAiAction(choiceInput);
    const raptor = input.playerView.own.rig!.find(
      (c) => c.definitionId === 266,
    )!;
    const target = choiceInput.playerView.pendingChoice!.options.find(
      (o) => o.value === raptor.instanceId,
    )!;
    expect(choice.selectedChoices?.selectedOptionIds).toHaveLength(1);
    expect(choice.selectedChoices?.selectedOptionIds).not.toContain(target.id);
    game.apply(choice);
    expect(
      game.input().playerView.own.rig!.some((c) => c.definitionId === 266),
    ).toBe(true);
    expect(
      game.input().playerView.own.rig!.some((c) => c.definitionId === 228),
    ).toBe(true);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  });
});
