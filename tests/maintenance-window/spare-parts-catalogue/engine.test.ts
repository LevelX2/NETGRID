import { expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
} from "../../../packages/engine/src/index";
import {
  add,
  fixture,
  play,
  choose,
  installOption,
  apply,
  offer,
  assertReplay,
} from "./fixture";

it("searches without affordability gating, reveals only the result, shuffles, and installs that exact hardware on the last click", () => {
  const initial = fixture();
  add(initial, "R&D Interface", "other");
  const search = play(initial);
  expect(search.runner.credits).toBe(4);
  expect(search.runner.clicks).toBe(0);
  expect(search.pendingChoice?.cardSearchPresentation).toMatchObject({
    selectableFilter: "hardware",
    installFoundCard: true,
  });
  const result = choose(search, ["card_found"]);
  expect(result.runner.grip).toContain("found");
  expect(result.randomCounter).toBeGreaterThan(search.randomCounter);
  expect(result.pendingChoice?.options.map((o) => o.value)).toEqual(["found"]);
  const event = getPlayerView(result, "corp").publicEvents.at(-1)!;
  expect(event.publicPayload.publicRevealDefinitionId).toBe(
    initial.cardInstances.found!.definitionId,
  );
  expect(getPlayerView(result, "corp").pendingChoice).toBeUndefined();
  const restored = JSON.parse(JSON.stringify(result));
  expect(hashState(restored)).toBe(hashState(result));
  expect(getPlayerView(restored, "runner")).toEqual(
    getPlayerView(result, "runner"),
  );
  expect(
    result.pendingChoice!.options[0]!.metadata?.installPoolCreditCost,
  ).toBe(4);
  const final = choose(restored, [installOption(restored, "found")]);
  expect(final.runner.rig.hardware).toContain("found");
  expect(final.runner.grip).toContain("other");
  expect(final.runner.credits).toBe(0);
  expect(final.runner.clicks).toBe(0);
  expect(final.pendingChoice).toBeUndefined();
  expect(final.pendingRunnerDrawInstall).toBeUndefined();
  expect(final.randomCounter).toBe(result.randomCounter);
  assertReplay(initial, final);
});

it.each([1, 5])(
  "keeps the hardware without another payment with %i starting credits",
  (credits) => {
    const initial = fixture(credits);
    let state = choose(play(initial), ["card_found"]);
    if (credits === 5) state = choose(state, []);
    expect(state.runner.grip).toContain("found");
    expect(state.runner.credits).toBe(credits - 1);
    expect(state.runner.rig.hardware).not.toContain("found");
    expect(state.pendingChoice).toBeUndefined();
    expect(state.pendingRunnerDrawInstall).toBeUndefined();
    assertReplay(initial, state);
  },
);

it("allows null selection and still shuffles without an install offer", () => {
  const initial = fixture();
  const search = play(initial);
  const state = choose(search, []);
  expect(state.randomCounter).toBeGreaterThan(search.randomCounter);
  expect(state.runner.stack).toContain("found");
  expect(state.pendingChoice).toBeUndefined();
  assertReplay(initial, state);
});

it("finds decks and chips, replaces an old deck and runs the normal install lifecycle permanently", () => {
  let initial = fixture(40);
  initial.runner.clicks = 2;
  add(initial, 334, "old_deck");
  initial.cardInstances.found!.definitionId = 334;
  initial = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "install_card" && a.source === "old_deck",
    ),
  );
  const searched = play(initial);
  expect(
    searched
      .pendingChoice!.options.filter((o) => o.selectable !== false)
      .map((o) => o.value),
  ).toContain("found");
  expect(
    searched
      .pendingChoice!.options.filter((o) => o.selectable !== false)
      .some((o) => initial.cardInstances[o.value]!.definitionId === 357),
  ).toBe(true);
  let state = choose(searched, ["card_found"]);
  state = choose(state, [installOption(state, "found")]);
  expect(state.runner.rig.hardware).toContain("found");
  expect(state.runner.rig.hardware).not.toContain("old_deck");
  expect(state.runner.heap).toContain("old_deck");
  expect(state.runner.credits).toBe(initial.runner.credits - 11);
  expect(state.eventLog.at(-1)!.publicPayload.deckUniqueReplacement).toBe(true);
  expect(getPlayerView(state, "runner").own.memoryLimit).toBe(6);
  state = apply(
    state,
    offer(state, "runner", (a) => a.type === "end_turn"),
  );
  expect(state.runner.rig.hardware).toContain("found");
  assertReplay(initial, state);
});

it("rejects a different hand instance and a stale choice without paying", () => {
  const initial = fixture();
  add(initial, "R&D Interface", "other");
  const search = play(initial);
  const state = choose(search, ["card_found"]);
  const action = offer(state, "runner", (a) => a.type === "resolve_choice");
  const invalid = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: ["card_other"],
    },
  });
  expect(invalid.ok).toBe(false);
  expect(state.runner.credits).toBe(4);
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: search.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [],
      },
    }).ok,
  ).toBe(false);
});
