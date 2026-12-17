import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  angelGibsonFixture,
  angelGibsonId,
  discardedNinjaId,
  printedFiveEvent,
} from "../../../../../tests/cards/discard-price-hq-inspection/fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { addRunnerHandCard } from "../../../../../tests/cards/electronic-interference/fixture";

it("takes an exact expendable printed-cost discard and lets both sides settle their private choices natively", () => {
  const f = angelGibsonFixture({
    seed: "native-angel-hq",
    targetCards: [493, 432, 102, 493, 493, 493],
  });
  const usefulHand = f.hand.filter((card) => card.id !== "angel-zero-prep");
  const cloneId = "angel-duplicate-eligible-prep";
  addRunnerHandCard(f.before, cloneId, printedFiveEvent);
  for (const id of f.before.runner.grip.filter(
    (id) => !usefulHand.some((c) => c.id === id) && id !== cloneId,
  )) {
    f.before.runner.stack.push(id);
    f.before.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  f.before.runner.grip = [...usefulHand.map((c) => c.id), cloneId];
  const build = (s: GameState, variant = "native") => {
    const side = s.pendingChoice?.side ?? s.activeSide;
    return buildAiDecisionInput(s, side, {
      decisionId: `${s.matchId}:${variant}:${s.stateVersion}:${side}`,
      profileId: `angel-native-${side}`,
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: `angel-deck-${side}`,
        side,
        cards: (side === "runner"
          ? [angelGibsonId, discardedNinjaId, printedFiveEvent]
          : [493, 432, 102]
        ).map((id) => ({
          cardId: id,
          quantity: id === printedFiveEvent ? 2 : 1,
        })),
      },
    });
  };
  function next(s: GameState, variant = "native") {
    const p = build(s, variant);
    const choice = chooseAiAction(p);
    expect(choice).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = p.legalActions.find((a) => a.actionId === choice.actionId)!;
    expect(action).toBeDefined();
    return {
      action,
      choices: choice.selectedChoices,
      side: p.side,
      alternatives: choice.decisionDebug?.actionAlternatives,
    };
  }
  function play(
    s: GameState,
    d: Pick<ReturnType<typeof next>, "action" | "choices" | "side">,
  ) {
    const result = applyAction(s, {
      matchId: s.matchId,
      actionId: d.action.actionId,
      side: d.side,
      clientKnownStateVersion: s.stateVersion,
      idempotencyKey: `angel-native-${s.stateVersion}-${d.action.actionId}`,
      ...(d.choices ? { selectedChoices: d.choices } : {}),
    });
    if (!result.ok) throw Error(result.error.message);
    return result.state;
  }
  const first = next(f.before);
  expect(first.action.source).toBe(f.source);
  expect(first.action.payload?.runnerDiscardPriceInspectionQuote).toBe(5);
  expect(
    first.action.payload?.runnerDiscardPriceInspectionTargetDefinitionId,
  ).toBe(printedFiveEvent);
  const selection = play(f.before, first);
  const show = next(selection);
  expect(show.side).toBe("corp");
  const preview = play(selection, show);
  expect(
    preview.pendingChoice?.options.filter((opt) => opt.selectable === false),
  ).toHaveLength(5);
  expect(
    preview.pendingChoice?.options.some((opt) => opt.value === f.targetIds[1]),
  ).toBe(false);
  const observed = next(preview);
  expect(observed.side).toBe("runner");
  const after = play(preview, observed);
  expect(after.pendingChoice).toBeUndefined();
  expect(after.corp.hq).toEqual(f.before.corp.hq);
  const ranked = first.alternatives?.find((a) => !a.selected && !a.excluded);
  expect(ranked?.actionType).toBe("trigger_ability");
  const runnerUp = build(f.before, "runner-up").legalActions.find(
    (a) => a.actionId === ranked?.actionId,
  )!;
  expect(runnerUp.payload?.runnerDiscardPriceInspectionQuote).toBe(5);
  expect(runnerUp.payload?.runnerDiscardPriceInspectionTarget).not.toBe(
    first.action.payload?.runnerDiscardPriceInspectionTarget,
  );
  const altSelection = play(f.before, {
    side: first.side,
    action: runnerUp,
    choices: undefined,
  });
  const altPreview = play(altSelection, next(altSelection, "runner-up"));
  expect(
    altPreview.pendingChoice?.options.filter((opt) => opt.selectable === false),
  ).toHaveLength(5);
  const altDone = play(altPreview, next(altPreview, "runner-up"));
  expect(altDone.pendingChoice).toBeUndefined();
  expect(altDone.runner.heap).toContain(
    runnerUp.payload!.runnerDiscardPriceInspectionTarget,
  );
  expect(altDone.runner.heap).not.toContain(
    first.action.payload!.runnerDiscardPriceInspectionTarget,
  );
  expect(altDone.corp.hq).toEqual(f.before.corp.hq);
  const ordinary = build(f.before, "no-discard").legalActions.find(
    (a) => a.type === "gain_credit",
  )!;
  const alternative = play(f.before, {
    action: ordinary,
    side: "runner",
    choices: undefined,
  });
  expect(alternative.runner.credits).toBe(after.runner.credits + 1);
  expect(alternative.runner.grip).toHaveLength(after.runner.grip.length + 1);
  expect(alternative.pendingChoice).toBeUndefined();
  for (const state of [alternative, after, altDone])
    expect(
      replayEvents(f.before, state.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
});
