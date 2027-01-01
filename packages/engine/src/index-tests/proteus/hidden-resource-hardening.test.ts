import {readDirectStackInstallReceipt} from "@netgrid/shared";
import { expectReplayStable } from "../../test-fixtures/proteus-replay-assertion";
import { serializedDefinitionReferences } from "../../test-fixtures/serialized-definition-references";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  createMechanicFixtureGameAfterSetup,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { openRunnerInstalledTrashPreventionWindow } from "../../game/damage/damage-core";
import {
  addRunnerTagsWithPrevention,
  doDamage,
  openEventModificationWindow,
  resolveEventModificationChoice,
} from "../../game/damage/damage-core";
import {
  CURRENT_RULES_BASELINE,
  type CardDefinitionId,
  type CardInstanceId,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";

function runnerState(seed: string): GameState {
  const state = toRunnerTurn(
    createMechanicFixtureGameAfterSetup({
      seed,
      baseline: CURRENT_RULES_BASELINE,
      agendaPointsToWin: 7,
    }),
  );
  state.runner.credits = 30;
  state.runner.clicks = 4;
  state.corp.credits = 30;
  return state;
}

function installHiddenResource(
  state: GameState,
  definitionId: CardDefinitionId,
  id: string,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  state.runner.rig.resources.push(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    definitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "rig" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return cardId;
}

function expectHiddenResourceTrashed(
  state: GameState,
  cardId: CardInstanceId,
  definitionId: CardDefinitionId,
): void {
  expect(state.runner.rig.resources).not.toContain(cardId);
  expect(state.runner.heap).toContain(cardId);
  expect(state.cardInstances[cardId]).toMatchObject({
    definitionId,
    faceup: true,
    rezzed: true,
    zone: { side: "runner", zone: "heap" },
  });
  expect(state.cardInstances[cardId]?.tapped).not.toBe(true);
}

function addRunnerGripCard(
  state: GameState,
  definitionId: CardDefinitionId,
  id: string,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  state.runner.grip.push(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    definitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "grip" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return cardId;
}

function addRunnerStackCard(
  state: GameState,
  definitionId: CardDefinitionId,
  id: string,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  state.runner.stack.push(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    definitionId,
    owner: "runner",
    controller: "runner",
    zone: { side: "runner", zone: "stack" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return cardId;
}

function addCorpHqCard(
  state: GameState,
  definitionId: CardDefinitionId,
  id: string,
): CardInstanceId {
  const cardId = id as CardInstanceId;
  state.corp.hq.push(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    definitionId,
    owner: "corp",
    controller: "corp",
    zone: { side: "corp", zone: "hq" },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return cardId;
}

function addCorpServerCard(
  state: GameState,
  definitionId: CardDefinitionId,
  id: string,
  serverId: "r1" | "rd" | "hq",
  slot: "root" | "ice",
): CardInstanceId {
  let server = state.corp.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) {
    server = {
      id: serverId,
      kind: serverId === "r1" ? "remote" : serverId,
      label: serverId,
      ice: [],
      root: [],
    } as (typeof state.corp.servers)[number];
    state.corp.servers.push(server);
  }
  const cardId = id as CardInstanceId;
  if (slot === "root") server.root.push(cardId);
  else server.ice.push(cardId);
  state.cardInstances[cardId] = {
    instanceId: cardId,
    definitionId,
    owner: "corp",
    controller: "corp",
    zone: {
      side: "corp",
      zone: slot === "root" ? "serverRoot" : "serverIce",
      serverId,
    },
    faceup: false,
    rezzed: false,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  return cardId;
}

function applyLegal(
  state: GameState,
  side: "corp" | "runner",
  action: LegalAction,
) {
  return applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
}

function resolveChoice(
  state: GameState,
  side: "corp" | "runner",
  optionId: string,
) {
  const action = getLegalActions(state, side).find(
    (candidate) => candidate.type === "resolve_choice",
  );
  expect(action).toBeDefined();
  return applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action!.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [optionId],
    },
  });
}

function supportActionFor(
  state: GameState,
  cardId: CardInstanceId,
): LegalAction | undefined {
  return getLegalActions(state, "runner").find(
    (candidate) =>
      candidate.payload?.cardId === cardId &&
      candidate.payload?.cardImplementationAbilityTiming ===
        "runner_cost_penalty_support",
  );
}

function payableBreakerEncounter(seed: string): {
  state: GameState;
  breakerId: CardInstanceId;
  iceId: CardInstanceId;
  chibaId: CardInstanceId;
} {
  let state = runnerState(seed);
  const breakerId = addRunnerGripCard(
    state,
    233,
    `${seed}_dwarf`,
  );
  const installBreaker = getLegalActions(state, "runner").find(
    (candidate) =>
      candidate.type === "install_card" &&
      candidate.payload?.cardId === breakerId,
  );
  expect(installBreaker).toBeDefined();
  state = applyLegal(state, "runner", installBreaker!).state;
  const chibaId = installHiddenResource(
    state,
    191,
    `${seed}_chiba`,
  );
  const iceId = addCorpServerCard(
    state,
    444,
    `${seed}_crystal_wall`,
    "hq",
    "ice",
  );
  state.cardInstances[iceId] = {
    ...state.cardInstances[iceId]!,
    faceup: true,
    rezzed: true,
  };
  state.runner.credits = 10;
  state.phase = "run";
  state.timingPoint = "run.encounter_ice";
  state.activeSide = "runner";
  state.run = {
    runId: state.stateVersion + 1,
    attackedServerId: "hq",
    phase: "encounter_ice",
    position: { kind: "ice", serverId: "hq", iceIndex: 0 },
    approachedIceId: iceId,
    encounteredIceId: iceId,
    brokenSubroutineIndexes: [],
    resolvedSubroutineIndexes: [],
    successful: false,
    accessCount: 1,
  };
  return { state, breakerId, iceId, chibaId };
}

function accessStartActionFor(
  state: GameState,
  cardId: CardInstanceId,
): LegalAction | undefined {
  return getLegalActions(state, "runner").find(
    (candidate) =>
      candidate.payload?.cardId === cardId &&
      candidate.payload?.cardImplementationAbilityTiming === "access_start",
  );
}

describe("PRO011 hidden resource timing hardening", () => {
  it.each([1, 2, 3])(
    "funds a four-credit Krash route from %i cash with one timed Chiba withdrawal",
    (credits) => {
      let state = runnerState(`bank-krash-path-${credits}`);
      const chiba = installHiddenResource(
        state,
        191,
        "bank_path_chiba",
      );
      const krash = addRunnerGripCard(
        state,
        251,
        "bank_path_krash",
      );
      state.runner.grip = state.runner.grip.filter((id) => id !== krash);
      state.runner.rig.programs.push(krash);
      Object.assign(state.cardInstances[krash]!, {
        faceup: true,
        rezzed: true,
        zone: { side: "runner", zone: "rig" },
      });
      const wall = addCorpServerCard(
        state,
        450,
        "bank_path_wall",
        "r1",
        "ice",
      );
      Object.assign(state.cardInstances[wall]!, { faceup: true, rezzed: true });
      state = apply(
        state,
        "runner",
        (action) =>
          action.type === "start_run" &&
          action.payload?.serverId === "r1",
      );
      for (
        let step = 0;
        state.run?.phase !== "encounter_ice" && step < 8;
        step += 1
      ) {
        const action = (["corp", "runner"] as const)
          .flatMap((side) => getLegalActions(state, side))
          .find((entry) => entry.type === "continue_run");
        expect(action).toBeDefined();
        state = apply(
          state,
          action!.side,
          (entry) => entry.actionId === action!.actionId,
        );
      }
      expect(state.run?.phase).toBe("encounter_ice");
      state.runner.credits = credits;
      const initial = structuredClone(state);
      for (const type of ["pump_breaker", "break_subroutine"] as const) {
        const bankAvailable = state.runner.rig.resources.includes(chiba);
        const breakerAction = getLegalActions(state, "runner").find(
          (action) =>
            action.type === type && action.payload?.breakerId === krash,
        );
        expect(breakerAction).toBeDefined();
        expect(
          breakerAction?.payload?.runnerCostPenaltySupportOpeningCreditAmount,
        ).toBe(bankAvailable && state.runner.credits < 2 ? 2 : undefined);
        state = apply(
          state,
          "runner",
          (action) => action.actionId === breakerAction?.actionId,
        );
        expect(state.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
          "runnerCostPenaltySupportOpeningCreditAmount",
        );
        if (bankAvailable) {
          expect(state.runnerCostPenaltySupportWindow).toBeDefined();
          for (const side of ["corp", "runner"] as const) {
            const opening = getPlayerView(state, side).publicEvents.at(-1)!;
            expect(opening.publicPayload.runnerCostPenaltySupportWindowOpened).toBe(true);
            expect(opening.publicPayload.breakerCreditsPaid).toBeUndefined();
          }
        }
        const useBank =
          credits <= 2 ? type === "pump_breaker" : type === "break_subroutine";
        if (useBank)
          state = apply(
            state,
            "runner",
            (action) =>
              action.type === "activated_card_ability" &&
              action.payload?.cardId === chiba,
          );
        if (state.runnerCostPenaltySupportWindow)
          state = apply(
            state,
            "runner",
            (action) =>
              action.payload?.runnerCostPenaltySupportContinuation === true,
          );
        for (const side of ["corp", "runner"] as const) {
          const paid = getPlayerView(state, side).publicEvents.at(-1)!;
          expect(paid.publicPayload).toMatchObject({
            actionType: type,
            breakerCreditsPaid: 2,
            breakerPoolCreditsPaid: 2,
          });
        }
      }
      expect(state.runner.credits).toBe(credits - 1);
      expectHiddenResourceTrashed(
        state,
        chiba,
        191,
      );
      expectReplayStable(initial, state);
    },
  );
  it.each([
    { credits: 5, tapped: false, offered: true, opening: 6, finalCredits: 2 },
    {
      credits: 6,
      tapped: true,
      offered: true,
      opening: undefined,
      finalCredits: 0,
    },
    {
      credits: 5,
      tapped: true,
      offered: false,
      opening: undefined,
      finalCredits: undefined,
    },
  ])(
    "quotes the exact program-install bank window at $credits credits with tapped=$tapped",
    ({ credits, tapped, offered, opening, finalCredits }) => {
      let state = runnerState(`install-chiba-${credits}-${tapped}`);
      state.runner.credits = credits;
      state.runner.clicks = 1;
      const chiba = installHiddenResource(
        state,
        191,
        "install_bank",
      );
      state.cardInstances[chiba]!.tapped = tapped;
      const dwarf = addRunnerGripCard(
        state,
        233,
        "install_dwarf",
      );
      const other = addRunnerGripCard(
        state,
        251,
        "other_program",
      );
      const initial = structuredClone(state);
      const findDwarf = () =>
        getLegalActions(state, "runner").find(
          (action) =>
            action.type === "install_card" && action.payload?.cardId === dwarf,
        );
      const install = findDwarf();
      expect(Boolean(install)).toBe(offered);
      expect(
        install?.payload?.runnerCostPenaltySupportOpeningCreditAmount,
      ).toBe(opening);
      if (!install) return;
      expect(install.costs).toEqual([{ clicks: 1, credits: 6 }]);
      state = apply(
        state,
        "runner",
        (action) => action.actionId === install.actionId,
      );
      expect(state.eventLog.at(-1)?.publicPayload).not.toHaveProperty(
        "runnerCostPenaltySupportOpeningCreditAmount",
      );
      if (opening !== undefined) {
        expect(state.runner.clicks).toBe(1);
        expect(state.runner.credits).toBe(5);
        expect(state.runner.rig.programs).not.toContain(dwarf);
        expect(state.runnerCostPenaltySupportWindow).toMatchObject({
          originalActionId: install.actionId,
          amountDue: 6,
          paymentContext: "runner_program_install",
        });
        expect(
          getLegalActions(state, "runner").some(
            (a) => a.payload?.cardId === other,
          ),
        ).toBe(false);
        state = apply(
          state,
          "runner",
          (action) =>
            action.type === "activated_card_ability" &&
            action.payload?.cardId === chiba,
        );
        const continuation = findDwarf();
        expect(continuation?.actionId).toBe(install.actionId);
        expect(
          continuation?.payload?.runnerCostPenaltySupportContinuation,
        ).toBe(true);
        expect(
          continuation?.payload?.runnerCostPenaltySupportOpeningCreditAmount,
        ).toBeUndefined();
        state = apply(
          state,
          "runner",
          (action) => action.actionId === install.actionId,
        );
      }
      expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
      expect(state.runner.rig.programs).toContain(dwarf);
      expect(state.runner.rig.programs).not.toContain(other);
      expect(state.runner.credits).toBe(finalCredits);
      expect(state.runner.clicks).toBe(0);
      expectReplayStable(initial, state);
    },
  );
  it.each([
    { credits: 13, entry: "runner_continue" },
    { credits: 1, entry: "runner_continue" },
    { credits: 13, entry: "corp_decline" },
    { credits: 1, entry: "corp_decline" },
  ] as const)(
    "resumes encounter entry after bank support: $entry, $credits credits",
    ({ credits, entry }) => {
      let state = runnerState(`encounter-tax-bank-${credits}`);
      const chibaId = installHiddenResource(
        state,
        191,
        "entry_chiba",
      );
      const iceId = addCorpServerCard(
        state,
        478,
        "entry_scramble",
        "hq",
        "ice",
      );
      state.cardInstances[iceId]!.rezzed = true;
      state.cardInstances[iceId]!.faceup = true;
      state.runner.credits = credits;
      state.phase = "run";
      state.timingPoint = "run.jack_out_window";
      state.activeSide = "runner";
      state.run = {
        runId: 870011,
        attackedServerId: "hq",
        phase: "movement",
        position: { kind: "ice", serverId: "hq", iceIndex: 0 },
        brokenSubroutineIndexes: [],
        resolvedSubroutineIndexes: [],
        successful: false,
        accessCount: 1,
        encounterTaxForFutureIce: 2,
        encounterTaxSourceDefinitionId: 434,
        nextEncounterJackOutLock: true,
      };
      if (entry === "corp_decline") {
        state.timingPoint = "run.approach_ice";
        state.activeSide = "corp";
        state.run.phase = "approach_ice";
        state.run.approachedIceId = iceId;
      }
      const before = structuredClone(state);
      const side = entry === "corp_decline" ? "corp" : "runner";
      const start = getLegalActions(state, side).find(
        (a) => a.type === (side === "corp" ? "decline_rez" : "continue_run"),
      )!;
      expect(start).toBeDefined();
      const entered = applyLegal(state, side, start);
      expect(entered.ok).toBe(true);
      state = entered.state;
      expect(state.runnerCostPenaltySupportWindow?.amountDue).toBe(2);
      expect(state.runnerCostPenaltySupportWindow?.originalActionId).toBe(
        "r5",
      );
      expect(getLegalActions(state, "corp")).toEqual([]);
      expect(state.run?.nextEncounterJackOutLock).toBe(true);
      expect(state.run?.encounteredIceId).toBeUndefined();
      if (credits === 1) {
        expect(
          getLegalActions(state, "runner").some(
            (a) => a.actionId === "r5",
          ),
        ).toBe(false);
        state = applyLegal(
          state,
          "runner",
          supportActionFor(state, chibaId)!,
        ).state;
      }
      const resume = getLegalActions(state, "runner").find(
        (a) => a.actionId === "r5",
      );
      expect(resume?.payload?.runnerCostPenaltySupportContinuation).toBe(true);
      state = applyLegal(state, "runner", resume!).state;
      expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
      expect(state.run?.encounteredIceId).toBe(iceId);
      expect(state.run?.jackOutLockedUntilEncounterEnds).toBe(true);
      expect(state.timingPoint).toBe("run.encounter_ice");
      expect(state.runner.credits).toBe(credits === 1 ? 2 : 11);
      expect(state.runner.rig.resources.includes(chibaId)).toBe(credits !== 1);
      expectReplayStable(before, state);
    },
  );
  it("uses Airport Locker in Runner main and still offers it during an ICE encounter", () => {
    let state = runnerState("pro011-airport-locker-main");
    const lockerId = installHiddenResource(
      state,
      186,
      "pro011_airport_locker_main",
    );
    const programId = addRunnerStackCard(
      state,
      226,
      "pro011_airport_locker_program",
    );
    const mainAction = getLegalActions(state, "runner").find(
      (candidate) =>
        candidate.payload?.cardId === lockerId &&
        candidate.payload?.cardImplementationAbilityTiming === "runner_main",
    );
    expect(mainAction).toBeDefined();

    const before = structuredClone(state);
    const opened = applyLegal(state, "runner", mainAction!);
    expect(opened.ok).toBe(true);
    state = opened.state;
    expect(state.runner.credits).toBe(25);
    expectHiddenResourceTrashed(
      state,
      lockerId,
      186,
    );
    expect(state.pendingChoice?.source).toContain("p3_38.search_stack_install");
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();

    const optionId = getPlayerView(state, "runner").pendingChoice?.options.find(
      (option) => option.value === programId,
    )?.id;
    expect(optionId).toBeDefined();
    const resolved = resolveChoice(state, "runner", String(optionId));
    expect(resolved.ok).toBe(true);
    state = resolved.state;
    expect(state.runner.rig.programs).toContain(programId);
    expect(state.runner.stack).not.toContain(programId);
    expect(state.runner.credits).toBe(23);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      sourceDefinitionId: 186,
      hiddenZoneAction: "p3_38_search_stack_install",
      installedProgramDefinitionId: 226,
      installed: true,
    });
    expectReplayStable(before, state);
    const directEvents=getPlayerView(state,"runner").publicEvents.filter(e=>e.stateVersionAfter>before.stateVersion);
    expect(directEvents.map(e=>e.publicPayload.directStackInstallPhase)).toEqual(["selection","installed"]);
    for(const e of directEvents){const part=e.publicPayload.chronicleParts?.find(p=>p.receipt.kind==="directStackInstall");expect(part).toBeDefined();expect(readDirectStackInstallReceipt(e,part!),JSON.stringify(e.publicPayload)).toBeDefined();}

    const lowFunds = runnerState("pro011-airport-locker-low-funds");
    const lowFundsLockerId = installHiddenResource(
      lowFunds,
      186,
      "pro011_airport_locker_low_funds",
    );
    addRunnerStackCard(
      lowFunds,
      226,
      "pro011_airport_locker_low_funds_program",
    );
    lowFunds.runner.credits = 6;
    expect(
      getLegalActions(lowFunds, "runner").find(
        (candidate) =>
          candidate.payload?.cardId === lowFundsLockerId &&
          candidate.payload?.cardImplementationAbilityTiming === "runner_main",
      ),
    ).toBeUndefined();

    const encounter = runnerState("pro011-airport-locker-encounter");
    const encounterLockerId = installHiddenResource(
      encounter,
      186,
      "pro011_airport_locker_encounter",
    );
    addRunnerStackCard(
      encounter,
      226,
      "pro011_airport_locker_encounter_program",
    );
    const iceId = addCorpServerCard(
      encounter,
      444,
      "pro011_airport_locker_ice",
      "hq",
      "ice",
    );
    encounter.cardInstances[iceId] = {
      ...encounter.cardInstances[iceId]!,
      faceup: true,
      rezzed: true,
    };
    encounter.phase = "run";
    encounter.timingPoint = "run.encounter_ice";
    encounter.activeSide = "runner";
    encounter.run = {
      runId: 910281,
      attackedServerId: "hq",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "hq", iceIndex: 0 },
      approachedIceId: iceId,
      encounteredIceId: iceId,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: false,
      accessCount: 1,
    };

    const encounterAction = getLegalActions(encounter, "runner").find(
      (candidate) =>
        candidate.payload?.cardId === encounterLockerId &&
        candidate.payload?.cardImplementationAbilityTiming === "during_run",
    );
    expect(encounterAction).toBeDefined();
    expect(encounterAction?.abilityRef?.sourceAbilityId).toBe(
      mainAction?.abilityRef?.sourceAbilityId,
    );

    const outsideEncounter = structuredClone(encounter);
    outsideEncounter.run = {
      ...outsideEncounter.run!,
      phase: "movement",
    };
    expect(
      getLegalActions(outsideEncounter, "runner").some(
        (candidate) => candidate.payload?.cardId === encounterLockerId,
      ),
    ).toBe(false);
  });

  it("projects preparable Chiba and Swiss abilities only to the owning runner", () => {
    const state = runnerState("hidden-bank-preselection-view");
    const chibaId = installHiddenResource(
      state,
      191,
      "preselection_chiba",
    );
    const swissId = installHiddenResource(
      state,
      210,
      "preselection_swiss",
    );

    const runnerRig = getPlayerView(state, "runner").own.rig ?? [];
    expect(
      runnerRig.find((card) => card.instanceId === chibaId)
        ?.runnerPaymentSupportAbilities,
    ).toEqual([
      {
        sourceAbilityId:
          255,
        capabilityKey: "pay_and_trash_source_gain_four_credits",
        timing: "runner_cost_penalty_support",
        label: "Gain 4 credits",
        creditCost: 1,
        gainCredits: 4,
        trashesSource: true,
      },
    ]);
    expect(
      runnerRig.find((card) => card.instanceId === swissId)
        ?.runnerPaymentSupportAbilities,
    ).toEqual([
      {
        sourceAbilityId:
          273,
        capabilityKey: "trash_source_gain_two_credits",
        timing: "runner_cost_penalty_support",
        label: "Gain 2 credits",
        creditCost: 0,
        gainCredits: 2,
        trashesSource: true,
      },
      {
        sourceAbilityId:
          272,
        capabilityKey: "pay_three_trash_source_gain_six",
        timing: "runner_cost_penalty_support",
        label: "Gain 6 credits",
        creditCost: 3,
        gainCredits: 6,
        trashesSource: true,
      },
    ]);

    const corpRig = getPlayerView(state, "corp").opponent.rig ?? [];
    expect(corpRig).toHaveLength(2);
    expect(
      corpRig.every(
        (card) =>
          card.known === false &&
          card.runnerPaymentSupportAbilities === undefined,
      ),
    ).toBe(true);
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      "runnerPaymentSupportAbilities",
    );
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      "Swiss Bank Account",
    );
  });

  it("offers both payable Swiss Bank alternatives and settles only the selected source", () => {
    const state = runnerState("swiss-both-affordable");
    const swiss = installHiddenResource(state, 210, "swiss");
    const score = addRunnerGripCard(state, 320, "score");
    state.runner.credits = 5;
    const play = getLegalActions(state, "runner").find(
      (a) => a.type === "play_event" && a.payload?.cardId === score,
    )!;
    const opened = applyLegal(state, "runner", play).state;
    const options = getLegalActions(opened, "runner").filter((a) => a.source === swiss);
    expect(options.map((a) => a.payload?.gainCreditsAmount).sort()).toEqual([2, 6]);
    expect(new Set(options.map((a) => a.actionId)).size).toBe(2);
    for (const option of options) {
      const paid = applyLegal(opened, "runner", option);
      expect(paid.ok).toBe(true);
      const balance = option.payload?.gainCreditsAmount === 2 ? 7 : 8;
      expect(paid.state.runner.credits).toBe(balance);
      expectHiddenResourceTrashed(paid.state, swiss, 210);
      const resume = getLegalActions(paid.state, "runner").find((a) => a.actionId === play.actionId)!;
      const done = applyLegal(paid.state, "runner", resume);
      expect(done.ok).toBe(true);
      expect(done.state.runnerCostPenaltySupportWindow).toBeUndefined();
      expectReplayStable(state, done.state);
    }
  });

  it("keeps the smaller Swiss payout when another bank can cover the remainder", () => {
    const state = runnerState("swiss-remaining-support");
    const swiss = installHiddenResource(state, 210, "swiss");
    installHiddenResource(state, 191, "chiba");
    state.runner.credits = 3;
    state.runnerCostPenaltySupportWindow = {
      windowId: state.stateVersion + 1,
      originalActionId: "runner.install.test",
      amountDue: 6,
      kind: "cost",
      createdAtStateVersion: state.stateVersion,
      runnerCreditTarget: 6,
    };
    expect(getLegalActions(state, "runner").filter((a) => a.source === swiss)
      .map((a) => a.payload?.gainCreditsAmount).sort()).toEqual([2, 6]);
  });

  it("excludes a Swiss payout that cannot finish the payment after trashing its last source", () => {
    const state = runnerState("pro011-bank-dominance");
    state.runner.credits = 3;
    const swissId = installHiddenResource(
      state,
      210,
      "pro011_dominance_swiss",
    );
    state.runner.credits = 3;
    state.runnerCostPenaltySupportWindow = {
      windowId: state.stateVersion + 1,
      originalActionId: "runner.install.test",
      amountDue: 6,
      kind: "cost",
      createdAtStateVersion: state.stateVersion,
      runnerCreditTarget: 6,
    };

    const supportActions = getLegalActions(state, "runner").filter(
      (candidate) => candidate.payload?.cardId === swissId,
    );

    expect(supportActions).toHaveLength(1);
    expect(supportActions[0]?.payload?.gainCreditsAmount).toBe(6);
    expect(supportActions[0]?.costs).toEqual([{ credits: 3 }]);
  });

  it("offers bank resources only in runner cost/penalty support windows and trashes Chiba on use", () => {
    let state = runnerState("pro011-1-bank");
    state.runner.credits = 1;
    const chibaId = installHiddenResource(
      state,
      191,
      "pro011_chiba",
    );
    const expensiveProgramId = addRunnerGripCard(
      state,
      222,
      "pro011_expensive_program",
    );
    expect(
      getLegalActions(state, "runner").some(
        (action) => action.payload?.cardId === chibaId,
      ),
    ).toBe(false);

    const installAction = getLegalActions(state, "runner").find(
      (candidate) => candidate.payload?.cardId === expensiveProgramId,
    );
    expect(installAction).toBeDefined();
    const opened = applyLegal(state, "runner", installAction!);
    expect(opened.ok).toBe(true);
    state = opened.state;
    expect(state.runnerCostPenaltySupportWindow).toMatchObject({
      originalActionId: installAction!.actionId,
      amountDue: 4,
      kind: "cost",
    });
    expect(state.runner.credits).toBe(1);
    expect(state.runner.clicks).toBe(4);
    expect(state.runner.grip).toContain(expensiveProgramId);

    const action = getLegalActions(state, "runner").find(
      (candidate) => candidate.payload?.cardId === chibaId,
    );
    expect(action).toBeDefined();
    expect(
      getLegalActions(state, "runner").some(
        (candidate) => candidate.actionId === installAction!.actionId,
      ),
    ).toBe(false);
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      "Chiba Bank Account",
    );

    const wrongSide = applyLegal(state, "corp", action!);
    expect(wrongSide.ok).toBe(false);

    const stale = structuredClone(state);
    stale.stateVersion += 1;
    expect(
      applyAction(stale, {
        matchId: stale.matchId,
        side: "runner",
        actionId: action!.actionId,
        clientKnownStateVersion: state.stateVersion,
      }).ok,
    ).toBe(false);

    const freshAction = getLegalActions(state, "runner").find(
      (candidate) => candidate.payload?.cardId === chibaId,
    );
    const beforeCredits = state.runner.credits;
    const resolved = applyLegal(state, "runner", freshAction!);
    expect(resolved.ok).toBe(true);
    state = resolved.state;
    expect(state.runner.credits).toBe(beforeCredits + 3);
    expect(state.runner.rig.resources).not.toContain(chibaId);
    expect(state.runner.heap).toContain(chibaId);
    expect(state.cardInstances[chibaId]?.zone).toEqual({
      side: "runner",
      zone: "heap",
    });
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenRunnerResourceRevealed: true,
      publicRevealDefinitionId: 191,
      sourceTrashed: true,
      cardImplementationAbilityTiming: "runner_cost_penalty_support",
    });
    const continuedInstall = getLegalActions(state, "runner").find(
      (candidate) => candidate.actionId === installAction!.actionId,
    );
    expect(continuedInstall).toBeDefined();
    const installed = applyLegal(state, "runner", continuedInstall!);
    expect(installed.ok).toBe(true);
    state = installed.state;
    expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(state.runner.credits).toBe(0);
    expect(state.runner.clicks).toBe(3);
    expect(state.runner.rig.programs).toContain(expensiveProgramId);
  });

  it("offers only the bound bid while bank support is open for a trace", () => {
    let state = runnerState("trace-bid-bank-support");
    const iceId = "trace_bid_support_ice" as CardInstanceId;
    const rd = state.corp.servers.find((server) => server.id === "rd")!;
    rd.ice = [iceId];
    state.cardInstances[iceId] = {
      instanceId: iceId,
      definitionId: 433,
      owner: "corp",
      controller: "corp",
      zone: { side: "corp", zone: "serverIce", serverId: "rd" },
      faceup: false,
      rezzed: false,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    const chibaId = installHiddenResource(state, 191, "trace_bid_chiba");
    state.runner.credits = 1;
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    state = apply(state, "corp", (action) => action.type === "rez_ice");
    state = apply(state, "runner", (action) => action.type === "continue_run");
    state = resolveChoice(state, "corp", "bid_1").state;
    expect(state.trace?.status).toBe("runner_bid");
    const before = structuredClone(state);
    expect(state.pendingChoice!.options.length).toBeGreaterThan(3);

    const opened = resolveChoice(state, "runner", "bid_3");
    expect(opened.ok, JSON.stringify(opened)).toBe(true);
    state = opened.state;
    expect(state.runnerCostPenaltySupportWindow).toMatchObject({
      amountDue: 3,
      paymentContext: "runner_trace_bid",
    });
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    const support = supportActionFor(state, chibaId);
    expect(support).toBeDefined();
    state = applyLegal(state, "runner", support!).state;

    const continuation = getLegalActions(state, "runner").find(
      (action) => action.type === "resolve_choice",
    );
    expect(continuation?.choiceRequirements?.[0]?.optionIds).toEqual(["bid_3"]);
    expect(
      getPlayerView(state, "runner").pendingChoice?.options.map(
        (option) => option.id,
      ),
    ).toEqual(["bid_3"]);
    expect(resolveChoice(state, "runner", "bid_2")).toMatchObject({
      ok: false,
      error: { code: "ERR_INVALID_CHOICE" },
    });

    const paid = resolveChoice(state, "runner", "bid_3");
    expect(paid.ok).toBe(true);
    expect(paid.state.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(paid.state.runner.credits).toBe(1);
    expect(paid.state.eventLog.at(-1)?.publicPayload).toMatchObject({
      traceStep: "runner_bid",
      runnerBid: 3,
    });
    expectReplayStable(before, paid.state);
  });

  it("opens cost support for runner events that exceed the normal credit pool", () => {
    let state = runnerState("pro011-1-event-support");
    state.runner.credits = 2;
    const chibaId = installHiddenResource(
      state,
      191,
      "pro011_event_chiba",
    );
    const scoreId = addRunnerGripCard(
      state,
      320,
      "pro011_score",
    );

    const playScore = getLegalActions(state, "runner").find(
      (candidate) =>
        candidate.type === "play_event" &&
        candidate.payload?.cardId === scoreId,
    );
    expect(playScore).toBeDefined();
    const opened = applyLegal(state, "runner", playScore!);
    expect(opened.ok).toBe(true);
    state = opened.state;
    expect(state.runnerCostPenaltySupportWindow).toMatchObject({
      originalActionId: playScore!.actionId,
      amountDue: 5,
      runnerCreditTarget: 5,
      paymentContext: "runner_pool",
    });
    expect(state.runner.heap).not.toContain(scoreId);

    const support = supportActionFor(state, chibaId);
    expect(support).toBeDefined();
    state = applyLegal(state, "runner", support!).state;
    expect(state.runner.credits).toBe(5);
    expect(state.runner.heap).toContain(chibaId);

    const continued = getLegalActions(state, "runner").find(
      (candidate) => candidate.actionId === playScore!.actionId,
    );
    expect(continued).toBeDefined();
    const played = applyLegal(state, "runner", continued!);
    expect(played.ok).toBe(true);
    state = played.state;
    expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(state.runner.heap).toContain(scoreId);
    expect(state.runner.credits).toBe(9);
    expect(state.runner.clicks).toBe(3);
  });

  it.each([
    ["Chiba Bank Account", 191, 1],
    [
      "Liberated Savings Account",
      201,
      7,
    ],
    ["Swiss Bank Account", 210, 3],
  ] as const)(
    "offers voluntary %s support for an already payable event",
    (_title, definitionId, expectedCreditCost) => {
      let state = runnerState(`voluntary-bank-${definitionId}`);
      state.runner.credits = 20;
      const bankId = installHiddenResource(
        state,
        definitionId,
        `voluntary_${definitionId}`,
      );
      const scoreId = addRunnerGripCard(
        state,
        320,
        `voluntary_score_${definitionId}`,
      );
      const playScore = getLegalActions(state, "runner").find(
        (candidate) =>
          candidate.type === "play_event" &&
          candidate.payload?.cardId === scoreId,
      );
      expect(playScore).toBeDefined();

      const opened = applyLegal(state, "runner", playScore!);
      expect(opened.ok).toBe(true);
      state = opened.state;

      expect(state.runnerCostPenaltySupportWindow).toMatchObject({
        originalActionId: playScore!.actionId,
        amountDue: 5,
        paymentContext: "runner_pool",
      });
      expect(state.runner.credits).toBe(20);
      const support = getLegalActions(state, "runner").find(
        (a) =>
          a.source === bankId &&
          (a.costs[0]?.credits ?? 0) === expectedCreditCost,
      );
      expect(support).toBeDefined();
      const continuation = getLegalActions(state, "runner").find(
        (candidate) => candidate.actionId === playScore!.actionId,
      );
      expect(continuation?.label).toContain(
        "Ohne weiteren Bank-Support fortfahren",
      );
      expect(continuation?.payload).toMatchObject({
        runnerCostPenaltySupportContinuation: true,
        runnerCostPenaltySupportWindowId:
          state.runnerCostPenaltySupportWindow?.windowId,
      });
    },
  );

  it("marks Running Interference continuation beside voluntary Swiss support", () => {
    let state = runnerState("voluntary-running-interference-swiss");
    state.runner.credits = 8;
    const swissId = installHiddenResource(
      state,
      210,
      "voluntary_running_interference_swiss",
    );
    const runningInterferenceId = addRunnerGripCard(
      state,
      47,
      "voluntary_running_interference",
    );
    const playRunningInterference = getLegalActions(state, "runner").find(
      (candidate) =>
        candidate.type === "play_event" &&
        candidate.payload?.cardId === runningInterferenceId &&
        candidate.payload?.serverId === "hq",
    );
    expect(playRunningInterference).toBeDefined();

    const opened = applyLegal(state, "runner", playRunningInterference!);
    expect(opened.ok).toBe(true);
    state = opened.state;

    const paymentActions = getLegalActions(state, "runner");
    expect(
      paymentActions.find(
        (candidate) =>
          candidate.source === swissId &&
          candidate.label === "Gain 6 credits",
      ),
    ).toBeDefined();
    const continuation = paymentActions.find(
      (candidate) => candidate.actionId === playRunningInterference!.actionId,
    );
    expect(continuation).toMatchObject({
      type: "play_event",
      source: runningInterferenceId,
      label:
        "Ohne weiteren Bank-Support fortfahren: Running Interference auf HQ",
      payload: {
        runnerCostPenaltySupportContinuation: true,
        runnerCostPenaltySupportWindowId:
          state.runnerCostPenaltySupportWindow?.windowId,
      },
    });
  });

  it("offers and resolves voluntary Chiba support before a payable icebreaker pump", () => {
    let { state, breakerId, chibaId } = payableBreakerEncounter(
      "voluntary-breaker-pump",
    );
    const initial = structuredClone(state);
    const pump = getLegalActions(state, "runner").find(
      (candidate) =>
        candidate.type === "pump_breaker" &&
        candidate.payload?.breakerId === breakerId,
    );
    expect(pump).toBeDefined();

    const opened = applyLegal(state, "runner", pump!);
    expect(opened.ok).toBe(true);
    state = opened.state;
    expect(state.runnerCostPenaltySupportWindow).toMatchObject({
      originalActionId: pump!.actionId,
      amountDue: 1,
      paymentContext: "runner_run",
    });
    expect(state.runner.credits).toBe(10);
    expect(state.cardInstances[breakerId]?.strengthModifier).toBe(0);
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      "Chiba Bank Account",
    );

    const support = supportActionFor(state, chibaId);
    expect(support).toBeDefined();
    state = applyLegal(state, "runner", support!).state;
    expect(state.runner.credits).toBe(13);
    expectHiddenResourceTrashed(
      state,
      chibaId,
      191,
    );

    const continuation = getLegalActions(state, "runner").find(
      (candidate) => candidate.actionId === pump!.actionId,
    );
    expect(continuation?.label).toContain(
      "Ohne weiteren Bank-Support fortfahren",
    );
    expect(continuation?.payload).toMatchObject({
      runnerCostPenaltySupportContinuation: true,
      runnerCostPenaltySupportWindowId:
        state.runnerCostPenaltySupportWindow?.windowId,
    });
    const resolved = applyLegal(state, "runner", continuation!);
    expect(resolved.ok).toBe(true);
    state = resolved.state;
    expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(state.runner.credits).toBe(12);
    expect(state.cardInstances[breakerId]?.strengthModifier).toBe(1);
    expectReplayStable(initial, state);
  });

  it("continues a payable icebreaker break without voluntary bank support exactly once", () => {
    let { state, breakerId, chibaId } = payableBreakerEncounter(
      "voluntary-breaker-break",
    );
    const initial = structuredClone(state);
    const breakAction = getLegalActions(state, "runner").find(
      (candidate) =>
        candidate.type === "break_subroutine" &&
        candidate.payload?.breakerId === breakerId &&
        candidate.payload?.subroutineIndex === 0,
    );
    expect(breakAction).toBeDefined();

    state = applyLegal(state, "runner", breakAction!).state;
    expect(supportActionFor(state, chibaId)).toBeDefined();
    const continuation = getLegalActions(state, "runner").find(
      (candidate) => candidate.actionId === breakAction!.actionId,
    );
    expect(continuation?.label).toContain(
      "Ohne weiteren Bank-Support fortfahren",
    );
    expect(continuation?.payload).toMatchObject({
      runnerCostPenaltySupportContinuation: true,
      runnerCostPenaltySupportWindowId:
        state.runnerCostPenaltySupportWindow?.windowId,
    });

    const resolved = applyLegal(state, "runner", continuation!);
    expect(resolved.ok).toBe(true);
    state = resolved.state;
    expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(state.runner.credits).toBe(9);
    expect(state.run?.brokenSubroutineIndexes).toEqual([0]);
    expect(state.runner.rig.resources).toContain(chibaId);
    expect(state.runner.heap).not.toContain(chibaId);
    expectReplayStable(initial, state);
  });

  it("opens cost support for accessed card trash costs", () => {
    let state = runnerState("pro011-1-access-trash-support");
    state.runner.credits = 1;
    const chibaId = installHiddenResource(
      state,
      191,
      "pro011_access_chiba",
    );
    const assetId = addCorpServerCard(
      state,
      521,
      "pro011_bbs_campaign",
      "r1",
      "root",
    );
    state.run = {
      runId: 903955,
      attackedServerId: "r1",
      phase: "access",
      position: { kind: "server", serverId: "r1" },
      accessedCardId: assetId,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
    };
    state.timingPoint = "access.resolve_card";
    state.activeSide = "runner";

    const trashAction = getLegalActions(state, "runner").find(
      (candidate) => candidate.type === "trash_accessed_card",
    );
    expect(trashAction).toBeDefined();
    const opened = applyLegal(state, "runner", trashAction!);
    expect(opened.ok).toBe(true);
    state = opened.state;
    expect(state.runnerCostPenaltySupportWindow).toMatchObject({
      originalActionId: trashAction!.actionId,
      amountDue: 4,
      runnerCreditTarget: 4,
      paymentContext: "runner_access_trash",
    });

    const support = supportActionFor(state, chibaId);
    expect(support).toBeDefined();
    state = applyLegal(state, "runner", support!).state;
    expect(state.runner.credits).toBe(4);
    expect(state.runner.heap).toContain(chibaId);

    const continued = getLegalActions(state, "runner").find(
      (candidate) => candidate.actionId === trashAction!.actionId,
    );
    expect(continued).toBeDefined();
    const trashed = applyLegal(state, "runner", continued!);
    expect(trashed.ok).toBe(true);
    state = trashed.state;
    expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(state.runner.credits).toBe(0);
    expect(state.corp.archives).toContain(assetId);
  });

  it("opens cost support for run-start taxes before spending the click", () => {
    let state = runnerState("pro011-1-run-start-support");
    state.runner.credits = 0;
    const swissId = installHiddenResource(
      state,
      210,
      "pro011_run_swiss",
    );
    const taxAssetId = addCorpServerCard(
      state,
      544,
      "pro011_newsgroup",
      "hq",
      "root",
    );
    state.cardInstances[taxAssetId] = {
      ...state.cardInstances[taxAssetId]!,
      faceup: true,
      rezzed: true,
    };

    const runAction = getLegalActions(state, "runner").find(
      (candidate) =>
        candidate.type === "start_run" && candidate.payload?.serverId === "hq",
    );
    expect(runAction).toBeDefined();
    const opened = applyLegal(state, "runner", runAction!);
    expect(opened.ok).toBe(true);
    state = opened.state;
    expect(state.runnerCostPenaltySupportWindow).toMatchObject({
      originalActionId: runAction!.actionId,
      amountDue: 1,
      runnerCreditTarget: 1,
      paymentContext: "runner_run_start",
    });
    expect(state.runner.clicks).toBe(4);
    expect(state.run).toBeUndefined();

    const support = supportActionFor(state, swissId);
    expect(support).toBeDefined();
    state = applyLegal(state, "runner", support!).state;
    expect(state.runner.credits).toBe(2);
    expectHiddenResourceTrashed(
      state,
      swissId,
      210,
    );

    const continued = getLegalActions(state, "runner").find(
      (candidate) => candidate.actionId === runAction!.actionId,
    );
    expect(continued).toBeDefined();
    const started = applyLegal(state, "runner", continued!);
    expect(started.ok).toBe(true);
    state = started.state;
    expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(state.runner.credits).toBe(1);
    expect(state.runner.clicks).toBe(3);
    expect(state.run?.attackedServerId).toBe("hq");
  });

  it("suspends a pay-or-end-the-run subroutine until hidden payment support resolves", () => {
    let state = runnerState("pro011-snowbank-payment-support");
    state.runner.credits = 0;
    const swissId = installHiddenResource(
      state,
      210,
      "pro011_snowbank_swiss",
    );
    const snowbankId = addCorpServerCard(
      state,
      96,
      "pro011_snowbank",
      "rd",
      "ice",
    );
    state.cardInstances[snowbankId] = {
      ...state.cardInstances[snowbankId]!,
      faceup: true,
      rezzed: true,
    };

    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "rd",
    );
    while (state.run && state.run.encounteredIceId !== snowbankId) {
      const continuation = getLegalActions(state, "runner").find(
        (action) => action.type === "continue_run",
      );
      expect(continuation).toBeDefined();
      state = apply(
        state,
        "runner",
        (action) => action.actionId === continuation!.actionId,
      );
    }
    expect(state.run?.encounteredIceId).toBe(snowbankId);

    const paidContinue = getLegalActions(state, "runner").find(
      (action) =>
        action.type === "continue_run" &&
        action.payload?.payOrEndRunSubroutinePayment === 1,
    );
    expect(paidContinue).toBeDefined();
    const beforeWindow = structuredClone(state);
    const opened = applyLegal(state, "runner", paidContinue!);
    expect(opened.ok).toBe(true);
    state = opened.state;
    expect(state.runnerCostPenaltySupportWindow).toMatchObject({
      originalActionId: paidContinue!.actionId,
      amountDue: 1,
      runnerCreditTarget: 1,
      paymentContext: "runner_run",
    });
    expect(state.run?.encounteredIceId).toBe(snowbankId);
    expect(state.run?.phase).toBe("encounter_ice");
    expect(state.timingPoint).toBe("run.encounter_ice");
    expectReplayStable(beforeWindow, state);

    const support = supportActionFor(state, swissId);
    expect(support).toBeDefined();
    state = applyLegal(state, "runner", support!).state;
    expect(state.runner.credits).toBe(2);
    expectHiddenResourceTrashed(
      state,
      swissId,
      210,
    );

    const resumed = getLegalActions(state, "runner").find(
      (action) => action.actionId === paidContinue!.actionId,
    );
    expect(resumed).toBeDefined();
    const beforeResume = structuredClone(state);
    const continued = applyLegal(state, "runner", resumed!);
    expect(continued.ok).toBe(true);
    state = continued.state;
    expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(state.runner.credits).toBe(1);
    expect(state.run?.phase).toBe("movement");
    expect(state.timingPoint).toBe("run.jack_out_window");
    expect(getLegalActions(state, "runner").length).toBeGreaterThan(0);
    expectReplayStable(beforeResume, state);
  });

  it("opens HQ/R&D Mole only at access start, increases queue size, and keeps central cards hidden before breach", () => {
    let state = runnerState("pro011-1-mole");
    const hqMoleId = installHiddenResource(
      state,
      200,
      "pro011_hq_mole",
    );
    state.run = {
      runId: 610706,
      attackedServerId: "hq",
      phase: "encounter_ice",
      position: { kind: "server", serverId: "hq" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: false,
    };
    state.timingPoint = "run.encounter_ice";
    state.activeSide = "runner";
    expect(
      getLegalActions(state, "runner").some(
        (action) => action.payload?.cardId === hqMoleId,
      ),
    ).toBe(false);

    state.run = {
      ...state.run,
      phase: "movement",
      successful: true,
      hiddenRunnerResourceAccessStartServerId: "hq",
    };
    state.timingPoint = "game.checkpoint";
    const hqBefore = state.corp.hq.slice();
    const moleAction = getLegalActions(state, "runner").find(
      (candidate) => candidate.payload?.cardId === hqMoleId,
    );
    expect(moleAction).toBeDefined();
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      "HQ Mole",
    );
    expect(getPlayerView(state, "runner").run?.breach).toBeUndefined();

    const replayStart = state.eventLog.length;
    const replayInitial = structuredClone(state);
    state = apply(
      state,
      "runner",
      (candidate) => candidate.actionId === moleAction!.actionId,
    );
    expect(state.run?.accessCount).toBe(3);
    expect(state.corp.hq).toEqual(hqBefore);
    const continueAction = getLegalActions(state, "runner").find(
      (candidate) =>
        candidate.type === "continue_run" &&
        candidate.payload?.hiddenRunnerResourceAccessStartContinue === true,
    );
    expect(continueAction).toBeDefined();
    state = apply(
      state,
      "runner",
      (candidate) => candidate.actionId === continueAction!.actionId,
    );
    expect(state.run?.breach?.serverId).toBe("hq");
    expect(
      state.run?.breach?.queue.filter((entry) => entry.zone === "hq"),
    ).toHaveLength(Math.min(3, hqBefore.length));
    const replay = replayEvents(
      replayInitial,
      state.eventLog.slice(replayStart),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("binds the Mole bonus to the redirected R&D access of a run on HQ", () => {
    let state = runnerState("mole-redirect");
    const ldl = addRunnerGripCard(state, 318, "ldl");
    const rd = installHiddenResource(state, 205, "rd-mole");
    const hq = installHiddenResource(state, 200, "hq-mole");
    const initial = structuredClone(state);
    state = apply(
      state,
      "runner",
      (a) => a.type === "play_event" && a.source === ldl,
    );
    expect(state.run?.attackedServerId).toBe("hq");
    expect(accessStartActionFor(state, hq)).toBeUndefined();
    expect(accessStartActionFor(state, rd)).toBeDefined();
    state = apply(state, "runner", (a) => a.source === rd);
    state = apply(state, "runner", (a) => a.type === "continue_run");
    expect(state.run?.breach?.serverId).toBe("rd");
    expect(state.run?.breach?.queue.filter((entry) => entry.zone === "rd"))
      .toHaveLength(3);
    expect(state.corp.hq).toEqual(initial.corp.hq);
    expect(state.runner.rig.resources).toContain(hq);
    expect(state.runner.heap).toContain(rd);
    const replay = replayEvents(initial, state.eventLog.slice(initial.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("stacks two R&D Moles onto Rush Hour before building the breach queue", () => {
    let state = runnerState("pro011-1-rd-mole-rush-hour-stack");
    state.runner.credits = 17;
    const firstMoleId = installHiddenResource(
      state,
      205,
      "pro011_rd_mole_first",
    );
    const secondMoleId = installHiddenResource(
      state,
      205,
      "pro011_rd_mole_second",
    );
    state.run = {
      runId: 293233,
      attackedServerId: "rd",
      phase: "movement",
      position: { kind: "server", serverId: "rd" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
      accessCount: 4,
      successfulRunSourceDefinitionId: 180,
      successfulRunSourceTitle: "Rush Hour",
      hiddenRunnerResourceAccessStartServerId: "rd",
    };
    state.timingPoint = "game.checkpoint";
    state.activeSide = "runner";
    const rdBefore = state.corp.rd.slice();
    const replayInitial = structuredClone(state);
    const replayStart = state.eventLog.length;

    expect(
      getLegalActions(state, "runner").filter(
        (candidate) =>
          candidate.payload?.cardImplementationAbilityTiming === "access_start",
      ),
    ).toHaveLength(2);
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      "R&D Mole",
    );

    for (const [index, moleId] of [firstMoleId, secondMoleId].entries()) {
      const action = accessStartActionFor(state, moleId);
      expect(action).toMatchObject({
        type: "activated_card_ability",
        timingPoint: "game.checkpoint",
        costs: [{ credits: 4 }],
        payload: {
          cardImplementationAbilityTiming: "access_start",
          cardImplementationTrashSourceCost: true,
        },
      });
      const creditsBefore = state.runner.credits;
      state = apply(
        state,
        "runner",
        (candidate) => candidate.actionId === action!.actionId,
      );
      expect(state.runner.credits).toBe(creditsBefore - 4);
      expect(state.run?.accessCount).toBe(index === 0 ? 6 : 8);
      expectHiddenResourceTrashed(
        state,
        moleId,
        205,
      );
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        actionType: "activated_card_ability",
        cardDefinitionId: 205,
        title: "R&D Mole",
        sourceTrashed: true,
        hiddenRunnerResourceRevealed: true,
      });
    }

    expect(state.corp.rd).toEqual(rdBefore);
    expect(getPlayerView(state, "runner").run?.breach).toBeUndefined();
    const continueAction = getLegalActions(state, "runner").find(
      (candidate) =>
        candidate.type === "continue_run" &&
        candidate.payload?.hiddenRunnerResourceAccessStartContinue === true,
    );
    expect(continueAction).toBeDefined();
    state = apply(
      state,
      "runner",
      (candidate) => candidate.actionId === continueAction!.actionId,
    );
    expect(state.run?.breach?.serverId).toBe("rd");
    expect(
      state.run?.breach?.queue.filter((entry) => entry.zone === "rd"),
    ).toHaveLength(Math.min(8, rdBefore.length));
    const replay = replayEvents(
      replayInitial,
      state.eventLog.slice(replayStart),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("stacks two HQ Moles before building the breach queue", () => {
    let state = runnerState("pro011-1-hq-mole-stack");
    state.runner.credits = 11;
    const firstMoleId = installHiddenResource(
      state,
      200,
      "pro011_hq_mole_first",
    );
    const secondMoleId = installHiddenResource(
      state,
      200,
      "pro011_hq_mole_second",
    );
    state.run = {
      runId: 790211,
      attackedServerId: "hq",
      phase: "movement",
      position: { kind: "server", serverId: "hq" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
      accessCount: 1,
      hiddenRunnerResourceAccessStartServerId: "hq",
    };
    state.timingPoint = "game.checkpoint";
    state.activeSide = "runner";
    const hqBefore = state.corp.hq.slice();
    const replayInitial = structuredClone(state);
    const replayStart = state.eventLog.length;

    expect(
      getLegalActions(state, "runner").filter(
        (candidate) =>
          candidate.payload?.cardImplementationAbilityTiming === "access_start",
      ),
    ).toHaveLength(2);
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      "HQ Mole",
    );

    for (const [index, moleId] of [firstMoleId, secondMoleId].entries()) {
      const action = accessStartActionFor(state, moleId);
      expect(action).toMatchObject({
        type: "activated_card_ability",
        timingPoint: "game.checkpoint",
        costs: [{ credits: 4 }],
        payload: {
          cardImplementationAbilityTiming: "access_start",
          cardImplementationTrashSourceCost: true,
        },
      });
      const creditsBefore = state.runner.credits;
      state = apply(
        state,
        "runner",
        (candidate) => candidate.actionId === action!.actionId,
      );
      expect(state.runner.credits).toBe(creditsBefore - 4);
      expect(state.run?.accessCount).toBe(index === 0 ? 3 : 5);
      expectHiddenResourceTrashed(state, moleId, 200);
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        actionType: "activated_card_ability",
        cardDefinitionId: 200,
        title: "HQ Mole",
        sourceTrashed: true,
        hiddenRunnerResourceRevealed: true,
      });
    }

    expect(state.corp.hq).toEqual(hqBefore);
    expect(getPlayerView(state, "runner").run?.breach).toBeUndefined();
    const continueAction = getLegalActions(state, "runner").find(
      (candidate) =>
        candidate.type === "continue_run" &&
        candidate.payload?.hiddenRunnerResourceAccessStartContinue === true,
    );
    expect(continueAction).toBeDefined();
    state = apply(
      state,
      "runner",
      (candidate) => candidate.actionId === continueAction!.actionId,
    );
    expect(state.run?.breach?.serverId).toBe("hq");
    expect(
      state.run?.breach?.queue.filter((entry) => entry.zone === "hq"),
    ).toHaveLength(Math.min(5, hqBefore.length));
    const replay = replayEvents(
      replayInitial,
      state.eventLog.slice(replayStart),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("limits Time to Collect trash prevention to the actual Corp turn and never protects itself", () => {
    const runnerTurn = runnerState("pro011-1-time-runner-turn");
    const timeId = installHiddenResource(
      runnerTurn,
      211,
      "pro011_time_runner_turn",
    );
    const otherId = installHiddenResource(
      runnerTurn,
      186,
      "pro011_other_resource",
    );
    runnerTurn.activeSide = "corp";
    runnerTurn.phase = "runner_action_phase";
    const runnerTurnAction = {
      side: "corp",
      payload: {},
    } as LegalAction;
    expect(
      openRunnerInstalledTrashPreventionWindow(
        runnerTurn,
        runnerTurnAction,
        [otherId],
        "test_runner_turn",
      ),
    ).toBe(false);

    const corpTurn = runnerState("pro011-1-time-corp-turn");
    const corpTimeId = installHiddenResource(
      corpTurn,
      211,
      "pro011_time_corp_turn",
    );
    const corpOtherId = installHiddenResource(
      corpTurn,
      186,
      "pro011_other_resource_corp_turn",
    );
    const corpOtherSecondId = installHiddenResource(
      corpTurn,
      191,
      "pro011_other_resource_second_corp_turn",
    );
    corpTurn.phase = "corp_action_phase";
    corpTurn.activeSide = "corp";
    const corpTurnAction = {
      side: "corp",
      payload: {},
    } as LegalAction;
    expect(
      openRunnerInstalledTrashPreventionWindow(
        corpTurn,
        corpTurnAction,
        [corpOtherId, corpOtherSecondId, corpTimeId],
        "test_corp_turn",
      ),
    ).toBe(true);
    expect(corpTurn.eventModificationWindow?.candidates).toHaveLength(1);
    expect(
      corpTurn.eventModificationWindow?.candidates[0]?.preventedTrashTargetIds,
    ).toEqual([corpOtherId, corpOtherSecondId]);
    expect(
      corpTurn.eventModificationWindow?.candidates[0]
        ?.selectablePreventTrashTargets,
    ).toBe(true);
    expect(JSON.stringify(getPlayerView(corpTurn, "corp"))).not.toContain(
      "Time to Collect",
    );
    const preventionCandidateId =
      corpTurn.eventModificationWindow!.candidates[0]!.candidateId;
    const firstChoice = corpTurn.pendingChoice!;
    resolveEventModificationChoice(corpTurn, corpTurnAction, {
      matchId: corpTurn.matchId,
      side: "runner",
      actionId: "rn",
      clientKnownStateVersion: firstChoice.stateVersion,
      selectedChoices: {
        choiceId: firstChoice.choiceId,
        selectedOptionIds: [preventionCandidateId],
      },
    });
    expect(corpTurn.pendingChoice).toMatchObject({
      kind: "select_cards",
      minSelections: 1,
      maxSelections: 2,
    });
    expect(corpTurn.activeSide).toBe("corp");
    const targetChoice = corpTurn.pendingChoice!;
    resolveEventModificationChoice(corpTurn, corpTurnAction, {
      matchId: corpTurn.matchId,
      side: "runner",
      actionId: "rn",
      clientKnownStateVersion: targetChoice.stateVersion,
      selectedChoices: {
        choiceId: targetChoice.choiceId,
        selectedOptionIds: [corpOtherSecondId],
      },
    });
    expect(corpTurn.runner.rig.resources).toContain(corpOtherSecondId);
    expect(corpTurn.runner.heap).toEqual(
      expect.arrayContaining([corpOtherId, corpTimeId]),
    );
    expect(timeId).toBeDefined();
  });
});

describe("PRO012 hidden resource prevention and sabotage", () => {
  it("PRO012 Bolt-Hole prevents only Meat Damage, caps at two damage, reveals/trashes without Corp-view leaks, and replays", () => {
    let state = runnerState("pro012-bolt-hole");
    const boltId = installHiddenResource(
      state,
      190,
      "pro012_bolt",
    );
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      "Bolt-Hole",
    );

    const action = {
      side: "corp",
      type: "trigger_ability",
      actionId: "pro012.meat",
      label: "Meat",
      source: "test",
      costs: [],
      payload: {},
    } as unknown as LegalAction;
    const netOpened = openEventModificationWindow(
      state,
      {
        eventId: "pro012_bolt_net",
        eventType: "damage",
        source: { kind: "game_rule" },
        controller: "corp",
        affectedSide: "runner",
        payload: { damageId: "pro012_bolt_net", damageType: "net", amount: 1, source: "pro012_test", randomSource: ["g", 0] },
        visibility: "public",
        createdAtStateVersion: state.stateVersion + 1,
      } as any,
      action,
    );
    expect(netOpened).toBe(false);
    expect(state.eventModificationWindow).toBeUndefined();

    const opened = openEventModificationWindow(
      state,
      {
        eventId: "pro012_bolt_meat",
        eventType: "damage",
        source: { kind: "game_rule" },
        controller: "corp",
        affectedSide: "runner",
        payload: { damageId: "pro012_bolt_meat", damageType: "meat", amount: 3, source: "pro012_test", randomSource: ["g", 0] },
        visibility: "public",
        createdAtStateVersion: state.stateVersion + 1,
      } as any,
      action,
    );
    expect(opened).toBe(true);
    expect(state.eventModificationWindow?.candidates[0]).toMatchObject({
      sourceRef: { instanceId: boltId },
      preventAmount: 2,
    });
    state.pendingChoice = {
      ...state.pendingChoice!,
      stateVersion: state.stateVersion,
    };
    const before = structuredClone(state);
    const optionId = state.pendingChoice!.options.find((option) =>
      option.id.includes(String(boltId)),
    )!.id;
    const result = resolveChoice(state, "runner", optionId);
    expect(result.ok ? "ok" : result.error.message).toBe("ok");
    state = result.state;
    expectHiddenResourceTrashed(state, boltId, 190);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      eventModificationOutcome: "partially_prevented",
      preventedAmount: 2,
      damageAmount: 1,
      hiddenRunnerResourceRevealed: true,
      publicRevealDefinitionId: 190,
      sourceTrashed: true,
      trashedCardDefinitionId: 190,
    });
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("PRO012 Expendable Family Member pays one credit plus trash for tag prevention and revalidates credits", () => {
    let state = runnerState("pro012-expendable");
    state.runner.credits = 1;
    const expendableId = installHiddenResource(
      state,
      198,
      "pro012_expendable",
    );
    const action = {
      side: "corp",
      type: "trigger_ability",
      actionId: "pro012.tags",
      label: "Tags",
      source: "test",
      costs: [],
      payload: {},
    } as unknown as LegalAction;
    addRunnerTagsWithPrevention(state, action, 1, "pro012_test");
    expect(state.eventModificationWindow?.candidates[0]).toMatchObject({
      sourceRef: { instanceId: expendableId },
      preventedTags: 1,
    });
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      "Expendable Family Member",
    );
    state.pendingChoice = {
      ...state.pendingChoice!,
      stateVersion: state.stateVersion,
    };
    const optionId = state.pendingChoice!.options.find((option) =>
      option.id.includes(String(expendableId)),
    )!.id;

    const stale = structuredClone(state);
    stale.runner.credits = 0;
    expect(resolveChoice(stale, "runner", optionId).ok).toBe(false);

    const result = resolveChoice(state, "runner", optionId);
    expect(result.ok).toBe(true);
    state = result.state;
    expect(state.runner.credits).toBe(0);
    expect(state.runner.tags).toBe(0);
    expectHiddenResourceTrashed(
      state,
      expendableId,
      198,
    );
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      eventModificationOutcome: "avoided",
      paidCredits: 1,
      hiddenRunnerResourceRevealed: true,
      publicRevealDefinitionId: 198,
      sourceTrashed: true,
      trashedCardDefinitionId: 198,
    });
  });

  it("quotes only the root cards actually removed by successful remote trash", () => {
    const state = runnerState("deep667-root-trash-count");
    installHiddenResource(
      state,
      195,
      "deep667_death",
    );
    const target = addCorpServerCard(
      state,
      525,
      "deep667_city",
      "r1",
      "root",
    );
    const ice = [
      addCorpServerCard(
        state,
        473,
        "deep667_quandary",
        "r1",
        "ice",
      ),
      addCorpServerCard(
        state,
        491,
        "deep667_wall",
        "r1",
        "ice",
      ),
    ];
    state.run = {
      runId: 580136,
      attackedServerId: "r1",
      phase: "access",
      position: { kind: "server", serverId: "r1" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
    };
    state.activeSide = "runner";
    state.timingPoint = "access.resolve_card";
    const before = structuredClone(state);
    const action = getLegalActions(state, "runner").find(
      (candidate) =>
        candidate.payload?.cardImplementationEffectKind === "trash_remote_fort",
    );
    expect(action).toBeDefined();
    expect(action!.payload?.targetCount).toBe(1);
    expect(state).toEqual(before);
    const result = applyLegal(state, "runner", action!);
    expect(result.ok).toBe(true);
    expect(result.state.corp.archives).toContain(target);
    expect(
      result.state.corp.servers.find((server) => server.id === "r1")!.ice,
    ).toEqual(ice);
    expect(result.state.eventLog.at(-1)?.publicPayload.trashedCount).toBe(
      action!.payload?.targetCount,
    );
    expectReplayStable(before, result.state);
  });

  it("does not offer successful remote root trash when only protecting ICE remain", () => {
    const state = runnerState("deep667-ice-only-root-trash");
    const source = installHiddenResource(
      state,
      195,
      "deep667_empty_death",
    );
    addCorpServerCard(
      state,
      473,
      "deep667_empty_quandary",
      "r1",
      "ice",
    );
    state.run = {
      runId: 559110,
      attackedServerId: "r1",
      phase: "access",
      position: { kind: "server", serverId: "r1" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
    };
    state.activeSide = "runner";
    state.timingPoint = "access.resolve_card";
    const before = structuredClone(state);
    expect(
      getLegalActions(state, "runner").some(
        (candidate) =>
          candidate.payload?.cardImplementationEffectKind ===
          "trash_remote_fort",
      ),
    ).toBe(false);
    expect(state.runner.rig.resources).toContain(source);
    expect(state).toEqual(before);
  });

  it("PRO012 Credit Subversion, Death from Above, and Mercenary enforce timing, targets, reveal, and trash", () => {
    let creditState = runnerState("pro012-credit-subversion");
    const creditSourceId = installHiddenResource(
      creditState,
      194,
      "pro012_credit_subversion",
    );
    creditState.corp.credits = 2;
    creditState.run = {
      runId: 795803,
      attackedServerId: "hq",
      phase: "access",
      position: { kind: "server", serverId: "hq" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
    };
    creditState.activeSide = "runner";
    creditState.timingPoint = "access.resolve_card";
    const creditAction = getLegalActions(creditState, "runner").find(
      (candidate) =>
        candidate.payload?.cardImplementationPrimitiveKind ===
          "successful_run_before_access_effect" &&
        candidate.payload?.cardImplementationEffectKind === "corp_lose_credits",
    );
    expect(creditAction).toBeDefined();
    const runnerCreditAction = getPlayerView(
      creditState,
      "runner",
    ).legalActions.find(
      (candidate) => candidate.actionId === creditAction?.actionId,
    );
    expect(runnerCreditAction?.payload).toMatchObject({
      cardImplementationAbilityId:
        257,
      cardImplementationAbilityKey:
        "hq_success_reveal_trash_source_corp_lose_three",
      cardImplementationCapabilityBindingKind: "card_spec_capability_key",
      cardImplementationPrimitiveKind: "successful_run_before_access_effect",
      cardImplementationEffectKind: "corp_lose_credits",
      sourceCardId: creditSourceId,
      sourceDefinitionId: 194,
    });
    expect(runnerCreditAction?.abilityRef).toEqual({
      sourceCardInstanceId: creditSourceId,
      sourceAbilityId:
        257,
    });
    expect(creditAction?.payload).toMatchObject({
      cardImplementationAbilityId:
        257,
      cardImplementationAbilityKey:
        "hq_success_reveal_trash_source_corp_lose_three",
      cardImplementationCapabilityBindingKind: "card_spec_capability_key",
      cardImplementationPrimitiveKind: "successful_run_before_access_effect",
      cardImplementationEffectKind: "corp_lose_credits",
      sourceCardId: creditSourceId,
      sourceDefinitionId: 194,
      proteusHiddenSuccessfulRunFollowup: "corp_lose_credits",
    });
    const corpCreditViewBeforeReveal = JSON.stringify(
      getPlayerView(creditState, "corp"),
    );
    expect(corpCreditViewBeforeReveal).not.toContain("Credit Subversion");
    expect(serializedDefinitionReferences(corpCreditViewBeforeReveal)).not.toContain(
      194,
    );
    expect(corpCreditViewBeforeReveal).not.toContain(
      "successful_run_before_access",
    );
    for (const fieldName of [
      "cardImplementationAbilityId",
      "cardImplementationAbilityKey",
      "cardImplementationPrimitiveKind",
      "cardImplementationEffectKind",
    ]) {
      expect(corpCreditViewBeforeReveal).not.toContain(fieldName);
    }
    expect(corpCreditViewBeforeReveal).not.toContain(String(creditSourceId));
    const creditReplayStart = creditState.eventLog.length;
    const creditReplayInitial = structuredClone(creditState);
    let result = applyLegal(creditState, "runner", creditAction!);
    expect(result.ok).toBe(true);
    creditState = result.state;
    expect(creditState.corp.credits).toBe(0);
    expectHiddenResourceTrashed(
      creditState,
      creditSourceId,
      194,
    );
    expect(creditState.eventLog.at(-1)?.publicPayload).toMatchObject({
      creditLoss: 2,
      hiddenRunnerResourceRevealed: true,
      publicRevealDefinitionId: 194,
      sourceTrashed: true,
      trashedCardDefinitionId: 194,
    });
    const creditPublicPayload =
      creditState.eventLog.at(-1)?.publicPayload ?? {};
    expect(creditPublicPayload).toMatchObject({
      sourceDefinitionId: 194,
      visibility: { class: "hidden_info_barrier", hiddenZoneBarrier: true },
    });
    expect(creditPublicPayload).not.toHaveProperty(
      "cardImplementationPrimitiveKind",
    );
    expect(creditPublicPayload).not.toHaveProperty(
      "cardImplementationAbilityId",
    );
    for (const fieldName of [
      "cardImplementationAbilityId",
      "cardImplementationAbilityKey",
      "cardImplementationPrimitiveKind",
      "cardImplementationEffectKind",
    ]) {
      expect(JSON.stringify(creditPublicPayload)).not.toContain(fieldName);
    }
    expect(JSON.stringify(creditPublicPayload)).not.toContain(
      String(creditSourceId),
    );
    expect(
      getPlayerView(creditState, "corp").opponent.rig?.some(
        (card) => card.definitionId === 194,
      ),
    ).toBe(false);
    const creditReplay = replayEvents(
      creditReplayInitial,
      creditState.eventLog.slice(creditReplayStart),
    );
    expect(creditReplay.ok).toBe(true);
    expect(hashState(creditReplay.state)).toBe(hashState(creditState));
    expect(
      getLegalActions(creditState, "runner").some(
        (candidate) =>
          candidate.payload?.cardImplementationPrimitiveKind ===
            "successful_run_before_access_effect" &&
          candidate.payload?.cardImplementationEffectKind ===
            "corp_lose_credits",
      ),
    ).toBe(false);

    const wrongHqTiming = runnerState("pro012-credit-subversion-rd");
    installHiddenResource(
      wrongHqTiming,
      194,
      "pro012_credit_subversion_wrong",
    );
    wrongHqTiming.run = {
      ...creditState.run!,
      runId: 978722,
      attackedServerId: "rd",
      position: { kind: "server", serverId: "rd" },
    };
    expect(
      getLegalActions(wrongHqTiming, "runner").some(
        (candidate) =>
          candidate.payload?.cardImplementationPrimitiveKind ===
            "successful_run_before_access_effect" &&
          candidate.payload?.cardImplementationEffectKind ===
            "corp_lose_credits",
      ),
    ).toBe(false);

    let deathState = runnerState("pro012-death-from-above");
    const deathSourceId = installHiddenResource(
      deathState,
      195,
      "pro012_death",
    );
    const assetId = addCorpServerCard(
      deathState,
      521,
      "pro012_remote_asset",
      "r1",
      "root",
    );
    const upgradeId = addCorpServerCard(
      deathState,
      562,
      "pro012_remote_upgrade",
      "r1",
      "root",
    );
    const iceId = addCorpServerCard(
      deathState,
      433,
      "pro012_remote_ice",
      "r1",
      "ice",
    );
    deathState.run = {
      runId: 698738,
      attackedServerId: "r1",
      phase: "access",
      position: { kind: "server", serverId: "r1" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
    };
    deathState.activeSide = "runner";
    deathState.timingPoint = "access.resolve_card";
    const deathAction = getLegalActions(deathState, "runner").find(
      (candidate) =>
        candidate.payload?.cardImplementationPrimitiveKind ===
          "successful_run_before_access_effect" &&
        candidate.payload?.cardImplementationEffectKind === "trash_remote_fort",
    );
    expect(deathAction).toBeDefined();
    expect(deathAction?.payload).toMatchObject({
      cardImplementationAbilityId:
        258,
      cardImplementationAbilityKey:
        "remote_success_reveal_trash_source_and_fort",
      cardImplementationCapabilityBindingKind: "card_spec_capability_key",
      cardImplementationPrimitiveKind: "successful_run_before_access_effect",
      cardImplementationEffectKind: "trash_remote_fort",
      sourceCardId: deathSourceId,
      sourceDefinitionId: 195,
      proteusHiddenSuccessfulRunFollowup: "trash_remote_fort",
    });
    const corpDeathViewBeforeReveal = JSON.stringify(
      getPlayerView(deathState, "corp"),
    );
    expect(corpDeathViewBeforeReveal).not.toContain("Death from Above");
    expect(serializedDefinitionReferences(corpDeathViewBeforeReveal)).not.toContain(
      195,
    );
    expect(corpDeathViewBeforeReveal).not.toContain("trash_remote_fort");
    const deathReplayStart = deathState.eventLog.length;
    const deathReplayInitial = structuredClone(deathState);
    result = applyLegal(deathState, "runner", deathAction!);
    expect(result.ok).toBe(true);
    deathState = result.state;
    expectHiddenResourceTrashed(
      deathState,
      deathSourceId,
      195,
    );
    expect(deathState.corp.archives).toEqual(
      expect.arrayContaining([assetId, upgradeId]),
    );
    expect(deathState.corp.archives).not.toContain(iceId);
    expect(
      deathState.corp.servers.find((server) => server.id === "r1")?.ice,
    ).toContain(iceId);
    expect(deathState.cardInstances[assetId]?.faceup).toBe(true);
    expect(deathState.cardInstances[upgradeId]?.faceup).toBe(true);
    expect(deathState.cardInstances[iceId]?.zone).toMatchObject({
      zone: "serverIce",
      serverId: "r1",
    });
    expect(deathState.run).toBeUndefined();
    expect(deathState.eventLog.at(-1)?.publicPayload).toMatchObject({
      trashedCount: 2,
      hiddenRunnerResourceRevealed: true,
      publicRevealDefinitionId: 195,
      sourceTrashed: true,
      trashedCardDefinitionId: 195,
    });
    const deathPublicPayload = deathState.eventLog.at(-1)?.publicPayload ?? {};
    expect(deathPublicPayload).toMatchObject({
      sourceDefinitionId: 195,
      visibility: { class: "hidden_info_barrier", hiddenZoneBarrier: true },
    });
    expect(deathPublicPayload).not.toHaveProperty(
      "cardImplementationPrimitiveKind",
    );
    expect(deathPublicPayload).not.toHaveProperty(
      "cardImplementationAbilityId",
    );
    const deathPublicPayloadJson = JSON.stringify(deathPublicPayload);
    expect(deathPublicPayloadJson).not.toContain(String(assetId));
    expect(deathPublicPayloadJson).not.toContain(String(upgradeId));
    expect(deathPublicPayloadJson).not.toContain(String(iceId));
    const deathReplay = replayEvents(
      deathReplayInitial,
      deathState.eventLog.slice(deathReplayStart),
    );
    expect(deathReplay.ok).toBe(true);
    expect(hashState(deathReplay.state)).toBe(hashState(deathState));

    let emptyDeathState = runnerState("pro012-death-empty-remote");
    installHiddenResource(
      emptyDeathState,
      195,
      "pro012_death_empty",
    );
    emptyDeathState.corp.servers = emptyDeathState.corp.servers.filter(
      (server) => server.id !== "r1",
    );
    emptyDeathState.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "r1",
      ice: [],
      root: [],
    });
    emptyDeathState.run = {
      runId: 425268,
      attackedServerId: "r1",
      phase: "access",
      position: { kind: "server", serverId: "r1" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
    };
    emptyDeathState.activeSide = "runner";
    emptyDeathState.timingPoint = "access.resolve_card";
    expect(
      getLegalActions(emptyDeathState, "runner").some(
        (candidate) =>
          candidate.payload?.cardImplementationPrimitiveKind ===
            "successful_run_before_access_effect" &&
          candidate.payload?.cardImplementationEffectKind ===
            "trash_remote_fort",
      ),
    ).toBe(false);

    for (const serverId of ["hq", "rd", "archives"] as const) {
      const wrongServerState = runnerState(`pro012-death-${serverId}`);
      installHiddenResource(
        wrongServerState,
        195,
        `pro012_death_${serverId}`,
      );
      wrongServerState.run = {
        runId: wrongServerState.stateVersion + 1,
        attackedServerId: serverId,
        phase: "access",
        position: { kind: "server", serverId },
        brokenSubroutineIndexes: [],
        resolvedSubroutineIndexes: [],
        successful: true,
      };
      wrongServerState.activeSide = "runner";
      wrongServerState.timingPoint = "access.resolve_card";
      expect(
        getLegalActions(wrongServerState, "runner").some(
          (candidate) =>
            candidate.payload?.cardImplementationPrimitiveKind ===
              "successful_run_before_access_effect" &&
            candidate.payload?.cardImplementationEffectKind ===
              "trash_remote_fort",
        ),
      ).toBe(false);
    }

    let mercenaryState = runnerState("pro012-mercenary");
    mercenaryState.runner.credits = 4;
    const mercenaryId = installHiddenResource(
      mercenaryState,
      203,
      "pro012_mercenary",
    );
    const secondMercenaryId = installHiddenResource(
      mercenaryState,
      203,
      "pro012_mercenary_second",
    );
    const operationId = addCorpServerCard(
      mercenaryState,
      493,
      "pro012_accessed_operation",
      "rd",
      "root",
    );
    mercenaryState.corp.rd = [operationId, ...mercenaryState.corp.rd];
    const rdServer = mercenaryState.corp.servers.find(
      (server) => server.id === "rd",
    );
    if (rdServer)
      rdServer.root = rdServer.root.filter((id) => id !== operationId);
    mercenaryState.cardInstances[operationId]!.zone = {
      side: "corp",
      zone: "rd",
    };
    mercenaryState.run = {
      runId: 183972,
      attackedServerId: "rd",
      phase: "access",
      position: { kind: "server", serverId: "rd" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
      accessedCardId: operationId,
    };
    mercenaryState.activeSide = "runner";
    mercenaryState.timingPoint = "access.resolve_card";
    const beforeAccessTrash = mercenaryState;
    const options = getPlayerView(mercenaryState, "runner").legalActions.filter(
      (candidate) => candidate.payload?.hiddenResourceCurrentAccessTrash === true,
    );
    expect(options).toHaveLength(2);
    expect(new Set(options.map((option) => option.actionId)).size).toBe(2);
    expect(JSON.stringify(getPlayerView(mercenaryState, "corp"))).not.toContain(
      secondMercenaryId,
    );
    const mercenaryAction = options.find(
      (candidate) =>
        candidate.payload?.hiddenResourceSourceCardId === secondMercenaryId,
    );
    expect(mercenaryAction).toBeDefined();
    expect(mercenaryAction?.costs).toEqual([{ credits: 4 }]);
    result = applyLegal(mercenaryState, "runner", mercenaryAction!);
    expect(result.ok).toBe(true);
    mercenaryState = result.state;
    expect(mercenaryState.runner.credits).toBe(0);
    expectHiddenResourceTrashed(
      mercenaryState,
      secondMercenaryId,
      203,
    );
    expect(mercenaryState.runner.rig.resources).toContain(mercenaryId);
    result = resolveChoice(mercenaryState, "runner", operationId);
    expect(result.ok).toBe(true);
    mercenaryState = result.state;
    expect(mercenaryState.corp.archives).toContain(operationId);
    expect(mercenaryState.eventLog.at(-2)?.publicPayload).toMatchObject({
      hiddenRunnerResourceRevealed: true,
      publicRevealDefinitionId: 203,
      sourceTrashed: true,
      trashedCardDefinitionId: 203,
      hiddenZoneAction: "proteus_hidden_current_access_free_trash_choice",
    });
    expect(mercenaryState.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenZoneAction: "proteus_hidden_current_access_free_trash_resolved",
    });
    expectReplayStable(beforeAccessTrash, mercenaryState);

    const agendaState = runnerState("pro012-mercenary-agenda");
    installHiddenResource(
      agendaState,
      203,
      "pro012_mercenary_agenda",
    );
    const agendaId = addCorpServerCard(
      agendaState,
      400,
      "pro012_accessed_agenda",
      "rd",
      "root",
    );
    agendaState.corp.rd = [agendaId, ...agendaState.corp.rd];
    const agendaRdServer = agendaState.corp.servers.find(
      (server) => server.id === "rd",
    );
    if (agendaRdServer)
      agendaRdServer.root = agendaRdServer.root.filter((id) => id !== agendaId);
    agendaState.cardInstances[agendaId]!.zone = { side: "corp", zone: "rd" };
    agendaState.run = {
      runId: 549441,
      attackedServerId: "rd",
      phase: "access",
      position: { kind: "server", serverId: "rd" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: true,
      accessedCardId: agendaId,
    };
    agendaState.activeSide = "runner";
    agendaState.timingPoint = "access.resolve_card";
    const agendaMercenaryAction = getLegalActions(agendaState, "runner").find(
      (candidate) =>
        candidate.payload?.hiddenResourceCurrentAccessTrash === true,
    );
    expect(agendaMercenaryAction).toBeDefined();
    result = applyLegal(agendaState, "runner", agendaMercenaryAction!);
    expect(result.ok).toBe(true);
    result = resolveChoice(result.state, "runner", agendaId);
    expect(result.ok).toBe(true);
    expect(result.state.corp.archives).toContain(agendaId);
  });

  it("PRO012 Back Door to Netwatch cancels a successful trace and adds Bad Publicity only for non-tag effects", () => {
    let state = runnerState("pro012-back-door");
    const backDoorId = installHiddenResource(
      state,
      187,
      "pro012_back_door",
    );
    state.runner.credits = 3;
    state.corp.badPublicity = 6;
    state.trace = {
      traceId: 1,
      sourceCardInstanceId: "corp_trace_source" as CardInstanceId,
      sourceDefinitionId: 400,
      traceLimit: 5,
      status: "trace_success_cancel",
      successEffect: { type: "net_damage", amount: 1 },
      corpBid: 0,
      runnerBid: 0,
      traceValue: 5,
      runnerLink: 0,
      runnerStrength: 0,
    };
    state.pendingChoice = {
      choiceId: "pro012_trace_cancel_choice",
      side: "runner",
      source: "trace_success_cancel:1",
      prompt: "Trace-Erfolgseffekt canceln",
      kind: "select_option",
      options: [
        { id: "pass", label: "Pass" },
        {
          id: `trace_success_cancel_${backDoorId}`,
          label: "Trace-Effekt canceln",
          publicLabel: "Trace-Effekt canceln",
          value: backDoorId,
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion,
      visibility: "hidden_info_barrier",
    };
    const before = structuredClone(state);
    const result = resolveChoice(
      state,
      "runner",
      `trace_success_cancel_${backDoorId}`,
    );
    expect(result.ok).toBe(true);
    state = result.state;
    expect(state.trace).toBeUndefined();
    expect(state.runner.credits).toBe(0);
    expectHiddenResourceTrashed(
      state,
      backDoorId,
      187,
    );
    expect(state.corp.badPublicity).toBe(7);
    expect(state.winner).toBe("runner");
    expect(state.gameEndReason).toBe("bad_publicity_7");
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      traceEffectCanceled: true,
      hiddenRunnerResourceRevealed: true,
      publicRevealDefinitionId: 187,
      sourceTrashed: true,
      trashedCardDefinitionId: 187,
      badPublicityAdded: 1,
    });
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));

    const tagsOnly = runnerState("pro012-back-door-tags");
    const tagsBackDoorId = installHiddenResource(
      tagsOnly,
      187,
      "pro012_back_door_tags",
    );
    tagsOnly.runner.credits = 3;
    tagsOnly.trace = {
      traceId: 2,
      sourceCardInstanceId: "corp_trace_source_tags" as CardInstanceId,
      sourceDefinitionId: 400,
      traceLimit: 5,
      status: "trace_success_cancel",
      successEffect: { type: "add_tag", amount: 1 },
      corpBid: 0,
      runnerBid: 0,
      traceValue: 5,
      runnerLink: 0,
      runnerStrength: 0,
    };
    tagsOnly.pendingChoice = {
      choiceId: "pro012_trace_cancel_tags_choice",
      side: "runner",
      source: "trace_success_cancel:2",
      prompt: "Trace-Erfolgseffekt canceln",
      kind: "select_option",
      options: [
        { id: "pass", label: "Pass" },
        {
          id: `trace_success_cancel_${tagsBackDoorId}`,
          label: "Trace-Effekt canceln",
          publicLabel: "Trace-Effekt canceln",
          value: tagsBackDoorId,
        },
      ],
      minSelections: 1,
      maxSelections: 1,
      stateVersion: tagsOnly.stateVersion,
      visibility: "hidden_info_barrier",
    };
    const tagsResult = resolveChoice(
      tagsOnly,
      "runner",
      `trace_success_cancel_${tagsBackDoorId}`,
    );
    expect(tagsResult.ok).toBe(true);
    expect(tagsResult.state.corp.badPublicity).toBe(0);
  });

  it("PRO012 Get Ready to Rumble opens only after successful Meat Damage and discards HQ deterministically", () => {
    let state = runnerState("pro012-rumble");
    const rumbleId = installHiddenResource(
      state,
      199,
      "pro012_rumble",
    );
    addRunnerGripCard(state, 222, "pro012_grip_1");
    addRunnerGripCard(state, 223, "pro012_grip_2");
    addRunnerGripCard(state, 224, "pro012_grip_3");
    addCorpHqCard(
      state,
      400,
      "pro012_hq_1",
    );
    addCorpHqCard(
      state,
      400,
      "pro012_hq_2",
    );
    addCorpHqCard(
      state,
      400,
      "pro012_hq_3",
    );
    const hqCountBefore = state.corp.hq.length;
    const archivesCountBefore = state.corp.archives.length;
    const randomBefore = state.randomCounter;
    const summary = doDamage(state, {
      damageId: "pro012_meat",
      damageType: "meat",
      amount: 1,
      source: "pro012_test",
      randomSource: ["g", 0] as const,
    });
    expect(summary.flatline).toBe(false);
    expect(state.pendingChoice?.source).toContain(
      "hidden_resource.post_meat_damage",
    );
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      "Get Ready to Rumble",
    );
    state.pendingChoice = {
      ...state.pendingChoice!,
      stateVersion: state.stateVersion,
    };
    const beforeChoice = structuredClone(state);
    const optionId = `post_meat_damage_${rumbleId}`;
    const result = resolveChoice(state, "runner", optionId);
    expect(result.ok).toBe(true);
    state = result.state;
    expect(state.pendingChoice).toBeUndefined();
    expectHiddenResourceTrashed(
      state,
      rumbleId,
      199,
    );
    expect(state.corp.hq).toHaveLength(hqCountBefore - 2);
    expect(state.corp.archives).toHaveLength(archivesCountBefore + 2);
    const removedHq = beforeChoice.corp.hq.filter((id) => !state.corp.hq.includes(id));
    const addedArchives = state.corp.archives.filter((id) => !beforeChoice.corp.archives.includes(id));
    expect(removedHq).toHaveLength(2);
    expect([...addedArchives].sort()).toEqual([...removedHq].sort());
    // A discard from HQ stays face down: the Runner learns only the number.
    for (const id of addedArchives)
      expect(state.cardInstances[id]).toMatchObject({
        faceup: false,
        rezzed: false,
      });
    expect(state.randomCounter).toBe(randomBefore + 3);
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      hiddenResourcePostMeatDamageDecision: "apply",
      hiddenRunnerResourceRevealed: true,
      sourceTrashed: true,
      trashedCardDefinitionId: 199,
      discardedHqCount: 2,
    });
    const replay = replayEvents(
      beforeChoice,
      state.eventLog.slice(beforeChoice.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));

    const netState = runnerState("pro012-rumble-net");
    installHiddenResource(
      netState,
      199,
      "pro012_rumble_net",
    );
    addRunnerGripCard(netState, 222, "pro012_net_grip");
    doDamage(netState, {
      damageId: "pro012_net",
      damageType: "net",
      amount: 1,
      source: "pro012_test",
      randomSource: ["g", 0] as const,
    });
    expect(netState.pendingChoice).toBeUndefined();

    const flatlineState = runnerState("pro012-rumble-flatline");
    installHiddenResource(
      flatlineState,
      199,
      "pro012_rumble_flatline",
    );
    flatlineState.runner.grip = [];
    doDamage(flatlineState, {
      damageId: "pro012_flatline",
      damageType: "meat",
      amount: 1,
      source: "pro012_test",
      randomSource: ["g", 0] as const,
    });
    expect(flatlineState.pendingChoice).toBeUndefined();
    expect(flatlineState.winner).toBe("corp");
  });
});
