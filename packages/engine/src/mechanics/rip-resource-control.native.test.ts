import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import { addRezzedCorpRootForTest } from "../test-fixtures/index-test-helpers";
import { apply, applyChoice } from "../test-fixtures/mechanic-smoke-fixtures";
import { expect, it } from "vitest";
import { applyAction, getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../index";
import { previewResourceControlDice, resourceControlFixture, runResourceControlDraw, taggedResourceControlFixture } from "../../../../tests/cards/resource-control/fixture";
import { projectLegalActionTransitionForQuote } from "../game/action-quote-projection";
import { RandomPurposeCode, type GameState } from "@netgrid/shared";

const dice = (state: GameState) => state.eventLog.flatMap((e) => e.publicPayload.resolvedEffects ?? [])
  .filter((e) => e.reason === "resource_control_runner_draw_die");
function replay(before: GameState, end: GameState) {
  expect(validateGameState(end).ok).toBe(true);
  expect(replayEvents(before, end.eventLog.slice(before.eventLog.length)).actualFinalStateHash).toBe(hashState(end));
}
it("keeps the remaining Crash candidates private after a Resource Control discard", () => {
  let selected: ReturnType<typeof resourceControlFixture> | undefined;
  for (let n = 0; n < 50; n++) {
    const f = resourceControlFixture({ tagged: true, seed: "crash-" + n });
    addRunnerHandCard(f.state, "resource-crash", 369);
    f.state.runner.credits = 10;
    f.state = apply(f.state, "runner", a => a.type === "install_card" && a.source === "resource-crash");
    const planned = previewResourceControlDice(f, 4);
    if (planned[0] === 2 && planned.slice(1).every(die => die !== 2)) {
      selected = f;
      break;
    }
  }
  expect(selected).toBeDefined();
  const f = selected!, offered = runResourceControlDraw(f);
  const old = f.state.runner.grip.find(id => id !== f.event)!;
  const fresh = offered.runnerDrawSequence!.drawnCardIds[0]!;
  const sizes: number[] = [];
  for (const card of [old, fresh]) {
    const option = offered.pendingChoice!.options.find(o => o.value === card)!;
    const pending = applyChoice(offered, "runner", option.id);
    expect(pending.pendingChoice!.presentationKey).toBe("crash_draw");
    sizes.push(pending.pendingChoice!.options.length);
    const top = pending.pendingChoice!.options.find(o => o.id.startsWith("top_"))!;
    const end = applyChoice(pending, "runner", top.id);
    for (const side of ["runner", "corp"] as const) {
      const payload = getPlayerView(end, side).publicEvents.at(-1)!.publicPayload;
      expect(payload).toMatchObject({ crashEverettDisposition: "top", drawReplacementSourceDefinitionId: 369 });
      expect(payload).not.toHaveProperty("crashEverettDrawnCardCount");
    }
    replay(f.state, end);
  }
  expect(sizes).toEqual([8, 6]);
});

it.each([1, 3])("rolls once per actual draw and each of two active sources, with %i available cards", (remaining) => {
  let selected: ReturnType<typeof resourceControlFixture> | undefined;
  for (let n = 0; n < 50; n++) {
    const f = resourceControlFixture({ copies: 2, remaining, seed: String(n) });
    const planned = previewResourceControlDice(f, remaining);
    if (planned.includes(1) && (remaining === 1 || planned.includes(2))) { selected = f; break; }
  }
  const f = selected!;
  expect(f).toBeDefined();
  const expected = previewResourceControlDice(f, remaining);
  const end = runResourceControlDraw(f);
  expect(end.runner.stack).toHaveLength(0);
  expect(end.runner.grip).toEqual([...f.state.runner.grip.filter((id) => id !== f.event), ...f.state.runner.stack]);
  expect(end.runner.heap).toContain(f.event);
  for (const id of f.state.runner.stack) expect(end.cardInstances[id]!.zone).toEqual({ side: "runner", zone: "grip" });
  expect(end.pendingChoice).toBeUndefined();
  expect(dice(end).map((e) => e.dieRoll)).toEqual(expected);
  expect(end.randomCounter - f.state.randomCounter).toBe(remaining * 2);
  expect(end.randomDrawRecords.slice(f.state.randomCounter).every((record) => record.purpose[0] === RandomPurposeCode.ResourceControlDrawDie)).toBe(true);
  expect(end.corp.credits).toBe(f.state.corp.credits + expected.filter((r) => r === 1).length);
  replay(f.state, end);
});

it("a tagged 2 suspends before the next actual draw and shows no Grip targets to the Corp", () => {
  const { state, offered, next, planned, option } = taggedResourceControlFixture();
  const selected = offered.pendingChoice!;
  expect(selected).toMatchObject({ side: "runner", visibility: "hidden_info_barrier", presentationKey: "resource_control_discard" });
  expect(offered.runnerDrawSequence?.drawnCardIds).toHaveLength(1);
  expect(getPlayerView(offered, "corp").pendingChoice?.options ?? []).toHaveLength(0);
  expect(dice(offered).map((e) => e.dieRoll)).toEqual([2]);
  const supposed = getLegalActions(offered, "runner").find((a) => a.type === "resolve_choice")!;
  expect(applyAction(offered, {
    matchId: offered.matchId, side: "runner", actionId: supposed.actionId, clientKnownStateVersion: offered.stateVersion - 1,
    selectedChoices: { choiceId: selected.choiceId, selectedOptionIds: [option] },
  }).ok).toBe(false);
  expect(next.runner.heap).toContain(state.runner.grip[0]);
  const discarded = next.eventLog.at(-1)!.publicPayload.resolvedEffects?.find(e => e.reason === "resource_control_runner_draw_discard");
  expect(discarded?.cardDefinitionId).toBe(state.cardInstances[state.runner.grip[0]!]!.definitionId);
  expect(next.pendingChoice).toBeUndefined();
  expect(next.runnerDrawSequence).toBeUndefined();
  expect(dice(next).map((e) => e.dieRoll)).toEqual(planned);
  expect(next.randomCounter - state.randomCounter).toBe(3);
  replay(state, next);
});

it("does not roll for an unrezzed source or predict actual private dice in a projection", () => {
  const f = resourceControlFixture();
  const action = getLegalActions(f.state, "runner").find((a) => a.type === "play_event" && a.source === f.event)!;
  const quoted = projectLegalActionTransitionForQuote(f.state, action);
  expect(quoted.state.randomCounter).toBe(f.state.randomCounter);
  expect(quoted.state.runnerDrawSequence?.resourceControlSources).toEqual(f.sources);
  expect(dice(quoted.state)).toHaveLength(0);
  f.state.cardInstances[f.sources[0]!]!.rezzed = false;
  const unguarded = runResourceControlDraw(f);
  expect(dice(unguarded)).toHaveLength(0);
  expect(unguarded.randomCounter).toBe(f.state.randomCounter);
  replay(f.state, unguarded);
});


it("checks the tag after the earlier City Surveillance decision on the same actual draw", () => {
  let selected: ReturnType<typeof resourceControlFixture> | undefined;
  for (let n = 0; n < 50; n++) {
    const f = resourceControlFixture({ seed: String(n), remaining: 1 });
    if (previewResourceControlDice(f, 1)[0] === 2) { selected = f; break; }
  }
  expect(selected).toBeDefined();
  const f = selected!;
  addRezzedCorpRootForTest(f.state, 525, "r2", "city-surveillance-before-resource");
  const offered = runResourceControlDraw(f);
  expect(offered.pendingChoice!.options.map((entry) => entry.id)).toContain("take_tag");
  expect(dice(offered)).toHaveLength(0);
  const draw = applyChoice(offered, "runner", "take_tag");
  expect(draw.runner.tags).toBe(1);
  expect(draw.runnerDrawSequence?.drawnCardIds).toHaveLength(1);
  expect(draw.pendingChoice!.presentationKey).toBe("resource_control_discard");
  expect(dice(draw).map((receipt) => receipt.dieRoll)).toEqual([2]);
  const ended = applyChoice(draw, "runner", draw.pendingChoice!.options[0]!.id);
  expect(ended.runnerDrawSequence).toBeUndefined();
  replay(f.state, ended);
});
