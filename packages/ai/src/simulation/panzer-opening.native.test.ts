import { afterEach, expect, it } from "vitest";
import { buildEngineDeck } from "@netgrid/decks";
import { standardSnapshot } from "./rd-express.test-support";
import { simulateAiGame } from "../simulation";
import { evaluateCorpOpeningHand } from "../deck-opening-hand";
import type { AiSimulationAppliedActionCapture } from "./ai-simulation-config";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../runtime/ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { searchForOpeningAgenda } from "../corp/score/score-start-draw-need";
import { currentCorpPlaybook } from "../corp-deck-playbook";

afterEach(() => resetResidentPlanPortfolioMemory());

function opening(number: number, maxActions = 2) {
  const runner = standardSnapshot("standard_runner_trq07_a5_1");
  const corp = standardSnapshot("standard_corp_trq16_a6_1");
  const offers: AiSimulationAppliedActionCapture[] = [];
  const result = simulateAiGame({
    corpControllerMode: "current_candidate",
    runnerControllerMode: "current_candidate",
    seed: "panzer-1213-" + number,
    maxActions,
    runnerDeck: buildEngineDeck(runner),
    corpDeck: buildEngineDeck(corp),
    runnerDeckMetadata: runner.publicMetadata,
    corpDeckMetadata: corp.publicMetadata,
    diagnosticAppliedActionCapture(c) {
      if (c.side === "corp") offers.push(c);
    },
  });
  expect(result.errors).toEqual([]);
  expect(result.replayOk).toBe(true);
  return offers;
}

it.each([
  [4, "mulligan", "missing_financing"],
  [6, "mulligan", "missing_financing"],
  [1, "keep", "counter_transfer"],
  [15, "keep", "counter_transfer"],
  [9, "keep", "financed_ice"],
  [7, "keep", "financed_ice"],
] as const)(
  "checks material before the mandatory draw (seed %i)",
  (n, decision, reason) => {
    const setup = opening(n)[0]!;
    const { playerView: view } = setup.input;
    expect(view.pendingChoice?.source).toBe("setup.mulligan");
    expect(view.opponent).not.toHaveProperty("gripOrHq");
    expect(evaluateCorpOpeningHand(setup.input).evidence).toContain(
      "opening_protected_score:" + reason,
    );
    expect(setup.decision.actionId).toBe(setup.legalAction.actionId);
    expect(setup.legalAction.expiresAtStateVersion).toBe(view.stateVersion);
    expect(setup.decision.selectedChoices).toMatchObject({
      choiceId: view.pendingChoice!.choiceId,
      selectedOptionIds: [decision],
    });
  },
);

it("leaves the automatic opening intact for an unreviewed copy with the same cards", () => {
  const input: AiDecisionInputWithDeckCapabilities = opening(4)[0]!.input;
  const copy = {
    ...input,
    ownDeckSnapshot: {
      ...input.ownDeckSnapshot!,
      sourceDeckId: "private-copy",
    },
  };
  expect(currentCorpPlaybook(copy)?.source).toBe("automatic");
  expect(evaluateCorpOpeningHand(copy).decision).toBe("keep");
});

