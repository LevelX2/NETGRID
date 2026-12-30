import type { CardInstanceId, GameState, Side } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "../../index";
import { assertCorpDiscardReplay } from "../../test-fixtures/corp-draw-discard-fixture";
import {
  ONR_V1_CORP_DECK,
  ONR_V1_RUNNER_DECK,
  apply,
  applyChoice,
  applyChoices,
  installRunnerHardwareForTest,
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  moveCorpCardCopyToHq,
  moveCorpCardToArchives,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  putCorpIceCopyOnServer,
  putCorpRootInRemote,
  scoreRunnerAgendaForTest,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { rebuildNetFixture } from "../../test-fixtures/mw-rebuild-net-fixture";
import {
  sellHardware,
  stillWorthSomethingFixture,
} from "../../test-fixtures/still-worth-something";

const CLYTON = 1263;
const COLONEL_FAILURE = 73;
const DATA_WALL = 449;
const DR_DREFF = 570;
const EMPLOYEE_EMPOWERMENT = 411;
const EXECUTIVE_BOOT_CAMP = 116;
const FALSE_ECHO = 238;
const IRIS = 659;
const LIVE_NEWS_FEED = 171;
const STILL_WORTH_SOMETHING = 1224;
const MISDIRECTION = 1188;
const NOMAD_ALLIES = 382;
const OFF_SITE_BACKUPS = 508;
const OLD_SERVER_RACK = 657;
const OMNI_KISMET = 576;
const PRIVATE_LDL_ACCESS = 318;
const SCALPER_MATTISON = 1310;
const SCORCHED_EARTH = 514;
const SELF_DESTRUCT = 26;
const ALL_NIGHT_PHARMACY = 732;
const BARGAIN_WITH_VIACOX = 189;
const ARASAKA_PORTABLE_PROTOTYPE = 331;
const ARASAKA_LICENSE = 1281;
const CINDERELLA = 440;
const CORPORATE_ALLY = 368;
const CYFERMASTER = 228;
const EXCHANGE_DEPOT = 1253;
const FIELD_OPERATIONS_BUDGET = 727;
const FORTRESS_RESPECIFICATION = 300;
const FRIEND_OF_A_FRIEND = 1073;
const GET_READY_TO_RUMBLE = 199;
const HIJACK = 168;
const NEVINYRRAL = 543;
const NEWSGROUP_TAUNTING = 544;
const OMNITECH_CYBERMODEM = 52;
const PAVIT_BHARAT = 127;
const RAYMOND_ELLISON = 129;
const REMOTE_FACILITY = 547;
const SEV_LOTRIM = 1300;
const SHOCK_TREATMENT = 27;
const SINGAPORE_CITY_GRID = 581;
const TEST_SPIN = 184;
const TYCHO_MEM_CHIP = 356;
const WORD_ON_THE_STREET = 1213;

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

const offersFrom = (state: GameState, side: Side, id: CardInstanceId) =>
  getLegalActions(state, side).filter(
    (a) => a.source === id || a.payload?.cardId === id,
  );

/** Puts a Runner card on top of the heap, where Sev Lotrim can play it. */
function topOfHeap(state: GameState, definitionId: number): CardInstanceId {
  const id = moveRunnerCardToGrip(state, definitionId);
  state.runner.grip = state.runner.grip.filter((other) => other !== id);
  state.runner.heap.push(id);
  Object.assign(state.cardInstances[id]!, {
    faceup: true,
    rezzed: false,
    zone: { side: "runner", zone: "heap" },
  });
  return id;
}

describe("offers match their execution", () => {
  it("offers Raymond Ellison only with advancement counters in his fort", () => {
    let raymond: CardInstanceId = "";
    const start = runnerTurn([RAYMOND_ELLISON], [], (state) => {
      raymond = rezzed(state, putCorpRootInRemote(state, RAYMOND_ELLISON));
      putCorpIceCopyOnServer(state, "r1", DATA_WALL);
    });
    const counterOffers = (state: GameState) =>
      offersFrom(state, "corp", raymond).filter(
        (a) => a.type === "activated_card_ability",
      );
    const empty = startRun(start, "r1");
    expect(counterOffers(empty)).toEqual([]);

    const ice = start.corp.servers.find((s) => s.id === "r1")!.ice[0]!;
    start.cardInstances[ice]!.advancementCounters = 1;
    expect(counterOffers(startRun(start, "r1"))).toHaveLength(1);
  });

  it("offers no rez outside a run for a card that needs the last ICE", () => {
    let pavit: CardInstanceId = "";
    let other: CardInstanceId = "";
    const state = runnerTurn([PAVIT_BHARAT, REMOTE_FACILITY], [], (s) => {
      pavit = putCorpRootInRemote(s, PAVIT_BHARAT);
      other = putCorpRootInRemote(s, REMOTE_FACILITY);
      s.corp.credits = 30;
    });
    expect(offersFrom(state, "corp", other).map((a) => a.type)).toEqual([
      "rez_card",
    ]);
    expect(offersFrom(state, "corp", pavit)).toEqual([]);
  });

  it("counts Hijack's play cost before it promises an installation", () => {
    let hijack: CardInstanceId = "";
    const state = runnerTurn([], [HIJACK, TYCHO_MEM_CHIP], (s) => {
      s.runner.stack.push(...s.runner.grip);
      for (const id of s.runner.grip.splice(0))
        s.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
      hijack = moveRunnerCardToGrip(s, HIJACK);
      moveRunnerCardToGrip(s, TYCHO_MEM_CHIP);
    });
    state.runner.credits = 2;
    expect(offersFrom(state, "runner", hijack)).toEqual([]);
    state.runner.credits = 3;
    expect(offersFrom(state, "runner", hijack)).toHaveLength(1);
  });

  it("offers Test Spin only while its run can start", () => {
    let event: CardInstanceId = "";
    const state = runnerTurn([], [TEST_SPIN], (s) => {
      event = moveRunnerCardToGrip(s, TEST_SPIN);
    });
    expect(offersFrom(state, "runner", event).length).toBeGreaterThan(0);
    state.runnerTurnFlags = {
      ...state.runnerTurnFlags!,
      runnerRunLockCreditCost: 2,
    };
    expect(offersFrom(state, "runner", event)).toEqual([]);
  });

  it("offers Fortress Respecification only while the fort still exists", () => {
    let event: CardInstanceId = "";
    const start = runnerTurn(
      [REMOTE_FACILITY],
      [FORTRESS_RESPECIFICATION],
      (state) => {
        putCorpRootInRemote(state, REMOTE_FACILITY);
        event = moveRunnerCardToGrip(state, FORTRESS_RESPECIFICATION);
      },
    );
    const accessed = passUntil(startRun(start, "r1"), (s) =>
      actionTypes(s, "runner").includes("trash_accessed_card"),
    );
    const kept = apply(accessed, "runner", (a) => a.type === "decline_trash");
    expect(offersFrom(kept, "runner", event)).toHaveLength(1);

    const gone = apply(
      accessed,
      "runner",
      (a) => a.type === "trash_accessed_card",
    );
    expect(gone.corp.servers.some((s) => s.id === "r1")).toBe(false);
    expect(offersFrom(gone, "runner", event)).toEqual([]);
  });

  it("offers a paid run only when its run-start tax is covered too", () => {
    let license: CardInstanceId = "";
    const state = runnerTurn([NEWSGROUP_TAUNTING], [ARASAKA_LICENSE], (s) => {
      rezzed(s, putCorpRootInRemote(s, NEWSGROUP_TAUNTING));
      license = installRunnerResourceForTest(s, ARASAKA_LICENSE);
    });
    state.runner.credits = 2;
    expect(offersFrom(state, "runner", license)).toEqual([]);
    state.runner.credits = 3;
    const [offer] = offersFrom(state, "runner", license);
    const running = apply(
      state,
      "runner",
      (a) => a.actionId === offer!.actionId,
    );
    expect(running.runner.credits).toBe(0);
    expect(running.run).toBeDefined();
    assertCorpDiscardReplay(state, running);
  });

  it("swaps an ICE with HQ in the movement window as well", () => {
    let fromHq: CardInstanceId = "";
    const start = runnerTurn(
      [SINGAPORE_CITY_GRID, COLONEL_FAILURE],
      [],
      (state) => {
        rezzed(state, putCorpRootInRemote(state, SINGAPORE_CITY_GRID));
        putCorpIceCopyOnServer(state, "r1", DATA_WALL);
        fromHq = moveCorpCardCopyToHq(state, COLONEL_FAILURE);
      },
    );
    let state = passUntil(
      startRun(start, "r1"),
      (s) => s.timingPoint === "run.movement_rez_window",
    );
    state = apply(
      state,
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
    expect(state.timingPoint).toBe("run.movement_rez_window");
    assertCorpDiscardReplay(start, state);
  });

  it("prepares an ICE reserve with an extra action granted by a card", () => {
    let depot: CardInstanceId = "";
    let ice: CardInstanceId = "";
    const start = runnerTurn([EXCHANGE_DEPOT, REMOTE_FACILITY], [], (state) => {
      depot = rezzed(state, putCorpRootInRemote(state, EXCHANGE_DEPOT));
      rezzed(state, putCorpRootInRemote(state, REMOTE_FACILITY));
      ice = moveCorpCardCopyToHq(state, DATA_WALL);
    });
    let state = apply(start, "runner", (a) => a.type === "end_turn");
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    state = apply(
      state,
      "corp",
      (a) =>
        a.payload?.corpIceReserveAction === "prepare" &&
        a.payload.targetCardId === ice &&
        a.payload.sourceBoundActionGrantCardId !== undefined,
    );
    expect(state.cardInstances[ice]!.iceReserve).toMatchObject({
      sourceCardId: depot,
    });
    assertCorpDiscardReplay(start, state);
  });

  it("shows the board while the last action could install a reserve source", () => {
    const start = runnerTurn([EXCHANGE_DEPOT, NEVINYRRAL], [], (state) => {
      rezzed(state, putCorpRootInRemote(state, NEVINYRRAL));
      moveCorpCardCopyToHq(state, EXCHANGE_DEPOT);
      moveCorpCardCopyToHq(state, DATA_WALL);
    });
    let state = apply(start, "runner", (a) => a.type === "end_turn");
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    state.corp.clicks = 1;
    expect(JSON.stringify(getPlayerView(state, "corp"))).toContain(
      "no_current_preparation_action",
    );
  });

  it("resolves a stack search played from the heap", () => {
    let event: CardInstanceId = "";
    const start = runnerTurn([], [SEV_LOTRIM, WORD_ON_THE_STREET], (state) => {
      installRunnerResourceForTest(state, SEV_LOTRIM);
      event = topOfHeap(state, WORD_ON_THE_STREET);
    });
    let state = apply(
      start,
      "runner",
      (a) => a.type === "play_event" && a.source === event,
    );
    expect(state.specialZones!.removedFromGame).toContain(event);
    state = applyChoices(state, "runner", []);
    expect(state.pendingChoice).toBe(undefined);
    assertCorpDiscardReplay(start, state);
  });

  it("trashes programs for an installation from the heap", () => {
    let fromHeap: CardInstanceId = "";
    let old: CardInstanceId = "";
    const start = runnerTurn([], [SEV_LOTRIM, MISDIRECTION], (state) => {
      installRunnerResourceForTest(state, SEV_LOTRIM);
      old = installRunnerProgramForTest(state, MISDIRECTION);
      state.runner.memoryUsed = 4;
      fromHeap = topOfHeap(state, CYFERMASTER);
    });
    let state = apply(
      start,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.source === fromHeap &&
        a.payload?.runnerProgramTrashBeforeInstall === true,
    );
    state = applyChoices(state, "runner", [
      state.pendingChoice!.options.find((o) => o.value === old)!.id,
    ]);
    expect(state.runner.rig.programs).toContain(fromHeap);
    expect(state.runner.heap).toContain(old);
    assertCorpDiscardReplay(start, state);
  });

  it("returns the turn to the Runner after a damage reward in Cinderella's trace", () => {
    const start = runnerTurn(
      [CINDERELLA],
      [ALL_NIGHT_PHARMACY, TYCHO_MEM_CHIP],
      (state) => {
        rezzed(state, putCorpIceCopyOnServer(state, "rd", CINDERELLA));
        installRunnerResourceForTest(state, ALL_NIGHT_PHARMACY);
        installRunnerHardwareForTest(state, TYCHO_MEM_CHIP);
      },
    );
    let state = startRun(start, "rd");
    for (
      let step = 0;
      step < 20 && (state.run || state.pendingChoice);
      step += 1
    ) {
      const choice = state.pendingChoice;
      if (choice)
        state = applyChoice(
          state,
          choice.side,
          (choice.kind === "bid_amount" && choice.side === "corp"
            ? choice.options.at(-1)
            : choice.options[0])!.id,
        );
      else {
        const side = getLegalActions(state, "corp").length ? "corp" : "runner";
        state = apply(state, side, (a) =>
          /decline_rez|continue_run|resolve_subroutines/.test(a.type),
        );
      }
    }
    expect(
      state.eventLog.some((e) =>
        e.publicPayload.chronicleParts?.some(
          (p) =>
            p.receipt.kind === "completionDraw" &&
            p.receipt.profile === "damage" &&
            p.receipt.phase === "result",
        ),
      ),
    ).toBe(true);
    expect(state.activeSide).toBe("runner");
    expect(actionTypes(state, "runner")).toContain("end_turn");
    assertCorpDiscardReplay(start, state);
  });

  it("charges the extra agenda point even for an installation at no cost", () => {
    let event: CardInstanceId = "";
    const start = runnerTurn(
      [EMPLOYEE_EMPOWERMENT],
      [FRIEND_OF_A_FRIEND, CORPORATE_ALLY, NOMAD_ALLIES],
      (state) => {
        event = moveRunnerCardToGrip(state, FRIEND_OF_A_FRIEND);
      },
    );
    const search = (state: GameState) =>
      apply(
        state,
        "runner",
        (a) => a.type === "play_event" && a.source === event,
      );
    const ally = (state: GameState) =>
      state.pendingChoice!.options.find(
        (o) =>
          state.cardInstances[String(o.value)]!.definitionId === CORPORATE_ALLY,
      );
    expect(ally(search(start))).toBe(undefined);

    const agenda = scoreRunnerAgendaForTest(start, EMPLOYEE_EMPOWERMENT);
    let state = search(start);
    const target = ally(state)!;
    state = applyChoice(state, "runner", target.id);
    expect(state.runner.rig.resources).toContain(target.value);
    expect(state.cardInstances[agenda]!.agendaPointsSpent).toBe(1);
    expect(state.runner.credits).toBe(search(start).runner.credits);
    assertCorpDiscardReplay(start, state);
  });

  it("charges the extra agenda point for an installation with Hijack", () => {
    let hijack: CardInstanceId = "";
    let prototype: CardInstanceId = "";
    const start = runnerTurn(
      [EMPLOYEE_EMPOWERMENT],
      [HIJACK, ARASAKA_PORTABLE_PROTOTYPE, TYCHO_MEM_CHIP],
      (state) => {
        hijack = moveRunnerCardToGrip(state, HIJACK);
        prototype = moveRunnerCardToGrip(state, ARASAKA_PORTABLE_PROTOTYPE);
        moveRunnerCardToGrip(state, TYCHO_MEM_CHIP);
      },
    );
    const play = (state: GameState) =>
      apply(
        state,
        "runner",
        (a) => a.type === "play_event" && a.source === hijack,
      );
    const option = (state: GameState) =>
      state.pendingChoice!.options.find((o) => o.value === prototype)!;
    expect(option(play(start)).selectable).toBe(false);

    const agenda = scoreRunnerAgendaForTest(start, EMPLOYEE_EMPOWERMENT);
    let state = play(start);
    state = applyChoice(state, "runner", option(state).id);
    expect(state.runner.rig.hardware).toContain(prototype);
    expect(state.cardInstances[agenda]!.agendaPointsSpent).toBe(1);
    assertCorpDiscardReplay(start, state);
  });

  it("resolves departure damage of hardware that an access effect trashes", () => {
    let deck: CardInstanceId = "";
    const start = runnerTurn([SHOCK_TREATMENT], [OMNITECH_CYBERMODEM], (s) => {
      rezzed(s, putCorpRootInRemote(s, SHOCK_TREATMENT));
      deck = installRunnerHardwareForTest(s, OMNITECH_CYBERMODEM);
      s.runner.tags = 4;
    });
    const state = passUntil(startRun(start, "r1"), (s) =>
      s.runner.heap.includes(deck),
    );
    expect(state.runner.coreDamage).toBe(2);
    expect(actionTypes(state, "runner").length).toBeGreaterThan(0);
    assertCorpDiscardReplay(start, state);
  });

  it("resolves printed modes of an ICE that is only encountered from HQ", () => {
    let iris: CardInstanceId = "";
    const start = runnerTurn([DR_DREFF, IRIS], [], (state) => {
      rezzed(state, putCorpRootInRemote(state, DR_DREFF));
      iris = moveCorpCardCopyToHq(state, IRIS);
    });
    let state = startRun(start, "r1");
    state = applyChoice(
      state,
      "corp",
      state.pendingChoice!.options.find((o) => o.value === iris)!.id,
    );
    expect(state.run!.encounteredIceId).toBe(iris);
    state = apply(state, "runner", (a) => a.type === "continue_run");
    expect(state.pendingChoice).toMatchObject({ side: "corp" });
    expect(state.pendingChoice!.options).toHaveLength(1);
    state = applyChoice(state, "corp", state.pendingChoice!.options[0]!.id);
    assertCorpDiscardReplay(start, state);
  });

  it("offers Clyton no card in a fort that blocks Runner trashes", () => {
    let clyton: CardInstanceId = "";
    let target: CardInstanceId = "";
    let shield: CardInstanceId = "";
    const state = runnerTurn(
      [SCALPER_MATTISON, REMOTE_FACILITY],
      [CLYTON, HIJACK],
      (s) => {
        clyton = installRunnerResourceForTest(s, CLYTON);
        moveRunnerCardToGrip(s, HIJACK);
        shield = rezzed(s, putCorpRootInRemote(s, SCALPER_MATTISON));
        target = rezzed(s, putCorpRootInRemote(s, REMOTE_FACILITY));
      },
    );
    const targets = () =>
      offersFrom(state, "runner", clyton).map((a) => a.payload?.targetCardId);
    expect(targets()).toContain(shield);
    expect(targets()).not.toContain(target);
    state.cardInstances[shield]!.rezzed = false;
    expect(targets()).toContain(target);
  });

  it("lets the Runner drop a forced card whose extra play cost is unpayable", () => {
    let event: CardInstanceId = "";
    let source: CardInstanceId = "";
    const state = runnerTurn(
      [],
      [BARGAIN_WITH_VIACOX, STILL_WORTH_SOMETHING],
      (s) => {
        source = installRunnerResourceForTest(s, BARGAIN_WITH_VIACOX);
        event = moveRunnerCardToGrip(s, STILL_WORTH_SOMETHING);
        s.actionEconomy = {
          grants: [
            {
              side: "runner",
              sourceCardInstanceId: source,
              sourceDefinitionId: BARGAIN_WITH_VIACOX,
              restriction: "play_or_install_card",
              optional: false,
              remaining: 1,
              createdAtStateVersion: s.stateVersion,
              createdDuringTurnSerial: s.turnSerial!,
              forced: true,
              targetCardInstanceId: event,
              revealToCorpOnly: true,
            },
          ],
        };
      },
    );
    const isDrop = (a: ReturnType<typeof getLegalActions>[number]) =>
      a.payload?.actionEconomyAbility === "forced_action_not_possible";
    expect(getLegalActions(state, "runner").filter(isDrop)).toHaveLength(1);
    const after = apply(state, "runner", isDrop);
    expect(actionTypes(after, "runner")).toContain("end_turn");
    assertCorpDiscardReplay(state, after);
  });

  it("keeps the Corp's turn open with a multi-mode operation in Archives", () => {
    let source: CardInstanceId = "";
    const start = runnerTurn(
      [OFF_SITE_BACKUPS, FIELD_OPERATIONS_BUDGET],
      [],
      (state) => {
        source = moveCorpCardCopyToHq(state, OFF_SITE_BACKUPS);
        moveCorpCardToArchives(state, FIELD_OPERATIONS_BUDGET);
      },
    );
    let state = apply(start, "runner", (a) => a.type === "end_turn");
    state = apply(state, "corp", (a) => a.type === "mandatory_draw");
    expect(
      offersFrom(state, "corp", source).some(
        (a) => a.type === "play_operation",
      ),
    ).toBe(true);
  });

  it.each(["pass", "use"] as const)(
    "returns the Corp's turn after a reaction to its meat damage: %s",
    (decision) => {
      let resource: CardInstanceId = "";
      const start = runnerTurn([], [GET_READY_TO_RUMBLE], (state) => {
        resource = installRunnerResourceForTest(state, GET_READY_TO_RUMBLE);
        moveCorpCardToHq(state, SCORCHED_EARTH);
        state.runner.tags = 1;
      });
      let state = apply(start, "runner", (a) => a.type === "end_turn");
      state = apply(state, "corp", (a) => a.type === "mandatory_draw");
      state = apply(
        state,
        "corp",
        (a) =>
          a.type === "play_operation" &&
          state.cardInstances[a.source]?.definitionId === SCORCHED_EARTH,
      );
      state = applyChoice(
        state,
        "runner",
        decision === "pass"
          ? "pass"
          : state.pendingChoice!.options.find((o) => o.value === resource)!.id,
      );
      expect(state.activeSide).toBe("corp");
      expect(actionTypes(state, "corp")).toContain("end_turn");
      assertCorpDiscardReplay(start, state);
    },
  );
});
