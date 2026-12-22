import type { CardInstanceId, GameState, Side } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { createGameAfterSetup, getLegalActions } from "../../index";
import { assertCorpDiscardReplay } from "../../test-fixtures/corp-draw-discard-fixture";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  apply,
  applyChoice,
  applyChoices,
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  moveCorpCardCopyToHq,
  moveRunnerCardToGrip,
  putCorpIceCopyOnServer,
  putCorpRootInRemote,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { rebuildNetFixture } from "../../test-fixtures/mw-rebuild-net-fixture";
import {
  sellHardware,
  stillWorthSomethingFixture,
} from "../../test-fixtures/still-worth-something";

const COLONEL_FAILURE = 73;
const DATA_WALL = 449;
const EMPLOYEE_EMPOWERMENT = 411;
const EXECUTIVE_BOOT_CAMP = 116;
const FALSE_ECHO = 238;
const LIVE_NEWS_FEED = 171;
const MISDIRECTION = 1188;
const NOMAD_ALLIES = 382;
const OLD_SERVER_RACK = 657;
const OMNI_KISMET = 576;
const PRIVATE_LDL_ACCESS = 318;
const SELF_DESTRUCT = 26;

function runnerTurn(
  corpCards: number[],
  runnerCards: number[],
  prepare: (state: GameState) => void,
): GameState {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "offered-actions-stay-executable",
      corpDeck: {
        ...ONR_V1_CORP_DECK,
        cards: [
          ...ONR_V1_CORP_DECK.cards,
          ...corpCards.map((id) => ({ id, quantity: 3 })),
        ],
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
  state.corp.credits = 20;
  prepare(state);
  return state;
}

function rezzed(state: GameState, id: CardInstanceId): CardInstanceId {
  Object.assign(state.cardInstances[id]!, { rezzed: true, faceup: true });
  return id;
}

const startRun = (state: GameState, serverId: string) =>
  apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === serverId,
  );

const actionTypes = (state: GameState, side: Side) =>
  getLegalActions(state, side).map((action) => action.type);

const PASSES = ["decline_rez", "continue_run", "access_card"];

/** Passes only optional windows, so every tested offer remains untouched. */
function passUntil(
  start: GameState,
  reached: (state: GameState) => boolean,
): GameState {
  let state = start;
  for (let step = 0; step < 20 && !reached(state); step += 1) {
    const side = (["corp", "runner"] as const).find((candidate) =>
      actionTypes(state, candidate).some((type) => PASSES.includes(type)),
    );
    if (!side) throw Error(`no_pass_at:${state.timingPoint}`);
    state = apply(state, side, (a) => PASSES.includes(a.type));
  }
  if (!reached(state)) throw Error(`not_reached:${state.timingPoint}`);
  return state;
}

