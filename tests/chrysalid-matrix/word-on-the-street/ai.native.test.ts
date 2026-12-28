import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  apply,
  assertReplay,
  install,
  offer,
  runnerDeck,
  wordRunner,
} from "./fixture";

it("Runner's native AI compares the tagged resource offer with clearing the tag, and both outcomes are executed", () => {
  const f = wordRunner(true, 1, 4);
  for (const id of f.s.runner.grip.slice()) {
    if (id === f.resource) continue;
    f.s.runner.grip.splice(f.s.runner.grip.indexOf(id), 1);
    f.s.runner.stack.push(id);
    f.s.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const input = buildAiDecisionInput(f.s, "runner", {
    difficulty: "hard",
    decisionId: "cm-c013-pay-vs-clear-tag",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const a = input.legalActions.find(
    (a) => a.type === "install_card" && a.source === f.resource,
  );
  expect(a?.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(4);
  const ai = chooseAiAction(input);
  const chosen = input.legalActions.find((a) => a.actionId === ai.actionId);
  expect(ai.fallbackUsed).toBe(false);
  expect(chosen?.type).toBe("remove_tag");
  const clear = apply(
    f.s,
    offer(f.s, "runner", (a) => a.actionId === ai.actionId),
    ai.selectedChoices,
  );
  expect(clear.runner.tags).toBe(0);
  expect(
    install(clear, f.resource).costs.reduce(
      (sum, cost) => sum + (cost.credits ?? 0),
      0,
    ),
  ).toBe(2);
  const installed = apply(clear, install(clear, f.resource));
  const alternative = apply(f.s, install(f.s, f.resource));
  expect(alternative.runner.tags).toBe(1);
  expect(alternative.runner.rig.resources).toContain(f.resource);
  expect(installed.runner.rig.resources).toContain(f.resource);
  assertReplay(f.s, installed);
  assertReplay(f.s, alternative);
});
