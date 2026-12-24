import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import {
  apply,
  applyChoices,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  electronicInterference,
  electronicInterferenceFixture,
  interferenceCorpChoice,
  interferenceRunnerChoice,
} from "../../../../tests/cards/electronic-interference/fixture";

it.each([0, 1, 4])(
  "Corp discards the actual selected %i cards, with a private second choice",
  (number) => {
    const f = electronicInterferenceFixture({ caseId: String(number) });
    const played = apply(
      f.before,
      "runner",
      (a) => a.type === "play_event" && a.source === f.source,
    );
    expect(played.runner.credits).toBe(0);
    expect(played.runner.heap).toContain(f.source);
    expect(played.pendingChoice?.source).toBe(interferenceRunnerChoice);
    expect(played.pendingChoice?.minSelections).toBe(0);
    expect(played.pendingChoice?.maxSelections).toBe(4);
    expect(getPlayerView(played, "corp").pendingChoice).toBeUndefined();
    const chosen = played.pendingChoice!.options.slice(0, number);
    expect(chosen).toHaveLength(number);
    const runner = applyChoices(
      played,
      "runner",
      chosen.map((o) => o.id),
    );
    expect(played.runner.grip.length - runner.runner.grip.length).toBe(number);
    expect(played.corp.hq).toEqual(runner.corp.hq);
    const runnerEffects = getPlayerView(runner, "corp").publicEvents.at(-1)
      ?.publicPayload.resolvedEffects;
    expect(runnerEffects).toContainEqual(
      expect.objectContaining({
        kind: "matched_hand_discard",
        sourceDefinitionId: electronicInterference,
        amount: number,
      }),
    );
    let after = runner;
    if (number) {
      expect(runner.pendingChoice?.source).toBe(interferenceCorpChoice);
      expect(runner.pendingChoice?.minSelections).toBe(number);
      expect(runner.pendingChoice?.maxSelections).toBe(number);
      expect(getPlayerView(runner, "runner").pendingChoice).toBeUndefined();
      const privatePicks = runner.pendingChoice!.options.slice(-number);
      const badOffer = getLegalActions(runner, "corp").find(
        (a) => a.type === "resolve_choice",
      )!;
      const bad = applyAction(runner, {
        matchId: runner.matchId,
        side: "corp",
        actionId: badOffer.actionId,
        clientKnownStateVersion: runner.stateVersion,
        selectedChoices: {
          choiceId: runner.pendingChoice!.choiceId,
          selectedOptionIds: [],
        },
        idempotencyKey: "interference-wrong-count",
      });
      expect(bad.ok).toBe(false);
      const stale = applyAction(runner, {
        matchId: runner.matchId,
        side: "corp",
        actionId: badOffer.actionId,
        clientKnownStateVersion: played.stateVersion,
        selectedChoices: {
          choiceId: runner.pendingChoice!.choiceId,
          selectedOptionIds: privatePicks.map((p) => p.id),
        },
        idempotencyKey: "interference-stale-choice",
      });
      expect(stale.ok).toBe(false);
      after = applyChoices(
        runner,
        "corp",
        privatePicks.map((p) => p.id),
      );
      expect(after.corp.hq).toEqual(runner.corp.hq.filter((id) => !privatePicks.some((pick) => pick.value === id)));
      for (const pick of privatePicks) {
        expect(after.corp.archives).toContain(pick.value);
        expect(after.cardInstances[String(pick.value)]?.faceup).toBe(false);
        expect(
          JSON.stringify(getPlayerView(after, "runner").publicEvents.slice(-1)),
        ).not.toContain(pick.value);
      }
      expect(
        getPlayerView(after, "runner").publicEvents.at(-1)?.publicPayload
          .resolvedEffects,
      ).toContainEqual(
        expect.objectContaining({
          kind: "matched_hand_discard",
          requiredMatchingDiscard: number,
          amount: number,
          reason: "corp_discarded",
        }),
      );
    }
    expect(after.pendingChoice).toBeUndefined();
    expect(after.activeSide).toBe("runner");
    expect(after.runner.credits).toBe(0);
    expect(
      replayEvents(f.initial, after.eventLog.slice(f.initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(after));
  },
);

it.each([{ target: "rd" }, { target: "none" }, { credits: 4 }] as const)(
  "rejects wrong run history or insufficient payment: %o",
  (o) => {
    const f = electronicInterferenceFixture(o);
    expect(
      getLegalActions(f.before, "runner").some((a) => a.source === f.source),
    ).toBe(false);
  },
);

it("does not count a real HQ success from the preceding Runner turn", () => {
  const f = electronicInterferenceFixture({ caseId: "previous-turn" });
  const now = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(f.before));
  expect(now.runner.grip).toContain(f.source);
  expect(now.runner.credits).toBe(5);
  expect(
    getLegalActions(now, "runner").some((a) => a.source === f.source),
  ).toBe(false);
  expect(
    replayEvents(f.initial, now.eventLog.slice(f.initial.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(now));
});

it("caps the compulsion at actual HQ size without capping the Runner discard", () => {
  const f = electronicInterferenceFixture({ caseId: "short-hq" });
  const moved = f.before.corp.hq.slice(1);
  f.before.corp.hq = f.before.corp.hq.slice(0, 1);
  f.before.corp.rd.push(...moved);
  for (const id of moved)
    f.before.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  const played = apply(
    f.before,
    "runner",
    (a) => a.type === "play_event" && a.source === f.source,
  );
  const runner = applyChoices(
    played,
    "runner",
    played.pendingChoice!.options.slice(0, 4).map((o) => o.id),
  );
  expect(runner.pendingChoice?.minSelections).toBe(1);
  expect(played.runner.grip.length - runner.runner.grip.length).toBe(4);
  const after = applyChoices(
    runner,
    "corp",
    runner.pendingChoice!.options.map((p) => p.id),
  );
  expect(after.corp.hq).toEqual([]);
});

it.each(["grip", "hq"] as const)(
  "finishes without an unfulfillable choice when %s is empty",
  (empty) => {
    const f = electronicInterferenceFixture({ caseId: `empty-${empty}` });
    if (empty === "grip") {
      for (const cardId of f.before.runner.grip.filter(
        (id) => id !== f.source,
      )) {
        f.before.runner.stack.push(cardId);
        f.before.cardInstances[cardId]!.zone = {
          side: "runner",
          zone: "stack",
        };
      }
      f.before.runner.grip = [f.source];
    } else {
      for (const cardId of f.before.corp.hq) {
        f.before.corp.rd.push(cardId);
        f.before.cardInstances[cardId]!.zone = { side: "corp", zone: "rd" };
      }
      f.before.corp.hq = [];
    }
    const played = apply(
      f.before,
      "runner",
      (a) => a.type === "play_event" && a.source === f.source,
    );
    const finished =
      empty === "grip"
        ? played
        : applyChoices(played, "runner", [
            played.pendingChoice!.options[0]!.id,
          ]);
    expect(finished.runner.credits).toBe(0);
    expect(finished.pendingChoice).toBeUndefined();
    expect(finished.activeSide).toBe("runner");
    expect(
      getPlayerView(finished, "corp").publicEvents.at(-1)?.publicPayload
        .resolvedEffects,
    ).toContainEqual(
      expect.objectContaining({
        kind: "matched_hand_discard",
        amount: empty === "grip" ? 0 : 1,
        requiredMatchingDiscard: 0,
      }),
    );
    expect(
      replayEvents(f.before, finished.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(finished));
  },
);
