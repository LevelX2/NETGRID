import { buildEngineDeck } from "@netgrid/decks";
import {
  createCorpTurnForecast,
  createGameAfterSetup,
  getPlayerView,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import { expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { applyScoreCheckpointDecision } from "../corp/score/score-checkpoint.native.test-support";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import { deck } from "./corp-strategy-choice.test-support";
import { simulationEngineRuntimeOptions } from "./engine-selection";
import { positionBoard } from "../plans/corp-position-value";
import { forecastScoreWindows } from "./corp-score-windows";
import { diagnose } from "./meister-money-clicks.test-support";
import { assertAiInputIsSideSafe } from "./side-safe-input";

const runner = deck("standard_runner_rd_express");
const speed = deck("standard_corp_original_speed_v10");
const advance = deck("standard_corp_universal_fast_advance");

function position(
  snapshot: typeof speed,
  clicks: number,
  cash: number,
  markers: number,
  ready = false,
) {
  const opening = createGameAfterSetup({
    matchId: "meister-counter-" + snapshot.deckSnapshotId,
    seed: "meister-counter-funding",
    rulesFormatId: "unlimited",
    corpDeck: buildEngineDeck(snapshot),
    runnerDeck: buildEngineDeck(runner),
  });
  const state = play(opening, read(opening, "corp", "mandatory_draw"));
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", 408, ready ? 3 : 1)
    .withCorpRemoteRoot("r2", 559, markers, { faceup: true, rezzed: true })
    .withCorpCredits(cash);
  state.corp.clicks = clicks;
  expect(validateGameState(state).errors).toEqual([]);
  return { state, snapshot };
}

it.each([
  { cash: 12, win: false, afterScore: 12, kind: "second", funding: 2 },
  { cash: 13, win: false, afterScore: 12, kind: "next", funding: 1 },
  { cash: 12, win: true, afterScore: 0, kind: "next", funding: 0 },
])(
  "accounts for the threshold before a conditional payout in the common score outlook %j",
  ({ cash, win, afterScore, kind, funding }) => {
    const { state, snapshot } = position(advance, 1, cash, 0);
    if (win) state.agendaPointsToWin = 3;
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      profileId: "corp-maestro-v0.1-hard",
      ownDeckSnapshot: snapshot,
    });
    const window = createCorpTurnForecast(state, true).wait();
    const board = positionBoard(
      input,
      input.playerView,
      window,
      false,
      true,
      undefined,
      true,
      undefined,
      true,
    );
    const plan = forecastScoreWindows(input, window, 0)?.[0];
    expect(plan).toMatchObject({
      kind,
      advance: 2,
      floor: afterScore,
      funding,
      points: 3,
    });
    expect(board.horizon?.scoring).toMatchObject({
      free: cash,
      jointRez: 0,
      installed: [
        { kind, advance: 2, afterScore, funding, wins: win, points: 3 },
      ],
    });
    expect(board.nextTurn).toBe(Number(kind === "next"));
    expect(board.secondTurn).toBe(Number(kind === "second"));
  },
);

