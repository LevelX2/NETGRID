import { expect, it } from "vitest";
import { buildActionSemanticCandidates } from "../../../packages/ai/src/action-semantic-candidate";
import { buildAiDecisionInput } from "../../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../../packages/ai/src/ai-runtime-public-entrypoints";
import {
  advance,
  apply,
  assertReplay,
  buy,
  offer,
  pug,
  pugInstall,
  runnerDeck,
} from "./fixture";

function input(s: ReturnType<typeof pug>["s"], decisionId: string) {
  return buildAiDecisionInput(s, "runner", {
    difficulty: "hard",
    decisionId,
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
}

it("native AI sees the specific hardware capacity and can choose a real zero-click install over ending the turn", () => {
  const f = pug(1, true);
  const initial = apply(f.s, pugInstall(f.s, f.mechanic));
  initial.runner.clicks = 0;
  initial.runner.credits = 16;
  const before = input(initial, "cm-r023-offer");
  const offerCandidate = buildActionSemanticCandidates({
    legalActions: before.legalActions,
    observerSide: "runner",
    stateVersion: initial.stateVersion,
  }).find(
    (a) =>
      a.actionType === "activated_card_ability" &&
      a.actionCapacityProjection?.restriction === "hardware_install_only",
  );
  expect(offerCandidate?.actionCapacityProjection?.allowedCardTypes).toEqual([
    "hardware",
  ]);
  const bought = buy(initial, f.mechanic);
  const i = input(bought, "cm-r023-spend-or-end-turn");
  const ai = chooseAiAction(i);
  const action = i.legalActions.find((a) => a.actionId === ai.actionId);
  expect(ai.fallbackUsed).toBe(false);
  expect(action?.type).toBe("install_card");
  expect(action?.source).toBe(f.hardware);
  expect(action?.payload?.runnerHardwareInstallGrant).toBe(true);
  expect(action?.payload?.runnerHardwareInstallGrantSourceId).toBe(f.mechanic);
  expect(action?.runnerInitialPoolInstallQuote?.options).toEqual(action?.payload);
  const installed = apply(
    bought,
    offer(bought, "runner", (a) => a.actionId === ai.actionId),
    ai.selectedChoices,
  );
  expect(installed.runner.clicks).toBe(0);
  expect(installed.runner.rig.hardware).toContain(f.hardware);
  expect(installed.runner.credits).toBe(9);
  const ended = advance(bought, "runner");
  expect(ended.runner.rig.hardware).not.toContain(f.hardware);
  expect(
    ended.runnerTurnFlags?.restrictedActionGrants?.runner_hardware_install,
  ).toBeUndefined();
  assertReplay(bought, installed);
  assertReplay(bought, ended);
});
