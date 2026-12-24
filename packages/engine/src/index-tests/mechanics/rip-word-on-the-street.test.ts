import { expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import { bindMatchActionOffer } from "../../game/player-offer";
import { apply } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  derek,
  wordFixture,
} from "../../../../../tests/cards/word-on-the-street/fixture";

const begin = (f: ReturnType<typeof wordFixture>) =>
  apply(f.state, "runner", (a) => a.source === f.source);
function resolve(state: ReturnType<typeof begin>, selected: string[]) {
  const choice = state.pendingChoice!;
  const offer = buildMatchPlayerOffer(
    getPlayerView(state, "runner"),
  ).legalActions.find((a) => a.type === "resolve_choice")!;
  const b = bindMatchActionOffer(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: offer.actionId,
    selectedChoices: {
      choiceId: choice.stateVersion + 1,
      selectedOptionIds: selected.map(
        (id) => choice.options.findIndex((o) => o.value === id) + 1,
      ),
    },
    clientKnownStateVersion: state.stateVersion,
    clientKnownMatchVersion: 1,
    idempotencyKey: "word-selection",
  });
  return "action" in b ? applyAction(state, b.action) : b;
}

it("takes up to three exact cyberpunk copies, publicly reveals only moved results, and deterministically shuffles", () => {
  const f = wordFixture();
  const offered = begin(f);
  expect(offered.runner.credits).toBe(0);
  expect(offered.pendingChoice).toMatchObject({
    minSelections: 0,
    maxSelections: 3,
  });
  expect(
    offered
      .pendingChoice!.options.filter((o) => o.selectable !== false)
      .map((o) => o.value),
  ).toEqual(f.targets);
  expect(getPlayerView(offered, "corp").pendingChoice).toBeUndefined();
  expect(resolve(offered, [f.control])).toMatchObject({
    errorCode: "ERR_INVALID_CHOICE",
  });
  expect(resolve(offered, f.targets)).toMatchObject({ ok: false });
  const picked = f.targets.slice(1);
  const result = resolve(offered, picked);
  if (!("ok" in result) || !result.ok) throw Error(JSON.stringify(result));
  const next = result.state;
  expect(next.runner.grip).toEqual(expect.arrayContaining(picked));
  expect(next.runner.stack.slice().sort()).toEqual(offered.runner.stack.filter((id) => !picked.includes(id)).sort());
  for (const id of picked) expect(next.cardInstances[id]!.zone).toEqual({ side: "runner", zone: "grip" });
  expect(next.runner.stack).toContain(f.targets[0]);
  expect(next.runner.grip).not.toContain(f.targets[0]);
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(next, side).publicEvents;
    const facts = events.at(-1)!.publicPayload;
    expect(facts).toMatchObject({
      selectedCount: 3,
      movedCardCount: 3,
      revealedCount: 3,
      revealedCardDefinitionIds: [derek, derek, derek].join(","),
      shufflePerformed: true,
    });
    expect(JSON.stringify(events.slice(-2))).not.toContain(f.control);
  }
  expect(
    replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(next));
  const repeat = resolve(offered, picked);
  if (!("ok" in repeat) || !repeat.ok) throw Error(JSON.stringify(repeat));
  expect(hashState(repeat.state)).toBe(hashState(next));
});

it.each([0, 2])(
  "allows an empty selection and still shuffles with %i matches",
  (copyCount) => {
    const f = wordFixture(copyCount);
    const offered = begin(f);
    expect(offered.pendingChoice?.maxSelections).toBe(copyCount);
    const result = resolve(offered, []);
    if (!("ok" in result) || !result.ok) throw Error(JSON.stringify(result));
    expect(result.state.runner.grip).not.toContain(f.source);
    expect(result.state.runner.stack).toEqual(
      expect.arrayContaining(f.targets),
    );
    expect(
      getPlayerView(result.state, "corp").publicEvents.at(-1)!.publicPayload,
    ).toMatchObject({ selectedCount: 0, shufflePerformed: true });
  },
);

it("can install the retrieved Derek normally and count him for the existing Teamwork event", () => {
  const f = wordFixture(1, true);
  f.state.runner.credits = 2;
  const offered = begin(f);
  const result = resolve(offered, f.targets);
  if (!("ok" in result) || !result.ok) throw Error(JSON.stringify(result));
  const installed = apply(
    result.state,
    "runner",
    (a) => a.source === f.targets[0] && a.type === "install_card",
  );
  expect(installed.runner.credits).toBe(0);
  expect(installed.runner.rig.resources).toContain(f.targets[0]);
  const paid = apply(installed, "runner", (a) => a.source === f.teamwork);
  expect(paid.runner.credits).toBe(1);
});
