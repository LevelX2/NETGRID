import { expect, it } from "vitest";
import { getLegalActions } from "../../../packages/engine/src/index";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { partitionTrashProtectionSignal } from "../../../packages/ai/src/corp/defense/partition-trash-protection";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  apply,
  assertReplay,
  deck,
  offer,
  partition,
  partitionFixture,
  runnerAccessAsset,
} from "./fixture";

it("native Corp weighs real temporary cash insurance, elects to save, and the same-state alternative changes the actual Runner offer", () => {
  const f = partitionFixture();
  f.s.runner.credits = 1;
  f.s.corp.clicks = 1;
  // Retain every real action. This prepared starting HQ carries only the operation choices.
  for (const id of f.s.corp.hq.slice()) {
    if (f.ops.includes(id)) continue;
    f.s.corp.hq.splice(f.s.corp.hq.indexOf(id), 1);
    f.s.corp.rd.push(id);
    f.s.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  const input = buildAiDecisionInput(f.s, "corp", {
    difficulty: "hard",
    decisionId: "cm-partition-shadow-price",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side: "corp",
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const alternatives = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: input.playerView.stateVersion,
  });
  const forAmount = (x: number) =>
    alternatives.find((candidate) =>
      input.legalActions.some(
        (a) =>
          a.actionId === candidate.actionId &&
          a.source === f.ops[0] &&
          a.payload?.partitionTargetCardId === f.asset &&
          a.payload?.xValue === x,
      ),
    )!;
  expect(partitionTrashProtectionSignal(input, forAmount(0))).toBeUndefined();
  expect(
    partitionTrashProtectionSignal(input, forAmount(1))?.value,
  ).toBeGreaterThan(partitionTrashProtectionSignal(input, forAmount(2))!.value);
  const ai = chooseAiAction(input);
  const a = input.legalActions.find((a) => a.actionId === ai.actionId);
  expect(ai.fallbackUsed).toBe(false);
  expect(a?.type).toBe("gain_credit");
  const picked = apply(
    f.s,
    offer(f.s, "corp", (a) => a.actionId === ai.actionId),
    ai.selectedChoices,
  );
  const alternative = apply(f.s, partition(f.s, f.ops[0]!, f.asset, 1));
  assertReplay(f.s, picked);
  assertReplay(f.s, alternative);
  const withTax = runnerAccessAsset(alternative, f.asset, 1);
  const withoutTax = runnerAccessAsset(picked, f.asset, 1);
  expect(
    getLegalActions(withTax, "runner").some(
      (x) => x.type === "trash_accessed_card",
    ),
  ).toBe(false);
  expect(
    getLegalActions(withoutTax, "runner").some(
      (x) => x.type === "trash_accessed_card",
    ),
  ).toBe(true);
});
