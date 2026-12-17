import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  apply,
  assertReplay,
  choose,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
import { finish, fixture, runnerDeck } from "./fixture";

it("Runner natively pays Martyr rather than take preventable brain damage; penalty resolves after passage", () => {
  const f = fixture();
  const identity = f.s.cardInstances[f.s.runner.identity]!;
  identity.counters = { ...identity.counters, yank: 1 };
  const s = apply(
    f.s,
    offer(
      f.s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    ),
  );
  const input = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    decisionId: "cm-martyr-first-damage-offer",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const result = chooseAiAction(input);
  const a = input.legalActions.find(
    (item) => item.actionId === result.actionId,
  );
  expect(a?.type).toBe("resolve_choice");
  expect(result.fallbackUsed).toBe(false);
  const pass = choose(s, "pass");
  const paid = finish(apply(s, a!, result.selectedChoices));
  expect(pass.runner.coreDamage).toBe(1);
  expect(paid.runner.coreDamage).toBe(0);
  expect(paid.runner.credits).toBe(s.runner.credits - 1);
  expect(paid.cardInstances[f.martyr]!.counters?.breaker_strength_penalty).toBe(
    1,
  );
  assertReplay(s, paid);
  assertReplay(s, pass);
});
