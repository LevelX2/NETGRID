import {
  juniperSetup,
  enterJuniper,
} from "../../test-fixtures/juniper-samurai-fixture";
import { createGameAfterSetup } from "../../index";
import {
  ONR_V1_9_19_AGENDA_OVERADVANCE_CORP_DECK,
  ONR_V1_9_19_AGENDA_OVERADVANCE_RUNNER_DECK,
  putCorpRootInRemote,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { markFortActivitySinceCorpTurnStart } from "../run/server-run-start-restrictions";
import { syntheticCardDefinitionId } from "../../test-fixtures/synthetic-card-definition-id";
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstance,
  CardInstanceId,
  CounterType,
  GameState,
  LegalAction,
  RunState,
  ServerId,
} from "@netgrid/shared";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  createGameCardImplementationRuntimeDeps,
  type GameCardImplementationRuntimeDepsHost,
} from "./card-implementation-runtime-deps";

const sourceCardId = "source" as CardInstanceId;
const sourceDefinitionId = 2523707740 as CardDefinitionId;

function state(): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    matchId: "match",
    stateVersion: 10,
    activeSide: "runner",
    phase: "runner_action_phase",
    timingPoint: "runner_action.main",
    pendingChoice: undefined,
    randomCounter: 0,
    runner: {
      credits: 5,
      clicks: 1,
      tags: 0,
      stack: [],
      grip: [],
      heap: [],
      scoreArea: [],
      identity: "runner_identity" as CardInstanceId,
      rig: { programs: [], hardware: [], resources: [] },
    },
    corp: {
      credits: 4,
      hq: ["hq_a", "hq_b"] as CardInstanceId[],
      rd: [],
      archives: [],
      scoreArea: [],
      identity: "corp_identity" as CardInstanceId,
      servers: [],
    },
    cardInstances: {
      [sourceCardId]: {
        id: sourceCardId,
        definitionId: sourceDefinitionId,
        owner: "runner",
        controller: "runner",
        rezzed: true,
        zone: { side: "runner", zone: "rig", rigType: "program" },
      } as unknown as CardInstance,
    },
    eventLog: [],
  } as unknown as GameState;
}

function action(payload: LegalAction["payload"] = {}): LegalAction {
  return {
    actionId: "trigger_ability:source",
    id: "trigger_ability:source",
    side: "runner",
    timingPoint: "runner_action.main",
    type: "trigger_ability",
    label: "Trigger",
    source: sourceCardId,
    payload,
    costs: [],
    targetRequirements: [],
  } as unknown as LegalAction;
}

function definition(id: CardDefinitionId = sourceDefinitionId): CardDefinition {
  return {
    id,
    title: String(id),
    type: "program",
  } as CardDefinition;
}

