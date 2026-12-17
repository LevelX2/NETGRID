import { expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import { getLegalActions } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  access,
  apply,
  bank,
  freeTrash,
  position,
  spend,
  BANK,
  REDRAW,
  RUSTY,
  SPEND,
} from "../../../../../tests/chrysalid-matrix/rusty/fixture";

function decide(state: GameState, id: string) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: id,
    ownDeckSnapshot: {
      deckSnapshotId: "rusty-native",
      side: "runner",
      cards: [{ cardId: RUSTY, quantity: 1 }],
    },
  });
  const selected = chooseAiAction(input);
  expect(selected.fallbackUsed).toBe(false);
  const action = getLegalActions(state, "runner").find(
    (a) => a.actionId === selected.actionId,
  )!;
  expect(action).toBeDefined();
  return {
    input,
    action,
    next: () => apply(state, action, selected.selectedChoices),
  };
}

it("natively buys and spends the restricted action only with real profitable routes and a safe remaining Grip limit", () => {
  const f = position({ seed: "native-positive" });
  f.state.runner.clicks = 1;
  const buy = decide(f.state, "rusty-buy");
  expect(buy.action.payload?.runnerAbility).toBe(BANK);
  const banked = buy.next();
  expect(banked.runner.permanentHandSizeLoss).toBe(2);
  const run = decide(banked, "rusty-use-grant");
  expect(run.action.payload?.runnerAbility).toBe(SPEND);
  expect(run.next().runner.clicks).toBe(f.state.runner.clicks);
});

it("natively rejects the permanent price while Infinity Jest blocks the trash reward", () => {
  const f = position({ infinityJest: true, seed: "native-prohibition" });
  const negative = decide(f.state, "rusty-negative");
  expect(
    negative.input.legalActions.some((a) => a.payload?.runnerAbility === BANK),
  ).toBe(true);
  expect(negative.action.payload?.runnerAbility).not.toBe(BANK);
  expect(negative.next().runner.permanentHandSizeLoss).toBeUndefined();
});

it("natively rebuilds a one-card Grip using the paid shuffle, without knowing the Stack order", () => {
  const f = position({ seed: "native-redraw" });
  const returned = f.state.runner.grip.splice(1);
  f.state.runner.stack.push(...returned);
  for (const id of returned)
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  const draw = decide(f.state, "rusty-redraw");
  expect(draw.input.playerView.own.gripOrHq).toHaveLength(1);
  for (const id of returned)
    expect(JSON.stringify(draw.input)).not.toContain(id);
  expect(draw.action.payload?.runnerAbility).toBe(REDRAW);
  const s = draw.next();
  expect(s.runner.grip).toHaveLength(2);
  expect(s.runner.credits).toBe(f.state.runner.credits - 2);
});

it("natively uses the actual zero-credit quote against a dangerous currently accessed Operation, not hidden future cards", () => {
  const f = position({ seed: "native-trash" });
  f.state.runner.tags = 1;
  f.state.corp.credits = 6;
  const accessed = access(spend(bank(f.state)), f.first);
  expect(freeTrash(accessed)).toBeDefined();
  const d = decide(accessed, "rusty-trash-current");
  expect(d.input.playerView.run?.accessedCard?.definitionId).toBe(514);
  expect(JSON.stringify(d.input)).not.toContain(f.second);
  expect(d.action.actionId).toBe(freeTrash(accessed)?.actionId);
  expect(d.next().corp.archives).toContain(f.first);
});
