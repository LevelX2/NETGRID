import type { CardInstanceId, GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGameAfterSetup, getLegalActions } from "../../index";
import { assertCorpDiscardReplay } from "../../test-fixtures/corp-draw-discard-fixture";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  apply,
  applyChoice,
  applyChoices,
  installRunnerHardwareForTest,
  moveRunnerCardToGrip,
  installRunnerProgramForTest,
  putCorpIceCopyOnServer,
  putCorpRootInRemote,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const COLONEL_FAILURE = 73;
const MICROTECH_BACKUP_DRIVE = 343;
const MISDIRECTION = 1188;
const THEOREM_PROOF = 8;

function runnerTurn(corpCard: number, runnerCards: number[]): GameState {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "cards-leaving-play",
      corpDeck: {
        ...ONR_V1_CORP_DECK,
        cards: [...ONR_V1_CORP_DECK.cards, { id: corpCard, quantity: 1 }],
      },
      runnerDeck: {
        ...ONR_V1_RUNNER_DECK,
        cards: [
          ...ONR_V1_RUNNER_DECK.cards,
          ...runnerCards.map((id) => ({ id, quantity: 1 })),
        ],
      },
    }),
  );
  state.runner.credits = 20;
  state.runner.clicks = 6;
  state.corp.credits = 20;
  return state;
}

const PASSES = ["decline_rez", "continue_run", "access_card"];

/** Passes optional windows only, until the tested decision is reached. */
function passUntil(
  start: GameState,
  reached: (state: GameState) => boolean,
): GameState {
  let state = start;
  for (let step = 0; step < 20 && !reached(state); step += 1) {
    const side = (["corp", "runner"] as const).find((candidate) =>
      getLegalActions(state, candidate).some((a) => PASSES.includes(a.type)),
    );
    if (!side) throw Error(`no_pass_at:${state.timingPoint}`);
    state = apply(state, side, (a) => PASSES.includes(a.type));
  }
  if (!reached(state)) throw Error(`not_reached:${state.timingPoint}`);
  return state;
}

const startRun = (state: GameState, serverId: string) =>
  apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === serverId,
  );

/** Reaches the decision on an installed agenda in the only remote. */
const accessRemoteAgenda = (start: GameState) =>
  passUntil(startRun(start, "r1"), (state) =>
    getLegalActions(state, "runner").some((a) => a.type === "steal_agenda"),
  );

function finishDiscard(state: GameState): GameState {
  const choice = state.pendingChoice;
  if (!choice) return state;
  return applyChoices(
    state,
    choice.side,
    choice.options.slice(0, choice.minSelections).map((o) => o.id),
  );
}

function advancedTheoremProof(): { state: GameState; agenda: CardInstanceId } {
  const state = runnerTurn(THEOREM_PROOF, []);
  const agenda = putCorpRootInRemote(state, THEOREM_PROOF);
  state.cardInstances[agenda]!.advancementCounters = 4;
  return { state, agenda };
}

