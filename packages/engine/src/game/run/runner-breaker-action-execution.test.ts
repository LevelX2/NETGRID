import { syntheticCardDefinitionId } from "../../test-fixtures/synthetic-card-definition-id";
import type {
  CardDefinition,
  CardInstance,
  CardInstanceId,
  GameState,
  LegalAction,
  SubroutineDefinition,
} from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { RuntimeIcebreakerAbility } from "../../ability-engine/icebreaker-abilities";
import {
  handleRunnerBreakerActionExecution,
  resumePaidRunnerBreakerAction,
  type RunnerBreakerActionExecutionHost,
} from "./runner-breaker-action-execution";

const BREAKER_ID = "breaker" as CardInstanceId;
const ICE_ID = "ice" as CardInstanceId;

function state(): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 4,
    activeSide: "runner",
    phase: "run",
    timingPoint: "run.encounter_ice",
    baseline: { engineSchemaVersion: "0.99.0" },
    runner: {
      credits: 5,
      clicks: 2,
      tags: 0,
      stack: [],
      grip: [],
      heap: [],
      scoreArea: [],
      identity: "runner_identity" as CardInstanceId,
      rig: {
        programs: [BREAKER_ID],
        hardware: [],
        resources: [],
      },
    },
    corp: {
      credits: 5,
      hq: [],
      rd: [],
      archives: [],
      scoreArea: [],
      identity: "corp_identity" as CardInstanceId,
      servers: [
        {
          id: "hq",
          kind: "hq",
          label: "HQ",
          ice: [ICE_ID],
          root: [],
        },
      ],
    },
    cardInstances: {
      [BREAKER_ID]: {
        id: BREAKER_ID,
        definitionId: 1482612353,
        owner: "runner",
        controller: "runner",
        zone: { side: "runner", zone: "rig" },
        faceup: true,
        rezzed: true,
        strengthModifier: 1,
      } as unknown as CardInstance,
      [ICE_ID]: {
        id: ICE_ID,
        definitionId: 2630481112,
        owner: "corp",
        controller: "corp",
        zone: { side: "corp", zone: "serverIce", serverId: "hq" },
        faceup: true,
        rezzed: true,
        strengthModifier: 0,
      } as unknown as CardInstance,
    },
    run: {
      runId: 4,
      attackedServerId: "hq",
      phase: "encounter_ice",
      position: { kind: "ice", serverId: "hq", iceIndex: 0 },
      approachedIceId: ICE_ID,
      encounteredIceId: ICE_ID,
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      successful: false,
      accessCount: 1,
    },
    eventLog: [],
    randomCounter: 0,
  } as unknown as GameState;
}

function legalAction(
  type: LegalAction["type"],
  payload: NonNullable<LegalAction["payload"]> = {},
  credits = 1,
  subroutineIndexes?: readonly number[],
): LegalAction {
  return {
    actionId: `${type}.1`,
    type,
    label: type,
    side: "runner",
    source: "game_rule",
    stateVersion: 4,
    timingPoint: "run.encounter_ice",
    costs: credits > 0 ? [{ credits }] : [],
    payload,
    subroutineIndexes,
  } as unknown as LegalAction;
}

function definition(id = "breaker_definition"): CardDefinition {
  return {
    id: syntheticCardDefinitionId(id),
    title: id,
    side: id === "ice_definition" ? "corp" : "runner",
    type: id === "ice_definition" ? "ice" : "program",
    strength: 2,
    subroutines: [{ id: "sub_0", type: "end_the_run" } as SubroutineDefinition],
  } as CardDefinition;
}

type HostOverrides = {
  cards?: Partial<RunnerBreakerActionExecutionHost["cards"]>;
  run?: Partial<RunnerBreakerActionExecutionHost["run"]>;
  breaker?: Partial<RunnerBreakerActionExecutionHost["breaker"]>;
  payment?: Partial<RunnerBreakerActionExecutionHost["payment"]>;
  fort?: Partial<RunnerBreakerActionExecutionHost["fort"]>;
  effects?: Partial<RunnerBreakerActionExecutionHost["effects"]>;
  turn?: Partial<RunnerBreakerActionExecutionHost["turn"]>;
  tracking?: Partial<RunnerBreakerActionExecutionHost["tracking"]>;
};

