import { expect, it } from "vitest";
import { getPublicCardView } from "../../../packages/cards/src/server/index";
import { authoredCardSpecByDefinitionId } from "../../../packages/cards/src/editor/index";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import {
  apply,
  choice,
  encounter,
  installed,
  offered,
  pay,
  refuse,
} from "./fixture";

it("uses the unchanged two-credit sentry with no inherited rez credit gain", () => {
  const spec = authoredCardSpecByDefinitionId(645)!;
  const view = getPublicCardView(645)!;
  expect(view.localizations!.de.title).toBe("Mungo");
  expect(view.localizations!.en.title).toBe("Mongoose");
  expect(spec.engine.characteristics.numeric.rezCost).toBe(2);
  expect(spec.engine.characteristics.strength).toEqual({
    kind: "fixed",
    value: 2,
  });
  expect(spec.engine.characteristics.subtypes).toEqual(["sentry", "killer"]);
  expect(spec.engine.lifecycle).toBeUndefined();
  const { before, state } = installed();
  expect(
    state.corp.servers.find((server) => server.id === "rd")!.ice,
  ).toHaveLength(1);
  const after = encounter();
  expect(after.corp.credits).toBe(state.corp.credits - 2);
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (replay.ok) expect(hashState(replay.state)).toBe(hashState(state));
});

it.each([2, 3])(
  "pays exactly two at %s credits, retains the program and continues the run",
  (credits) => {
    const before = encounter();
    before.runner.credits = credits;
    const action = pay(before);
    expect(action.costs).toEqual([{ credits: 2 }]);
    const after = apply(before, action);
    expect(after.runner.credits).toBe(credits - 2);
    expect(after.runner.rig.programs).toEqual(before.runner.rig.programs);
    expect(after.run).toBeDefined();
    expect(after.pendingChoice).toBeUndefined();
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(hashState(replay.state)).toBe(hashState(after));
  },
);

it.each([0, 1])(
  "at %s credits offers no funded payment; the Corp chooses the program and the run stays alive",
  (credits) => {
    let state = encounter([266, 224]);
    state.runner.credits = credits;
    expect(
      getLegalActions(state, "runner").some(
        (a) => a.payOrTrashProgramSubroutineIndexes?.join(",") === "0",
      ),
    ).toBe(false);
    const target = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]!.definitionId === 266,
    )!;
    const other = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]!.definitionId === 224,
    )!;
    const before = state;
    state = apply(state, refuse(state));
    expect(state.pendingChoice!.side).toBe("corp");
    state = choice(state, `card_${target}`);
    expect(state.runner.heap).toContain(target);
    expect(state.runner.rig.programs).toContain(other);
    expect(state.runner.credits).toBe(credits);
    expect(state.run).toBeDefined();
    expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(hashState(replay.state)).toBe(hashState(state));
  },
);

it("passes an empty rig without payment, program loss or a new end-the-run effect", () => {
  const before = encounter([]);
  before.runner.credits = 0;
  const after = apply(before, refuse(before));
  expect(after.runner.credits).toBe(0);
  expect(after.runner.heap).toEqual(before.runner.heap);
  expect(after.pendingChoice).toBeUndefined();
  expect(after.run).toBeDefined();
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
});

it.each([{ programs: [266] }, { programs: [266, 224] }])(
  "uses normal Raptor pump and break costs with rig $programs",
  ({ programs }) => {
    let state = encounter(programs);
    const credits = state.runner.credits;
    const pump = getLegalActions(state, "runner").find(
      (a) =>
        a.type === "pump_breaker" &&
        state.cardInstances[a.source]?.definitionId === 266,
    );
    if (programs.length === 1) {
      expect(pump).toBeDefined();
      state = apply(state, pump!);
    }
    const breaker = offered(
      state,
      "runner",
      (a) =>
        a.type === "break_subroutine" &&
        state.cardInstances[a.source]?.definitionId === 266,
    );
    state = apply(state, breaker);
    state = apply(state, refuse(state));
    expect(state.runner.credits).toBe(
      credits - (programs.length === 1 ? 3 : 2),
    );
    expect(state.runner.rig.programs).toHaveLength(programs.length);
    expect(state.pendingChoice).toBeUndefined();
  },
);

it("charges each real Mongoose in a two-ICE run separately and replays both payments", () => {
  let state = encounter([224], 2);
  state.runner.credits = 6;
  const before = state;
  state = apply(state, pay(state));
  expect(state.runner.credits).toBe(before.runner.credits - 2);
  const firstIce = before.run!.encounteredIceId;
  for (
    let step = 0;
    step < 8 &&
    (state.run?.phase !== "encounter_ice" ||
      state.run.encounteredIceId === firstIce);
    step++
  ) {
    const rez = getLegalActions(state, "corp").find(
      (a) => a.type === "rez_ice",
    );
    state = apply(
      state,
      rez ??
        offered(
          state,
          "runner",
          (a) => a.type === "continue_run" && a.costs.length === 0,
        ),
    );
  }
  expect(state.run?.phase).toBe("encounter_ice");
  expect(state.run!.encounteredIceId).not.toBe(firstIce);
  state = apply(state, pay(state));
  expect(state.runner.credits).toBe(before.runner.credits - 4);
  expect(state.runner.rig.programs).toHaveLength(1);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (replay.ok) expect(hashState(replay.state)).toBe(hashState(state));
});

it("rejects wrong side, stale state and newly unaffordable payment without mutation", () => {
  const state = encounter();
  const action = pay(state);
  const original = hashState(state);
  const base = {
    matchId: state.matchId,
    side: "runner" as const,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  };
  expect(applyAction(state, { ...base, side: "corp" }).ok).toBe(false);
  expect(
    applyAction(state, {
      ...base,
      clientKnownStateVersion: state.stateVersion - 1,
    }).ok,
  ).toBe(false);
  expect(hashState(state)).toBe(original);
  state.runner.credits = 1;
  const before = hashState(state);
  expect(applyAction(state, base).ok).toBe(false);
  expect(hashState(state)).toBe(before);
});

it("does not reveal unrez identity or the Corp hand to the Runner", () => {
  const { state } = installed();
  const view = getPlayerView(state, "runner");
  const ice = view.servers.find((server) => server.id === "rd")!.ice[0]!;
  expect(ice.known).toBe(false);
  expect(ice.definitionId).toBeUndefined();
  expect(view.opponent).not.toHaveProperty("gripOrHq");
});
