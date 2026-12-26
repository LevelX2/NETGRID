import { afterEach, expect, it } from "vitest";
import { getLegalActions } from "@netgrid/engine";
import { nativeStep } from "../evaluation/decision-checkpoints/terminal-score-horizon.native.test-support";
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
import { hasCurrentHqAgenda, scoreAgendaSearchNeed } from "../corp/score/score-start-draw-need";
import { allocateCorpCentralDefenseFromAiFacts } from "../corp/defense/corp-central-defense-facts-adapter";
import { vacantFortStopCost } from "../corp/defense/corp-server-protection-reserve";
import { currentCorpPlaybook, termBudget } from "../corp-deck-playbook";

afterEach(() => resetResidentPlanPortfolioMemory());

function opening(number: number, maxActions = 2) {
  const runner = standardSnapshot("standard_runner_trq07_a5_1");
  const corp = standardSnapshot("standard_corp_trq16_a6_1");
  const offers: AiSimulationAppliedActionCapture[] = [];
  const result = simulateAiGame({
    replayPolicy: "always",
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
  [1, "mulligan", "counter_transfer"],
  [34, "mulligan", "counter_transfer"],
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

it("separates unavailable ice, the scored payout and the empty bank from opening resources", () => {
  const { input } = opening(34)[0]!;
  const hand = input.playerView.own.gripOrHq;
  expect(hand.filter((c) => c.type === "agenda")).toHaveLength(2);
  expect(hand.find((c) => c.type === "ice")?.rezCost).toBeGreaterThan(
    input.playerView.own.credits,
  );
  expect(
    hand.some((c) => c.counterBankPreparationQuote?.advancementCounters === 0),
  ).toBe(true);
  const assessment = evaluateCorpOpeningHand(input);
  expect(assessment.evidence).toEqual(
    expect.arrayContaining([
      "opening_ice:1",
      "opening_usable_ice:0",
      "opening_economy:0",
      "opening_protected_score:counter_transfer",
    ]),
  );
  expect(assessment.reasons).not.toContain("no_executable_opening_line");
  const financed = opening(9)[0]!.input;
  expect(evaluateCorpOpeningHand(financed).evidence).toEqual(
    expect.arrayContaining([
      "opening_agendas:2",
      "opening_usable_ice:2",
      "opening_economy:0",
      "opening_protected_score:financed_ice",
    ]),
  );
});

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
  expect(scoreAgendaSearchNeed(first.input, 0, undefined, hasCurrentHqAgenda(first.input)).kind).toBe("opening");
  const state = structuredClone(first.stateBefore);
  state.corp.credits = 4;
  resetResidentPlanPortfolioMemory();
  const base: AiDecisionInputWithDeckCapabilities = first.input;
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: base.difficulty,
    ownDeckSnapshot: base.ownDeckSnapshot!,
  });
  expect(input.legalActions.some((a) => a.type === "draw_card")).toBe(true);
  expect(scoreAgendaSearchNeed(input, 0, undefined, hasCurrentHqAgenda(input)).kind).not.toBe("opening");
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
  expect(scoreAgendaSearchNeed(afterSteal.input, 0, undefined, hasCurrentHqAgenda(afterSteal.input)).kind).not.toBe("opening");
  expectRoute(afterSteal, "corp.economy", "gain_credit");
});

