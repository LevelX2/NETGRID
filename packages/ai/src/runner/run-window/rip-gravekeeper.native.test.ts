import { expect, it } from "vitest";
import { applyAction } from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  gravekeeper,
  gravekeeperFixture,
} from "../../../../../tests/cards/gravekeeper/fixture";
import {
  applyChoice,
  cardCounterAmount,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { publicInstallationOf } from "../../../../engine/src/game/state/public-installation";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";

it.each([false, true])(
  "binds the unmarked same-title breaker without fallback, rez: %s",
  (rez) => {
    const f = gravekeeperFixture({ rez });
    const access = f.access();
    const input = buildAiDecisionInput(access, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "rip-gravekeeper-corp",
        side: "corp",
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: gravekeeper, quantity: 1 },
        ].map(({ id, quantity }) => ({ cardId: id, quantity })),
      },
    });
    const decision = chooseAiAction(input);
    const repeated = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.ambush_and_bluff");
    const pending = access.pendingChoice!;
    const visiblePending = input.playerView.pendingChoice!;
    expect(visiblePending.choiceId).toBe(pending.choiceId);
    const unmarked = visiblePending.options.find(
      (option) => option.value === publicInstallationOf(access, f.targets[1]!),
    )!;
    const markedVisible = visiblePending.options.find(
      (option) => option.value === publicInstallationOf(access, f.targets[0]!),
    )!;
    expect(unmarked.id).not.toBe(markedVisible.id);
    expect(JSON.stringify(visiblePending)).not.toContain(f.targets[1]);
    const marked = pending.options.find((option) => option.value === f.targets[0])!;
    for (const result of [decision, repeated]) {
      expect(result.selectedChoices).toMatchObject({
        choiceId: pending.choiceId,
        selectedOptionIds: [unmarked.id],
      });
    }
    const chosen = applyAction(access, {
      matchId: access.matchId,
      side: "corp",
      actionId: decision.actionId!,
      clientKnownStateVersion: access.stateVersion,
      idempotencyKey: "gravekeeper-native-exact-choice",
      selectedChoices: decision.selectedChoices!,
    });
    expect(chosen.ok).toBe(true);
    if (!chosen.ok) throw Error(chosen.error.message);
    expect(
      f.targets.map((target) => cardCounterAmount(chosen.state, target, "rip")),
    ).toEqual([1, 3]);
    const alternative = applyChoice(access, "corp", marked.id);
    expect(
      f.targets.map((target) => cardCounterAmount(alternative, target, "rip")),
    ).toEqual([4, 0]);
  },
);
