import {
  bindMatchActionOffer,
  buildMatchPlayerOffer,
} from "../game/player-offer";
import {
  DISCARD_PRICE_HQ_SELECT,
  DISCARD_PRICE_HQ_VIEW,
} from "@netgrid/shared";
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
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  angelGibsonFixture,
  angelGibsonId,
} from "../../../../tests/cards/discard-price-hq-inspection/fixture";

it.each([0, 1, 2])(
  "binds the paid Grip target but lets the Corp choose what only the Runner sees (%i)",
  (index) => {
    const f = angelGibsonFixture({
      seed: `angel-price-${index}`,
      targetCards: [493, 432, 102, 493, 493, 493],
    });
    const priced = f.hand[index]!;
    const offers = getLegalActions(f.before, "runner").filter(
      (a) => a.type === "trigger_ability" && a.source === f.source,
    );
    const offer = offers.find(
      (a) => a.payload?.runnerDiscardPriceInspectionTarget === priced.id,
    )!;
    expect(offer).toBeDefined();
    expect(offer.payload?.runnerDiscardPriceInspectionQuote).toBe(
      index === 2 ? 0 : 5,
    );
    const played = apply(
      f.before,
      "runner",
      (a) => a.actionId === offer.actionId,
    );
    expect(played.runner.credits).toBe(0);
    expect(played.runner.clicks).toBe(f.before.runner.clicks - 1);
    expect(played.runner.heap).toContain(priced.id);
    expect(played.runner.grip).not.toContain(priced.id);
    let end = played;
    if (index === 2) {
      expect(played.pendingChoice).toBeUndefined();
    } else {
      expect(played.pendingChoice?.source).toBe(DISCARD_PRICE_HQ_SELECT);
      expect(getPlayerView(played, "runner").pendingChoice).toBeUndefined();
      const corp = getPlayerView(played, "corp").pendingChoice!;
      expect(corp.minSelections).toBe(5);
      expect(corp.maxSelections).toBe(5);
      expect(corp.options).toHaveLength(6);
      const action = getLegalActions(played, "corp").find(
        (a) => a.type === "resolve_choice",
      )!;
      const picks = corp.options.slice(1).map((x) => x.id);
      const applied = applyAction(played, {
        matchId: played.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: f.before.stateVersion,
        selectedChoices: { choiceId: corp.choiceId, selectedOptionIds: picks },
      });
      expect(applied.ok).toBe(false);
      const offerView = buildMatchPlayerOffer(getPlayerView(played, "corp"));
      const numbered = offerView.pendingChoice!;
      expect(numbered.options.map((o) => o.id)).toEqual([1, 2, 3, 4, 5, 6]);
      const selection = {
        matchId: played.matchId,
        side: "corp" as const,
        actionId: offerView.legalActions.find(
          (a) => a.type === "resolve_choice",
        )!.actionId,
        clientKnownStateVersion: played.stateVersion,
        clientKnownMatchVersion: played.stateVersion,
        idempotencyKey: "angel-numbered-selection",
      };
      expect(
        bindMatchActionOffer(played, {
          ...selection,
          selectedChoices: {
            choiceId: numbered.choiceId - 1,
            selectedOptionIds: [2, 3, 4, 5, 6],
          },
        }),
      ).toEqual({ errorCode: "ERR_INVALID_CHOICE" });
      const numberBinding = bindMatchActionOffer(played, {
        ...selection,
        selectedChoices: {
          choiceId: numbered.choiceId,
          selectedOptionIds: [2, 3, 4, 5, 6],
        },
      });
      if ("errorCode" in numberBinding) throw Error(numberBinding.errorCode);
      const submission = applyAction(played, numberBinding.action);
      if (!submission.ok) throw Error(submission.error.message);
      const disclosed = submission.state;
      const runner = getPlayerView(disclosed, "runner").pendingChoice!;
      expect(runner.source).toBe(DISCARD_PRICE_HQ_VIEW);
      expect(getPlayerView(disclosed, "corp").pendingChoice).toBeUndefined();
      expect(
        runner.options.filter((o) => o.card).map((o) => o.card!.instanceId),
      ).toEqual(f.targetIds.slice(1));
      expect(
        runner.options.some((o) => o.card?.instanceId === f.targetIds[0]),
      ).toBe(false);
      for (const side of ["corp", "runner"] as const)
        for (const e of getPlayerView(disclosed, side).publicEvents.slice(-2)) {
          expect(e.publicPayload).toMatchObject({
            chronicleSequence: { source: angelGibsonId, family: "paid_hq_review", data: { count: 5 } },
          });
          for (const id of f.targetIds)
            expect(JSON.stringify(e)).not.toContain(id);
        }
      end = applyChoices(disclosed, "runner", ["done"]);
      expect(end.pendingChoice).toBeUndefined();
    }
    expect(end.corp.hq).toEqual(f.before.corp.hq);
    expect(end.activeSide).toBe("runner");
    expect(
      replayEvents(f.before, end.eventLog.slice(f.before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(end));
  },
);

it("caps disclosure at remaining HQ size and bounces the installed source for exactly six without trashing it", () => {
  const f = angelGibsonFixture({
    seed: "angel-cap-and-bounce",
    targetCards: [493],
  });
  let s = apply(
    f.before,
    "runner",
    (a) => a.payload?.runnerDiscardPriceInspectionTarget === f.hand[0]!.id,
  );
  expect(s.pendingChoice?.minSelections).toBe(1);
  s = applyChoices(s, "corp", [s.pendingChoice!.options[0]!.id]);
  s = applyChoices(s, "runner", ["done"]);
  s.runner.maxHandSize = 10;
  const corp = toCorpTurnFromRunnerMain(s);
  corp.corp.credits = 5;
  expect(getLegalActions(corp, "corp").some((a) => a.source === f.source)).toBe(
    false,
  );
  corp.corp.credits = 6;
  const bounced = apply(
    corp,
    "corp",
    (a) =>
      a.source === f.source &&
      a.payload?.abilityKind === "corp_return_installed_runner_resource",
  );
  expect(bounced.corp.credits).toBe(0);
  expect(bounced.corp.clicks).toBe(corp.corp.clicks - 1);
  expect(bounced.runner.grip).toContain(f.source);
  expect(bounced.runner.rig.resources).not.toContain(f.source);
  expect(bounced.runner.heap).not.toContain(f.source);
  expect(
    replayEvents(corp, bounced.eventLog.slice(corp.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(bounced));
});

it("counts the installed Angel Gibson as a Cop for the existing Hit on HQ", () => {
  const f = angelGibsonFixture({
    seed: "angel-gibson-hit-combination",
    targetCards: [493, 493, 493],
  });
  let s = apply(
    f.before,
    "runner",
    (a) => a.type === "play_event" && a.source === f.hand[2]!.id,
  );
  for (let i = 0; i < 12 && !s.run?.breach; i++)
    s = apply(
      s,
      s.activeSide,
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
  expect(s.run?.cyberpunkBreach).toMatchObject({
    accessBonus: 1,
    freeTrashesRemaining: 0,
  });
  expect(s.run?.breach?.queue).toHaveLength(2);
  expect(s.runner.credits).toBe(0);
  for (let i = 0; i < 2; i++) {
    s = apply(s, "runner", (a) => a.type === "access_card");
    if (s.run?.accessedCardId)
      s = apply(s, "runner", (a) => a.type === "decline_trash");
  }
  expect(s.run).toBeUndefined();
  expect(s.corp.hq).toEqual(f.before.corp.hq);
  expect(
    replayEvents(f.before, s.eventLog.slice(f.before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(s));
});

it("still spends the click and five-cost card when HQ is empty", () => {
  const f = angelGibsonFixture({ seed: "angel-hq-empty", targetCards: [] });
  const offer = (a: ReturnType<typeof getLegalActions>[number]) =>
    a.payload?.runnerDiscardPriceInspectionTarget === f.hand[0]!.id;
  const noClick = structuredClone(f.before);
  noClick.runner.clicks = 0;
  expect(getLegalActions(noClick, "runner").some(offer)).toBe(false);
  const next = apply(f.before, "runner", offer);
  expect(next.pendingChoice).toBeUndefined();
  expect(next.runner.clicks).toBe(f.before.runner.clicks - 1);
  expect(next.runner.heap).toContain(f.hand[0]!.id);
  expect(
    getPlayerView(next, "corp").publicEvents.at(-1)?.publicPayload,
  ).toMatchObject({
    chronicleSequence: {
      role: "single", status: "completed", family: "paid_hq_review",
      data: { count: 0, printedPrice: 5, phase: "empty" },
    },
  });
});
