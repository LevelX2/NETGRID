import { expect, it } from "vitest";
import { cardSpec as underTheCounter } from "../../../packages/cards/src/specs/maintenance-window/mw_r26_data-delivery.card-spec";
import { cardSpec as city } from "../../../packages/cards/src/specs/maintenance-window/mw_r18_night-desk.card-spec";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import {
  actionFor,
  apply,
  choice,
  fixture,
  installDesk,
  moveToGrip,
  putCitySurveillanceInPlay,
} from "./fixture";

const eventDraw = underTheCounter.engine.abilities[0]!.effects.find(
  (e) => e.kind === "draw_cards",
)!.amount;
const eventCost = underTheCounter.engine.characteristics.playCost.credits;
const activationDraw = city.engine.abilities[0]!.effects[0]!.amount;
const installCost = city.engine.characteristics.numeric.installCost;

function replayMatches(
  before: ReturnType<typeof fixture>,
  after: ReturnType<typeof fixture>,
) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok, JSON.stringify(replay)).toBe(true);
  if (replay.ok) expect(hashState(replay.state)).toBe(hashState(after));
}

it.each([0, 5, 6])(
  "does not finance For Services Rendered from its own payout at %s credits",
  (credits) => {
    expect(actionFor(fixture(632, credits), 632, "play_event")).toBeUndefined();
  },
);
it.each([7, 12])(
  "pays seven first, gains twelve once, and spends one action at %s",
  (credits) => {
    const before = fixture(632, credits),
      action = actionFor(before, 632, "play_event")!;
    expect(action.costs).toEqual([{ clicks: 1, credits: 7 }]);
    expect(action.payload?.gainCreditsAmount).toBe(12);
    const after = apply(before, action);
    expect(after.runner.credits).toBe(credits + 5);
    expect(after.runner.clicks).toBe(before.runner.clicks - 1);
    expect(after.runner.heap).toContain(action.source);
    expect(after.randomCounter).toBe(before.randomCounter);
    replayMatches(before, after);
    expect(hashState(apply(before, action))).toBe(hashState(after));
  },
);

it.each([632, 633, 634])(
  "revalidates source action, side and StateVersion for %s",
  (definitionId) => {
    const state = fixture(definitionId, 10),
      type = definitionId === 634 ? "install_card" : "play_event",
      action = actionFor(state, definitionId, type)!;
    const before = hashState(state);
    for (const binding of [
      { side: "corp" as const, version: state.stateVersion },
      { side: "runner" as const, version: state.stateVersion - 1 },
    ]) {
      expect(
        applyAction(state, {
          matchId: state.matchId,
          side: binding.side,
          actionId: action.actionId,
          clientKnownStateVersion: binding.version,
        }).ok,
      ).toBe(false);
      expect(hashState(state)).toBe(before);
    }
    if (definitionId === 633) state.runner.clicks = 0;
    else state.runner.credits = 0;
    const broke = hashState(state);
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(broke);
  },
);

it("draws two private cards for zero credits and one action", () => {
  const before = fixture(633, 0),
    action = actionFor(before, 633, "play_event")!,
    top = before.runner.stack.slice(0, eventDraw);
  expect(action.costs).toEqual([{ clicks: 1, credits: 0 }]);
  expect(action.payload?.projectedGrossDrawCount).toBe(2);
  const after = apply(before, action);
  expect(after.runner.credits).toBe(0);
  expect([...after.runner.grip].sort()).toEqual(
    [...before.runner.grip.filter((id) => id !== action.source), ...top].sort(),
  );
  expect(after.runner.clicks).toBe(before.runner.clicks - 1);
  const opponent = getPlayerView(after, "corp");
  expect(opponent.opponent).not.toHaveProperty("gripOrHq");
  for (const id of top)
    expect(JSON.stringify(after.eventLog.at(-1)!.publicPayload)).not.toContain(
      '"' + id + '"',
    );
  expect(after.randomCounter).toBe(before.randomCounter);
  replayMatches(before, after);
});
it("obeys the Runner's normal finite-stack draw rule", () => {
  const state = fixture(633, 1),
    removed = state.runner.stack.splice(1);
  for (const id of removed) {
    state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    state.cardInstances[id]!.faceup = true;
    state.runner.heap.push(id);
  }
  const after = apply(state, actionFor(state, 633, "play_event")!);
  expect(after.runner.stack).toHaveLength(0);
  expect(after.runner.grip).toHaveLength(1);
  expect(after.winner).toBeNull();
  expect(after.runner.credits).toBe(state.runner.credits - eventCost);
  replayMatches(state, after);
});
it("keeps ordinary end-turn hand-limit choices after the draw event", () => {
  const state = fixture(633, 2);
  for (let i = 0; i < 7 - eventDraw; i++)
    moveToGrip(
      state,
      state.cardInstances[state.runner.stack[0]!]!.definitionId,
    );
  const drawn = apply(state, actionFor(state, 633, "play_event")!);
  expect(drawn.runner.grip).toHaveLength(7);
  const cleanup = apply(
    drawn,
    getLegalActions(drawn, "runner").find((a) => a.type === "end_turn")!,
  );
  expect(cleanup.timingPoint).toBe("runner_discard.select_cards");
  expect(cleanup.pendingChoice).toMatchObject({
    minSelections: 2,
    maxSelections: 2,
  });
  const before = hashState(cleanup),
    resolve = getLegalActions(cleanup, "runner").find(
      (action) => action.type === "resolve_choice",
    )!;
  expect(
    applyAction(cleanup, {
      matchId: cleanup.matchId,
      side: "runner",
      actionId: resolve.actionId,
      clientKnownStateVersion: cleanup.stateVersion,
      selectedChoices: {
        choiceId: cleanup.pendingChoice!.choiceId,
        selectedOptionIds: [cleanup.pendingChoice!.options[0]!.id],
      },
    }).ok,
  ).toBe(false);
  expect(hashState(cleanup)).toBe(before);
});