describe("offered actions stay executable", () => {
  it("keeps the movement window open for a pass after its last ability was used", () => {
    const start = runnerTurn([EXECUTIVE_BOOT_CAMP], [], (state) => {
      rezzed(state, putCorpRootInRemote(state, EXECUTIVE_BOOT_CAMP));
      for (const id of state.corp.hq.splice(1)) {
        state.corp.rd.push(id);
        state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      }
    });
    let state = passUntil(
      startRun(start, "rd"),
      (s) => s.timingPoint === "run.movement_rez_window",
    );
    expect(state.corp.hq).toHaveLength(1);
    state = apply(state, "corp", (a) => a.type === "activated_card_ability");

    expect(state.corp.hq).toHaveLength(0);
    expect(state.timingPoint).toBe("run.movement_rez_window");
    expect(actionTypes(state, "corp")).toEqual(["decline_rez"]);
    state = apply(state, "corp", (a) => a.type === "decline_rez");
    expect(state.timingPoint).toBe("access.resolve_card");
    assertCorpDiscardReplay(start, state);
  });

  it("drops a credit reservation with trashed hardware", () => {
    const f = stillWorthSomethingFixture();
    f.state.cardInstances[f.target]!.counters = { bit: 3 };
    const reserved = apply(
      f.state,
      "runner",
      (a) =>
        a.type === "set_hosted_credit_reservation" && a.source === f.target,
    );
    expect(reserved.cardInstances[f.target]!.hostedCreditsReserved).toBe(true);

    const state = sellHardware(reserved, f.source, f.target);

    expect(state.runner.heap).toContain(f.target);
    expect(state.cardInstances[f.target]!.hostedCreditsReserved).toBe(
      undefined,
    );
    assertCorpDiscardReplay(f.state, state);
  });

  it("drops a credit reservation with a program trashed by a subroutine", () => {
    let program: CardInstanceId = "";
    const start = runnerTurn([COLONEL_FAILURE], [MISDIRECTION], (state) => {
      rezzed(state, putCorpIceCopyOnServer(state, "rd", COLONEL_FAILURE));
      program = installRunnerProgramForTest(state, MISDIRECTION);
      state.cardInstances[program]!.counters = { bit: 2 };
    });
    let state = apply(
      start,
      "runner",
      (a) => a.type === "set_hosted_credit_reservation" && a.source === program,
    );
    state = passUntil(
      startRun(state, "rd"),
      (s) => s.pendingChoice?.side === "corp",
    );
    expect(state.pendingChoice!.options.map((o) => o.value)).toEqual([program]);
    state = applyChoice(state, "corp", state.pendingChoice!.options[0]!.id);

    expect(state.runner.heap).toContain(program);
    expect(state.cardInstances[program]!.hostedCreditsReserved).toBe(undefined);
    assertCorpDiscardReplay(start, state);
  });

  it("swaps an ICE with HQ that was installed since the turn began", () => {
    let installed: CardInstanceId = "";
    let fromHq: CardInstanceId = "";
    const start = runnerTurn([OMNI_KISMET, COLONEL_FAILURE], [], (state) => {
      rezzed(state, putCorpRootInRemote(state, OMNI_KISMET));
      installed = putCorpIceCopyOnServer(state, "r1", DATA_WALL);
      fromHq = moveCorpCardCopyToHq(state, COLONEL_FAILURE);
      state.corpDevelopment.continuouslyInstalledCardIds.push(installed);
    });
    let state = apply(
      startRun(start, "r1"),
      "corp",
      (a) => a.payload?.hiddenZoneAction === "hq_ice_swap_choice",
    );
    state = applyChoice(
      state,
      "corp",
      state.pendingChoice!.options.find((o) => o.value === fromHq)!.id,
    );

    expect(state.corp.servers.find((s) => s.id === "r1")!.ice).toEqual([
      fromHq,
    ]);
    expect(state.corp.hq).toContain(installed);
    expect(state.corpDevelopment.continuouslyInstalledCardIds).not.toContain(
      installed,
    );
    assertCorpDiscardReplay(start, state);
  });

  it("pays a redistributed ICE rez from an ICE credit source", () => {
    const f = rebuildNetFixture([OLD_SERVER_RACK]);
    const rack = rezzed(f.state, putCorpRootInRemote(f.state, OLD_SERVER_RACK));
    f.state.cardInstances[rack]!.counters = { bit: 3 };
    let state = apply(
      f.state,
      "corp",
      (a) => a.type === "play_operation" && a.source === f.source,
    );
    state = applyChoices(state, "corp", [`card_${f.mobius}`]);
    state = applyChoice(state, "corp", "place_rd_0");
    const creditsBefore = state.corp.credits;
    state = applyChoice(state, "corp", `rez_${f.mobius}_0`);
    expect(state.pendingChoice).toMatchObject({
      source: "corp.ice_rez_payment",
      corpIceRezPayment: { targetCardInstanceId: f.mobius, creditCost: 3 },
    });
    expect(state.cardInstances[f.mobius]!.rezzed).toBe(false);
    state = applyChoices(state, "corp", [`ice_rez_credit:${rack}`], [2]);

    expect(state.cardInstances[f.mobius]!.rezzed).toBe(true);
    expect(state.cardInstances[rack]!.counters?.bit).toBe(1);
    expect(state.corp.credits).toBe(creditsBefore - 1);
    expect(state.pendingCorpIceRedistribution).toBe(undefined);
    assertCorpDiscardReplay(f.state, state);
  });

  it("forces rezzes on the fort a run is treated as successful on", () => {
    let ice: CardInstanceId = "";
    let event: CardInstanceId = "";
    const start = runnerTurn([], [FALSE_ECHO, PRIVATE_LDL_ACCESS], (state) => {
      ice = putCorpIceCopyOnServer(state, "rd", DATA_WALL);
      installRunnerProgramForTest(state, FALSE_ECHO);
      event = moveRunnerCardToGrip(state, PRIVATE_LDL_ACCESS);
    });
    const forcesRez = (a: ReturnType<typeof getLegalActions>[number]) =>
      a.payload?.v1922RunnerProgramAbility === "successful_run_force_rez";
    let state = passUntil(
      apply(
        start,
        "runner",
        (a) => a.type === "play_event" && a.source === event,
      ),
      (s) => getLegalActions(s, "runner").some(forcesRez),
    );
    expect(state.run!.attackedServerId).toBe("hq");
    state = apply(state, "runner", forcesRez);

    expect(state.cardInstances[ice]!.rezzed).toBe(true);
    assertCorpDiscardReplay(start, state);
  });

  it("offers no trash for an accessed card that already reached Archives", () => {
    let ambush: CardInstanceId = "";
    const start = runnerTurn([SELF_DESTRUCT], [], (state) => {
      ambush = rezzed(state, putCorpRootInRemote(state, SELF_DESTRUCT));
    });
    let state = passUntil(startRun(start, "r1"), (s) => !!s.pendingChoice);
    const choice = state.pendingChoice!;
    state = applyChoice(state, choice.side, choice.options[0]!.id);

    expect(state.corp.archives).toContain(ambush);
    expect(state.run?.accessedCardId).toBe(ambush);
    expect(actionTypes(state, "runner")).toEqual(["decline_trash"]);
    state = apply(state, "runner", (a) => a.type === "decline_trash");
    assertCorpDiscardReplay(start, state);
  });

  it("ends the game on a winning steal before a run-end tag window opens", () => {
    let event: CardInstanceId = "";
    const start = runnerTurn(
      [EMPLOYEE_EMPOWERMENT],
      [LIVE_NEWS_FEED, NOMAD_ALLIES],
      (state) => {
        putCorpRootInRemote(state, EMPLOYEE_EMPOWERMENT);
        state.agendaPointsToWin = 3;
        installRunnerResourceForTest(state, NOMAD_ALLIES);
        event = moveRunnerCardToGrip(state, LIVE_NEWS_FEED);
      },
    );
    let state = passUntil(
      apply(
        start,
        "runner",
        (a) =>
          a.type === "play_event" &&
          a.source === event &&
          a.payload?.serverId === "r1",
      ),
      (s) => actionTypes(s, "runner").includes("steal_agenda"),
    );
    state = apply(state, "runner", (a) => a.type === "steal_agenda");

    expect(state.winner).toBe("runner");
    expect(state.pendingChoice).toBe(undefined);
    expect(state.pendingAddTagContinuation).toBe(undefined);
    expect(state.eventModificationWindow).toBe(undefined);
    assertCorpDiscardReplay(start, state);
  });
});
