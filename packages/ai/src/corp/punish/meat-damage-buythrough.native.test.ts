import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { schlaghundHit } from "../../../../engine/src/test-fixtures/schlaghund-damage";
import {
  apply,
  installRunnerHardwareForTest,
  MECHANIC_SMOKE_DECKS,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { setGripCount } from "../../../../engine/src/test-fixtures/first-damage-reward-fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { selectedCorpMeatDamageBuyThrough } from "./meat-damage-buythrough";

afterEach(resetResidentPlanPortfolioMemory);

function fixture(grip: number, credits: number) {
  const { initial } = schlaghundHit({
    grip,
    replacement: false,
    extraRunnerCards: [339],
  });
  installRunnerHardwareForTest(initial, 339);
  setGripCount(initial, grip);
  initial.corp.credits = credits;
  const opened = apply(
    initial,
    "corp",
    (action) => action.payload?.v1921AssetAbility === "schlaghund_tag_damage",
  );
  const corp = MECHANIC_SMOKE_DECKS.globalModifiers.corp;
  const input = buildAiDecisionInput(opened, "corp", {
    difficulty: "normal",
    ownDeckSnapshot: {
      deckSnapshotId: corp.id,
      side: "corp",
      cards: [
        ...corp.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
        { cardId: 551, quantity: 1 },
      ],
    },
  });
  return { opened, input };
}

it.each([
  [4, 18, 5],
  [4, 4, 0],
  [4, 0, 0],
  [0, 2, 1],
] as const)(
  "binds the native current paid bypass (grip %i, credits %i, amount %i)",
  (grip, credits, amount) => {
    const { opened, input } = fixture(grip, credits);
    expect(validateGameState(opened).errors).toEqual([]);
    expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
    const choice = input.playerView.pendingChoice!;
    expect(choice.source).toBe("v120.event_modification.prevent");
    expect(
      choice.options.map((o) => [
        o.value,
        o.metadata?.optionKind,
        o.metadata?.amount,
        o.metadata?.creditCost,
      ]),
    ).toEqual(
      Array.from({ length: Math.min(10, credits) + 1 }, (_, n) => [
        n,
        "allow_meat_damage",
        n,
        n,
      ]),
    );
    const before = hashState(opened),
      decision = chooseAiAction(input);
    expect(decision.selectedChoices).toEqual({
      choiceId: choice.choiceId,
      selectedOptionIds: [`damage_prevention_bypass_pay_${amount}`],
    });
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(
      decision.decisionDebug?.planFirstDecision?.executionOrigin,
    ).toMatchObject({
      leafPlanInstanceId: "rules.window_resolution",
      side: "corp",
      windowKind: "mandatory_choice",
      stateVersion: opened.stateVersion,
      timingPoint: opened.timingPoint,
    });
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId)
        ?.choiceRequirements?.[0]?.choiceId,
    ).toBe(choice.choiceId);
    expect(hashState(opened)).toBe(before);
    if (!decision.actionId) throw Error("Missing bound Corp choice action");
    const result = applyAction(opened, {
      matchId: opened.matchId,
      side: "corp",
      actionId: decision.actionId,
      clientKnownStateVersion: opened.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.corp.credits).toBe(credits - amount);
    expect(result.state.winner).toBe(amount > grip ? "corp" : null);
    const replay = replayEvents(opened, [result.event]);
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(result.state));
  },
);

it.each([
  "price",
  "amount",
  "stale",
  "action",
  "source",
  "other-kind",
] as const)("rejects %s mutation of a real offer", (mutation) => {
  const { input } = fixture(4, 18);
  const choice = input.playerView.pendingChoice!,
    action = input.legalActions[0]!;
  const entry = choice.options[1]!;
  if (mutation === "price") entry.metadata!.creditCost = 2;
  if (mutation === "amount") entry.metadata!.amount = 2;
  if (mutation === "stale") choice.stateVersion--;
  if (mutation === "action") action.choiceRequirements![0]!.optionIds.pop();
  if (mutation === "source") choice.source = "v120.event_modification.avoid";
  if (mutation === "other-kind") entry.metadata!.optionKind = "prevent_damage";
  expect(() =>
    selectedCorpMeatDamageBuyThrough(input, action, choice, choice.options),
  ).toThrow("window_origin_missing");
});
