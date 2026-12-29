import { grantRunnerTagAvoidanceForTest } from "../../test-fixtures/runner-tag-avoidance-fixture";
import { localizedCardText } from "../../../../../tests/fixtures/card-localizations";
import { expect, it } from "vitest";
import { getPublicCardView } from "../../../../cards/src/server/index";
import { applyAction, getPlayerView, hashState } from "../../index";
import { addRunnerTagsWithPrevention } from "../../game/damage/damage-core";
import {
  moveRunnerCardToGrip,
  scoreCorpAgendaForTest,
  scoreRunnerAgendaForTest,
  putCorpRootInRemote,
  removeEverywhere,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  fixture,
  receiveTag,
  choice,
  apply,
  offer,
  replay,
} from "../../../../../tests/maintenance-window/emergency-mandate/fixture";

it("registers the bound 5/3 rare agenda and its translations", () => {
  const card = getPublicCardView(724)!;
  expect(card.title).toBe("Emergency Mandate");
  expect(card.localizations!.de.title).toBe("Notfallvollmacht");
  expect(card.numeric).toMatchObject({
    advancementRequirement: 5,
    agendaPoints: 3,
  });
  expect(card.printings[0]?.rarity).toBe("rare");
  expect(card.localizations).toMatchObject({
    de: localizedCardText,
    en: localizedCardText,
    fr: localizedCardText,
  });
});
it.each([1, 2])(
  "resolves %s scored copies separately on voluntary tags, with deterministic public outcomes",
  (copies) => {
    const before = fixture(copies);
    before.runner.tags = 2;
    const after = receiveTag(before);
    expect(after.runner.tags).toBe(3);
    expect(after.runner.grip).toHaveLength(
      before.runner.grip.length - 1 - 2 * copies,
    );
    expect(after.runner.credits).toBe(25);
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    const event = getPlayerView(after, "corp").publicEvents.at(-1)!;
    const damages = event.publicPayload.resolvedEffects?.filter(
      (e) => e.reason === "first_runner_tag_damage",
    );
    expect(damages).toHaveLength(copies);
    expect(damages!.map((e) => e.amount)).toEqual(Array(copies).fill(2));
    expect(new Set(damages!.map((e) => e.sourceCardInstanceId)).size).toBe(
      copies,
    );
    for (const id of after.runner.grip)
      expect(JSON.stringify(event)).not.toContain('"' + id + '"');
    replay(before, after);
  },
);
it("prevents each packet normally and resumes the paid event without charging twice", () => {
  const before = fixture(2, true);
  let state = receiveTag(before);
  expect(state.pendingChoice?.source).toContain("event_modification");
  expect(state.imminentEvent?.source.definitionId).toBe(724);
  const option =
    state.pendingChoice!.options.find(
      (o) => o.id !== "pass" && o.value === 2,
    ) ??
    state.pendingChoice!.options.find((o) =>
      o.id.endsWith("__prevent_amount_2"),
    );
  expect(option).toBeDefined();
  const snapshot = structuredClone(state);
  state = choice(state, option!.id);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.pendingTagDamageReactions).toBeUndefined();
  expect(state.pendingAddTagContinuation).toBeUndefined();
  expect(state.runner.grip).toHaveLength(before.runner.grip.length - 3);
  expect(state.runner.credits).toBe(25);
  expect(state.runner.clicks).toBe(before.runner.clicks - 1);
  replay(before, state);
  replay(snapshot, state);
});
it.each(["corp", "runner"] as const)(
  "counts actual receipt independently of source or tag amount in the %s turn",
  (side) => {
    const state = fixture(1, false, side === "runner");
    const action = offer(state, (a) => a.type === "gain_credit");
    grantRunnerTagAvoidanceForTest(state);
    addRunnerTagsWithPrevention(state, action, 1, "test_receipt");
    expect(state.runnerTagReceiptTurnSerial).toBeUndefined();
    expect(state.runner.tags).toBe(0);
    grantRunnerTagAvoidanceForTest(state);
    const grip = state.runner.grip.length;
    addRunnerTagsWithPrevention(state, action, 3, "test_receipt");
    expect(state.runner.tags).toBe(2);
    expect(state.runner.grip.length).toBe(grip - 2);
    state.runner.tags = 0;
    addRunnerTagsWithPrevention(state, action, 4, "test_receipt");
    expect(state.runner.grip.length).toBe(grip - 2);
  },
);
it("records tags before scoring and never retriggers after prevention or removal within that turn", () => {
  let state = fixture(0, true);
  scoreRunnerAgendaForTest(state, 724);
  putCorpRootInRemote(state, 724);
  state = receiveTag(state);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runner.grip).toHaveLength(5);
  const id = scoreCorpAgendaForTest(state, 724);
  expect(state.corp.scoreArea).toContain(id);
  moveRunnerCardToGrip(state, 165);
  const before = structuredClone(state);
  state = receiveTag(state);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runner.grip.length).toBe(before.runner.grip.length - 1);
  replay(before, state);
});
it("keeps the first receipt consumed after complete prevention and native tag removal", () => {
  const before = fixture(1, true);
  const extra = Object.values(before.cardInstances).find(
    (c) => c.definitionId === 165 && c.zone.zone === "stack",
  )!;
  removeEverywhere(before, extra.instanceId);
  before.runner.grip.push(extra.instanceId);
  extra.zone = { side: "runner", zone: "grip" };
  let state = receiveTag(before);
  expect(
    getPlayerView(state, "runner")
      .publicEvents.at(-1)!
      .publicPayload.resolvedEffects?.filter(
        (e) => e.reason === "first_runner_tag_damage_pending",
      ),
  ).toMatchObject([{ kind: "damage_pending", amount: 2 }]);
  state = choice(
    state,
    state.pendingChoice!.options.find((o) =>
      o.id.endsWith("__prevent_amount_2"),
    )!.id,
  );
  expect(state.runner.grip).toHaveLength(before.runner.grip.length - 1);
  state = apply(
    state,
    offer(state, (a) => a.type === "remove_tag"),
  );
  expect(state.runner.tags).toBe(0);
  state = receiveTag(state);
  expect(state.runner.tags).toBe(1);
  expect(state.runner.grip).toHaveLength(before.runner.grip.length - 2);
  expect(state.pendingChoice).toBeUndefined();
  replay(before, state);
});
it("replaces each copy's packet without recursively retriggering on the replacement tags", () => {
  const before = fixture(2);
  before.eventModificationHarness = {
    damageReplacement: {
      side: "runner",
      tagAmount: 1,
      sourceLabel: "tag_replacement",
    },
  };
  let state = receiveTag(before);
  for (let n = 0; n < 2; n++) {
    expect(state.replacementWindow).toBeDefined();
    state = choice(
      state,
      state.pendingChoice!.options.find((o) => o.id !== "pass")!.id,
    );
  }
  expect(state.runner.tags).toBe(3);
  expect(state.runner.grip).toHaveLength(before.runner.grip.length - 1);
  expect(state.pendingTagDamageReactions).toBeUndefined();
  expect(state.pendingAddTagContinuation).toBeUndefined();
  expect(state.pendingChoice).toBeUndefined();
  expect(state.randomCounter).toBe(before.randomCounter);
  replay(before, state);
});
it("reopens the first-receipt trigger in the next side turn", () => {
  let state = fixture();
  state = receiveTag(state);
  const serial = state.turnSerial!;
  state = apply(
    state,
    offer(state, (a) => a.type === "end_turn"),
  );
  const grip = state.runner.grip.length;
  const action = offer(state, (a) => a.type === "mandatory_draw");
  addRunnerTagsWithPrevention(state, action, 1, "corp_receipt");
  expect(state.turnSerial).toBeGreaterThan(serial);
  expect(state.runner.grip.length).toBe(grip - 2);
});
it("revalidates stale actions and ends the game on the first lethal packet", () => {
  const before = fixture(2);
  before.runner.grip.splice(0, before.runner.grip.length - 2).forEach((id) => {
    before.runner.stack.push(id);
    before.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  });
  moveRunnerCardToGrip(before, 165);
  const action = offer(
    before,
    (a) =>
      a.type === "play_event" &&
      before.cardInstances[a.source]?.definitionId === 165,
  );
  const hash = hashState(before);
  expect(
    applyAction(before, {
      matchId: before.matchId,
      side: action.side,
      actionId: action.actionId,
      clientKnownStateVersion: before.stateVersion - 1,
    }).ok,
  ).toBe(false);
  expect(hashState(before)).toBe(hash);
  const after = apply(before, action);
  expect(after.winner).toBe("corp");
  expect(after.gameEndReason).toBe("flatline");
  expect(after.pendingTagDamageReactions).toBeUndefined();
  replay(before, after);
});
