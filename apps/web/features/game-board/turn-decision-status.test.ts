import {
  applyAction,
  buildMatchPlayerOffer,
  createGame,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  Side,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import { toRunnerTurn } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { hiddenTwin } from "../../../../packages/engine/src/test-fixtures/hidden-information-twin";
import { removeFromAllZones } from "../../../../packages/engine/src/game/state/zone-mutation";
import { aubreyFixture } from "../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture";
import {
  fixture as stressFixture,
  play as playStress,
} from "../../../../tests/maintenance-window/paid-stress-test/fixture";
import { applyChoice } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  MECHANIC_SMOKE_DECKS,
  MECHANIC_SMOKE_GAMES,
  putCorpRootInRemote,
  scoreCorpAgendaForTest,
  setCardCounterForTest,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  CARD,
  PAWNSHOP,
  paidTurn,
} from "../../../../tests/maintenance-window/lena-pays-on-time/fixture";
import { trioFixture } from "../../../../tests/cards/breaker-trio/fixture";
import { turnDecisionStatus } from "./turn-decision-status";

function status(state: GameState, side: Side, confirmedOwner?: Side) {
  const view = getPlayerView(state, side);
  const result = turnDecisionStatus(view, confirmedOwner);
  expect(
    turnDecisionStatus(
      JSON.parse(JSON.stringify(buildMatchPlayerOffer(view))),
      confirmedOwner,
    ),
  ).toEqual(result);
  return result;
}
function act(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  reinforcedWindowHold?: GameState["reinforcedWindowHold"],
  server?: string,
) {
  const action = getLegalActions(state, side).find(
    (a) => a.type === type && (!server || a.payload?.serverId === server),
  );
  expect(action, `${side} ${type} ${state.timingPoint}`).toBeDefined();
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
    {
      publicEventsMode: "latest",
      ...(reinforcedWindowHold ? { reinforcedWindowHold } : {}),
    },
  );
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
it("tracks the last Corp action and a click regained by rezzing Remote Facility in both views", () => {
  const opening = createGameAfterSetup({
    seed: "turn-status-corp",
    corpDeck: MECHANIC_SMOKE_DECKS.globalModifiers.corp,
    runnerDeck: MECHANIC_SMOKE_DECKS.globalModifiers.runner,
  });
  let state = act(opening, "corp", "mandatory_draw");
  putCorpRootInRemote(state, 547);
  const check = (clicks: number, step: "actions" | "beforeEnd") => {
    expect(state.corp.clicks).toBe(clicks);
    for (const side of ["corp", "runner"] as const)
      expect(status(state, side)).toMatchObject({
        turnSide: "corp",
        phase: "action",
        step,
      });
  };
  for (const remaining of [3, 2, 1]) {
    check(remaining, "actions");
    state = act(state, "corp", "gain_credit");
  }
  check(0, "beforeEnd");
  state = act(state, "corp", "rez_card");
  check(1, "actions");
  for (const viewer of ["corp", "runner"] as const)
    expect(buildMatchPlayerOffer(getPlayerView(state, viewer)).turnActionsSpent).toBe(3);
  state = act(state, "corp", "gain_credit");
  expect(getPlayerView(state, "runner").publicEvents.at(-1)?.publicPayload).toMatchObject({
    turnActionOrdinalStart: 4,
    turnActionOrdinalEnd: 4,
  });
  check(0, "beforeEnd");
});