function host(calls: string[] = []): GameCardImplementationRuntimeDepsHost {
  return {
    cards: {
      definitionFor: (_state, cardId) =>
        definition(
          cardId === sourceCardId
            ? sourceDefinitionId
            : syntheticCardDefinitionId(`${cardId}_def`),
        ),
      mustInstance: (instances, cardId) =>
        instances[cardId] ??
        ({
          id: cardId,
          definitionId: syntheticCardDefinitionId(`${cardId}_def`),
          rezzed: true,
          zone: { side: "runner", zone: "rig", rigType: "program" },
        } as unknown as CardInstance),
      rezzedCorpRootCardIds: () => [],
      runnerInstalledCardIds: () => [],
    },
    credits: {
      spendClick: () => undefined,
      spendCredits: () => undefined,
      syncPendingChoiceAfterRunnerCostPenaltySupport: () => undefined,
      gainCredits: (gameState, input) => {
        if (input.destination?.kind === "runner_run_temporary") {
          if (!gameState.run) throw new Error("Missing run");
          gameState.run.runnerRunTemporaryCredits = {
            sourceDefinitionId: input.destination.sourceDefinitionId,
            remaining:
              (gameState.run.runnerRunTemporaryCredits?.remaining ?? 0) +
              input.amount,
            returnUnusedAtRunEnd: input.destination.returnUnusedAtRunEnd,
          };
          return {
            creditedAmount: input.amount,
            creditsAfter: gameState.run.runnerRunTemporaryCredits.remaining,
            publicPayload: { gainedCredits: input.amount },
          };
        }
        if (input.side === "corp") gameState.corp.credits += input.amount;
        else gameState.runner.credits += input.amount;
        return {
          creditedAmount: input.amount,
          creditsAfter:
            input.side === "corp"
              ? gameState.corp.credits
              : gameState.runner.credits,
          publicPayload: { gainedCredits: input.amount },
        };
      },
    },
    actions: {
      createAction: () => action(),
      appendResolvedEffectsToPayload: () => undefined,
      grantSourceBoundActions: () => 0,
    },
    run: {
      effectiveIceRunSubroutines: (_state, _iceId, iceDefinition) =>
        iceDefinition.subroutines ?? [],
      startRun: (
        gameState,
        serverId,
        accessCount,
        options,
        pendingSuccessBonusCredits,
      ) => {
        calls.push(`start_run:${serverId}:${accessCount}`);
        gameState.run = {
          attackedServerId: serverId,
          phase: "approach_ice",
          runnerRunTemporaryCredits: options.runnerRunTemporaryCredits,
          ...(pendingSuccessBonusCredits !== undefined
            ? { pendingSuccessBonusCredits }
            : {}),
          ...(options.successfulRunRunnerCreditGain !== undefined
            ? {
                successfulRunRunnerCreditGain:
                  options.successfulRunRunnerCreditGain,
              }
            : {}),
        } as unknown as RunState;
      },
      finishRun: (gameState, _legalAction, successful) => {
        calls.push(`finish_run:${successful}`);
        delete gameState.run;
        return {
          publicPayload: {
            runEnded: true,
            runSuccessful: successful,
          },
        };
      },
    },
    hiddenZone: {
      runtimeDepsHost: {
        cards: {
          runnerInstalledCardIds: () => [],
          topRunnerHeapCardId: () => undefined,
        },
        hiddenZone: {
          searchActivationTargetHost: () => ({}) as never,
          searchActivationHandlerHost: () => ({}) as never,
          arrangeChoiceHandlerHost: () => ({}) as never,
          nonSearchChoiceHandlerHost: () => ({}) as never,
          corpZoneChoiceHandlerHost: () => ({}) as never,
        },
        callbacks: {
          startRunnerPrivateLookChoice: () => true,
          exposeInstalledCorpCardTargets: () => [],
          exposeInstalledCorpCard: () => ({ publicPayload: {} }),
          startExposeInstalledCorpCardsChoice: () => ({ publicPayload: {} }),
          exposeOutermostIceOfEachDataFort: () => ({ publicPayload: {} }),
          outermostIceExposures: () => [],
          shuffleGripTrashAndStackThenDrawForCardImplementation: () => ({
            publicPayload: {},
          }),
        },
      },
      startCorpDiscardHqWithRetainPayment: () => ({ publicPayload: {} }),
    },
    install: {
      runtimeDepsHost: {
        cards: {
          definitionFor: (_state, cardId) =>
            definition(syntheticCardDefinitionId(`${cardId}_def`)),
        },
        install: {
          runnerInstallableProgramIdsForValuPak: () => [],
          corpArchivesRootInstallOptions: () => {
            throw new Error("Unexpected Archives target query");
          },
          validateCorpArchivesRootInstall: () => {
            throw new Error("Unexpected Archives validation");
          },
          installCorpRootFromFaceupArchives: () => {
            throw new Error("Unexpected Archives install");
          },
        },
        rez: {
          affordableRezzedInstalledIceIdsForRunner: () => [],
          unrezzedInstalledIceIds: () => [],
          rezzedBlackIceIds: () => [],
          startPayRezCostToTrashRezzedIceChoice: () => undefined,
          startTrashUnrezzedIceChoice: () => undefined,
          startCorpChoiceRezOrTrashIceChoice: () => undefined,
          startDerezRezzedBlackIceChoice: () => undefined,
        },
        runner: {
          ensureTurnFlags: (gameState) =>
            (gameState.runnerTurnFlags ??= {
              stoleAgendaThisTurn: false,
              stoleAgendaLastTurn: false,
            } as NonNullable<GameState["runnerTurnFlags"]>),
        },
      },
    },
    trace: {
      trace: {
        orchestrationHost: () => ({}) as never,
        resolveRunnerLastTurnInstalledResourceTargetId: () => undefined,
      },
    },
    counters: {
      counters: {
        cardCounter: () => 0,
        addCounterToAllInstalledRunnerIcebreakers: (
          _state,
          counterType,
          amount,
        ) => ({
          amount,
          counterType: counterType as Extract<
            CounterType,
            "militech" | "breaker_strength_penalty"
          >,
          countersAfter: amount,
          publicPayload: {},
        }),
      },
      lifecycle: {
        hasSuccessfulHqRunThisTurn: () => false,
        runnerLiberatedAgendaSubtypeThisTurn: () => false,
        corpScoredBlackOpsAgendaLastTurn: () => false,
      },
    },
    callbacks: {
      effectAdapters: {
        drawCards: () => ({ drawnCount: 0, publicPayload: {} }),
        addHostedCredits: (_state, _sourceCardId, amount) => ({
          amount,
          hostedCreditsAfter: amount,
          publicPayload: {},
        }),
        addCountersToSource: (_state, _sourceCardId, counterType, amount) => ({
          amount,
          counterType,
          countersAfter: amount,
          publicPayload: {},
        }),
        takeHostedCredits: (_state, _sourceCardId, _side, amount) => ({
          amount: amount === "all" ? 1 : amount,
          hostedCreditsAfter: 0,
          publicPayload: {},
        }),
        trashSourceWhenEmpty: () => ({ sourceTrashed: false }),
        trashSource: () => ({ sourceTrashed: true, publicPayload: {} }),
        removeSource: () => ({ sourceRemoved: true, publicPayload: {} }),
      },
      shuffleSourceIntoCorpRd: () => ({ publicPayload: { shuffled: true } }),
      trashCorpInstalledCardsInSourceServer: () => ({
        publicPayload: { trashed: true },
      }),
      trashCorpInstalledCardToArchives: () => ({ publicPayload: {} }),
      installedAdvanceableCorpCardTargetCount: () => 0,
      moveAdvancementCounterOptionCount: () => 0,
      doubleChosenIceStrengthUntilEndOfTurn: () => ({
        publicPayload: { iceStrengthAfter: 1 },
      }),
      awardRunnerEventAgendaPoint: (_state, legalAction, id) => {
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          sourceDefinitionId: id,
          agendaPointsGained: 1,
        };
      },
      scoreSourceAsAgenda: (_state, legalAction, sourceCardIdToScore) => {
        legalAction.payload = {
          ...(legalAction.payload ?? {}),
          scoredSourceAsAgenda: true,
          sourceCardId: sourceCardIdToScore,
        };
        return { publicPayload: legalAction.payload };
      },
      discardRandomCorpHqCards: (_state, _sourceDefinitionId, count) =>
        Array.from(
          { length: count },
          (_, index) => `discarded_${index}` as CardInstanceId,
        ),
      startDistributeAdvancementCounters: () => ({
        publicPayload: { advancementCounterChoiceOpened: true },
      }),
      startMoveAdvancementCounters: () => ({
        publicPayload: { advancementCounterMoveChoiceOpened: true },
      }),
      rezInstalledIceWithLifecycleCounters: () => ({
        publicPayload: { freeRez: true },
      }),
      rezInstalledIceWithCreditReduction: () => ({ publicPayload: {} }),
      replaceFortCardsFromHq: () => ({
        publicPayload: { replacedFortCards: true },
      }),
      trashTopCorpRdCards: () => ({
        publicPayload: { trashedCardsCount: 2 },
      }),
      rezCostForCard: () => 0,
      startPaidSourceReturnToGripChoice: () => {
        calls.push("return_choice");
      },
      addRunnerTagsWithPrevention: () => false,
      addCorpPurgeableRunnerVirusCounter: (
        _state,
        _legalAction,
        counterType,
        amount,
      ) => ({
        amount,
        counterType,
        countersAfter: amount,
        publicPayload: {},
      }),
      startCorpChoiceDerezLastRezzedBlackIceOrBadPublicityChoice: () => {
        calls.push("senatorial_field_trip_choice");
        return { publicPayload: { choiceOpened: true } };
      },
    },
  };
}

