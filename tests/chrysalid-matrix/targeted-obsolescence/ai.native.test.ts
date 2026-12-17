import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { choose } from "../../maintenance-window/repair-reactive-group/fixture";
import {
  accessSource,
  apply,
  assertReplay,
  corpDeck,
  fixture,
} from "./fixture";

it("the native Corp policy completes the paid access offer or decline, against the other option from the same access", () => {
  const f = fixture("rd", "rd");
  const original = f.state.cardInstances[f.state.runner.identity]!;
  original.counters = { ...original.counters, obsolescence: 1 };
  const s = accessSource(f);
  const input = buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    decisionId: "cm-c006-access-payment",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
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
  const selected = result.selectedChoices?.selectedOptionIds[0];
  expect(["pay", "decline"]).toContain(selected);
  const resolved = apply(s, a!, result.selectedChoices);
  const alternate = choose(s, selected === "pay" ? "decline" : "pay");
  const [paid, declined] =
    selected === "pay" ? [resolved, alternate] : [alternate, resolved];
  expect(paid.corp.credits).toBe(s.corp.credits - 2);
  expect(declined.corp.credits).toBe(s.corp.credits);
  expect(paid.cardInstances[paid.runner.identity]!.counters?.obsolescence).toBe(
    2,
  );
  expect(
    declined.cardInstances[declined.runner.identity]!.counters?.obsolescence,
  ).toBe(1);
  assertReplay(s, resolved);
  assertReplay(s, alternate);
});