it("distinguishes the exhausted Runner action phase from confirmed turn-end offers", () => {
  let opening = toRunnerTurn(createGameAfterSetup({ seed: "turn-status" }));
  const turn = opening.turnSerial! + 1;
  expect(status(opening, "runner")).toMatchObject({
    turn,
    turnSide: "runner",
    phase: "action",
    step: "actions",
    decisionSide: "runner",
  });
  opening = act(opening, "runner", "gain_credit", { runner: true });
  expect(status(opening, "runner").step).toBe("actions");
  while (opening.runner.clicks > 0)
    opening = act(opening, "runner", "gain_credit", { runner: true });
  expect(status(opening, "runner")).toMatchObject({
    phase: "action",
    step: "beforeEnd",
  });
  const closing = act(opening, "runner", "end_turn", { runner: true });
  expect(status(closing, "runner")).toMatchObject({
    phase: "end",
    step: "endConfirm",
    turn,
    decisionSide: "runner",
  });
  expect(status(closing, "corp")).toMatchObject({
    phase: "action",
    step: "beforeEnd",
    turn,
    turnSide: "runner",
    decisionSide: "runner",
  });
  const next = act(closing, "runner", "end_turn", { runner: true });
  for (const side of ["runner", "corp"] as const)
    expect(status(next, side)).toMatchObject({
      phase: "start",
      step: "mandatoryDraw",
      turn: turn + 1,
      turnSide: "corp",
      decisionSide: "corp",
    });
  const replay = replayEvents(opening, [
    closing.eventLog.at(-1)!,
    next.eventLog.at(-1)!,
  ]);
  expect(replay.errors).toEqual([]);
  expect(replay.actualFinalStateHash).toBe(hashState(next));
  // Undo/restored confirmed snapshot derives its own status; no cached history.
  expect(status(opening, "runner").step).toBe("beforeEnd");
  let normal = toRunnerTurn(
    createGameAfterSetup({ seed: "turn-status-normal" }),
  );
  for (let i = 0; i < 4; i++) {
    for (const side of ["corp", "runner"] as const)
      expect(status(normal, side).step).toBe("actions");
    normal = act(normal, "runner", "gain_credit");
  }
  for (const side of ["corp", "runner"] as const)
    expect(status(normal, side)).toMatchObject({
      turnSide: "runner",
      phase: "action",
      step: "beforeEnd",
    });
  expect(status(act(normal, "runner", "end_turn"), "corp")).toMatchObject({
    phase: "start",
    step: "mandatoryDraw",
  });
});

const deck = (side: Side, identity: number, ids: number[]): DeckDefinition => ({
  id: `status-${side}`,
  name: `status ${side}`,
  side,
  identity,
  cards: ids.map((id) => ({ id, quantity: 3 })),
});
it("tracks actual pass and access across a run without reading differing hidden root options", () => {
  const state = createGameAfterSetup({
    seed: "turn-status-hidden",
    corpDeck: deck(
      "corp",
      3,
      [415, 521, 525, 547, 559, 449, 570, 15, 124, 596],
    ),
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
  const card = (definition: number) =>
    Object.values(state.cardInstances).find(
      (c) => c.definitionId === definition,
    )!.instanceId;
  const id = card(415);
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
    rezzed: false,
    faceup: false,
  });
  state.corpDevelopment.continuouslyInstalledCardIds.push(id);
  const twin = hiddenTwin(state, id, card(525));
  let left = act(state, "runner", "start_run", { corp: true }, "r1"),
    right = act(twin, "runner", "start_run", { corp: true }, "r1");
  expect(status(left, "runner", "corp")).toEqual(
    status(right, "runner", "corp"),
  );
  left = act(left, "corp", "resolve_choice");
  right = act(right, "corp", "resolve_choice");
  expect(getLegalActions(left, "corp").map((a) => a.type)).toEqual([
    "decline_rez",
  ]);
  expect(
    getLegalActions(right, "corp").some((a) => a.type === "rez_card"),
  ).toBe(true);
  expect(status(left, "corp", "corp")).toMatchObject({
    turnSide: "runner",
    phase: "run",
    step: "runStart",
    decisionSide: "corp",
  });
  expect(status(left, "runner", "corp")).toEqual(
    status(right, "runner", "corp"),
  );
  for (let i = 0; i < 10 && left.timingPoint !== "access.resolve_card"; i++) {
    const offers = [
      ...getLegalActions(left, "corp"),
      ...getLegalActions(left, "runner"),
    ];
    const action =
      offers.find((a) => a.type === "decline_rez") ??
      offers.find((a) => a.type === "continue_run");
    expect(action).toBeDefined();
    left = act(left, action!.side, action!.type);
    right = act(right, action!.side, action!.type);
    const owner = (st: GameState): Side | undefined => {
      const r = getLegalActions(st, "runner").length > 0,
        c = getLegalActions(st, "corp").length > 0;
      return r && !c ? "runner" : c && !r ? "corp" : undefined;
    };
    expect(owner(left)).toBe(owner(right));
    expect(status(left, "runner", owner(left))).toEqual(
      status(right, "runner", owner(right)),
    );
  }
  expect(status(left, "runner")).toMatchObject({
    turnSide: "runner",
    phase: "run",
    step: "access",
    decisionSide: "runner",
  });
  expect(status(left, "corp")).toMatchObject({
    turnSide: "runner",
    phase: "run",
    step: "access",
    decisionSide: "runner",
  });
});