function expectRoute(
  { input, decision, legalAction }: AiSimulationAppliedActionCapture,
  owner: string,
  type: string,
) {
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(legalAction.type).toBe(type);
  expect(decision).toMatchObject({
    actionId: legalAction.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(plan.selectedPlan?.moduleId).toBe(owner);
  expect(plan.selectedStep!.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.route).toMatchObject({
    actionId: legalAction.actionId,
    stateVersion: input.playerView.stateVersion,
    stepId: plan.selectedStep!.stepId,
    planInstanceId: plan.leafExecutorInstanceId,
  });
}

const defense = "corp.defend_servers",
  score = "corp.score_agenda",
  hand = "corp.hand_and_agenda_management";
function throughScore(set: AiSimulationAppliedActionCapture[]) {
  const main = set.filter(
    (s) =>
      s.input.playerView.timingPoint === "corp_action.main" &&
      s.legalAction.type !== "end_turn",
  );
  const rent = main.find((s) => s.legalAction.type === "play_operation")!;
  const ice = main.find((s) => s.legalAction.type === "install_card")!;
  expectRoute(ice, defense, "install_card");
  expect(ice.legalAction.payload?.serverId).toBe("new_remote");
  expectRoute(rent, defense, "play_operation");
  expect(rent.legalAction.payload?.targetCardId).toBe(ice.legalAction.source);
  const [install, ...development] = main.slice(main.indexOf(rent) + 1);
  expectRoute(install!, score, "install_card");
  const fort = install!.input.playerView.servers.find(
    (s) => s.id === install!.legalAction.payload?.serverId,
  );
  expect(fort?.ice[0]).toMatchObject({
    instanceId: ice.legalAction.source,
    rezzed: true,
    counters: { term: 17 },
  });
  expect(
    install!.input.legalActions.some((a) => a.type === "gain_credit"),
  ).toBe(true);
  expect(development).toHaveLength(4);
  expect(development[0]!.input.playerView.own.credits).toBe(
    install!.input.playerView.own.credits - 2,
  );
  development.forEach((s, n) => {
    expectRoute(s, score, n === 3 ? "score_agenda" : "advance_card");
    expect(s.legalAction.source).toBe(install!.legalAction.source);
  });
  expect(development[3]!.stateAfter.corp.scoreArea).toContain(
    install!.legalAction.source,
  );
  return main;
}

it("uses the replacement hand to protect and score on turn two", () => {
  const main = throughScore(opening(6, 23));
  expect(main).toHaveLength(7);
  expect(main[0]!.input.playerView.turnSerial).toBe(0);
  expect(main.at(-1)!.input.playerView.turnSerial).toBe(2);
});

it("searches once, stages the ICE without rent, then funds the drawn agenda over idle central ICE", () => {
  const main = throughScore(opening(7, 42));
  expect(main.filter((s) => s.legalAction.type === "draw_card")).toHaveLength(
    2,
  );
  for (const index of [0, 3]) {
    const draw = main[index]!;
    expectRoute(draw, hand, "draw_card");
    expect(draw.input.playerView.turnSerial).toBe(index === 0 ? 0 : 2);
    expect(
      draw.input.playerView.own.gripOrHq.every((c) => c.type !== "agenda"),
    ).toBe(true);
  }
  expect(main[2]!.legalAction.type).toBe("gain_credit");
  expect(
    main[2]!.input.legalActions.some(
      (a) =>
        a.type === "play_operation" &&
        a.payload?.targetCardId === main[1]!.legalAction.source,
    ),
  ).toBe(true);
  const lastClick = main[5]!;
  const { own } = lastClick.input.playerView;
  expect(own.clicks).toBe(1);
  expect(own.gripOrHq.length).toBeGreaterThan(own.maxHandSize);
  expect(
    lastClick.input.legalActions.some(
      (a) =>
        a.type === "install_card" &&
        a.payload?.serverId === "rd" &&
        own.gripOrHq.some((c) => c.instanceId === a.source && c.type === "ice"),
    ),
  ).toBe(true);
  expect(main.at(-1)!.input.playerView.turnSerial).toBe(4);
});

it("keeps a legal draw out of the opening if rent would leave only two credits", () => {
  const first = opening(7, 4).find((s) => s.legalAction.type === "draw_card")!;
  expect(searchForOpeningAgenda(first.input, 0)).toBe(true);
  const state = structuredClone(first.stateBefore);
  state.corp.credits = 4;
  resetResidentPlanPortfolioMemory();
  const base: AiDecisionInputWithDeckCapabilities = first.input;
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: base.difficulty,
    ownDeckSnapshot: base.ownDeckSnapshot!,
  });
  expect(input.legalActions.some((a) => a.type === "draw_card")).toBe(true);
  expect(searchForOpeningAgenda(input, 0)).toBe(false);
  const decision = chooseAiAction(input);
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
  ).not.toBe("draw_card");
});

it("keeps the only ICE mobile after a miss and stops exploratory draws once the Runner scores", () => {
  const turns = opening(26, 52).filter(
    (s) =>
      s.input.playerView.timingPoint === "corp_action.main" &&
      s.legalAction.type !== "end_turn",
  );
  expectRoute(turns[0]!, hand, "draw_card");
  const afterMiss = turns[1]!;
  const cards = afterMiss.input.playerView.own.gripOrHq;
  expect(cards.some((c) => c.type === "agenda")).toBe(false);
  const ice = cards.filter((c) => c.type === "ice");
  expect(ice).toHaveLength(1);
  expect(
    afterMiss.input.legalActions.some(
      (a) =>
        a.type === "install_card" &&
        a.source === ice[0]!.instanceId &&
        a.payload?.serverId === "new_remote",
    ),
  ).toBe(true);
  expectRoute(afterMiss, "corp.economy", "gain_credit");
  const afterSteal = turns.find(
    (s) => s.input.playerView.opponent.agendaPoints > 0,
  )!;
  expect(afterSteal.input.playerView.own.clicks).toBe(3);
  expect(
    afterSteal.input.legalActions.some((a) => a.type === "draw_card"),
  ).toBe(true);
  expect(searchForOpeningAgenda(afterSteal.input, 0)).toBe(false);
  expectRoute(afterSteal, "corp.economy", "gain_credit");
});
