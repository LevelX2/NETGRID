import { expect, it } from "vitest";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRunnerHandCard,
  electronicInterference,
  electronicInterferenceFixture,
  interferenceCorpChoice,
  interferenceRunnerChoice,
} from "../../../../../tests/cards/electronic-interference/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

it("initiates a real funded exchange and lets each player pick privately, unlike zero cards from the same window", () => {
  const f = electronicInterferenceFixture({ caseId: "native" });
  for (const id of [306, 307])
    for (let i = 0; i < 3; i++)
      addRunnerHandCard(f.before, `interference-duplicate-${id}-${i}`, id);
  const decide = (s: GameState, side: Side, variant: string) => {
    const deck =
      side === "corp"
        ? ONR_V1_CORP_DECK.cards
        : [
            ...ONR_V1_RUNNER_DECK.cards,
            { id: electronicInterference, quantity: 1 },
            { id: 306, quantity: 3 },
            { id: 307, quantity: 3 },
          ];
    const input = buildAiDecisionInput(s, side, {
      difficulty: "hard",
      profileId: `interference-${variant}-${side}`,
      ownDeckSnapshot: {
        deckSnapshotId: `interference-${side}`,
        side,
        cards: [
          ...new Map(
            deck.map(({ id, quantity }) => [id, { cardId: id, quantity }]),
          ).values(),
        ],
      },
    });
    const d = chooseAiAction(input);
    expect(d).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const action = input.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(action).toBeDefined();
    return { input, action, choices: d.selectedChoices };
  };
  const play = (
    s: GameState,
    side: Side,
    id: string,
    selectedChoices?: ReturnType<typeof decide>["choices"],
  ) => {
    const r = applyAction(s, {
      matchId: s.matchId,
      side,
      actionId: id,
      clientKnownStateVersion: s.stateVersion,
      idempotencyKey: `interference:${s.stateVersion}:${id}:${JSON.stringify(selectedChoices ?? "")}`,
      ...(selectedChoices ? { selectedChoices } : {}),
    });
    if (!r.ok) throw Error(r.error.message);
    return r.state;
  };
  const start = decide(f.before, "runner", "play");
  expect(start.action.type).toBe("play_event");
  expect(start.action.source).toBe(f.source);
  const paid = play(f.before, "runner", start.action.actionId, start.choices);
  expect(paid.pendingChoice?.source).toBe(interferenceRunnerChoice);
  const runner = decide(paid, "runner", "choose-hand");
  const go = play(paid, "runner", runner.action.actionId, runner.choices);
  const no = play(paid, "runner", runner.action.actionId, {
    choiceId: paid.pendingChoice!.choiceId,
    selectedOptionIds: [],
  });
  const n = paid.runner.grip.length - go.runner.grip.length;
  expect(n).toBeGreaterThanOrEqual(2);
  expect(n).toBeLessThanOrEqual(4);
  expect(no.corp.hq).toEqual(paid.corp.hq);
  expect(no.runner.grip).toEqual(paid.runner.grip);
  expect(no.pendingChoice).toBeUndefined();
  expect(go.pendingChoice?.source).toBe(interferenceCorpChoice);
  for (const id of [306, 307])
    expect(
      go.runner.grip.some((x) => go.cardInstances[x]?.definitionId === id),
    ).toBe(true);
  const corp = decide(go, "corp", "choose-private-hq");
  const finish = play(go, "corp", corp.action.actionId, corp.choices);
  expect(finish.corp.hq.length).toBe(paid.corp.hq.length - n);
  expect(finish.pendingChoice).toBeUndefined();
  for (const after of [finish, no]) {
    expect(after.runner.credits).toBe(0);
    expect(
      replayEvents(f.before, after.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(after));
  }
});
