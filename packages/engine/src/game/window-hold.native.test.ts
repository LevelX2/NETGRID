import { describe, expect, it } from "vitest";
import type {
  CardInstanceId,
  DeckDefinition,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import {
  applyAction,
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { removeFromAllZones } from "./state/zone-mutation";
import { toRunnerTurn } from "../test-fixtures/mechanic-smoke-fixtures";
import {
  hiddenTwin,
  playerOutput,
} from "../test-fixtures/hidden-information-twin";

const corpCards = [415, 521, 525, 547, 559, 449, 570, 15, 124, 596];
const deck = (side: Side, identity: number, ids: number[]): DeckDefinition => ({
  id: `hold-${side}`,
  name: `Hold ${side}`,
  side,
  identity,
  cards: ids.map((id) => ({ id, quantity: 3 })),
});

/** Authored current-rules board: no prior run, no hidden observations or turn effects. */
function fixture(): GameState {
  const state = createGameAfterSetup({
    seed: "window-hold-native",
    corpDeck: deck("corp", 3, corpCards),
    runnerDeck: deck("runner", 587, [270, 277, 298, 191, 198]),
  });
  state.phase = "runner_action_phase";
  state.timingPoint = "runner_action.main";
  state.activeSide = "runner";
  state.corp.clicks = 0;
  state.runner.clicks = 4;
  state.corp.credits = 1;
  state.runner.credits = 10;
  state.eventLog = [];
  return state;
}
function card(state: GameState, definition: number): CardInstanceId {
  return Object.values(state.cardInstances).find(
    (c) =>
      c.definitionId === definition && c.instanceId !== state.corp.identity,
  )!.instanceId;
}
function root(state: GameState, definition: number, rezzed = false) {
  const id = card(state, definition);
  removeFromAllZones(state, id);
  state.corp.servers.push({
    id: "r1",
    label: "Remote 1",
    kind: "remote",
    ice: [],
    root: [id],
  });
  Object.assign(state.cardInstances[id]!, {
    zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
    rezzed,
    faceup: rezzed,
  });
  state.corpDevelopment.continuouslyInstalledCardIds.push(id);
  return id;
}
function step(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  policy?: GameState["reinforcedWindowHold"],
  server = "r1",
) {
  const action = getLegalActions(state, side).find(
    (a) =>
      a.type === type &&
      (type !== "start_run" || a.payload?.serverId === server),
  );
  expect(action, `${side} ${type} at ${state.timingPoint}`).toBeDefined();
  const choice = state.pendingChoice;
  const option =
    choice?.options.find((o) =>
      ["decline", "pass", "done"].includes(String(o.value)),
    ) ?? choice?.options[0];
  const result = applyAction(
    state,
    {
      matchId: state.matchId,
      side,
      actionId: action!.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(choice
        ? {
            selectedChoices: {
              choiceId: choice.choiceId,
              selectedOptionIds: [option!.id],
            },
          }
        : {}),
    },
    policy === undefined
      ? { publicEventsMode: "latest" }
      : { publicEventsMode: "latest", reinforcedWindowHold: policy },
  );
  expect(result.ok, !result.ok ? result.error.message : "").toBe(true);
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
it.each([0, 4])(
  "holds the Runner turn end once with %i actions and no optional card",
  (clicks) => {
    const initial = toRunnerTurn(
      createGameAfterSetup({ seed: "hold-real-runner-turn" }),
    );
    initial.runner.clicks = clicks;
    const closing = step(initial, "runner", "end_turn", { runner: true });
    expect(closing.activeSide).toBe("runner");
    expect(closing.runner.clicks).toBe(0);
    expect(
      getPlayerView(closing, "corp").publicEvents.at(-1)?.publicPayload,
    ).toMatchObject({ runnerEndTurnActionsForgone: clicks });
    expect(getLegalActions(closing, "runner")).toMatchObject([
      {
        type: "end_turn",
        source: "game_rule",
        payload: { runnerEndTurnFinal: true },
      },
    ]);
    expect(getLegalActions(closing, "corp")).toEqual([]);
    const end = step(closing, "runner", "end_turn", { runner: true });
    expect(end.activeSide).toBe("corp");
    expect(end.runnerTurnFlags?.runnerEndTurnCommitted).toBeUndefined();
    const replay = replayEvents(initial, [
      closing.eventLog.at(-1)!,
      end.eventLog.at(-1)!,
    ]);
    expect(replay.errors).toEqual([]);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
  },
);

function until(
  state: GameState,
  done: (s: GameState) => boolean,
  max = 24,
): GameState {
  for (let i = 0; i < max && !done(state); i++) {
    const offers = [
      ...getLegalActions(state, "corp"),
      ...getLegalActions(state, "runner"),
    ];
    const action = [
      "resolve_choice",
      "decline_rez",
      "continue_run",
      "access_card",
      "decline_trash",
    ]
      .map((type) => offers.find((a) => a.type === type))
      .find(Boolean);
    expect(action, `scripted pass at ${state.timingPoint}`).toBeDefined();
    state = step(state, action!.side, action!.type);
  }
  expect(done(state)).toBe(true);
  return state;
}

describe("reinforced window hold (publicly triggered native windows)", () => {
  it("keeps the existing empty-root behaviour by default", () => {
    const state = fixture();
    root(state, 415);
    const next = step(state, "runner", "start_run");
    expect(getLegalActions(next, "corp")).toEqual([]);
    expect(
      getLegalActions(next, "runner").some((a) => a.type === "access_card"),
    ).toBe(true);
  });

  it.each([525, 547])(
    "holds the same public windows for an agenda and root %i (one credit available)",
    (definition) => {
      const state = fixture();
      const installed = root(state, 415);
      const twin = hiddenTwin(state, installed, card(state, definition));
      let left = step(state, "runner", "start_run", { corp: true });
      let right = step(twin, "runner", "start_run", { corp: true });
      expect(playerOutput(left, "runner")).toEqual(
        playerOutput(right, "runner"),
      );
      left = step(left, "corp", "resolve_choice");
      right = step(right, "corp", "resolve_choice");
      expect(playerOutput(left, "runner")).toEqual(
        playerOutput(right, "runner"),
      );
      expect(getLegalActions(left, "corp").map((a) => a.type)).toEqual([
        "decline_rez",
      ]);
      expect(
        getLegalActions(right, "corp").some((a) => a.type === "rez_card"),
      ).toBe(definition === 525);
      for (
        let i = 0;
        i < 10 && left.timingPoint !== "access.resolve_card";
        i++
      ) {
        const offered = [
          ...getLegalActions(left, "corp"),
          ...getLegalActions(left, "runner"),
        ];
        const action =
          offered.find((a) => a.type === "decline_rez") ??
          offered.find((a) => a.type === "continue_run");
        expect(action).toBeDefined();
        left = step(left, action!.side, action!.type);
        right = step(right, action!.side, action!.type);
        expect(playerOutput(left, "runner")).toEqual(
          playerOutput(right, "runner"),
        );
      }
      expect(left.timingPoint).toBe("access.resolve_card");
      expect(validateGameState(left).ok).toBe(true);
    },
  );

  it.each(["hq", "rd"])(
    "requires the same Runner completion for different %s card types",
    (server) => {
      const state = fixture();
      // Both alternatives remain in the same concealed pile; no visible zone changes.
      const accessed = card(state, 596),
        alternative = card(state, 521);
      removeFromAllZones(state, accessed);
      removeFromAllZones(state, alternative);
      for (const id of [...(server === "hq" ? state.corp.hq : state.corp.rd)]) {
        removeFromAllZones(state, id);
        state.corp.archives.push(id);
        state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
        state.cardInstances[id]!.faceup = true;
      }
      removeFromAllZones(state, accessed);
      (server === "hq" ? state.corp.hq : state.corp.rd).push(
        accessed,
        alternative,
      );
      state.cardInstances[accessed]!.zone = {
        side: "corp",
        zone: server === "hq" ? "hq" : "rd",
      };
      state.cardInstances[accessed]!.faceup = false;
      state.cardInstances[alternative]!.zone = {
        side: "corp",
        zone: server === "hq" ? "hq" : "rd",
      };
      state.cardInstances[alternative]!.faceup = false;
      const twin = hiddenTwin(state, accessed, alternative);
      const run = (s: GameState) =>
        until(step(s, "runner", "start_run", { runner: true }, server), (s) =>
          Boolean(s.run?.accessedCardId),
        );
      const left = run(state),
        right = run(twin);
      expect(
        getLegalActions(left, "runner").some((a) => a.type === "decline_trash"),
      ).toBe(true);
      expect(
        getLegalActions(right, "runner").some(
          (a) => a.type === "decline_trash",
        ),
      ).toBe(true);
      if (server === "rd")
        expect(playerOutput(left, "corp")).toEqual(playerOutput(right, "corp"));
      const completedLeft = until(left, (s) => !s.run);
      const completedRight = until(right, (s) => !s.run);
      if (server === "rd")
        expect(playerOutput(completedLeft, "corp")).toEqual(
          playerOutput(completedRight, "corp"),
        );
      expect(completedLeft.run).toBeUndefined();
      expect(completedRight.run).toBeUndefined();
    },
  );

  it("keeps Dr. Dreff's public reaction window even without affordable HQ ICE", () => {
    const state = fixture();
    root(state, 570, true);
    state.corp.credits = 0;
    for (const id of state.corp.hq.slice()) {
      removeFromAllZones(state, id);
      state.corp.rd.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    const initial = structuredClone(state);
    let next = step(state, "runner", "start_run", { corp: true });
    next = until(next, (s) => s.pendingChoice?.sourceCardDefinitionId === 570);
    expect(next.pendingChoice!.options.map((o) => o.value)).toEqual([
      "decline",
    ]);
    next = until(step(next, "corp", "resolve_choice"), (s) => !s.run);
    const replay = replayEvents(initial, next.eventLog);
    expect(replay.errors).toEqual([]);
    expect(replay.actualFinalStateHash).toBe(hashState(next));
    expect(JSON.stringify(getPlayerView(next, "runner"))).not.toContain(
      "reinforcedWindowHold",
    );
  });

  it("does not reveal a concealed Glacier in another fort at run start", () => {
    const state = fixture();
    root(state, 415);
    const glacier = card(state, 15),
      other = card(state, 449);
    removeFromAllZones(state, glacier);
    state.corp.servers.push({
      id: "r2",
      label: "Remote 2",
      kind: "remote",
      root: [],
      ice: [glacier],
    });
    state.cardInstances[glacier]!.zone = {
      side: "corp",
      zone: "serverIce",
      serverId: "r2",
    };
    state.corpDevelopment.continuouslyInstalledCardIds.push(glacier);
    const twin = hiddenTwin(state, glacier, other);
    const left = step(
      step(state, "runner", "start_run", { corp: true }),
      "corp",
      "resolve_choice",
    );
    const right = step(
      step(twin, "runner", "start_run", { corp: true }),
      "corp",
      "resolve_choice",
    );
    expect(playerOutput(left, "runner")).toEqual(playerOutput(right, "runner"));
    expect(
      getLegalActions(left, "corp").some((a) => a.type === "trigger_ability"),
    ).toBe(true);
    expect(
      getLegalActions(right, "corp").some((a) => a.type === "trigger_ability"),
    ).toBe(false);
    expect(playerOutput(step(left, "corp", "decline_rez"), "runner")).toEqual(
      playerOutput(step(right, "corp", "decline_rez"), "runner"),
    );
  });

  it("opens the same early run-start utility window for a hidden spend-cap upgrade and an agenda", () => {
    const state = fixture();
    const installed = root(state, 415);
    state.corp.credits = 30;
    const twin = hiddenTwin(state, installed, card(state, 124));
    const left = step(state, "runner", "start_run", { corp: true });
    const right = step(twin, "runner", "start_run", { corp: true });
    expect(playerOutput(left, "runner")).toEqual(playerOutput(right, "runner"));
    expect(left.pendingChoice!.options).toHaveLength(1);
    expect(right.pendingChoice!.options.length).toBeGreaterThan(1);
    expect(
      playerOutput(step(left, "corp", "resolve_choice"), "runner"),
    ).toEqual(playerOutput(step(right, "corp", "resolve_choice"), "runner"));
  });

  it("holds source-free Runner pre-encounter and Corp encounter windows without deadlock", () => {
    const state = fixture();
    root(state, 415);
    const ice = card(state, 449);
    removeFromAllZones(state, ice);
    state.corp.servers.find((s) => s.id === "r1")!.ice.push(ice);
    Object.assign(state.cardInstances[ice]!, {
      zone: { side: "corp", zone: "serverIce", serverId: "r1" },
      rezzed: true,
      faceup: true,
    });
    state.corpDevelopment.continuouslyInstalledCardIds.push(ice);
    const initial = structuredClone(state);
    let next = until(
      step(state, "runner", "start_run", { corp: true, runner: true }),
      (s) => Boolean(s.run?.preEncounterInstallWindow),
    );
    expect(getLegalActions(next, "runner").map((a) => a.type)).toEqual([
      "continue_run",
    ]);
    next = step(next, "runner", "continue_run");
    expect(getLegalActions(next, "corp").map((a) => a.type)).toEqual([
      "continue_run",
    ]);
    expect(getLegalActions(next, "runner")).toEqual([]);
    next = until(step(next, "corp", "continue_run"), (s) => !s.run);
    expect(replayEvents(initial, next.eventLog).actualFinalStateHash).toBe(
      hashState(next),
    );
  });

  it("keeps Archives accesses explicit with reinforced Runner hold", () => {
    const state = fixture(),
      id = card(state, 596);
    removeFromAllZones(state, id);
    state.corp.archives.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "archives" },
      faceup: true,
    });
    let next = until(
      step(state, "runner", "start_run", { runner: true }, "archives"),
      (s) => Boolean(s.run?.accessedCardId),
    );
    expect(next.run!.accessedCardId).toBe(id);
    expect(getLegalActions(next, "runner").map((a) => a.type)).toEqual([
      "decline_trash",
    ]);
    next = step(next, "runner", "decline_trash");
    expect(next.run).toBeUndefined();
  });

  it.each(["run.jack_out_window", "run.movement_rez_window"] as const)(
    "accepts the offered HQ pass when Corp switches off hold at %s",
    (timingPoint) => {
      const initial = fixture();
      const held = until(
        step(initial, "runner", "start_run", { corp: true }, "hq"),
        (s) => s.timingPoint === timingPoint,
      );
      const offer = buildMatchPlayerOffer(getPlayerView(held, "corp"));
      expect(offer.legalActions.map((a) => a.type)).toEqual(["decline_rez"]);
      const result = applyMatchActionOffer(
        held,
        {
          matchId: held.matchId,
          side: "corp",
          actionId: offer.legalActions[0]!.actionId,
          clientKnownMatchVersion: 1,
          clientKnownStateVersion: held.stateVersion,
          idempotencyKey: "pass-held-window",
        },
        { reinforcedWindowHold: { corp: false, runner: false } },
      );
      if (!result.ok) throw new Error(result.error.message);
      const passed = result.state;
      expect(passed.reinforcedWindowHold).toBeUndefined();
      expect(getLegalActions(passed, "corp")).toEqual([]);
      const access =
        timingPoint === "run.jack_out_window"
          ? step(passed, "runner", "continue_run")
          : passed;
      expect(access.timingPoint).toBe("access.resolve_card");
      expect(
        getLegalActions(access, "runner").some((a) => a.type === "access_card"),
      ).toBe(true);
      const replay = replayEvents(initial, access.eventLog);
      expect(replay.errors).toEqual([]);
      expect(replay.actualFinalStateHash).toBe(hashState(access));
    },
  );

  it("journals switching the execution policy off without changing default hashes", () => {
    const state = fixture();
    root(state, 415);
    const initial = structuredClone(state);
    const held = step(state, "runner", "start_run", { corp: true });
    const resumed = step(held, "corp", "resolve_choice", {
      corp: false,
      runner: false,
    });
    expect(resumed.reinforcedWindowHold).toBeUndefined();
    const replay = replayEvents(initial, resumed.eventLog);
    expect(replay.errors).toEqual([]);
    expect(replay.actualFinalStateHash).toBe(hashState(resumed));
    const automatic = step(initial, "runner", "start_run");
    const explicitAutomatic = step(initial, "runner", "start_run", {
      corp: false,
      runner: false,
    });
    expect(hashState(explicitAutomatic)).toBe(hashState(automatic));
    expect(
      explicitAutomatic.eventLog.at(-1)?.reinforcedWindowHold,
    ).toBeUndefined();
  });
});
