import { expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  withEngineFactFrame,
  withEngineFactFrameForState,
} from "../index";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { findCurrentLegalAction } from "./legal-actions";
import {
  invalidateEngineFactFrame,
  readEngineFactInFrame,
} from "./engine-fact-frame";

function mainState(): GameState {
  let state = createGameAfterSetup({
    seed: "native-fact-frame",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [{ id: 406, quantity: 40 }],
    },
  });
  state.corp.credits = 20;
  for (const type of ["mandatory_draw", "install_card"] as const) {
    const action = getLegalActions(state, "corp").find(
      (offered) => offered.type === type,
    )!;
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw new Error(result.error.message);
    state = result.state;
  }
  return state;
}

it("keeps native payments fresh even when a caller changes funding without changing StateVersion", () => {
  const state = mainState();
  withEngineFactFrame(() => {
    const advance = getLegalActions(state, "corp").find(
      (action) => action.type === "advance_card",
    )!;
    expect(advance).toBeDefined();
    expect(getPlayerView(state, "corp").own.credits).toBe(20);
    state.corp.credits = 0;
    expect(getPlayerView(state, "corp").own.credits).toBe(0);
    expect(
      getLegalActions(state, "corp").some(
        (action) => action.type === "advance_card",
      ),
    ).toBe(false);
    const beforeRejected = structuredClone(state);
    expect(
      applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: advance.actionId,
        clientKnownStateVersion: state.stateVersion,
      }).ok,
    ).toBe(false);
    expect(state).toEqual(beforeRejected);
  });
});

it("isolates cached offers and views from caller edits and keeps both player sides distinct", () => {
  const state = mainState();
  const expectedCorp = getPlayerView(state, "corp", { publicEventLimit: 0 });
  const expectedRunner = getPlayerView(state, "runner", {
    publicEventLimit: 0,
  });
  withEngineFactFrame(() => {
    const actions = getLegalActions(state, "corp");
    actions[0]!.label = "caller edit";
    expect(getLegalActions(state, "corp")[0]!.label).not.toBe("caller edit");
    const view = getPlayerView(state, "corp", { publicEventLimit: 0 });
    view.own.credits = 999;
    expect(getPlayerView(state, "corp", { publicEventLimit: 0 })).toEqual(
      expectedCorp,
    );
    expect(getPlayerView(state, "runner", { publicEventLimit: 0 })).toEqual(
      expectedRunner,
    );
    expect(expectedRunner.opponent).not.toHaveProperty("gripOrHq");
    expect(() =>
      getPlayerView(state, "corp", {
        publicEventLimit: null as unknown as number,
      }),
    ).toThrow(/public event limit/);
  });
});

it("releases facts after each synchronous frame and invalidates a changed native host", () => {
  const state = mainState();
  let calls = 0;
  const read = () =>
    readEngineFactInFrame(state, "fixture", () => ({
      nativeRevision: ++calls,
    }));
  withEngineFactFrame(() => {
    expect(read().nativeRevision).toBe(1);
    expect(read().nativeRevision).toBe(1);
    invalidateEngineFactFrame();
    expect(read().nativeRevision).toBe(2);
  });
  withEngineFactFrame(() => expect(read().nativeRevision).toBe(3));
});

it("isolates single-offer reads before and after the frame is populated", () => {
  const state = mainState();
  const expected = getLegalActions(state, "corp").find(
    (offer) => offer.type === "advance_card",
  )!;
  withEngineFactFrame(() => {
    for (let read = 0; read < 2; read += 1) {
      const selected = findCurrentLegalAction(state, "corp", expected.actionId)!;
      expect(selected).toEqual(expected);
      selected.costs.push({ credits: 999 });
    }
    expect(getLegalActions(state, "corp")).toContainEqual(expected);
    state.corp.credits = 0;
    expect(
      findCurrentLegalAction(state, "corp", expected.actionId),
    ).toBeUndefined();
  });
});

it("invalidates in-place edits to history, hidden zones and ordered records at the same StateVersion", () => {
  const state = mainState();
  const version = state.stateVersion;
  let calls = 0;
  const read = () => readEngineFactInFrame(state, "revision", () => ++calls);
  withEngineFactFrame(() => {
    expect(read()).toBe(1);
    expect(read()).toBe(1);
    // Simulate a faulty owner ignoring the readonly event contract.
    const payload = state.eventLog[0]!.publicPayload as Record<string, unknown>;
    payload.source = "changed-in-place";
    expect(read()).toBe(2);
    state.eventLog.reverse();
    expect(read()).toBe(3);
    state.corp.rd.reverse();
    expect(read()).toBe(4);
    const first = Object.keys(state.cardInstances)[0]!;
    const instance = state.cardInstances[first]!;
    delete state.cardInstances[first];
    state.cardInstances[first] = instance;
    expect(read()).toBe(5);
    expect(state.stateVersion).toBe(version);
  });
});

it("rejects a producer that mutates a nested source and never stores its result", () => {
  const state = mainState();
  withEngineFactFrame(() => {
    expect(() =>
      readEngineFactInFrame(state, "mutation", () => {
        const payload = state.eventLog[0]!.publicPayload as Record<
          string,
          unknown
        >;
        payload.source = "producer-mutated-history";
        return "must-not-be-cached";
      }),
    ).toThrow("engine_fact_producer_mutated_source_state");
    expect(readEngineFactInFrame(state, "mutation", () => "fresh")).toBe(
      "fresh",
    );
  });
});

it("isolates shared forecast history while checking reordered, replaced and appended events", () => {
  const state = mainState();
  const first = state.eventLog[0]!;
  const detail = { nested: [1] };
  state.eventLog[0] = Object.freeze({ ...first, privatePayload: { corp: { detail } } });
  withEngineFactFrameForState(state, (source) => {
    const copied = source.eventLog[0]!;
    const frozen = copied.privatePayload!.corp!.detail as typeof detail;
    expect(() => frozen.nested.push(2)).toThrow(TypeError);
    detail.nested.push(2);
    expect(frozen.nested).toEqual([1]);

    const next = { ...source, eventLog: source.eventLog.slice() };
    let reads = 0;
    const read = () => readEngineFactInFrame(next, "revision", () => ++reads);
    expect(read()).toBe(1);
    expect(read()).toBe(1);
    next.eventLog.reverse();
    expect(read()).toBe(2);
    next.eventLog.push(structuredClone(first));
    expect(read()).toBe(3);
    const payload = next.eventLog.at(-1)!.publicPayload as Record<string, unknown>;
    payload.source = "appended event changed";
    expect(read()).toBe(4);
    next.eventLog[0] = { ...copied, type: "replaced" };
    expect(read()).toBe(5);
  });
  expect(detail.nested).toEqual([1, 2]);
});
