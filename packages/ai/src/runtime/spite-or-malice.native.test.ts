import { beforeEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { resetStrategicIntentMemory } from "../strategic-intent-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  apply,
  assertReplay,
  chooseSpiteSource,
  spite,
  spiteCorpDeck,
  spiteFixture,
  spitePlay,
  spiteReach,
  spiteRunnerDeck,
} from "../../../../tests/chrysalid-matrix/spite-or-malice/fixture";
import {
  COUNTER_SABOTAGE_CHOICES as CHOICE,
  type GameState,
} from "@netgrid/shared";

beforeEach(() => {
  resetResidentPlanPortfolioMemory();
  resetStrategicIntentMemory();
});
function decision(state: GameState, side = state.activeSide) {
  const d = side === "corp" ? spiteCorpDeck : spiteRunnerDeck;
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: d.id,
      side,
      cards: d.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const ai = chooseAiAction(input);
  const action = input.legalActions.find((a) => a.actionId === ai.actionId);
  expect(action).toBeDefined();
  expect(ai.fallbackUsed).toBe(false);
  return {
    input,
    action: action!,
    ai,
    after: apply(state, action!, ai.selectedChoices),
  };
}

it("runs for a visible high-value marker payoff and uses the exact current options to pay and actually remove counters", () => {
  const f = spiteFixture({
    ice: true,
    advancement: 0,
    credits: 12,
    seed: "spite-native-ice",
  });
  const play = decision(f.state);
  expect(play.action.type).toBe("play_event");
  expect(play.action.source).toBe(f.source);
  expect(play.action.payload?.serverId).toBe("r1");
  let s = spiteReach(play.after);
  expect(s.pendingChoice?.source).toBe(CHOICE.source);
  let picked = decision(s);
  expect(picked.ai.selectedChoices?.selectedOptionIds).toEqual([expect.stringMatching(/^ice:/)]);
  s = picked.after;
  for (let i = 0; i < 10 && s.pendingChoice; i++) {
    picked = decision(s);
    s = picked.after;
  }
  expect(s.run).toBeUndefined();
  expect(s.cardInstances[f.iceTarget!]!.counters).toEqual({ bug: 1 });
  expect(s.runner.credits).toBe(7);
  assertReplay(f.state, s);
  const hint = AI_HINTS_BY_CARD.get(spite)!;
  expect(hint.functionSignals).toEqual(
    expect.arrayContaining([
      "ice.counter_denial",
      "advance.counter_disruption",
    ]),
  );
  expect(hint.effects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        kind: "access_replacement",
        target: "successful_run_counter_sabotage",
      }),
    ]),
  );
});

it("does not give up ordinary access merely to remove the Runner's own Bug markers, and declines an existing optional selection", () => {
  const f = spiteFixture({
    ice: true,
    bugOnly: true,
    advancement: 0,
    credits: 12,
    seed: "spite-native-no-payoff",
  });
  const ordinary = decision(f.state);
  expect(
    ordinary.input.legalActions.some(
      (a) => a.type === "play_event" && a.source === f.source,
    ),
  ).toBe(true);
  expect(ordinary.action.source).not.toBe(f.source);
  const window = spiteReach(spitePlay(f));
  const declined = decision(window);
  expect(declined.ai.selectedChoices?.selectedOptionIds).toEqual(["pass"]);
  expect(declined.after.cardInstances[f.iceTarget!]!.counters?.bug).toBe(2);
  expect(declined.after.runner.credits).toBe(12);
});

it("Corp prioritizes its own advanceable agenda without leaking its private targets to the Runner", () => {
  const f = spiteFixture({
    alternate: true,
    credits: 0,
    seed: "spite-native-corp",
  });
  const opened = spiteReach(spitePlay(f));
  const c = chooseSpiteSource(opened, "move_advancement", 1);
  const runner = buildAiDecisionInput(c, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: spiteRunnerDeck.id,
      side: "runner",
      cards: spiteRunnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  expect(runner.playerView.pendingChoice).toBeUndefined();
  expect(JSON.stringify(runner)).not.toContain(f.dest);
  expect(JSON.stringify(runner)).not.toContain(f.fork);
  const d = decision(c);
  expect(d.ai.selectedChoices?.selectedOptionIds).toEqual([
    `destination:${f.dest}`,
  ]);
  expect(d.after.cardInstances[f.dest!]!.advancementCounters).toBe(4);
  expect(d.after.cardInstances[f.root]!.advancementCounters).toBe(1);
  assertReplay(f.state, d.after);
});
