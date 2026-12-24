import { expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  applyChoices,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  activateCorpDrawDiscard,
  assertCorpDiscardReplay,
  corpDrawDiscardFixture,
  exactCorpHand,
} from "../../test-fixtures/corp-draw-discard-fixture";
import {
  access,
  corpDeck,
  runnerDeck,
} from "../../../../../tests/maintenance-window/recall-container/fixture";

const CARD = 1245;

it.each([false, true])(
  "develops and collects the markers only on accepting an installed access (rez=%s)",
  (rezzed) => {
    let state = createGameAfterSetup({
      seed: "mika-noll-repo",
      corpDeck: {
        ...corpDeck,
        cards: [...corpDeck.cards, { id: CARD, quantity: 1 }],
      },
      runnerDeck,
    });
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    const source = putCorpRootInRemote(state, CARD);
    state = apply(
      state,
      "corp",
      (a) => a.type === "advance_card" && a.source === source,
    );
    if (rezzed)
      state = apply(
        state,
        "corp",
        (a) => a.type === "rez_card" && a.source === source,
      );
    state = apply(
      state,
      "corp",
      (a) => a.type === "advance_card" && a.source === source,
    );
    state = toRunnerTurnFromCorpMain(state);
    state.runner.credits = 3;
    const opened = access(state);
    expect(opened.run?.attackedServerId).toBe("r1");
    expect(opened.pendingChoice?.sourceCardInstanceId).toBe(source);
    expect(opened.pendingChoice?.side).toBe("corp");
    expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
    const skipped = applyChoice(opened, "corp", "decline");
    expect(skipped.cardInstances[source]!.advancementCounters).toBe(2);
    expect(skipped.runner.credits).toBe(3);
    const taken = applyChoice(opened, "corp", "pay");
    expect(taken.cardInstances[source]!.advancementCounters).toBe(0);
    expect(taken.corp.servers.find((s) => s.id === "r1")?.root).toContain(source);
    expect(taken.cardInstances[source]!.rezzed).toBe(rezzed);
    expect(taken.runner.credits).toBe(0);
    expect(taken.corp.credits).toBe(state.corp.credits);
    expect(taken.eventLog.at(-1)?.publicPayload.resolvedEffects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "lose_credits",
          side: "runner",
          amount: 3,
        }),
      ]),
    );
    expect(
      replayEvents(state, taken.eventLog.slice(state.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(taken),
    });
  },
);

it("spends an action and gains three only after a bound private ICE discard without drawing", () => {
  const f = corpDrawDiscardFixture({ source: CARD });
  exactCorpHand(f.state, [628]);
  expect(
    getLegalActions(f.state, "corp").some(
      (a) => a.type === "activated_card_ability" && a.source === f.sourceId,
    ),
  ).toBe(false);
  const [nonIce, ice] = exactCorpHand(f.state, [628, 635]);
  const opened = activateCorpDrawDiscard(f.state, f.sourceId);
  expect(opened.corp.clicks).toBe(f.state.corp.clicks - 1);
  expect(opened.corp.credits).toBe(f.state.corp.credits);
  expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
  expect(opened.pendingChoice?.options.map((o) => o.value)).toEqual([ice]);
  const done = applyChoices(opened, "corp", [ice!]);
  expect(done.corp.rd).toEqual(f.state.corp.rd);
  expect(done.corp.hq).toEqual([nonIce]);
  expect(done.corp.archives).toContain(ice);
  expect(done.cardInstances[ice!]!.faceup).toBe(false);
  expect(done.corp.credits).toBe(f.state.corp.credits + 3);
  expect(JSON.stringify(done.eventLog.at(-1)?.publicPayload)).not.toContain(
    ice,
  );
  assertCorpDiscardReplay(f.state, done);
});
