import { fakedHit } from "../../../../tests/chrysalid-matrix/plausible-deniability/faked-hit";
import { expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  apply,
  assertReplay,
  corpDeck,
  impending,
  offer,
} from "../../../../tests/chrysalid-matrix/plausible-deniability/fixture";
import type { GameState } from "@netgrid/shared";

it("passes the exact reinforced publicity choice without a defense card", () => {
  const { before, after } = fakedHit({
    hold: true,
    defense: false,
    lethal: false,
  });
  const reply = respond(after, "cm-c014-reinforced-decline");
  expect(reply.choice).toBe("decline");
  expect(reply.next.winner).toBe("runner");
  assertReplay(before, reply.next);
});

function respond(state: GameState, id: string) {
  const input = buildAiDecisionInput(state, "corp", {
    decisionId: id,
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const result = chooseAiAction(input);
  expect(result.fallbackUsed).toBe(false);
  expect(result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "corp.defend_servers",
  );
  const actual = offer(state, "corp", (a) => a.actionId === result.actionId);
  const options = result.selectedChoices?.selectedOptionIds;
  return {
    choice: Array.isArray(options) ? options[0] : undefined,
    next: apply(state, actual, result.selectedChoices),
  };
}
it("pays for the complete two-step prevention but does not pay for a doomed partial line", () => {
  const enough = impending(2);
  const rezzed = respond(enough.after, "cm-c014-rez-before-seven");
  expect(rezzed.choice).toBe("rez:" + enough.source);
  expect(rezzed.next.corp.credits).toBe(1);
  const prevented = respond(rezzed.next, "cm-c014-prevent-seven");
  expect(prevented.choice).toBe(
    "prevent:" + enough.source + ":" + enough.sysop,
  );
  expect(prevented.next.corp.badPublicity).toBe(6);
  expect(prevented.next.corp.archives).toContain(enough.sysop);
  assertReplay(enough.before, prevented.next);
  const short = impending(1);
  const saved = respond(short.after, "cm-c014-insufficient-complete-funding");
  expect(saved.choice).toBe("decline");
  expect(saved.next.corp.credits).toBe(1);
  expect(saved.next.winner).toBe("runner");
});
