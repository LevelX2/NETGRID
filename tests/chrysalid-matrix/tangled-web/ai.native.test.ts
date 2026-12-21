import { DEMO_DECKS } from "../../../packages/shared/src/index";
import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import { apply, assertReplay, fixture, offer } from "./fixture";

it("Runner's native continuation really accesses R&D and receives a Tangle marker", () => {
  const f = fixture("rd", "rd");
  let s = apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    ),
  );
  for (
    let i = 0;
    i < 10 &&
    !getLegalActions(s, s.activeSide).some((a) => a.type === "access_card");
    i++
  )
    s = apply(
      s,
      offer(s, s.activeSide, (a) =>
        ["continue_run", "decline_rez"].includes(a.type),
      ),
    );
  const input = buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    decisionId: "cm-c005-access-rd",
    ownDeckSnapshot: {
      deckSnapshotId: DEMO_DECKS.demo_runner_001.id,
      side: "runner",
      cards: DEMO_DECKS.demo_runner_001.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  expect(input.legalActions.some((a) => a.type === "access_card")).toBe(true);
  expect(JSON.stringify(input)).not.toContain("Tangled Web");
  const decision = chooseAiAction(input);
  const a = input.legalActions.find(
    (item) => item.actionId === decision.actionId,
  );
  expect(decision.fallbackUsed).toBe(false);
  expect(a?.type).toBe("access_card");
  const result = applyAction(s, {
    matchId: s.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: s.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(
    result.state.cardInstances[result.state.runner.identity]!.counters?.tangle,
  ).toBe(1);
  expect(result.state.runner.coreDamage).toBe(0);
  assertReplay(s, result.state);
});
