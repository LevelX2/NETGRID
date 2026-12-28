import { expect, it } from "vitest";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  apply,
  assertReplay,
  kelpFixture,
  nextRunner,
  offer,
  runnerDeck,
} from "./fixture";

it("native Runner prefers an open-fort run to the Tank and the same-state investment alternative reaches the payout", () => {
  const f = kelpFixture();
  const tank = f.tanks[0]!;
  for (const id of f.s.runner.grip.slice()) {
    if (id === tank) continue;
    f.s.runner.grip.splice(f.s.runner.grip.indexOf(id), 1);
    f.s.runner.stack.push(id);
    f.s.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const input = buildAiDecisionInput(f.s, "runner", {
    difficulty: "hard",
    decisionId: "cm-r018-install-or-direct-credit",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const ai = chooseAiAction(input);
  const a = input.legalActions.find((a) => a.actionId === ai.actionId);
  expect(ai.fallbackUsed).toBe(false);
  expect(a?.type).toBe("start_run");
  const started = apply(
    f.s,
    offer(f.s, "runner", (a) => a.actionId === ai.actionId),
    ai.selectedChoices,
  );
  expect(started.run?.attackedServerId).toBe(a?.payload?.serverId);
  expect(started.runner.rig.resources).not.toContain(tank);
  assertReplay(f.s, started);
  const alternative = offer(
    f.s,
    "runner",
    (a) => a.type === "install_card" && a.source === tank,
  );
  expect(
    alternative.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
  ).toBe(0);
  const installed = apply(f.s, alternative);
  const credited = nextRunner(nextRunner(installed));
  expect(credited.runner.credits).toBe(f.s.runner.credits + 1);
  expect(credited.runner.rig.resources).toContain(tank);
  assertReplay(f.s, credited);
});
