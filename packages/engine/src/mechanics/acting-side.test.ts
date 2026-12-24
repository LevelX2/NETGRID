import type { GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGameAfterSetup, getLegalActions } from "../index";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  apply,
  onrV1Game,
  putCorpIceCopyOnServer,
  toCorpTurnFromRunnerMain,
  toRunnerTurn,
} from "../test-fixtures/mechanic-smoke-fixtures";
import { actingSide, returnActingSide, settleActingSide } from "./acting-side";

const GLACIER = 15;
const runnerTurn = () => toRunnerTurn(onrV1Game("acting-side"));
const corpTurn = () => toCorpTurnFromRunnerMain(runnerTurn());
const inRun = (changes: Partial<GameState>): GameState => ({
  ...apply(
    runnerTurn(),
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  ),
  ...changes,
});

describe("acting side", () => {
  it("belongs to the phase outside a run", () => {
    expect(actingSide(runnerTurn())).toBe("runner");
    expect(actingSide(corpTurn())).toBe("corp");
  });

  it.each([
    ["run.encounter_ice", "runner"],
    ["access.resolve_card", "runner"],
    ["game.checkpoint", "runner"],
    ["run.jack_out_window", undefined],
    ["run.movement_rez_window", "corp"],
    ["run.approach_ice", undefined],
  ] as const)("follows the run window %s", (timingPoint, side) => {
    expect(actingSide(inRun({ timingPoint }))).toBe(side);
  });

  it("follows the windows that change the side within a run", () => {
    const passed = inRun({ timingPoint: "run.jack_out_window" });
    passed.run!.corpPostPassIceReturnToHq = {
      sourceCardInstanceId: "ice",
      sourceDefinitionId: 77,
      passedIceId: "ice",
      serverId: "rd",
      mode: "optional_return_gain",
    };
    expect(actingSide(passed)).toBe("corp");

    const approach = inRun({ timingPoint: "run.approach_ice" });
    approach.run!.preEncounterInstallWindow = { iceId: "ice" };
    expect(actingSide(approach)).toBe("runner");
  });

  it("leaves an open decision and a finished game alone", () => {
    const state = runnerTurn();
    const open: GameState = {
      ...state,
      activeSide: "corp",
      pendingChoice: {
        choiceId: "test",
        side: "corp",
        source: "corp.ice_rez_payment",
        prompt: "",
        kind: "select_option",
        options: [],
        minSelections: 0,
        maxSelections: 0,
        stateVersion: state.stateVersion,
        visibility: "public",
      },
    };
    settleActingSide(open);
    expect(open.activeSide).toBe("corp");
    const won: GameState = { ...state, winner: "corp", activeSide: "corp" };
    settleActingSide(won);
    expect(won.activeSide).toBe("corp");
  });

  it("uses the remembered side only while the state names none", () => {
    const main = runnerTurn();
    returnActingSide(main, "corp");
    expect(main.activeSide).toBe("runner");
    const approach = inRun({ timingPoint: "run.approach_ice" });
    returnActingSide(approach, "corp");
    expect(approach.activeSide).toBe("corp");
  });

  it("hands the run to the Runner after Glacier leaves the attacked fort", () => {
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "acting-side-glacier",
        corpDeck: {
          ...ONR_V1_CORP_DECK,
          cards: [...ONR_V1_CORP_DECK.cards, { id: GLACIER, quantity: 1 }],
        },
        runnerDeck: ONR_V1_RUNNER_DECK,
      }),
    );
    state.corp.credits = 10;
    putCorpIceCopyOnServer(state, "rd", GLACIER);
    const run = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    const moved = apply(
      run,
      "corp",
      (a) => a.type === "trigger_ability" && a.payload?.targetServerId === "hq",
    );
    expect(moved.timingPoint).toBe("run.jack_out_window");
    expect(moved.activeSide).toBe("runner");
    expect(getLegalActions(moved, "runner").length).toBeGreaterThan(0);
    expect(getLegalActions(moved, "corp")).toEqual([]);
  });
});