it("uses actual optional turn-end offers, discard and setup, with no artificial serial or stale terminal decision", () => {
  const setup = createGame({ seed: "status-setup" });
  for (const side of ["corp", "runner"] as const)
    expect(status(setup, side)).toMatchObject({
      turn: null,
      turnSide: null,
      phase: "setup",
      step: "mulligan",
    });
  const optional = aubreyFixture({ credits: 2, clicks: 0 }).state;
  expect(status(optional, "runner")).toMatchObject({
    phase: "end",
    step: "endAbilities",
  });
  let state = toRunnerTurn(createGameAfterSetup({ seed: "status-discard" }));
  const extra = state.runner.stack.pop()!;
  state.runner.grip.push(extra);
  state.cardInstances[extra]!.zone = { side: "runner", zone: "grip" };
  state.runner.clicks = 0;
  state = act(state, "runner", "end_turn");
  expect(status(state, "runner")).toMatchObject({
    phase: "end",
    step: "discard",
    decisionSide: "runner",
  });
  state = applyChoice(state, "runner", state.pendingChoice!.options[0]!.id);
  expect(status(state, "corp")).toMatchObject({
    phase: "start",
    step: "mandatoryDraw",
    decisionSide: "corp",
  });
  const lethal = stressFixture({ handAfterPlay: 0 });
  const ended = playStress(lethal.state, lethal.sources[0]!);
  for (const side of ["corp", "runner"] as const)
    expect(status(ended, side)).toMatchObject({
      turn: null,
      turnSide: null,
      decisionSide: null,
      phase: "finished",
      step: "finished",
    });
});
it("names native private prevention only for its owner and resumes the previous public action phase", () => {
  const f = stressFixture({ shield: true });
  const pending = playStress(f.state, f.sources[0]!);
  expect(status(pending, "runner")).toMatchObject({
    phase: "action",
    step: "prevention",
    decisionSide: "runner",
  });
  expect(status(pending, "corp")).toMatchObject({
    phase: "action",
    step: "actions",
    decisionSide: "runner",
  });
  const resumed = applyChoice(pending, "runner", "pass");
  expect(status(resumed, "runner")).toMatchObject({
    phase: "action",
    step: "actions",
    decisionSide: "runner",
  });
});

it("uses native rezzed ICE encounter rather than private breaker availability", () => {
  const encounter = trioFixture([710], "Shotgun Wire").state;
  for (const side of ["runner", "corp"] as const)
    expect(status(encounter, side)).toMatchObject({
      phase: "run",
      step: "encounter",
      turnSide: "runner",
      serverId: "hq",
    });
});

it("labels actual Corp and Runner start-order choices as the start of the turn, not drawing or action phase", () => {
  let corp = MECHANIC_SMOKE_GAMES.counterRecurring("corp-status-start-order");
  corp = act(corp, "corp", "mandatory_draw");
  corp.corp.maxHandSize = 100;
  scoreCorpAgendaForTest(corp, 411);
  const detroit = scoreCorpAgendaForTest(corp, 410);
  setCardCounterForTest(corp, detroit, "bit", 2);
  corp = act(corp, "corp", "end_turn");
  corp = act(corp, "runner", "end_turn");
  expect(getPlayerView(corp, "corp").pendingChoice?.presentationKey).toBe(
    "turn_start_order",
  );
  expect(status(corp, "corp")).toMatchObject({
    phase: "start",
    step: "choice",
    turnSide: "corp",
    decisionSide: "corp",
  });
  expect(status(corp, "runner")).toMatchObject({
    phase: "start",
    step: "mandatoryDraw",
    decisionSide: "corp",
  });
  const runner = paidTurn([CARD, PAWNSHOP]).state;
  expect(getPlayerView(runner, "runner").pendingChoice?.presentationKey).toBe(
    "turn_start_order",
  );
  expect(status(runner, "runner")).toMatchObject({
    phase: "start",
    step: "choice",
    turnSide: "runner",
    decisionSide: "runner",
  });
  expect(status(runner, "corp")).toMatchObject({
    phase: "action",
    step: "actions",
    decisionSide: "runner",
  });
});