it("finances an exposed central after a missed search instead of preparing an empty fort", () => {
  const turns = opening(24, 27);
  const step = turns.find(
    (s) =>
      s.input.playerView.turnSerial === 2 &&
      s.input.playerView.own.clicks === 2 &&
      s.input.playerView.timingPoint === "corp_action.main",
  )!;
  const { input, legalAction } = step;
  const alloc = allocateCorpCentralDefenseFromAiFacts({ input });
  expect(input.playerView.own.gripOrHq.some((c) => c.type === "agenda")).toBe(
    false,
  );
  expect(
    input.legalActions.some(
      (a) =>
        a.source === legalAction.source && a.payload?.serverId === "new_remote",
    ),
  ).toBe(true);
  expect(alloc).toMatchObject({
    status: "known",
    selectedServerId: "rd",
    evidence: { rd: { recentSuccessfulAccessRunnerTurns: 1 } },
  });
  expectRoute(step, defense, "install_card");
  expect(legalAction.payload?.serverId).toBe("rd");
  const operation = turns[turns.indexOf(step) + 1]!;
  expectRoute(operation, defense, "play_operation");
  expect(operation.legalAction.payload?.targetCardId).toBe(legalAction.source);
  const after = turns[turns.indexOf(step) + 2]!.input;
  expect(
    after.playerView.servers.find((s) => s.id === "rd")?.ice[0],
  ).toMatchObject({
    instanceId: legalAction.source,
    rezzed: true,
    counters: { term: 17 },
  });
  expect(after.playerView.own.clicks).toBe(0);
  expect(termBudget(after, after.playerView.own.credits)).toMatchObject({
    contracts: 1,
    due: 2,
    creditsAfter: 4,
    covered: true,
  });
  expect(
    vacantFortStopCost(
      after,
      after.playerView.servers.find((s) => s.id === "rd")!,
      0,
    ),
  ).toBe(0);
});

it("preserves development credits when a legal central contract would leave just two", () => {
  const turn = opening(24, 25);
  const before = turn.find(
    (c) =>
      c.input.playerView.turnSerial === 2 &&
      c.input.playerView.timingPoint === "corp_action.main" &&
      c.input.playerView.own.clicks === 2,
  )!;
  const state = structuredClone(before.stateBefore);
  state.corp.credits = 4;
  const base: AiDecisionInputWithDeckCapabilities = before.input;
  resetResidentPlanPortfolioMemory();
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: base.difficulty,
    ownDeckSnapshot: base.ownDeckSnapshot!,
  });
  const install = input.legalActions.find(
    (a) =>
      a.source === before.legalAction.source && a.payload?.serverId === "rd",
  )!;
  const installed = nativeStep(state, install);
  const operation = getLegalActions(installed, "corp").find(
    (a) =>
      a.type === "play_operation" && a.payload?.targetCardId === install.source,
  )!;
  const leased = buildAiDecisionInput(
    nativeStep(installed, operation),
    "corp",
    { difficulty: base.difficulty, ownDeckSnapshot: base.ownDeckSnapshot! },
  );
  expect(termBudget(leased, leased.playerView.own.credits).creditsAfter).toBe(
    2,
  );
  const decision = chooseAiAction(input);
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
  ).toBe("gain_credit");
});

it("reuses the paid score fort once rent is covered instead of saving for a full-price central", () => {
  const game = opening(7, 70);
  const main = game.filter(
    (s) =>
      s.input.playerView.timingPoint === "corp_action.main" &&
      s.legalAction.type !== "end_turn",
  );
  const afterScore = main.filter(
    (s) => s.input.playerView.own.agendaPoints > 0,
  );
  expect(afterScore[0]!.input.playerView.own.credits).toBe(1);
  expectRoute(afterScore[0]!, "corp.economy", "gain_credit");
  const start = afterScore.find(
    (s) =>
      s.input.playerView.own.clicks === 3 &&
      s.input.playerView.own.credits === 2,
  )!;
  const { input } = start;
  expect(input.playerView.own.gripOrHq.some((c) => c.type === "agenda")).toBe(
    false,
  );
  expect(termBudget(input, 2)).toMatchObject({
    due: 2,
    creditsAfter: 0,
    covered: true,
  });
  expect(input.legalActions.some((a) => a.type === "gain_credit")).toBe(true);
  expectRoute(start, hand, "draw_card");
  const sameTurn = afterScore.filter(
    (s) => s.input.playerView.turnSerial === input.playerView.turnSerial,
  );
  expect(
    sameTurn.filter((s) => s.legalAction.type === "draw_card"),
  ).toHaveLength(1);
});

