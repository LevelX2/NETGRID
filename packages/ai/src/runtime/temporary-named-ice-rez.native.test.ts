import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { resetStrategicIntentMemory } from "../strategic-intent-memory";
import { beforeEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import type { GameState, Side } from "@netgrid/shared";
import { finishRun } from "../../../../tests/chrysalid-matrix/lobe-yank/fixture";
import {
  apply,
  assertReplay,
  offer,
  offers,
  vibrations,
  corpVibrationsDeck,
  runnerVibrationsDeck,
} from "../../../../tests/chrysalid-matrix/sympathetic-vibrations/fixture";

beforeEach(() => {
  resetResidentPlanPortfolioMemory();
  resetStrategicIntentMemory();
});

function decide(state: GameState, side: Side) {
  const deck = side === "corp" ? corpVibrationsDeck : runnerVibrationsDeck;
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side,
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
    decisionId: `cm-r033:${side}:${state.stateVersion}`,
  });
  const result = chooseAiAction(input);
  const action = input.legalActions.find(
    ({ actionId }) => actionId === result.actionId,
  );
  expect(action).toBeDefined();
  expect(result.fallbackUsed).toBe(false);
  return { action: action!, result };
}

it("chooses the affordable, witnessed title-wide route to the known match-point remote and executes a following run", () => {
  const f = vibrations({ credits: 7, remote: true });
  const initial = decide(f.state, "runner");
  // Basic actions, other ICE targets, and safe central routes are all offered.
  expect(initial.action.source).toBe(f.source);
  expect(initial.action.payload?.namedIceDerezMatchingCount).toBe(2);
  let s = apply(f.state, initial.action, initial.result.selectedChoices);
  expect(s.cardInstances[f.rd]?.rezzed).toBe(false);
  expect(s.cardInstances[f.archives]?.rezzed).toBe(false);
  const next = decide(s, "runner");
  expect(["start_run", "play_event"]).toContain(next.action.type);
  expect(next.action.payload?.serverId).toBe("r1");
  const running = apply(s, next.action, next.result.selectedChoices);
  expect(running.run?.attackedServerId).toBe("r1");
  s = finishRun(running);
  expect(s.runner.scoreArea).toContain(f.agenda);
  assertReplay(f.state, s);
});

it("does not play the still-affordable event when it cannot fund a following run this turn", () => {
  const f = vibrations({ credits: 7, remote: true });
  f.state.runner.clicks = 1;
  expect(offers(f.state, f.source).length).toBeGreaterThan(0);
  const next = decide(f.state, "runner");
  expect(next.action.source).not.toBe(f.source);
});

it("uses the current Corp defense plan to restore both eligible ICE independently at zero credits", () => {
  const f = vibrations();
  const a = offers(f.state, f.source).find(
    (offer) => offer.payload?.targetCardId === f.rd,
  )!;
  let s = apply(f.state, a);
  s = apply(
    s,
    offer(s, "runner", (a) => a.type === "end_turn"),
  );
  const credits = s.corp.credits;
  for (const id of [f.rd, f.archives]) {
    const next = decide(s, "corp");
    expect(next.action.type).toBe("resolve_choice");
    s = apply(s, next.action, next.result.selectedChoices);
    expect(s.cardInstances[id]?.rezzed).toBe(true);
    expect(s.corp.credits).toBe(credits);
  }
  expect(s.pendingChoice).toBeUndefined();
  assertReplay(f.state, s);
});