// Play through the actual choice between the transfer and funding. Keep
// plan memory, but obtain each new payout and the score from fresh offers.
function score(
  { state: root, snapshot }: ReturnType<typeof position>,
  bot: "Oldboy" | "Maestro",
  reverse = false,
) {
  const agenda = root.corp.servers.find((s) => s.id === "r1")!.root[0]!;
  const bank = root.corp.servers.find((s) => s.id === "r2")!.root[0]!;
  let state = root;
  const uses: number[] = [];
  const before = hashState(root);
  releaseAiMatchRuntime(root.matchId);
  try {
    for (let n = 0; n < 8 && !state.corp.scoreArea.includes(agenda); n++) {
      if (state.pendingChoice) {
        const input = buildAiDecisionInput(state, "corp", {
          difficulty: "hard",
          profileId:
            bot === "Maestro" ? "corp-maestro-v0.1-hard" : "corp-ai-v0.9-hard",
          ownDeckSnapshot: snapshot,
          actionNumber: state.stateVersion,
          decisionId: state.matchId + ":" + state.stateVersion + ":corp",
        });
        expect(assertAiInputIsSideSafe(input)).toBe(true);
        const decision = chooseAiAction(
          input,
          simulationEngineRuntimeOptions(state, "corp"),
        );
        expect(decision.selectedChoices?.choiceId).toBe(
          state.pendingChoice.choiceId,
        );
        const after = applyScoreCheckpointDecision(state, decision);
        expect(after.cardInstances[agenda]!.advancementCounters).toBe(3);
        expect(after.cardInstances[bank]!.advancementCounters).toBe(
          state.cardInstances[bank]!.advancementCounters - 2,
        );
        state = after;
        continue;
      }
      const step = diagnose(state, bot, snapshot, true, true, reverse);
      const a = step.input.legalActions.find(
        (a) => a.actionId === step.decision.actionId,
      )!;
      expect(step.summary.owner).toBe(
        a.type === "gain_credit" ? "corp.economy" : "corp.score_agenda",
      );
      if (a.payload?.cardImplementationAdvancementCounterCost) {
        expect(a.source).toBe(bank);
        expect(a.costs).toEqual([]);
        expect(a.payload.cardImplementationAdvancementCashOutMaxUses).toBe(
          state.cardInstances[bank]!.advancementCounters,
        );
        expect(
          step.input.legalActions.some(
            (x) => x.type === "score_agenda" && x.source === agenda,
          ),
        ).toBe(true);
        uses.push(state.cardInstances[bank]!.advancementCounters);
        expect(step.state.corp.clicks).toBe(state.corp.clicks);
        const debt = state.actionEconomy?.corpCreditForfeitDebt?.remaining ?? 0;
        expect(step.state.corp.credits).toBe(
          state.corp.credits + (debt ? 0 : 1),
        );
        expect(
          step.state.actionEconomy?.corpCreditForfeitDebt?.remaining ?? 0,
        ).toBe(Math.max(0, debt - 1));
        expect(step.state.cardInstances[bank]!.advancementCounters).toBe(
          state.cardInstances[bank]!.advancementCounters - 1,
        );
      }
      state = step.state;
    }
    expect(hashState(root)).toBe(before);
    expect(state.corp.scoreArea).toContain(agenda);
    expect(state.turnSerial).toBe(root.turnSerial);
    expect(getPlayerView(state, "corp").own.agendaPoints).toBe(3);
    verifyReplay(root, state);
    return {
      credits: state.corp.credits,
      remaining: state.cardInstances[bank]!.advancementCounters,
      uses,
      winner: state.winner,
      hash: hashState(state),
    };
  } finally {
    releaseAiMatchRuntime(root.matchId);
  }
}

it.each(["Maestro", "Oldboy"] as const)(
  "retains two real cash-outs after moving the other two markers on the last click (%s)",
  (bot) => {
    const root = position(speed, 1, 10, 4);
    const win = score(root, bot);
    expect(win).toMatchObject({ credits: 24, remaining: 0, uses: [2, 1] });
    expect(score(root, bot, true)).toEqual(win);
    expect(score(position(speed, 1, 11, 3), bot)).toMatchObject({
      credits: 24,
      remaining: 0,
      uses: [1],
    });
    expect(score(position(speed, 1, 10, 3), bot)).toMatchObject({
      credits: 0,
      remaining: 1,
      uses: [],
    });
    expect(score(position(speed, 1, 11, 2), bot)).toMatchObject({
      credits: 0,
      remaining: 0,
      uses: [],
    });
  },
);

it("recomputes the free score in a second family and spends only what reaches the threshold", () => {
  expect(score(position(advance, 0, 9, 3, true), "Maestro")).toMatchObject({
    credits: 24,
    remaining: 0,
    uses: [3, 2, 1],
  });
  expect(score(position(advance, 0, 11, 2, true), "Maestro")).toMatchObject({
    credits: 24,
    remaining: 1,
    uses: [2],
  });
  expect(score(position(advance, 2, 9, 4), "Maestro")).toMatchObject({
    credits: 24,
    remaining: 0,
    uses: [2, 1],
  });
  const terminal = position(advance, 0, 10, 2, true);
  terminal.state.agendaPointsToWin = 3;
  expect(score(terminal, "Maestro")).toMatchObject({
    winner: "corp",
    remaining: 2,
    uses: [],
  });
});

it("spends a forfeited payout only when the remaining source still funds the score", () => {
  const withDebt = (markers: number) => {
    const root = position(advance, 0, 10, markers, true);
    root.state.actionEconomy = {
      ...root.state.actionEconomy,
      corpCreditForfeitDebt: { remaining: 1 },
    };
    return score(root, "Maestro");
  };
  expect(withDebt(2)).toMatchObject({ credits: 0, remaining: 2, uses: [] });
  expect(withDebt(3)).toMatchObject({
    credits: 24,
    remaining: 0,
    uses: [3, 2, 1],
  });
});