it("shelters the next agenda before building a bank and uses scored income to finish it", () => {
  const game = opening(6, 63);
  const next = game.filter(
    (s) =>
      s.input.playerView.timingPoint === "corp_action.main" &&
      s.input.playerView.own.agendaPoints === 2 &&
      s.legalAction.type !== "end_turn",
  );
  const install = next[0]!;
  const { input, legalAction } = install;
  const { own } = input.playerView;
  const agenda = own.gripOrHq.find((c) => c.type === "agenda")!;
  const bank = own.gripOrHq.find((c) => c.counterBankPreparationQuote)!;
  const target = legalAction.payload?.serverId;
  expect(own.credits).toBe(0);
  expect(
    input.legalActions.some(
      (a) =>
        a.type === "install_card" &&
        a.source === bank.instanceId &&
        a.payload?.serverId === target,
    ),
  ).toBe(true);
  expectRoute(install, score, "install_card");
  expect(legalAction.source).toBe(agenda.instanceId);
  expect(
    input.playerView.servers.find((s) => s.id === target)?.ice[0],
  ).toMatchObject({ rezzed: true });
  const income = next[1]!;
  expectRoute(income, "corp.economy", "activated_card_ability");
  expect(income.stateAfter.corp.credits).toBe(3);
  expect(income.stateAfter.corp.clicks).toBe(0);
  expect(next[2]!.input.playerView.own.credits).toBe(1);
  const developments = next.filter(
    (s) => s.legalAction.type === "advance_card",
  );
  expect(developments).toHaveLength(3);
  for (const advance of developments) {
    expectRoute(advance, score, "advance_card");
    expect(advance.legalAction.source).toBe(agenda.instanceId);
  }
  const done = next.at(-1)!;
  expectRoute(done, score, "score_agenda");
  expect(done.input.playerView.turnSerial).toBe(8);
  expect(done.stateAfter.corp.scoreArea).toContain(agenda.instanceId);
  expect(done.stateAfter.corp.scoreArea).toHaveLength(2);
  // Same legal cards and economic choices without the reviewed list.
  resetResidentPlanPortfolioMemory();
  const base: AiDecisionInputWithDeckCapabilities = input;
  const copy = buildAiDecisionInput(install.stateBefore, "corp", {
    difficulty: base.difficulty,
    ownDeckSnapshot: { ...base.ownDeckSnapshot!, sourceDeckId: "private-copy" },
  });
  expect(currentCorpPlaybook(copy)?.reuseFinancedFort).toBe(false);
  const decision = chooseAiAction(copy);
  expect(
    copy.legalActions.find((a) => a.actionId === decision.actionId),
  ).toMatchObject({
    type: "install_card",
    source: bank.instanceId,
    payload: { serverId: target },
  });
});

it("searches for a transfer target only once the deposits, last advance and rent are covered", () => {
  const game = opening(10, 116);
  const starts = game.filter(
    (s) =>
      s.input.playerView.timingPoint === "corp_action.main" &&
      s.input.playerView.own.agendaPoints === 2 &&
      s.input.playerView.own.clicks === 3,
  );
  // A paid root install would relieve overflow but consume the lease.
  const rent = starts.find((s) => s.input.playerView.own.credits === 2)!;
  const { own } = rent.input.playerView;
  expect(own.gripOrHq.length).toBeGreaterThan(own.maxHandSize);
  const relief = rent.input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.payload?.placement === "root" &&
      a.payload.serverId === "hq" &&
      a.costs.some((cost) => cost.credits === 1),
  );
  expect(relief).toBeDefined();
  expect(termBudget(rent.input, own.credits).covered).toBe(true);
  expect(termBudget(rent.input, own.credits - 1).covered).toBe(false);
  expectRoute(rent, hand, "draw_card");
  const prior = starts.find((s) => s.input.playerView.own.credits === 4)!;
  const ready = starts.find((s) => s.input.playerView.own.credits === 5)!;
  for (const step of [prior, ready]) {
    const { input } = step;
    const { own } = input.playerView;
    const source = own.gripOrHq.find((c) => c.counterBankPreparationQuote)!;
    expect(own.gripOrHq.some((c) => c.type === "agenda")).toBe(false);
    expect(
      input.legalActions.some(
        (a) =>
          a.type === "install_card" &&
          a.source === source.instanceId &&
          a.payload?.serverId === "new_remote",
      ),
    ).toBe(true);
    expect(input.legalActions.some((a) => a.type === "draw_card")).toBe(true);
    expect(termBudget(input, own.credits).due).toBe(2);
    const fort = input.playerView.servers.find((s) => s.id === "r1")!;
    expect(vacantFortStopCost(input, fort, 0)).toBeUndefined();
  }
  expectRoute(prior, "corp.economy", "gain_credit");
  expectRoute(ready, hand, "draw_card");
});