describe("game card implementation runtime deps root", () => {
  it("creates the full CardImplementation RuntimeDeps surface", () => {
    const deps = createGameCardImplementationRuntimeDeps(host());

    expect(Object.keys(deps).sort()).toEqual(
      [
        "bindCorpDrawZoneQuote",
        "cloneStateForQuote",
        "definitionFor",
        "canStartCorpHandArchiveAbility",
        "canStartRunOnServer",
        "startCorpHandArchiveAbility",
        "corpGeneralCreditAvailability",
        "corpArchivesRootInstallOptions",
        "validateCorpArchivesRootInstall",
        "installCorpRootFromFaceupArchives",
        "effectiveIceRunSubroutines",
        "addCorpPurgeableRunnerVirusCounter",
        "mustInstance",
        "cardCounter",
        "rezzedCorpRootCardIds",
        "runnerInstalledCardIds",
        "runnerRunAttemptsLastTurn",
        "runnerRunAttemptsThisGame",
        "runnerTrashedAdvertisementThisTurn",
        "runnerTrashedNodeLastTurn",
        "runnerTrashedTransactionsThisTurn",
        "runnerInstalledResourceLastTurn",
        "runnerWasDamagedDuringLastThreeActions",
        "runnerMadeSuccessfulRunOnServerThisTurn",
        "runnerLiberatedAgendaSubtypeThisTurn",
        "corpScoredAgendaSubtypeLastTurn",
        "spendClick",
        "spendCredits",
        "syncPendingChoiceAfterRunnerCostPenaltySupport",
        "createAction",
        "appendResolvedEffectsToPayload",
        "addRunnerTagsWithPrevention",
        "drawCards",
        "damageRunner",
        "unpreventableDamageRunner",
        "startTrace",
        "startRun",
        "fundSignedActivatedRun",
        "signedActivatedRunRoutes",
        "quotePrepaidRunRoutes",
        "resumePrepaidRunPayment",
        "finishRun",
        "gainCredits",
        "grantSourceBoundActions",
        "queueRequiredInstallRun",
        "startPrivateLook",
        "shuffleRunnerPile",
        "exposeInstalledCorpCardTargets",
        "exposeInstalledCorpCard",
        "startExposeInstalledCorpCardsChoice",
        "exposeOutermostIceEachDataFort",
        "outermostIceEachDataFortExposeCount",
        "startShowHqAgendasForCreditsChoice",
        "searchTrashToGripTargetCount",
        "searchStackToGripTargetCount",
        "topTrashToGripTargetCount",
        "topTrashToGripTargetId",
        "topHostedProgramToGripTargetId",
        "searchStackInstallTargetCount",
        "stackOrTrashProgramInstallTargetCount",
        "lookTopStackShowToCorpThenInstallMatchingTargetCount",
        "lookTopStackTakeMatchingTargetCount",
        "startSearchTrashToGripChoice",
        "startSearchStackToGripChoice",
        "moveTopHostedProgramToGrip",
        "moveTopTrashToGrip",
        "startSearchStackInstallChoice",
        "startStackOrTrashProgramInstallChoice",
        "startLookTopStackShowToCorpThenInstallMatchingChoice",
        "startLookTopStackTakeMatchingChoice",
        "startLookTopStackTakeOneArrangeRestChoice",
        "trashOwnInstalledCardTargetCount",
        "trashGripCardTargetCount",
        "startTrashOwnInstalledCardsForCreditsChoice",
        "startTrashCardsFromGripForCreditsChoice",
        "shuffleGripTrashAndStackThenDraw",
        "rezzedIceTargetCount",
        "unrezzedIceTargetCount",
        "rezzedBlackIceTargetCount",
        "corpHqCardCount",
        "runnerValuPakInstallableProgramCount",
        "startPayRezCostToTrashRezzedIceChoice",
        "startTrashUnrezzedIceChoice",
        "startCorpChoiceRezOrTrashIceChoice",
        "startDerezRezzedBlackIceChoice",
        "startCorpDiscardHqWithRetainPayment",
        "startRunnerProgramInstallActionBundle",
        "startRunnerTemporaryConnectionChoice",
        "startRunnerUninstallForStackInstall",
        "addCounterToAllInstalledRunnerIcebreakers",
        "shuffleSourceIntoCorpRd",
        "trashCorpInstalledCardToArchives",
        "trashCorpInstalledCardsInSourceServer",
        "installedAdvanceableCorpCardTargetCount",
        "moveAdvancementCounterOptionCount",
        "gainRunnerEventAgendaPoint",
        "scoreSourceAsAgenda",
        "corpRandomDiscardFromHq",
        "addHostedCredits",
        "addCountersToSource",
        "removeRunnerTags",
        "avoidNextTag",
        "returnSourceToGripIfPaid",
        "takeHostedCredits",
        "trashSourceWhenEmpty",
        "trashSource",
        "removeSource",
        "startDistributeAdvancementCounters",
        "startDamageControlVirusChoice",
        "startMoveAdvancementCounters",
        "startNegotiatedExchange",
        "rezInstalledIceWithLifecycleCounters",
        "rezInstalledIceWithCreditReduction",
        "replaceFortCardsFromHq",
        "doubleChosenIceStrengthUntilEndOfTurn",
        "trashTopCorpRdCards",
        "rezCostForCard",
        "startBadPublicityTrade",
        "startCorpChoiceDerezLastRezzedBlackIceOrBadPublicityChoice",
        "addCurrentEncounterAdditionalSubroutine",
        "addCurrentRunAccessCount",
        "passCurrentEncounteredIce",
        "revealHiddenRunnerResource",
        "abilityLimits",
      ].sort(),
    );
  });

  it("honors a global run-start lock without changing the state", () => {
    const deps = createGameCardImplementationRuntimeDeps(host());
    const gameState = createGameAfterSetup({
      seed: "card-runtime-deps-global-run-lock",
    });
    expect(deps.canStartRunOnServer(gameState, "rd")).toBe(true);

    gameState.runnerTurnFlags!.runLockActionsPending = 2;
    const lockedState = structuredClone(gameState);
    expect(deps.canStartRunOnServer(gameState, "rd")).toBe(false);
    expect(gameState).toEqual(lockedState);

    gameState.runnerTurnFlags!.runLockActionsPending = 0;
    expect(deps.canStartRunOnServer(gameState, "rd")).toBe(true);
  });

  it("honors the selected fort restriction and permits an unrestricted fort", () => {
    const deps = createGameCardImplementationRuntimeDeps(host());
    const gameState = toRunnerTurn(
      createGameAfterSetup({
        seed: "card-runtime-deps-run-destination",
        runnerDeck: ONR_V1_9_19_AGENDA_OVERADVANCE_RUNNER_DECK,
        corpDeck: ONR_V1_9_19_AGENDA_OVERADVANCE_CORP_DECK,
      }),
    );
    const sourceCardId = putCorpRootInRemote(gameState, 580);
    const source = gameState.cardInstances[sourceCardId]!;
    source.rezzed = true;
    source.faceup = true;

    expect(deps.canStartRunOnServer(gameState, "r1")).toBe(false);
    expect(deps.canStartRunOnServer(gameState, "hq")).toBe(true);

    markFortActivitySinceCorpTurnStart(gameState, "r1");
    expect(deps.canStartRunOnServer(gameState, "r1")).toBe(true);
  });

  it("keeps the CardImplementation start-run adapter semantics", () => {
    const calls: string[] = [];
    const deps = createGameCardImplementationRuntimeDeps(host(calls));
    const gameState = state();
    const legalAction = action();

    const result = deps.startRun(gameState, legalAction, "hq", {
      accessCount: 2,
      followupRunOnEnd: "optional",
      bypassFirstIce: true,
      runTraceLinkBonus: 3,
      runTemporaryCredits: {
        side: "runner",
        amount: 4,
        usableFor: "any_runner_cost_during_this_run",
        returnUnusedAtRunEnd: true,
      },
      afterRunCompletedUnpreventableCoreDamage: 1,
    });

    expect(calls).toEqual(["start_run:hq:2"]);
    expect(gameState.run?.runnerRunTemporaryCredits).toEqual({
      sourceDefinitionId,
      remaining: 4,
      returnUnusedAtRunEnd: true,
    });
    expect(result.publicPayload).toMatchObject({
      bonusRunOnFinish: true,
      bypassFirstIce: true,
      runTraceLinkBonus: 3,
      runTraceLinkBonusSourceDefinitionId: sourceDefinitionId,
      v1922RunnerEventAbility: "run_temporary_credits",
      temporaryRunCredits: 4,
      temporaryRunCreditsRemaining: 4,
      afterRunUnpreventableCoreDamage: 1,
    });
  });

  it("routes ordinary successful-run credits through the once-only run-end bonus", () => {
    const deps = createGameCardImplementationRuntimeDeps(host());
    const ordinaryState = state();
    deps.startRun(ordinaryState, action(), "rd", {
      successfulRunRunnerCreditGain: 3,
    });
    expect(ordinaryState.run).toMatchObject({
      pendingSuccessBonusCredits: 3,
    });
    expect(ordinaryState.run).not.toHaveProperty(
      "successfulRunRunnerCreditGain",
    );

    const replacementState = state();
    deps.startRun(replacementState, action(), "hq", {
      successfulRunAccessReplacement: "corp_lose_credits",
      successfulRunRunnerCreditGain: 10,
    });
    expect(replacementState.run).not.toHaveProperty(
      "pendingSuccessBonusCredits",
    );
    expect(replacementState.run).toMatchObject({
      successfulRunRunnerCreditGain: 10,
    });
  });

  it("keeps direct movement, random, and source-return delegates stable", () => {
    const calls: string[] = [];
    const deps = createGameCardImplementationRuntimeDeps(host(calls));
    const gameState = state();
    const legalAction = action();

    expect(
      deps.corpRandomDiscardFromHq(gameState, sourceDefinitionId, 2)
        .publicPayload,
    ).toEqual({
      hiddenZoneBarrier: true,
      hiddenZoneAction: "hq_random_discard",
      discardedCardsCount: 2,
    });
    expect(
      deps.returnSourceToGripIfPaid(gameState, legalAction, sourceCardId, 2),
    ).toEqual({
      choiceOpened: true,
      publicPayload: {
        v1922RunnerEventAbility: "remove_tag_optional_return",
        returnToGripCost: 2,
        returnToGripChoiceOpened: true,
      },
    });
    expect(calls).toContain("return_choice");
  });
  it("delegates paid encounter additions to the shared bound mutation owner", () => {
    const deps = createGameCardImplementationRuntimeDeps(host());
    const f = enterJuniper(juniperSetup(2));
    const result = deps.addCurrentEncounterAdditionalSubroutine(
      f.state,
      action(),
      f.ice,
      1026,
      "Juniper Samurai",
      { subroutineKind: "end_the_run_unless_runner_pays", amount: 2 },
    );
    expect(f.state.run!.encounterAdditionalSubroutines).toHaveLength(2);
    expect(f.state.run!.encounterAdditionalSubroutines!.at(-1)).toEqual({
      sourceCardInstanceId: f.ice,
      sourceDefinitionId: 1026,
      sourceTitle: "Juniper Samurai",
      subroutineKind: "end_the_run_unless_runner_pays",
      amount: 2,
    });
    expect(result.publicPayload).toEqual({
      currentEncounterAdditionalSubroutines: 2,
      currentEncounterAdditionalSubroutineKind:
        "end_the_run_unless_runner_pays",
      currentEncounterAdditionalSubroutineSourceDefinitionId: 1026,
    });
    expect(() =>
      deps.addCurrentEncounterAdditionalSubroutine(
        f.state,
        action(),
        "foreign",
        1026,
        "Juniper Samurai",
        { subroutineKind: "end_the_run" },
      ),
    ).toThrow("encounter_self_strength_binding_invalid");
  });

  it("throws a clear error when a required host group is missing", () => {
    expect(() =>
      createGameCardImplementationRuntimeDeps(
        {} as GameCardImplementationRuntimeDepsHost,
      ),
    ).toThrow("GameCardImplementationRuntimeDepsHost fehlt: cards.");
  });

  it("does not import from the public engine index or public context", () => {
    const source = readFileSync(
      new URL("./card-implementation-runtime-deps.ts", import.meta.url),
      "utf8",
    );

    expect(source).not.toContain('from "../index"');
    expect(source).not.toContain("from '../index'");
    expect(source).not.toContain('from "../../index"');
    expect(source).not.toContain("from '../../index'");
    expect(source).not.toContain("publicContext");
  });
});
