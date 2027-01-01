import { expect, it, afterEach } from "vitest";
import {
  createGameAfterSetup,
  createCorpTurnForecast,
  replayEvents,
  applyAction,
  getLegalActions,
  validateGameState,
  hashState,
} from "@netgrid/engine";
import { buildEngineDeck } from "@netgrid/decks";
import { moveCorpCardCopyToHq } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { placementDeadline } from "../corp/score/score-placement-deadline";
import { prepareCorpScoreHandRetention } from "../corp/score/score-hand-retention";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { createMaestroQuote } from "../runtime/maestro-forecast";
import { scoreFundingWindow } from "../corp/score/score-funding-windows";
import { openTerminalTax } from "../corp/defense/score-open-tax";
import { prepareDiscardAgendaExposure } from "../corp/defense/discard-agenda-exposure";
import {
  diagnose,
  standardSnapshot,
  runner,
} from "./meister-money-clicks.test-support";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  protectedScoreShuffle,
  scoreShuffleAlternatives,
} from "../corp/defense/score-shuffle-protection";
afterEach(resetResidentPlanPortfolioMemory);
function start(id: string, credits: number, hand: number[]) {
  const deck = standardSnapshot(id, 523, undefined, "1.0.0");
  const initial = createGameAfterSetup({
    matchId: "meister-D-stage-" + id,
    seed: "shared-window",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(deck),
    runnerDeck: buildEngineDeck(runner),
  });
  const draw = getLegalActions(initial, "corp").find(
    (a) => a.type === "mandatory_draw",
  )!;
  const drawn = applyAction(initial, {
    matchId: initial.matchId,
    side: "corp",
    actionId: draw.actionId,
    clientKnownStateVersion: initial.stateVersion,
  });
  if (!drawn.ok) throw Error(JSON.stringify(drawn.error));
  const state = drawn.state;
  const board = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(credits);
  for (const card of hand) moveCorpCardCopyToHq(state, card);
  expect(state.corp.hq).toHaveLength(hand.length);
  const input = () => {
    expect(validateGameState(state).errors).toEqual([]);
    return buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      profileId: "corp-maestro-v0.1-hard",
      ownDeckSnapshot: deck,
      actionNumber: state.stateVersion,
      decisionId: state.matchId + ":" + state.stateVersion,
    });
  };
  return { state, board, deck, input };
}

it("prices only the post-score HQ subset, including declining, without changing R&D", () => {
  const { state, input } = start(
    "standard_corp_trq24_p5l_1",
    6,
    [406, 418, 431, 524],
  );
  const hash = hashState(state);
  const a = input(),
    agenda = a.playerView.own.gripOrHq.find((c) => c.definitionId === 406)!;
  const choices = scoreShuffleAlternatives(a, agenda.instanceId, 2, 0);
  expect(
    choices.map((c) => c.creditsAfterPayout).sort((a, b) => a - b),
  ).toEqual([0, 4, 6, 10]);
  expect(
    choices.every(
      (c) =>
        c.creditsBeforePayout === 0 && !c.cardIds.includes(agenda.instanceId),
    ),
  ).toBe(true);
  expect(choices.find((c) => c.cardIds.length === 2)?.hq.maximumPoints).toBe(0);
  expect(choices.find((c) => !c.cardIds.length)?.hq.maximumPoints).toBe(3);
  expect(scoreShuffleAlternatives(a, agenda.instanceId, 2, -1)).toEqual([]);
  expect(protectedScoreShuffle(choices)).toBeUndefined();
  expect(hashState(state)).toBe(hash);
});

function contestedCloseout() {
  const { state, board, input, deck } = start(
    "standard_corp_trq24_p5l_1",
    6,
    [406, 418, 431, 572, 91, 481],
  );
  for (const def of [418, 431]) {
    const id = state.corp.rd.find(
      (i) => state.cardInstances[i]!.definitionId === def,
    )!;
    removeFromAllZones(state, id);
    state.runner.scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      controller: "runner",
      zone: { side: "runner", zone: "scoreArea" },
      faceup: true,
      rezzed: true,
    });
  }
  board
    .withCorpRemoteRoot("r1", 524)
    .withCorpIceOnServer("hq", 475)
    .withRunnerCredits(23)
    .withRunnerProgramInstalled(141);
  return { state, board, input, deck };
}