function hostFor(
  targetState: GameState,
  calls: string[],
  overrides: HostOverrides = {},
): RunnerBreakerActionExecutionHost {
  const host: RunnerBreakerActionExecutionHost = {
    state: targetState,
    cards: {
      definitionFor: (cardId) =>
        definition(cardId === ICE_ID ? "ice_definition" : "breaker_definition"),
      cardInstanceFor: (cardId) =>
        targetState.cardInstances[cardId] as CardInstance,
      effectiveSubtypesForCard: () => [],
    },
    run: {
      currentRun: () => targetState.run as NonNullable<GameState["run"]>,
      currentEncounterSubroutines: () => [],
      runRemainderStrengthBonusForBreaker: () => 2,
      finishRun: (successful) => calls.push(`finish:${successful}`),
    },
    breaker: {
      pumpAbilityForLegalAction: () => undefined,
      pumpAmountForLegalAction: () => 1,
      pumpDurationForLegalAction: () => "current_encounter",
      breakAbilityForLegalAction: () =>
        ({ type: "break_subroutine" }) as RuntimeIcebreakerAbility,
      assertCurrentSubroutineMatchesLegalAction: () =>
        ({ id: "sub_0", type: "end_the_run" }) as SubroutineDefinition,
      assertBreakSubroutineCostQuoteValid: () => {
        calls.push("assertCost");
        return undefined;
      },
      resolveMultiBreakSubroutinesAction: () => {
        calls.push("multiBreak");
        return { paid: true, resolved: true, suspended: false };
      },
      resolveBlinkBreakSubroutineAction: () => calls.push("blink"),
    },
    payment: {
      spendRunnerRunCredits: (amount, breakerId) => {
        calls.push(`spend:${amount}:${breakerId ?? "none"}`);
        return { handled: true, paid: true, amount };
      },
    },
    fort: {
      shouldOpenAardvarkInterception: () => false,
      startAardvarkInterceptionChoice: (_breakerId, actionType) =>
        calls.push(`aardvark:${actionType}`),
      applyPostBreakStealthLoss: () => calls.push("stealthLoss"),
      applyOncePerRunBreakTagAndAllStealthLoss: () => calls.push("msTodon"),
    },
    effects: {
      trashRunnerInstalledCardToHeap: (id) => {
        targetState.runner.rig.programs =
          targetState.runner.rig.programs.filter((c) => c !== id);
        targetState.runner.heap.push(id);
        calls.push("trash:" + id);
      },
      executeEffectCommands: (commands) =>
        calls.push(
          ...commands.map((command) =>
            command.type === "break_subroutine"
              ? `effect:${command.type}:${command.subroutineIndex}`
              : command.type === "change_breaker_strength"
                ? `effect:${command.type}:${command.amount}`
                : `effect:${command.type}`,
          ),
        ),
      addRunnerFutureActionDebt: (amount) => calls.push(`futureDebt:${amount}`),
    },
    turn: {
      ensureRunnerTurnFlags: () => {
        targetState.runnerTurnFlags ??= {
          stoleAgendaThisTurn: false,
          stoleAgendaLastTurn: false,
        };
        return targetState.runnerTurnFlags;
      },
    },
    tracking: {
      recordBartmossEncounterUsage: () => calls.push("bartmoss"),
      recordFortBoundBreakerUsage: (_breakerId, awardsRunEndCounter) =>
        calls.push(`fortBound:${awardsRunEndCounter}`),
      recordSnowballBreakUsage: () => calls.push("snowball"),
      recordRunEndTrashBreakerUsage: () => calls.push("rentICon"),
    },
  };

  return {
    state: host.state,
    cards: { ...host.cards, ...overrides.cards },
    run: { ...host.run, ...overrides.run },
    breaker: { ...host.breaker, ...overrides.breaker },
    payment: { ...host.payment, ...overrides.payment },
    fort: { ...host.fort, ...overrides.fort },
    effects: { ...host.effects, ...overrides.effects },
    turn: { ...host.turn, ...overrides.turn },
    tracking: { ...host.tracking, ...overrides.tracking },
  };
}