it("installs The City Never Sleeps once and pays one action per separate two-card activation", () => {
  const state = fixture(634, 3),
    install = actionFor(state, 634, "install_card")!;
  expect(install.costs).toEqual([{ clicks: 1, credits: 3 }]);
  const ready = apply(state, install),
    draw = actionFor(ready, 634, "activated_card_ability")!;
  expect(ready.runner.credits).toBe(0);
  expect(ready.runner.rig.resources).toContain(install.source);
  expect(draw.costs).toEqual([{ clicks: 1 }]);
  const once = apply(ready, draw),
    twice = apply(once, actionFor(once, 634, "activated_card_ability")!);
  expect(once.runner.grip).toHaveLength(ready.runner.grip.length + 2);
  expect(twice.runner.grip).toHaveLength(ready.runner.grip.length + 4);
  expect(twice.runner.credits).toBe(0);
  expect(twice.runner.clicks).toBe(1);
  expect(twice.runner.rig.resources).toContain(install.source);
  replayMatches(state, twice);
});
it("does not add two installed copies to one activation or expose a main-phase ability during a run", () => {
  let state = fixture(634, 6);
  moveToGrip(state, 634);
  state = installDesk(installDesk(state));
  const after = apply(state, actionFor(state, 634, "activated_card_ability")!);
  expect(after.runner.grip).toHaveLength(2);
  const inRun = apply(
    after,
    getLegalActions(after, "runner").find((a) => a.type === "start_run")!,
  );
  expect(actionFor(inRun, 634, "activated_card_ability")).toBeUndefined();
});

it.each([633, 634])(
  "uses the existing per-card draw-tax choices for %s and preserves replay",
  (definitionId) => {
    let state = fixture(
      definitionId,
      definitionId === 633 ? eventCost : installCost,
    );
    if (definitionId === 634) state = installDesk(state);
    putCitySurveillanceInPlay(state);
    const before = structuredClone(state),
      count = definitionId === 633 ? eventDraw : activationDraw;
    state = apply(
      state,
      actionFor(
        state,
        definitionId,
        definitionId === 633 ? "play_event" : "activated_card_ability",
      )!,
    );
    const resolve = getLegalActions(state, "runner").find(
        (action) => action.type === "resolve_choice",
      )!,
      unchanged = hashState(state);
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: resolve.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: {
          choiceId: state.pendingChoice!.choiceId,
          selectedOptionIds: ["pay_credit"],
        },
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(unchanged);
    for (let i = 0; i < count; i++) {
      expect(state.pendingChoice?.presentationKey).toBe("runner_draw_tax");
      expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
      state = choice(state, "take_tag");
    }
    expect(state.runner.tags).toBe(count);
    expect(state.runner.grip).toHaveLength(count);
    expect(state.runner.credits).toBe(0);
    replayMatches(before, state);
  },
);

it("keeps Crash Everett's actual private replacement choice on the draw event", () => {
  let state = fixture(633, 3);
  const crash = moveToGrip(state, 369);
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "install_card" && a.source === crash,
    )!,
  );
  const before = structuredClone(state);
  state = apply(state, actionFor(state, 633, "play_event")!);
  expect(state.pendingChoice?.side).toBe("runner");
  expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
  expect(state.pendingChoice?.options).toHaveLength(2 * (eventDraw + 1));
  const option = state.pendingChoice!.options.find((option) =>
    option.id.startsWith("top_"),
  )!;
  state = choice(state, option.id);
  expect(state.runner.grip).toHaveLength(eventDraw);
  expect(state.runner.stack).toHaveLength(
    before.runner.stack.length - eventDraw,
  );
  replayMatches(before, state);
});

it.each([633, 634])(
  "pays the actual per-card draw taxes without tags for %s",
  (definitionId) => {
    const count = definitionId === 633 ? eventDraw : activationDraw;
    const cost = definitionId === 633 ? eventCost : installCost;
    let state = fixture(definitionId, cost + count);
    if (definitionId === 634) state = installDesk(state);
    putCitySurveillanceInPlay(state);
    const before = structuredClone(state);
    state = apply(
      state,
      actionFor(
        state,
        definitionId,
        definitionId === 633 ? "play_event" : "activated_card_ability",
      )!,
    );
    for (let i = 0; i < count; i++) state = choice(state, "pay_credit");
    expect(state.runner.tags).toBe(0);
    expect(state.runner.credits).toBe(0);
    expect(state.runner.grip).toHaveLength(count);
    replayMatches(before, state);
  },
);

it("keeps the existing empty-stack and zero-action rules for The City Never Sleeps", () => {
  let state = installDesk(fixture(634, 3));
  for (const id of state.runner.stack) {
    state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    state.cardInstances[id]!.faceup = true;
    state.runner.heap.push(id);
  }
  state.runner.stack = [];
  const action = actionFor(state, 634, "activated_card_ability")!,
    after = apply(state, action);
  expect(action.payload?.projectedGrossDrawCount).toBe(0);
  expect(after.runner.grip).toHaveLength(0);
  expect(after.runner.clicks).toBe(state.runner.clicks - 1);
  expect(after.winner).toBeNull();
  replayMatches(state, after);
  state.runner.clicks = 0;
  expect(actionFor(state, 634, "activated_card_ability")).toBeUndefined();
  expect(
    applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    }).ok,
  ).toBe(false);
});
