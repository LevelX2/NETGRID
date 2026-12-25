import { describe, expect, it } from "vitest";
import { cardSpec as boreasSpec } from "../../../../cards/src/specs/maintenance-window/mw_c06_boreas.card-spec";
import type { CardInstanceId, GameState, Side } from "@netgrid/shared";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoice,
  applyChoices,
  installRunnerProgramForTest,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../test-fixtures/index-test-helpers";
import { publicInstallationOf } from "../../game/state/public-installation";

const BOREAS = 622;
const LATTICE = 629;
const CODE_GATE = 590;
const WALL = 491;
const JACKHAMMER = 248;
const HERMAN = 118;

function fixture(seed: string): GameState {
  const state = createGameAfterSetup({
    seed,
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      id: `${seed}_runner`,
      cards: [
        { id: JACKHAMMER, quantity: 1 },
        { id: LATTICE, quantity: 1 },
        ...ONR_V1_1_2K_RUNNER_DECK.cards.filter(
          (entry) => ![JACKHAMMER, LATTICE].includes(entry.id),
        ),
      ],
    },
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      id: `${seed}_corp`,
      cards: [
        { id: BOREAS, quantity: 1 },
        { id: WALL, quantity: 1 },
        { id: CODE_GATE, quantity: 1 },
        ...ONR_V1_1_2K_CORP_DECK.cards.filter(
          (entry) => ![WALL, CODE_GATE].includes(entry.id),
        ),
      ],
    },
  });
  state.corp.credits = 30;
  state.runner.credits = 30;
  return state;
}

function visibleIce(
  state: GameState,
  id: CardInstanceId,
  side: Side = "runner",
) {
  const instance = state.cardInstances[id];
  if (!instance || instance.zone.side !== "corp" || instance.zone.zone !== "serverIce")
    throw new Error(`Missing installed ICE ${id}.`);
  const serverId = instance.zone.serverId;
  const reference = side === "corp" ? id : publicInstallationOf(state, id);
  const card = getPlayerView(state, side)
    .servers.find((server) => server.id === serverId)
    ?.ice.find((ice) => ice.instanceId === reference);
  if (!card?.known || card.definitionId !== instance.definitionId)
    throw new Error(`Missing visible ICE ${id}.`);
  return card;
}

function replayMatches(initial: GameState, state: GameState) {
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
}