it("distinguishes actual PDCA damage replacement from prevention without disclosing the other side's choice", () => {
  let state = createGameAfterSetup({
    seed: "status-pdca",
    corpDeck: deck("corp", 3, [64, 61, 415, 521, 525, 547, 559, 449, 15, 124]),
    runnerDeck: deck("runner", 587, [270, 277, 298, 191, 198]),
  });
  state = act(state, "corp", "mandatory_draw");
  state.corp.credits = 30;
  state.corp.clicks = 3;
  scoreCorpAgendaForTest(state, 64);
  scoreCorpAgendaForTest(state, 61);
  state.runner.tags = 1;
  while (state.runner.grip.length > 1) {
    const id = state.runner.grip.pop()!;
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const ability = getLegalActions(state, "corp").find(
    (a) =>
      a.payload?.cardImplementationPrimitiveKind ===
      "tagged_runner_meat_damage_reduce_hand_size_on_success",
  );
  expect(ability).toBeDefined();
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: ability!.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(
    getPlayerView(result.state, "corp").pendingChoice?.presentationKey,
  ).toBe("pdca_damage_replacement");
  expect(status(result.state, "corp")).toMatchObject({
    phase: "action",
    step: "replacement",
    decisionSide: "corp",
  });
  expect(status(result.state, "runner")).toMatchObject({
    phase: "action",
    step: "actions",
    decisionSide: "corp",
  });
});

it("separates all four confirmed no-ICE HQ steps in both views without reading opponent offers", () => {
  let state = toRunnerTurn(
    createGameAfterSetup({ seed: "status-hq-fort-pass" }),
  );
  const holds = { corp: true, runner: true };
  const expectBoth = (
    owner: Side,
    step: ReturnType<typeof turnDecisionStatus>["step"],
  ) => {
    expect(getLegalActions(state, owner).length).toBeGreaterThan(0);
    expect(
      getLegalActions(state, owner === "corp" ? "runner" : "corp"),
    ).toEqual([]);
    for (const side of ["corp", "runner"] as const)
      expect(status(state, side, owner)).toMatchObject({
        phase: "run",
        step,
        decisionSide: owner,
        turnSide: "runner",
        serverId: "hq",
      });
  };
  state.runner.clicks = 1;
  state = act(state, "runner", "start_run", holds, "hq");
  expect(state.runner.clicks).toBe(0);
  expect(getPlayerView(state, "corp").pendingChoice?.presentationKey).toBe(
    "start_run_redirect",
  );
  expectBoth("corp", "runStart");
  state = act(state, "corp", "resolve_choice", holds);
  expect(state.timingPoint).toBe("run.approach_ice");
  expectBoth("corp", "runStart");
  state = act(state, "corp", "decline_rez", holds);
  expect(state.activeSide).toBe("runner");
  expect(state.timingPoint).toBe("run.jack_out_window");
  expect(
    getLegalActions(state, "corp").map((a) => [
      a.type,
      a.payload?.runFortPassPass,
    ]),
  ).toEqual([["decline_rez", true]]);
  expectBoth("corp", "fortReaction");
  expect(status(state, "runner").step).toBe("movement"); // no authority in replay/observer fallback
  state = act(state, "corp", "decline_rez", holds);
  expect(state.timingPoint).toBe("run.jack_out_window");
  expectBoth("runner", "beforeAccess");
  state = act(state, "runner", "continue_run", holds);
  expect(state.timingPoint).toBe("run.movement_rez_window");
  expectBoth("corp", "fortReaction");
  state = act(state, "corp", "decline_rez", holds);
  expect(state.timingPoint).toBe("game.checkpoint");
  expect(status(state, "runner", "runner")).toMatchObject({
    step: "beforeAccess",
    decisionSide: "runner",
  });
  expect(status(state, "corp", "runner")).toMatchObject({
    step: "checkpoint",
    decisionSide: "runner",
  });
  state = act(state, "runner", "continue_run", holds);
  expectBoth("runner", "access");
});

it("retains a real simultaneous Corp paid reaction while the Runner owns the normal decision", () => {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "status-parallel-offers",
      corpDeck: deck(
        "corp",
        3,
        [562, 415, 521, 525, 547, 559, 449, 570, 15, 124],
      ),
      runnerDeck: deck("runner", 587, [270, 277, 298, 191, 198]),
    }),
  );
  state.corp.credits = 10;
  const id = Object.values(state.cardInstances).find(
    (c) => c.definitionId === 562,
  )!.instanceId;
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
    rezzed: false,
    faceup: false,
  });
  state.corpDevelopment.continuouslyInstalledCardIds.push(id);
  expect(
    getLegalActions(state, "corp").some(
      (a) =>
        a.type === "rez_card" && a.payload?.runnerActionPaidWindowRez === true,
    ),
  ).toBe(true);
  expect(
    getLegalActions(state, "runner").some((a) => a.type === "gain_credit"),
  ).toBe(true);
  expect(status(state, "corp", "runner")).toMatchObject({
    decisionSide: "runner",
    ownReaction: true,
  });
  expect(status(state, "runner", "runner")).toMatchObject({
    decisionSide: "runner",
    ownReaction: false,
  });
});
