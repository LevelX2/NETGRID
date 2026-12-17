import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  apply,
  assertReplay,
  corpDeck,
  endWith,
  metaframeFixture,
  offer,
  pay,
} from "./fixture";

it("native Corp scores and binds its chosen Fort, while the actual opposite score changes the later X", () => {
  const f = metaframeFixture();
  const i = buildAiDecisionInput(f.s, "corp", {
    difficulty: "hard",
    decisionId: "cm-c001-score-fort",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const ai = chooseAiAction(i);
  const a = i.legalActions.find((a) => a.actionId === ai.actionId);
  expect(ai.fallbackUsed).toBe(false);
  expect(a?.type).toBe("score_agenda");
  expect(a?.source).toBe(f.agenda);
  const target = a?.payload?.selectedServerId;
  expect(["hq", "rd", "archives"]).toContain(target);
  const chosen = apply(
    f.s,
    offer(f.s, "corp", (a) => a.actionId === ai.actionId),
    ai.selectedChoices,
  );
  expect(chosen.cardInstances[f.agenda]!.selectedServerId).toBe(target);
  const oppositeTarget = target === "hq" ? "rd" : "hq";
  const alternative = apply(
    f.s,
    offer(
      f.s,
      "corp",
      (a) =>
        a.type === "score_agenda" &&
        a.source === f.agenda &&
        a.payload?.selectedServerId === oppositeTarget,
    ),
  );
  expect(alternative.cardInstances[f.agenda]!.selectedServerId).toBe(
    oppositeTarget,
  );
  const quoted = pay(chosen, f.agenda);
  const alternativeQuote = pay(alternative, f.agenda);
  expect(quoted.costs[0]?.credits).not.toBe(alternativeQuote.costs[0]?.credits);
  const runnerA = endWith(chosen, quoted);
  const runnerB = endWith(alternative, alternativeQuote);
  expect(runnerA.paidScoredFortIceStrength?.[0]?.serverId).toBe(target);
  expect(runnerB.paidScoredFortIceStrength?.[0]?.serverId).toBe(oppositeTarget);
  assertReplay(f.s, runnerA);
  assertReplay(f.s, runnerB);
});