describe("Maintenance Window pilot: Boreas", () => {
  it("executes Lattice installation, pump and break costs and ends its strength with the encounter", () => {
    let state = toRunnerTurn(fixture("mw-lattice-basics"));
    const lattice = moveRunnerCardToGrip(state, LATTICE);
    const ice = putCorpIceOnServer(state, "hq", CODE_GATE);
    const initial = structuredClone(state);
    const installCredits = state.runner.credits;
    const initialMemory = state.runner.memoryUsed;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "install_card" && action.payload?.cardId === lattice,
    );
    expect(state.runner.credits).toBe(installCredits - 3);
    expect(state.runner.memoryUsed).toBe(initialMemory + 1);
    const strength = () =>
      getPlayerView(state, "runner").own.rig!.find(
        (card) => card.instanceId === lattice,
      )!.strength;
    expect(strength()).toBe(1);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    state = apply(
      state,
      "corp",
      (action) => action.type === "rez_ice" && action.source === ice,
    );
    const breaks = () =>
      getLegalActions(state, "runner").filter(
        (action) =>
          action.type === "break_subroutine" &&
          action.payload?.breakerId === lattice &&
          action.payload?.iceId === ice,
      );
    expect(breaks()).toHaveLength(0);
    const pumpCredits = state.runner.credits;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "pump_breaker" && action.payload?.breakerId === lattice,
    );
    expect(state.runner.credits).toBe(pumpCredits - 2);
    expect(strength()).toBe(4);
    expect(breaks()).toHaveLength(2);
    for (let index = 0; index < 2; index++) {
      const breakCredits = state.runner.credits;
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "break_subroutine" &&
          action.payload?.breakerId === lattice &&
          action.payload?.iceId === ice,
      );
      expect(state.runner.credits).toBe(breakCredits - 1);
    }
    state = apply(state, "runner", (action) => action.type === "continue_run");
    expect(strength()).toBe(1);
    replayMatches(initial, state);
  });

  it("keeps an unrezzed source hidden and offers breaks only at its actual outer strength", () => {
    let state = toRunnerTurn(fixture("mw-boreas-outer-break"));
    const boreas = putCorpIceOnServer(state, "hq", BOREAS);
    const breaker = installRunnerProgramForTest(state, JACKHAMMER);
    const unknown = getPlayerView(state, "runner").servers.find(
      (server) => server.id === "hq",
    )!.ice[0]!;
    expect(unknown.known).toBe(false);
    expect(unknown.definitionId).toBeUndefined();
    expect(unknown.strength).toBeUndefined();
    expect(JSON.stringify(unknown)).not.toContain("Boreas");
    const initial = structuredClone(state);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    const creditsBeforeRez = state.corp.credits;
    state = apply(
      state,
      "corp",
      (action) => action.type === "rez_ice" && action.source === boreas,
    );
    expect(state.corp.credits).toBe(
      creditsBeforeRez - boreasSpec.engine.characteristics.numeric.rezCost,
    );
    expect(visibleIce(state, boreas)).toMatchObject({
      known: true,
      strength: 4,
    });
    expect(visibleIce(state, boreas, "corp").strength).toBe(4);
    const canBreak = () =>
      getLegalActions(state, "runner").some(
        (action) =>
          action.type === "break_subroutine" &&
          action.payload?.breakerId === breaker &&
          action.payload?.iceId === boreas,
      );
    expect(canBreak()).toBe(false);
    for (let count = 0; count < 3; count++)
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "pump_breaker" &&
          action.payload?.breakerId === breaker,
      );
    expect(canBreak()).toBe(false);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "pump_breaker" && action.payload?.breakerId === breaker,
    );
    expect(canBreak()).toBe(true);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "break_subroutine" &&
        action.payload?.breakerId === breaker &&
        action.payload?.iceId === boreas,
    );
    replayMatches(initial, state);
  });

  it("immediately loses the bonus when a legal installation places unrezzed ICE outside it", () => {
    let state = apply(
      fixture("mw-boreas-hidden-outer-install"),
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    const boreas = putCorpIceOnServer(state, "hq", BOREAS);
    state.cardInstances[boreas]!.rezzed = true;
    state.cardInstances[boreas]!.faceup = true;
    const outer = moveCorpCardToHq(state, WALL);
    expect(visibleIce(state, boreas).strength).toBe(4);
    const initial = structuredClone(state);

    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.payload?.cardId === outer &&
        action.payload?.serverId === "hq" &&
        action.payload?.placement === "ice",
    );
    expect(
      state.corp.servers.find((server) => server.id === "hq")!.ice,
    ).toEqual([boreas, outer]);
    expect(state.cardInstances[outer]!.rezzed).toBe(false);
    expect(visibleIce(state, boreas).strength).toBe(1);
    expect(visibleIce(state, boreas, "corp").strength).toBe(1);
    const hiddenOuter = getPlayerView(state, "runner")
      .servers.find((server) => server.id === "hq")!
      .ice.find((ice) => !ice.known)!;
    expect(hiddenOuter.strength).toBeUndefined();
    expect(hiddenOuter.definitionId).toBeUndefined();
    expect(JSON.stringify(hiddenOuter)).not.toContain("Wall of Static");
    replayMatches(initial, state);
  });

  it("regains strength through a legal reorder and does not grant its bonus to the other ICE", () => {
    let state = toRunnerTurn(fixture("mw-boreas-reorder"));
    const boreas = putCorpIceOnServer(state, "hq", BOREAS);
    const outer = putCorpIceOnServer(state, "hq", WALL);
    for (const id of [boreas, outer]) {
      state.cardInstances[id]!.rezzed = true;
      state.cardInstances[id]!.faceup = true;
    }
    const herman = addRezzedCorpRootForTest(state, HERMAN, "hq", "mw-herman");
    expect(visibleIce(state, boreas).strength).toBe(1);
    expect(visibleIce(state, outer).strength).toBe(2);
    const initial = structuredClone(state);

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    );
    state = applyChoice(state, "corp", `herman_${herman}`);
    state = applyChoices(state, "corp", [`card_${outer}`, `card_${boreas}`]);
    expect(
      state.corp.servers.find((server) => server.id === "hq")!.ice,
    ).toEqual([outer, boreas]);
    expect(visibleIce(state, boreas).strength).toBe(4);
    expect(visibleIce(state, boreas, "corp").strength).toBe(4);
    expect(visibleIce(state, outer).strength).toBe(2);
    replayMatches(initial, state);
  });
});
