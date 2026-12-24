import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../index";
import { activatedTagRemovalFixture } from "../test-fixtures/activated-tag-removal-fixture";
import { configureCardRuntimeBootstrap } from "../game/engine-runtime-internal/card-runtime-bootstrap";
import {
  activatedAbilityForLegalAction,
  validateActivatedCardImplementationAbility,
} from "./card-implementation-runtime-activated-validation";

function fixture(tags: number) {
  const { state, source } = activatedTagRemovalFixture(tags);
  const actions = getLegalActions(state, "runner").filter(
    (a) => a.type === "activated_card_ability" && a.source === source,
  );
  return { state, source, actions };
}

it.each([0, 1, 2, 3, 5])(
  "binds exact legal amounts for Danshi at %i tags",
  (tags) => {
    const { state, source, actions } = fixture(tags);
    const expected = tags === 0 ? [] : [0, 1, 2, 3].filter((n) => n <= tags);
    expect(actions.map((a) => a.payload?.removeTagAmount).sort()).toEqual(
      expected,
    );
    expect(new Set(actions.map((a) => a.actionId)).size).toBe(expected.length);
    for (const action of actions) {
      const amount = Number(action.payload?.removeTagAmount);
      expect(action.executionParameters).toEqual({ removeTagAmount: amount });
      expect(action.payload).toMatchObject({
        cardImplementationTagMode: "up_to_amount",
        cardImplementationTagAmount: amount,
        cardImplementationTrashSourceCost: true,
      });
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      if (!result.ok) throw Error(JSON.stringify(result.error));
      const after = result.state;
      expect(after.runner.tags).toBe(tags - amount);
      expect(after.runner.credits).toBe(state.runner.credits);
      expect(after.runner.clicks).toBe(state.runner.clicks - 1);
      expect(after.runner.heap).toContain(source);
      expect(after.runner.rig.resources).not.toContain(source);
      expect(after.cardInstances[source]?.zone).toEqual({ side: "runner", zone: "heap" });
      const afterHash = hashState(after);
      expect(
        applyAction(after, {
          matchId: after.matchId,
          side: "runner",
          actionId: action.actionId,
          clientKnownStateVersion: after.stateVersion,
        }).ok,
      ).toBe(false);
      expect(hashState(after)).toBe(afterHash);
      for (const side of ["corp", "runner"] as const) {
        expect(
          getPlayerView(after, side).publicEvents.at(-1)?.publicPayload,
        ).toMatchObject({
          sourceDefinitionId: 370,
          sourceTrashed: true,
          removedTags: amount,
          runnerTagsAfter: tags - amount,
          resolvedEffects: expect.arrayContaining([
            expect.objectContaining({
              kind: "remove_tags",
              amount,
              sourceDefinitionId: 370,
            }),
          ]),
        });
      }
      const replay = replayEvents(
        state,
        after.eventLog.slice(state.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(after));
    }
  },
);

it("rejects a stale maximum after the tag count changes", () => {
  const { state, actions } = fixture(3);
  const maximum = actions.find((a) => a.payload?.removeTagAmount === 3)!;
  state.runner.tags = 2;
  const before = hashState(state);
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: maximum.actionId,
      clientKnownStateVersion: state.stateVersion,
    }).ok,
  ).toBe(false);
  expect(hashState(state)).toBe(before);
});

it("rejects missing, inconsistent and out-of-range tag amounts before paying costs", () => {
  const { state, actions } = fixture(5);
  const action = actions.find((a) => a.payload?.removeTagAmount === 2)!;
  const deps = configureCardRuntimeBootstrap().cardImplementationRuntimeDeps;
  const before = hashState(state);
  for (const amount of [undefined, -1, 0.5, 4, NaN, 1, 2]) {
    const bad = { ...action, payload: { ...action.payload } };
    if (amount === 2) bad.executionParameters = { removeTagAmount: 0 };
    else if (amount === undefined) delete bad.payload.removeTagAmount;
    else {
      bad.payload.removeTagAmount = amount;
      if (amount !== 1) bad.payload.cardImplementationTagAmount = amount;
    }
    expect(() =>
      validateActivatedCardImplementationAbility(
        deps,
        state,
        bad,
        activatedAbilityForLegalAction(deps, state, bad)!,
      ),
    ).toThrow(expect.objectContaining({ code: "TAG_SELECTION_INVALID" }));
    expect(hashState(state)).toBe(before);
  }
});