it("only concedes a surcharge when the same budget covers two runs", () => {
  const { board, input } = contestedCloseout();
  board.withCorpCredits(10);
  const inspect = (credits: number) => {
    board.withRunnerCredits(credits);
    const current = input();
    const card = current.playerView.own.gripOrHq.find(
      (c) => c.definitionId === 418,
    )!;
    return openTerminalTax(current, card.instanceId, 0);
  };
  // Two public credit clicks must suffice for both four-credit runs.
  expect(inspect(5)).toBeUndefined();
  expect(inspect(6)).toMatchObject({ perRun: 4, runnerCredits: 8, claims: 1 });
});

it("keeps the funded score through both choices without spending its payout early", () => {
  const { state, input, deck } = contestedCloseout();
  const own = input().playerView.own;
  const target = own.gripOrHq.find((c) => c.definitionId === 406)!.instanceId;
  const others = own.gripOrHq
    .filter((c) => c.type === "agenda" && c.instanceId !== target)
    .map((c) => c.instanceId);
  expect(others).toHaveLength(2);
  const short = structuredClone(state);
  short.corp.credits--;
  const early = diagnose(short, "Maestro", deck).summary;
  expect(
    early.probe.final?.some((p) => p.agenda === target && p.sameTurn),
  ).toBe(false);

  let at = state;
  function choose(expected: string, balance: number) {
    const { summary, state: next } = diagnose(at, "Maestro", deck, true, true);
    const action = summary.legal.find((a) => a.id === summary.choice);
    expect(action?.type).toBe(expected);
    expect(next.corp.credits).toBe(balance);
    at = next;
    return action?.source;
  }
  function resolve() {
    const pending = buildAiDecisionInput(at, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: deck,
      profileId: "corp-maestro-v0.1-hard",
      actionNumber: at.stateVersion,
      decisionId: at.matchId + ":" + at.stateVersion,
    });
    const answer = chooseAiAction(pending, {
      persistTacticalPlanMemory: false,
    });
    if (!answer.actionId || !answer.selectedChoices)
      throw Error("missing live score choice");
    const result = applyAction(at, {
      matchId: at.matchId,
      side: "corp",
      clientKnownStateVersion: at.stateVersion,
      actionId: answer.actionId,
      selectedChoices: answer.selectedChoices,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    at = result.state;
  }
  try {
    expect(choose("install_card", 6)).toBe(target);
    const source = choose("rez_card", 4);
    expect(choose("activated_card_ability", 1)).toBe(source);
    resolve();
    expect(choose("advance_card", 0)).toBe(target);
    expect(choose("score_agenda", 0)).toBe(target);
    expect(at.corp.scoreArea).toContain(target);
    resolve();
    expect(at.corp.credits).toBe(10);
    expect(at.corp.rd).toEqual(expect.arrayContaining(others));
    expect(at.corp.hq).toHaveLength(3);
    const replay = replayEvents(
      state,
      at.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(at));
  } finally {
    releaseAiMatchRuntime(state.matchId);
  }
});

it("counts each affordable placement once and separates the draw deadline from survival", () => {
  const { input } = start("standard_corp_trq12_a4_1", 36, [68, 512, 512, 512]);
  const i = input(),
    hand = i.playerView.own.gripOrHq,
    target = hand.find((c) => c.type === "agenda")!;
  const tools = hand.filter((c) => c.type === "operation");
  const quote = (cash: number, count: number, now = 3) =>
    placementDeadline(
      i,
      target,
      [target, ...tools.slice(0, count)],
      12,
      1,
      cash,
      now,
    );
  expect(quote(36, 3)).toMatchObject({
    operations: 3,
    clicks: 4,
    credits: 36,
    turns: 1,
  });
  expect(quote(32, 3)).toMatchObject({
    operations: 2,
    clicks: 7,
    credits: 28,
    turns: 2,
  });
  expect(quote(32, 1)).toMatchObject({
    operations: 1,
    clicks: 10,
    credits: 20,
    turns: 3,
  });
  expect(quote(11, 3)).toBeUndefined();
  const keep = prepareCorpScoreHandRetention(i);
  const values = [0, 1, 2, 3].map((n) => keep([target, ...tools.slice(0, n)]));
  expect(values[0]).toBe(0);
  for (let n = 1; n < 4; n++) expect(values[n]).toBeGreaterThan(values[n - 1]!);
  expect(keep(tools)).toBe(0);
  for (const draws of [2, 3, 4]) {
    const withDraws = {
      ...i,
      playerView: {
        ...i.playerView,
        own: { ...i.playerView.own, stackOrRdCount: draws },
      },
    };
    expect(
      placementDeadline(withDraws, target, [target, tools[0]!], 12, 1, 32, 1),
    ).toMatchObject({ slack: (draws - 3) * 3, lastStart: draws === 3 });
  }
});

it.each([1, 2])(
  "resolves only the unique placement in the private forecast with %i targets",
  (n) => {
    const { state, board, input } = start(
      "standard_corp_trq25_p4l_1",
      12,
      [512],
    );
    board.withCorpRemoteRoot("r1", 400, 0);
    if (n === 2) board.withCorpRemoteRoot("r2", 416, 0);
    state.corp.clicks = 1;
    const before = hashState(state);
    const a = input().legalActions.find((a) => a.type === "play_operation")!;
    const quoted = createCorpTurnForecast(state, true).start(a.actionId);
    expect(hashState(state)).toBe(before);
    if (n === 2) {
      expect(quoted).toMatchObject({
        known: false,
        reason: "pending_resolution",
      });
      return;
    }
    if (!quoted.known) throw Error(quoted.reason);
    expect(quoted.view.own.credits).toBe(0);
    expect(quoted.view.stateVersion).toBe(state.stateVersion + 2);
    expect(
      quoted.view.servers.find((s) => s.id === "r1")!.root[0]!
        .advancementCounters,
    ).toBe(4);
    const played = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: a.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!played.ok) throw Error(JSON.stringify(played.error));
    const choice = played.state.pendingChoice!;
    expect(choice.options).toHaveLength(1);
    const result = applyAction(played.state, {
      matchId: state.matchId,
      side: "corp",
      actionId: getLegalActions(played.state, "corp").find(
        (a) => a.type === "resolve_choice",
      )!.actionId,
      clientKnownStateVersion: played.state.stateVersion,
      selectedChoices: {
        choiceId: choice.choiceId,
        selectedOptionIds: [choice.options[0]!.id],
      },
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(result.state.stateVersion).toBe(quoted.view.stateVersion);
    expect(validateGameState(result.state).errors).toEqual([]);
  },
);

it("prices surviving operations once on an installed target after reserving defense", () => {
  const operation = { amount: 4, cost: 12 };
  const route = (copies: number, credits: number) =>
    scoreFundingWindow({
      operations: Array.from({ length: copies }, () => operation),
      advance: 12,
      placement: "installed",
      balance: credits - 12,
      clicks: [3, 3],
      draws: 2,
      gainDebt: 0,
    });
  expect(route(3, 36)).toMatchObject({
    kind: "next",
    effort: 3,
    acceleration: { credits: 36 },
  });
  expect(route(3, 32)).toMatchObject({
    kind: "second",
    effort: 6,
    acceleration: { credits: 28 },
  });
  expect(route(1, 36).kind).toBe("none");
  expect(route(2, 27).kind).toBe("none");
});

it("rebinds the second ICE and the actual agenda to the same newly built fort", () => {
  const { state, board, deck, input } = start(
    "standard_corp_trq12_a4_1",
    12,
    [512, 68, 68, 515, 480, 450],
  );
  // Secure both centrals so that Defense accepts Score's exact recipient.
  // The visible wall breaker makes the second layer relevant.
  board
    .withRunnerCredits(4)
    .withRezzedCorpIceOnServer("hq", 478)
    .withRezzedCorpIceOnServer("rd", 473)
    .withCorpIceOnServer("rd", 444)
    .withRunnerProgramInstalled(141);
  const c = input().playerView.own.gripOrHq;
  const wall = c.find((a) => a.definitionId === 450)!.instanceId;
  const shock = c.find((a) => a.definitionId === 480)!.instanceId;
  const agendas = c
    .filter((a) => a.definitionId === 68)
    .map((a) => a.instanceId);
  expect(agendas).toHaveLength(2);
  const paths = (clicks: number) => {
    state.corp.clicks = clicks;
    const { summary } = diagnose(state, "Maestro", deck);
    const action = summary.legal.find(
      (a) => a.source === wall && a.target === "new_remote",
    )!;
    const slots = summary.probe.search?.strategicChoice?.actionReviews?.find(
      (r) => r.action === action.id,
    )?.slots;
    return summary
      .observation!.previews.filter(
        (p) =>
          slots?.includes(p.option) &&
          p.stop === "turn_complete" &&
          p.path.length === 3 &&
          p.path.every((a) => a === "install_card"),
      )
      .map((p) => p.followUps.map((f) => [f.source, f.server]));
  };
  const completed = paths(3);
  expect(completed).toHaveLength(2);
  const agenda = completed[0]!.find(([id]) => id !== shock)![0]!;
  expect(agendas).toContain(agenda);
  expect(completed).toEqual(
    expect.arrayContaining([
      [
        [shock, "r1"],
        [agenda, "r1"],
      ],
      [
        [agenda, "r1"],
        [shock, "r1"],
      ],
    ]),
  );
  expect(paths(2)).toEqual([]);
});

it.each([1, 2])(
  "carries the exact %i-card cleanup into the private Runner window and agrees with live selection",
  (count) => {
    const hand = [68, 68, 68, 512, 512, 515, 480].slice(0, 5 + count);
    const { state, input, deck, board } = start(
      "standard_corp_trq12_a4_1",
      30,
      hand,
    );
    board.withRunnerCredits(10);
    state.corp.clicks = 1;
    const i = input();
    const head = i.legalActions.find((a) => a.type === "gain_credit")!.actionId;
    const before = hashState(state);
    const q = createMaestroQuote(state, i, deck)({ kind: "start", head });
    if (q.kind !== "step" || !q.value.known || !q.value.runnerWindow?.complete)
      throw Error("missing discard");
    const w = q.value.runnerWindow;
    expect(w).toMatchObject({
      additionalActions: 2,
      plannedDiscardCount: count,
    });
    expect(hashState(state)).toBe(before);
    const step = (
      s: typeof state,
      actionId: string,
      selectedChoices?: Record<string, unknown>,
    ) => {
      const result = applyAction(s, {
        matchId: s.matchId,
        side: "corp",
        clientKnownStateVersion: s.stateVersion,
        actionId,
        ...(selectedChoices ? { selectedChoices } : {}),
      });
      if (!result.ok) throw Error(JSON.stringify(result.error));
      return result.state;
    };
    const earned = step(state, head);
    const pending = step(
      earned,
      getLegalActions(earned, "corp").find((a) => a.type === "end_turn")!
        .actionId,
    );
    const current = buildAiDecisionInput(pending, "corp", {
      difficulty: "hard",
      profileId: "corp-maestro-v0.1-hard",
      ownDeckSnapshot: deck,
      decisionId: "actual:" + pending.stateVersion,
      actionNumber: pending.stateVersion,
    });
    const risk = prepareDiscardAgendaExposure(current, count, 9, 0);
    expect(risk?.(3)).toMatchObject({
      archivesThenHq: 4.2,
      hqThenArchives: 4.2,
    });
    const single = structuredClone(current);
    single.playerView.runnerNextTurnBasicClicks = 1;
    single.playerView.runnerNextTurnCreditClicks = 0;
    expect(prepareDiscardAgendaExposure(single, count, 9, 0)?.(3)).toEqual({
      hq: 1.2,
      archives: 3,
    });
    const choice = chooseAiAction(current, {
      persistTacticalPlanMemory: false,
    });
    const end = step(pending, choice.actionId!, choice.selectedChoices);
    expect(w.projectedView.own.gripOrHq.map((c) => c.instanceId)).toEqual(
      end.corp.hq,
    );
    expect(w.projectedView.own.heapOrArchives.map((c) => c.instanceId)).toEqual(
      end.corp.archives,
    );
    expect(w.projectedView.own.credits).toBe(end.corp.credits);
    const replay = replayEvents(
      state,
      end.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
  },
);