describe("cards leaving play", () => {
  it("stores a trashed program on Microtech Backup Drive without its credits", () => {
    const start = runnerTurn(COLONEL_FAILURE, [
      MICROTECH_BACKUP_DRIVE,
      MISDIRECTION,
    ]);
    const ice = putCorpIceCopyOnServer(start, "rd", COLONEL_FAILURE);
    Object.assign(start.cardInstances[ice]!, { rezzed: true, faceup: true });
    const drive = installRunnerHardwareForTest(start, MICROTECH_BACKUP_DRIVE);
    const program = installRunnerProgramForTest(start, MISDIRECTION);
    start.cardInstances[program]!.counters = { bit: 2 };
    const memoryBefore=start.runner.memoryUsed;

    let state = passUntil(startRun(start, "rd"), (s) => !!s.pendingChoice);
    state = applyChoice(
      state,
      "corp",
      state.pendingChoice!.options.find((o) => o.value === program)!.id,
    );
    state = applyChoice(state, "runner", `microtech_backup_drive_${drive}`);
    expect(state.pendingChoice!.options.map((o) => o.id)).toEqual([program]);
    state = applyChoices(state, "runner", [program]);

    expect(state.cardInstances[program]).toMatchObject({
      zone: { side: "special", zone: "set_aside" },
      hostedOn: drive,
      microtechBackupOrder: 1,
    });
    expect(state.cardInstances[program]!.counters).toBe(undefined);
    expect(state.runner.memoryUsed).toBe(memoryBefore-1);

    state = passUntil(state, (s) => s.timingPoint === "runner_action.main");
    const beforeReturn=state;
    state = apply(
      state,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === drive,
    );
    expect(state.runner.grip).toContain(program);
    expect(state.runner.memoryUsed).toBe(beforeReturn.runner.memoryUsed);
    expect(state.runner.credits).toBe(beforeReturn.runner.credits);
    expect(state.runner.clicks).toBe(beforeReturn.runner.clicks-1);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({sourceDefinitionId:MICROTECH_BACKUP_DRIVE,returnedToGrip:true,returnedCardDefinitionId:MISDIRECTION});
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.payload?.cardId === program,
    );
    // Only the printed amount of the new installation, nothing from the old one.
    expect(state.cardInstances[program]!.counters).toEqual({ bit: 2 });
    expect(state.runner.memoryUsed).toBe(memoryBefore);
    assertCorpDiscardReplay(start, state);
  });

  it("installs and scores an advanced agenda program without its advancements", () => {
    const { state: start, agenda } = advancedTheoremProof();
    let state = apply(
      accessRemoteAgenda(start),
      "runner",
      (a) => a.type === "steal_agenda",
    );
    expect(state.runner.rig.programs).toContain(agenda);
    expect(state.cardInstances[agenda]!.advancementCounters).toBe(0);

    state = apply(
      state,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === agenda,
    );
    expect(state.runner.scoreArea).toContain(agenda);
    expect(state.runner.memoryUsed).toBe(start.runner.memoryUsed);
    expect(state.cardInstances[agenda]).toMatchObject({
      controller: "runner",
      advancementCounters: 0,
    });
    expect(state.cardInstances[agenda]!.installedAsRunnerProgram).toBe(
      undefined,
    );
    assertCorpDiscardReplay(start, state);
  });

  it("scores a declined agenda at the next Runner turn without its advancements", () => {
    const { state: start, agenda } = advancedTheoremProof();
    let state = apply(
      accessRemoteAgenda(start),
      "runner",
      (a) => a.type === "decline_trash",
    );
    expect(state.cardInstances[agenda]!.advancementCounters).toBe(4);
    state = finishDiscard(apply(state, "runner", (a) => a.type === "end_turn"));
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    state = finishDiscard(apply(state, "corp", (a) => a.type === "end_turn"));

    expect(state.runner.scoreArea).toContain(agenda);
    expect(state.cardInstances[agenda]!.advancementCounters).toBe(0);
    assertCorpDiscardReplay(start, state);
  });
});

it("LION-23 removes a sold agenda program from the game without paying for a trash", () => {
  const start = runnerTurn(THEOREM_PROOF, [312]);
  const agenda = putCorpRootInRemote(start, THEOREM_PROOF);
  const event = moveRunnerCardToGrip(start, 312);
  const installed = apply(accessRemoteAgenda(start), "runner", (a) => a.type === "steal_agenda");
  const open = apply(installed, "runner", (a) => a.type === "play_event" && a.source === event);
  const end = applyChoice(open, "runner", "card_" + agenda);
  expect(end.specialZones?.removedFromGame).toContain(agenda);
  expect(end.runner.heap).not.toContain(agenda);
  expect(end.runner.memoryUsed).toBe(start.runner.memoryUsed);
  expect(end.runner.credits).toBe(open.runner.credits);
  assertCorpDiscardReplay(start, end);
});