it("keeps development money instead of leasing a second ICE for an HQ without agendas", () => {
  const game = opening(21, 119);
  const step = game.find(
    (s) =>
      s.input.playerView.turnSerial === 6 &&
      s.input.playerView.timingPoint === "corp_action.main" &&
      s.input.playerView.own.clicks === 1,
  )!;
  const { input, legalAction } = step;
  const { own, servers } = input.playerView;
  const hq = servers.find((s) => s.id === "hq")!;
  const agenda = servers
    .find((s) => s.id === "r1")!
    .root.find((c) => c.type === "agenda")!;
  const contract = input.legalActions.find(
    (a) =>
      a.type === "play_operation" &&
      a.payload?.targetCardId === hq.ice[0]!.instanceId,
  )!;
  expect(own.gripOrHq.some((c) => c.type === "agenda")).toBe(false);
  const allocation = allocateCorpCentralDefenseFromAiFacts({ input });
  expect(allocation.status).toBe("known");
  if (allocation.status !== "known") throw new Error("Missing central quotes");
  expect(
    allocation.evidence.hq.recentSuccessfulAccessRunnerTurns,
  ).toBeGreaterThan(0);
  expect(allocation.evidence.hq.threat).toBe("none");
  expect(allocation.evidence.hq.expectedAgendaLoss.numerator).toBe(0);
  expect(termBudget(input, own.credits)).toMatchObject({
    due: 2,
    creditsAfter: 2,
  });
  expect(contract).toBeDefined();
  const quote = hq.ice[0]!.effectiveRezCostQuote;
  if (!quote?.complete) throw new Error("Missing HQ rez cost");
  expect(termBudget(input, own.credits, quote.finalCredits)).toMatchObject({
    due: 4,
    creditsAfter: 0,
  });
  expectRoute(step, score, "advance_card");
  expect(legalAction.source).toBe(agenda.instanceId);
  const scores = game.filter((s) => s.legalAction.type === "score_agenda");
  expect(scores.map((s) => s.input.playerView.turnSerial)).toEqual([2, 10, 16]);
  expect(scores[1]!.legalAction.source).toBe(agenda.instanceId);
  // A later consumer can still use two deposited counters and one advance.
  const closing = game.filter((s) => s.input.playerView.turnSerial === 16);
  const lastAdvance = closing.find(
    (s) => s.legalAction.type === "advance_card",
  )!;
  expect(lastAdvance.legalAction.source).toBe(scores[2]!.legalAction.source);
  expect(
    lastAdvance.input.playerView.servers
      .flatMap((s) => s.root)
      .find((c) => c.instanceId === lastAdvance.legalAction.source)
      ?.advancementCounters,
  ).toBe(2);
  expectRoute(scores[2]!, score, "score_agenda");
});

it("rebuilds a development reserve instead of repeating an empty search on the rent floor", () => {
  const game = opening(28, 78);
  const starts = game.filter(
    (s) =>
      s.input.playerView.timingPoint === "corp_action.main" &&
      s.input.playerView.own.clicks === 3 &&
      s.input.playerView.own.credits === 2,
  );
  const first = starts.find((s) => s.input.playerView.turnSerial === 8)!;
  const next = starts.find((s) => s.input.playerView.turnSerial === 10)!;
  expectRoute(first, hand, "draw_card");
  for (const step of [first, next]) {
    const { input } = step;
    expect(termBudget(input, input.playerView.own.credits)).toMatchObject({
      due: 2,
      creditsAfter: 0,
      covered: true,
    });
    expect(input.playerView.own.gripOrHq.some((c) => c.type === "agenda")).toBe(
      false,
    );
    expect(input.legalActions.some((a) => a.type === "draw_card")).toBe(true);
  }
  expectRoute(next, "corp.economy", "gain_credit");
});
