import type { CardInstanceId, GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGameAfterSetup, getLegalActions, getPlayerView } from "../../index";
import { runnerMemoryLimit } from "../../ability-engine/effective-values";
import { assertCorpDiscardReplay } from "../../test-fixtures/corp-draw-discard-fixture";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../test-fixtures/index-test-helpers";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  apply,
  applyChoice,
  emptyRunnerGripForTest,
  installRunnerHardwareForTest,
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const CITY_SURVEILLANCE = 525;
const CRASH_EVERETT = 369;
const INDISCRIMINATE_RESPONSE_TEAM = 23;
const NOMAD_ALLIES = 382;
const OMNITECH_WET_DRIVE = 53;
const PUNITIVE_COUNTERSTRIKE = 513;
const RD_PROTOCOL_FILES = 262;
const SCHEMATICS_SEARCH_ENGINE = 36;

const RESPONSE_TEAM_CHOICE = "classic.indiscriminate_response_team:";
const CRASH_CHOICE = "p3_61.crash_draw:";
const PRIVATE_LOOK_CHOICE = "p3_33.private_look:successful_run:";

function game(runnerCards: number[]): GameState {
  const known = new Set(ONR_V1_RUNNER_DECK.cards.map((card) => card.id));
  return createGameAfterSetup({
    seed: "held-access-and-game-end-checkpoints",
    corpDeck: ONR_V1_CORP_DECK,
    runnerDeck: {
      ...ONR_V1_RUNNER_DECK,
      cards: [
        ...ONR_V1_RUNNER_DECK.cards,
        ...runnerCards
          .filter((id) => !known.has(id))
          .map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
}

function responseTeamRun(
  runnerCards: number[],
  privateLook: boolean,
  prepare: (state: GameState) => void = () => {},
) {
  const start = toRunnerTurn(game([RD_PROTOCOL_FILES, ...runnerCards]));
  start.runner.credits = 20;
  const files = installRunnerProgramForTest(start, RD_PROTOCOL_FILES);
  addRezzedCorpRootForTest(start, INDISCRIMINATE_RESPONSE_TEAM, "r1", "irt");
  prepare(start);
  let state = apply(
    start,
    "runner",
    (a) =>
      a.payload?.serverId === "rd" &&
      (privateLook ? a.source === files : a.type === "start_run"),
  );
  expect(state.pendingChoice?.source).toContain(RESPONSE_TEAM_CHOICE);
  state = applyChoice(state, "corp", "shuffle_grip");
  return { start, state };
}

describe("access held for a successful-run redraw", () => {
  it.each([true, false].flatMap(privateLook =>
    (["top", "trash"] as const).map(disposition => [privateLook, disposition] as const),
  ))(
    "starts after Crash Everett's draw decision (private look: %s, choice: %s)",
    (privateLook, disposition) => {
      const opened = responseTeamRun([CRASH_EVERETT], privateLook, (state) => {
        installRunnerResourceForTest(state, CRASH_EVERETT);
      });
      let state = opened.state;
      expect(state.pendingChoice?.source).toContain(CRASH_CHOICE);
      expect(state.run?.accessedCardId).toBe(undefined);

      const version = state.stateVersion;
      const options = state.pendingChoice!.options.filter(o => o.id.startsWith(disposition + "_"));
      state = applyChoice(opened.state, "runner", options[0]!.id);
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(-2);
        expect(events.flatMap(event => event.publicPayload.chronicleParts ?? [])).toMatchObject([
          { originStateVersion: version, sourceDefinitionId: CRASH_EVERETT, step: 0, receipt: { kind: "drawReplacementOpened" } },
          { originStateVersion: version, sourceDefinitionId: CRASH_EVERETT, step: 1, receipt: { kind: "drawReplacementResolved" } },
        ]);
        if (disposition === "top") {
          const other = applyChoice(opened.state, "runner", options[1]!.id);
          expect(other.runner.stack[0]).not.toBe(state.runner.stack[0]);
          expect(getPlayerView(other, side).publicEvents.slice(-2)).toEqual(events);
        }
      }

      expect(state.run?.accessAwaitsRunnerDraw).toBe(undefined);
      expect(state.run?.phase).toBe("access");
      if (privateLook)
        expect(state.pendingChoice?.source).toContain(PRIVATE_LOOK_CHOICE);
      else
        expect(getLegalActions(state, "runner").map((a) => a.type)).toContain(
          "access_card",
        );
      assertCorpDiscardReplay(opened.start, state);
    },
  );

  it("starts after every draw tax tag and its avoidance were decided", () => {
    const opened = responseTeamRun([NOMAD_ALLIES], true, (state) => {
      addRezzedCorpRootForTest(state, CITY_SURVEILLANCE, "r2", "surveillance");
      installRunnerResourceForTest(state, NOMAD_ALLIES);
    });
    let state = opened.state;
    let tagWindows = 0;
    for (
      let step = 0;
      step < 40 && !state.pendingChoice?.source.includes(PRIVATE_LOOK_CHOICE);
      step += 1
    ) {
      const choice = state.pendingChoice;
      if (!choice) throw Error(`no_choice_at:${state.timingPoint}`);
      expect(state.run?.accessAwaitsRunnerDraw).toBe(true);
      const tax = choice.options.find((option) => option.id === "take_tag");
      if (!tax) tagWindows += 1;
      state = applyChoice(
        state,
        choice.side,
        (tax ?? choice.options.find((option) => option.id === "pass"))!.id,
      );
    }

    expect(tagWindows).toBeGreaterThan(0);
    expect(state.pendingChoice?.source).toContain(PRIVATE_LOOK_CHOICE);
    expect(state.runner.tags).toBeGreaterThan(0);
    assertCorpDiscardReplay(opened.start, state);
  });
});

describe("memory checkpoint at the end of the game", () => {
  it("lets lethal damage win although the empty grip lowers the memory limit", () => {
    let start = game([
      NOMAD_ALLIES,
      OMNITECH_WET_DRIVE,
      SCHEMATICS_SEARCH_ENGINE,
    ]);
    start = apply(start, "corp", (a) => a.type === "mandatory_draw");
    emptyRunnerGripForTest(start);
    moveRunnerCardCopyToGrip(start, NOMAD_ALLIES);
    installRunnerHardwareForTest(start, OMNITECH_WET_DRIVE);
    installRunnerProgramForTest(start, SCHEMATICS_SEARCH_ENGINE);
    start.runner.tags = 1;
    const operation: CardInstanceId = addCorpCardToHqForTest(
      start,
      PUNITIVE_COUNTERSTRIKE,
      "punitive",
    );
    expect(start.runner.memoryUsed).toBe(runnerMemoryLimit(start));

    const state = apply(
      start,
      "corp",
      (a) => a.type === "play_operation" && a.source === operation,
    );

    expect(state.winner).toBe("corp");
    expect(state.runner.memoryUsed).toBeGreaterThan(runnerMemoryLimit(state));
    expect(state.pendingChoice).toBe(undefined);
    assertCorpDiscardReplay(start, state);
  });
});