describe("runner-breaker-action-execution", () => {
  it("resumes a source-consuming break after interception without paying, trashing or quoting the departed source twice", () => {
    const s = state(),
      calls: string[] = [];
    const action = legalAction(
      "break_subroutine",
      { breakerId: BREAKER_ID, iceId: ICE_ID, subroutineIndex: 0 },
      2,
    );
    action.source = BREAKER_ID;
    action.costs.push({ trashInstalledCardId: BREAKER_ID });
    const host = hostFor(s, calls, {
      breaker: {
        breakAbilityForLegalAction: () =>
          ({
            type: "break_subroutine",
            additionalCost: { kind: "trash_source", amount: 1 },
          }) as RuntimeIcebreakerAbility,
      },
      fort: { shouldOpenAardvarkInterception: () => true },
    });
    handleRunnerBreakerActionExecution(host, action);
    expect(s.runner.heap).toContain(BREAKER_ID);
    expect(calls).toContain("aardvark:break_subroutine");
    expect(calls).not.toContain("effect:break_subroutine:0");
    const count = calls.length;
    resumePaidRunnerBreakerAction(host, action);
    expect(calls.slice(count)).toContain("effect:break_subroutine:0");
    expect(calls.slice(count)).not.toContain("assertCost");
    expect(calls.filter((c) => c.startsWith("spend:"))).toHaveLength(1);
    expect(calls.filter((c) => c.startsWith("trash:"))).toHaveLength(1);
  });

  it("does not import from index or contain public event wiring", () => {
    const source = readFileSync(
      new URL("./runner-breaker-action-execution.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain("../index");
    expect(source).not.toContain("../../index");
    expect(source).not.toContain("PublicPayload");
    expect(source).not.toContain("BuildEvent");
  });

  it("returns unhandled for unrelated actions", () => {
    const calls: string[] = [];
    const result = handleRunnerBreakerActionExecution(
      hostFor(state(), calls),
      legalAction("gain_credit"),
    );

    expect(result).toEqual({ handled: false });
    expect(calls).toEqual([]);
  });

  it("executes a basic pump through payment and effect callbacks", () => {
    const calls: string[] = [];
    const action = legalAction("pump_breaker", { breakerId: BREAKER_ID });

    const result = handleRunnerBreakerActionExecution(
      hostFor(state(), calls, {
        breaker: { pumpAmountForLegalAction: () => 2 },
      }),
      action,
    );

    expect(result.handled).toBe(true);
    expect(calls).toEqual([
      `spend:1:${BREAKER_ID}`,
      "effect:change_breaker_strength:2",
    ]);
  });

  it("records noisy icebreaker use on accepted breaker actions", () => {
    const calls: string[] = [];
    const targetState = state();
    const action = legalAction("pump_breaker", { breakerId: BREAKER_ID });

    handleRunnerBreakerActionExecution(
      hostFor(targetState, calls, {
        cards: {
          effectiveSubtypesForCard: (cardId) =>
            cardId === BREAKER_ID ? ["noisy"] : [],
        },
      }),
      action,
    );

    expect(targetState.run?.usedNoisyIcebreakerThisRun).toBe(true);
    expect(action.payload).toMatchObject({
      noisyIcebreakerUsedThisRun: true,
      noisyIcebreakerDefinitionId: 1482612353,
    });
    expect(calls).toEqual([
      `spend:1:${BREAKER_ID}`,
      "effect:change_breaker_strength:1",
    ]);
  });

  it("keeps current-run strength bonus payload and optional run end stable", () => {
    const calls: string[] = [];
    const targetState = state();
    const action = legalAction(
      "pump_breaker",
      { breakerId: BREAKER_ID, pumpAmount: 3 },
      3,
    );

    handleRunnerBreakerActionExecution(
      hostFor(targetState, calls, {
        breaker: {
          pumpAbilityForLegalAction: () =>
            ({
              type: "pump_strength",
              onUseEndRun: true,
            }) as RuntimeIcebreakerAbility,
          pumpAmountForLegalAction: () => 3,
          pumpDurationForLegalAction: () => "current_run",
        },
      }),
      action,
    );

    expect(
      targetState.run?.breakerState?.strengthModifiersByBreakerInstanceId[
        BREAKER_ID
      ],
    ).toEqual([{ amount: 3, duration: "current_run", source: "paid_pump" }]);
    expect(action.payload).toMatchObject({
      runRemainderStrengthBonusApplied: true,
      runRemainderStrengthBonusAfter: 5,
    });
    expect(calls).toEqual([`spend:3:${BREAKER_ID}`, "finish:false"]);
  });

  it("stacks current-turn strength independently from the active run", () => {
    const calls: string[] = [];
    const targetState = state();
    targetState.turnSerial = 7;
    const host = hostFor(targetState, calls, {
      breaker: {
        pumpAmountForLegalAction: () => 1,
        pumpDurationForLegalAction: () => "current_turn",
      },
    });
    const firstAction = legalAction("pump_breaker", {
      breakerId: BREAKER_ID,
    });
    const secondAction = legalAction("pump_breaker", {
      breakerId: BREAKER_ID,
    });

    handleRunnerBreakerActionExecution(host, firstAction);
    delete targetState.run;
    handleRunnerBreakerActionExecution(host, secondAction);

    expect(targetState.temporaryBreakerStrengthModifiersUntilEndOfTurn).toEqual(
      [
        {
          sourceCardInstanceId: BREAKER_ID,
          sourceDefinitionId: 1482612353,
          targetBreakerId: BREAKER_ID,
          amount: 2,
          turnSerial: 7,
          expires: "turn_end",
        },
      ],
    );
    expect(firstAction.payload).toMatchObject({
      turnStrengthBonusApplied: true,
      turnStrengthBonusAfter: 1,
    });
    expect(secondAction.payload).toMatchObject({
      turnStrengthBonusApplied: true,
      turnStrengthBonusAfter: 2,
    });
    expect(calls).toEqual([`spend:1:${BREAKER_ID}`, `spend:1:${BREAKER_ID}`]);
  });

  it("opens Aardvark interception and stops pump execution", () => {
    const calls: string[] = [];

    handleRunnerBreakerActionExecution(
      hostFor(state(), calls, {
        fort: { shouldOpenAardvarkInterception: () => true },
      }),
      legalAction("pump_breaker", { breakerId: BREAKER_ID }),
    );

    expect(calls).toEqual([`spend:1:${BREAKER_ID}`, "aardvark:pump_breaker"]);
  });

  it.each([3, -2])(
    "resumes the exact paid pump %s without charging again",
    (amount) => {
      const calls: string[] = [];
      const action = legalAction("pump_breaker", { breakerId: BREAKER_ID }, 1);

      resumePaidRunnerBreakerAction(
        hostFor(state(), calls, {
          breaker: { pumpAmountForLegalAction: () => amount },
          fort: { shouldOpenAardvarkInterception: () => true },
        }),
        action,
      );

      expect(calls).toEqual([`effect:change_breaker_strength:${amount}`]);
    },
  );

  it("preserves a paid multi-break suspension", () => {
    const calls: string[] = [];
    const action = legalAction(
      "break_subroutine",
      {
        breakerId: BREAKER_ID,
      },
      1,
      [0, 1],
    );

    handleRunnerBreakerActionExecution(
      hostFor(state(), calls, {
        breaker: {
          breakAbilityForLegalAction: () =>
            ({
              type: "break_subroutine",
              count: 2,
            }) as RuntimeIcebreakerAbility,
          resolveMultiBreakSubroutinesAction: () => ({
            paid: true,
            resolved: false,
            suspended: true,
          }),
        },
      }),
      action,
    );

    expect(calls).toEqual([]);
  });

  it("resumes a paid grouped break with per-subroutine strength and one run-end award receipt", () => {
    const calls: string[] = [];
    const action = legalAction(
      "break_subroutine",
      { breakerId: BREAKER_ID },
      2,
      [0, 1],
    );
    resumePaidRunnerBreakerAction(
      hostFor(state(), calls, {
        breaker: {
          breakAbilityForLegalAction: () =>
            ({
              type: "break_subroutine",
              count: 2,
              specialEffects: [
                { kind: "strength_bonus_per_successful_break_this_run" },
              ],
              onSuccessfulBreakEffects: [
                {
                  kind: "mark_run_end_source_counter_award",
                  counterType: "bit",
                  amount: 2,
                },
              ],
            }) as unknown as RuntimeIcebreakerAbility,
          resolveMultiBreakSubroutinesAction: (_id, _action, options) => {
            expect(options).toEqual({
              costAlreadyPaid: true,
              skipAardvarkInterception: true,
            });
            return { paid: true, resolved: true, suspended: false };
          },
        },
        tracking: {
          recordFortBoundBreakerUsage: (_id, award) =>
            calls.push("award:" + award),
        },
      }),
      action,
    );
    expect(calls).toEqual(["award:true", "snowball", "snowball"]);
  });

  it("executes a basic break through validation, payment and effects", () => {
    const calls: string[] = [];

    const s = state();
    const action = legalAction("break_subroutine", {
      breakerId: BREAKER_ID,
      iceId: ICE_ID,
      subroutineIndex: 0,
    });
    const checkedSources: CardInstanceId[] = [];
    const host = hostFor(s, calls, {
      cards: {
        definitionFor: (cardId) => {
          checkedSources.push(cardId);
          return definition(cardId === ICE_ID ? "ice_definition" : "breaker_definition");
        },
      },
      breaker: {
        assertCurrentSubroutineMatchesLegalAction: (ice, index, checked) => {
          expect(ice.type).toBe("ice");
          expect(index).toBe(0);
          expect(checked).toBe(action);
          return ice.subroutines![index]!;
        },
      },
    });
    handleRunnerBreakerActionExecution(host, action);
    expect(checkedSources).toContain(ICE_ID);
    expect(s.run?.breakerState?.brokenSubroutineBreakerByIndex).toEqual({ 0: BREAKER_ID });

    expect(calls).toEqual([
      "assertCost",
      `spend:1:${BREAKER_ID}`,
      "effect:break_subroutine:0",
      "stealthLoss",
    ]);
  });

  it("routes breaker tracking only through neutral special profiles", () => {
    const bartmossCalls: string[] = [];
    handleRunnerBreakerActionExecution(
      hostFor(state(), bartmossCalls, {
        breaker: {
          breakAbilityForLegalAction: () =>
            ({
              type: "break_subroutine",
              specialEffects: [{ kind: "post_encounter_self_trash_check" }],
            }) as unknown as RuntimeIcebreakerAbility,
        },
      }),
      legalAction("break_subroutine", {
        breakerId: BREAKER_ID,
        subroutineIndex: 0,
      }),
    );

    expect(bartmossCalls).toEqual([
      "assertCost",
      `spend:1:${BREAKER_ID}`,
      "effect:break_subroutine:0",
      "stealthLoss",
      "bartmoss",
    ]);

    const dupreCalls: string[] = [];
    handleRunnerBreakerActionExecution(
      hostFor(state(), dupreCalls, {
        breaker: {
          breakAbilityForLegalAction: () =>
            ({
              type: "break_subroutine",
              onUseEffects: [{ kind: "reset_source_counter_on_fort_change" }],
              onSuccessfulBreakEffects: [
                { kind: "mark_run_end_source_counter_award" },
              ],
            }) as unknown as RuntimeIcebreakerAbility,
        },
      }),
      legalAction("break_subroutine", {
        breakerId: BREAKER_ID,
        subroutineIndex: 0,
      }),
    );

    expect(dupreCalls).toEqual([
      "assertCost",
      `spend:1:${BREAKER_ID}`,
      "fortBound:false",
      "effect:break_subroutine:0",
      "fortBound:true",
      "stealthLoss",
    ]);

    const msTodonCalls: string[] = [];
    handleRunnerBreakerActionExecution(
      hostFor(state(), msTodonCalls, {
        breaker: {
          breakAbilityForLegalAction: () =>
            ({
              type: "break_subroutine",
              specialEffects: [
                { kind: "once_per_run_break_tag_and_all_stealth_loss" },
              ],
            }) as unknown as RuntimeIcebreakerAbility,
        },
      }),
      legalAction("break_subroutine", {
        breakerId: BREAKER_ID,
        subroutineIndex: 0,
      }),
    );

    expect(msTodonCalls).toEqual([
      "assertCost",
      `spend:1:${BREAKER_ID}`,
      "effect:break_subroutine:0",
      "stealthLoss",
      "msTodon",
    ]);

    const rentIConCalls: string[] = [];
    handleRunnerBreakerActionExecution(
      hostFor(state(), rentIConCalls, {
        breaker: {
          breakAbilityForLegalAction: () =>
            ({
              type: "break_subroutine",
              specialEffects: [{ kind: "run_end_trash_source_if_used" }],
            }) as unknown as RuntimeIcebreakerAbility,
        },
      }),
      legalAction("break_subroutine", {
        breakerId: BREAKER_ID,
        subroutineIndex: 0,
      }),
    );

    expect(rentIConCalls).toEqual([
      "assertCost",
      `spend:1:${BREAKER_ID}`,
      "effect:break_subroutine:0",
      "stealthLoss",
      "rentICon",
    ]);
  });

  it("delegates multi-break and random damage special paths without duplicating engines", () => {
    const multiCalls: string[] = [];
    handleRunnerBreakerActionExecution(
      hostFor(state(), multiCalls, {
        breaker: {
          breakAbilityForLegalAction: () =>
            ({
              type: "break_subroutine",
              count: 2,
              specialEffects: [
                { kind: "strength_bonus_per_successful_break_this_run" },
              ],
            }) as unknown as RuntimeIcebreakerAbility,
        },
      }),
      legalAction(
        "break_subroutine",
        {
          breakerId: BREAKER_ID,
        },
        1,
        [0, 1],
      ),
    );

    // Each actually broken subroutine contributes, including a grouped activation.
    expect(multiCalls).toEqual(["multiBreak", "snowball", "snowball"]);

    const blinkCalls: string[] = [];
    handleRunnerBreakerActionExecution(
      hostFor(state(), blinkCalls, {
        breaker: {
          breakAbilityForLegalAction: () =>
            ({
              type: "break_subroutine",
              specialEffects: [
                {
                  kind: "random_break_or_damage",
                  successDieResults: [4, 5, 6],
                  failureDamageType: "net",
                  maxFailureDamage: 3,
                  oncePerSubroutinePerEncounter: true,
                },
              ],
            }) as unknown as RuntimeIcebreakerAbility,
        },
      }),
      legalAction("break_subroutine", {
        breakerId: BREAKER_ID,
        subroutineIndex: 0,
      }),
    );

    expect(blinkCalls).toEqual([
      "assertCost",
      `spend:1:${BREAKER_ID}`,
      "blink",
    ]);
  });
});

it.each([1, 4])(
  "records a delayed award of %s only after the paid break resumes",
  (amount) => {
    const s = state(),
      calls: string[] = [];
    const host = hostFor(s, calls, {
      breaker: {
        breakAbilityForLegalAction: () =>
          ({
            type: "break_subroutine",
            runEndHostedCreditsPerSuccessfulBreak: amount,
          }) as RuntimeIcebreakerAbility,
      },
      fort: { shouldOpenAardvarkInterception: () => true },
    });
    const action = legalAction("break_subroutine", {
      breakerId: BREAKER_ID,
      subroutineIndex: 0,
    });
    handleRunnerBreakerActionExecution(host, action);
    expect(s.run?.pendingBreakerHostedCredits).toBeUndefined();
    expect(calls.filter((c) => c.startsWith("spend:"))).toHaveLength(1);
    resumePaidRunnerBreakerAction(host, action);
    expect(calls.filter((c) => c.startsWith("spend:"))).toHaveLength(1);
    expect(s.run?.pendingBreakerHostedCredits).toEqual([
      {
        sourceCardId: BREAKER_ID,
        sourceDefinitionId: 1482612353,
        amount,
      },
    ]);
  },
);
