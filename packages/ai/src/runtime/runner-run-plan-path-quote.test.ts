import {
  juniperSetup,
  enterJuniper,
} from "../../../engine/src/test-fixtures/juniper-samurai-fixture";
import { buildAiDecisionInput } from "./ai-decision-input";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { describe, expect, it } from "vitest";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { withEffectiveRunQuote } from "../effective-run-quote.test-support";

import { quoteRunnerRunPath } from "./runner-run-plan-path-quote";
import type { RunnerRunPlan } from "./runner-run-plan-snapshot";

describe("runner run plan path quote", () => {
  it("prices a future dynamic encounter from the Engine entry strength rather than its current printed strength", () => {
    const f = enterJuniper(juniperSetup(6));
    const s = f.before;
    s.cardInstances[f.ice]!.rezzed = true;
    s.cardInstances[f.ice]!.faceup = true;
    const counts = new Map<number, number>();
    for (const card of Object.values(s.cardInstances))
      if (card.owner === "runner" && card.instanceId !== s.runner.identity)
        counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
    const options = {
      difficulty: "hard" as const,
      ownDeckSnapshot: {
        deckSnapshotId: "future-juniper",
        side: "runner" as const,
        cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
      },
    };
    const input = buildAiDecisionInput(s, "runner", options);
    const ice = input.playerView.servers.find((s) => s.id === "rd")!.ice[0]!;
    expect(ice.effectiveRunQuote).toMatchObject({
      effectiveStrength: 0,
      encounterStrength: 3,
    });
    const quote = quoteRunnerRunPath(input, runPlan());
    expect(quote.iceQuotes[0]).toMatchObject({
      effectiveStrength: 3,
      cheapestAccessPreservingSequence: { totalCost: 8 },
    });
    expect(quote.totalKnownCost).toBe(8);
    const current = quoteRunnerRunPath(
      buildAiDecisionInput(f.state, "runner", options),
      runPlan(),
    );
    expect(current.iceQuotes[0]).toMatchObject({
      effectiveStrength: 3,
      cheapestAccessPreservingSequence: { totalCost: 8, usesPump: true },
    });
  });

  it("does not reuse a broken subroutine in the shared remaining path", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 464,
      iceTitle: "Keeper",
      iceStrength: 4,
      rig: [],
      subroutines: [
        { id: "already-broken", type: "end_the_run" },
        { id: "still-open", type: "corp_gain_credit", amount: 1 },
      ],
      legalActions: [
        continueAction({
          encounterWillEndRun: false,
          unbrokenSubroutineCount: 2,
        }),
      ],
    });
    input.legalActions[0]!.encounterSubroutineIds = ["still-open"];
    input.legalActions[0]!.payload!.unbrokenSubroutineCount = 1;

    const quote = quoteRunnerRunPath(input, runPlan());
    expect(quote.canReachAccess).toBe(true);
    expect(quote.iceQuotes[0]!.subroutineQuotes).toMatchObject([
      { index: 0, broken: true, threatClass: "irrelevant_to_current_plan" },
      { index: 1, broken: false },
    ]);
  });

  it("prices only the later ICE when an encounter choice is open", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 458,
      iceTitle: "Fragmentation Storm",
      iceStrength: 4,
      futureIce: [
        visibleIce({
          instanceId: "later-ice",
          iceDefinitionId: 473,
          iceTitle: "Quandary",
          iceStrength: 2,
        }),
      ],
      subroutines: [fragmentationStormTraceSubroutine()],
      legalActions: [],
    });

    const quote = quoteRunnerRunPath(
      input,
      runPlan(),
      "after_current_encounter",
    );
    expect(quote.iceQuotes.map(({ iceRef }) => iceRef.instanceId)).toEqual([
      "later-ice",
    ]);
  });

  it("does not mix another target with the active encounter", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 464,
      iceTitle: "Keeper",
      iceStrength: 4,
      legalActions: [
        continueAction({
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });
    expect(
      quoteRunnerRunPath(input, { ...runPlan(), targetServer: { id: "hq" } }),
    ).toMatchObject({
      quoteStatus: "unknown",
      canReachAccess: false,
      cannotReachReason: "active_run_target_mismatch",
      iceQuotes: [],
    });
  });
  it("keeps temporary run money out of the active Trace route", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 458,
      iceTitle: "Fragmentation Storm",
      iceStrength: 4,
      credits: 0,
      opponentCredits: 0,
      rig: [],
      subroutines: [fragmentationStormTraceSubroutine()],
      legalActions: [
        continueAction({
          encounterWillEndRun: false,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });
    input.playerView.run!.runnerRunTemporaryCredits = {
      sourceDefinitionId: 310,
      remaining: 9,
      returnUnusedAtRunEnd: true,
    };
    const quote = quoteRunnerRunPath(input, runPlan());
    expect(
      quote.iceQuotes[0]?.cheapestAccessPreservingSequence,
    ).toBeUndefined();
    expect(quote.canReachAccess).toBe(false);
  });

  it("uses temporary run money for the actual pump and break sequence", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 464,
      iceTitle: "Keeper",
      iceStrength: 4,
      credits: 0,
      legalActions: [
        pumpAction({ costs: [{ credits: 1 }] }),
        continueAction({
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });
    input.playerView.run!.runnerRunTemporaryCredits = {
      sourceDefinitionId: 310,
      remaining: 9,
      returnUnusedAtRunEnd: true,
    };
    const quote = quoteRunnerRunPath(input, runPlan());
    expect(quote.iceQuotes[0]?.cheapestAccessPreservingSequence).toMatchObject({
      totalCost: 4,
      cashCost: 0,
      restrictedCreditCost: 4,
    });
    expect(quote.expectedRemainingCredits).toBe(0);
    expect(quote.canReachAccess).toBe(true);
  });

  it("uses the guaranteed visible Trace route when it is cheaper than breaking", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 458,
      iceTitle: "Fragmentation Storm",
      iceStrength: 4,
      credits: 6,
      opponentCredits: 0,
      rig: [],
      subroutines: [fragmentationStormTraceSubroutine()],
      legalActions: [
        continueAction({
          encounterWillEndRun: false,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());
    const sequence = quote.iceQuotes[0]?.cheapestAccessPreservingSequence;

    expect(sequence?.steps.map((step) => step.actionType)).toEqual([
      "continue_run",
    ]);
    expect(sequence).toMatchObject({
      totalCost: 4,
      cashCost: 4,
      usesTrace: true,
      preservesAccessObjective: true,
    });
    expect(sequence?.steps.map((step) => step.actionId)).toEqual([
      input.legalActions.find((action) => action.type === "continue_run")!.actionId,
    ]);
    expect(quote).toMatchObject({
      accessStatus: "guaranteed_access",
      guaranteedKnownCost: 4,
      canReachAccess: true,
    });
  });

  it("does not claim the visible Trace route is guaranteed below Corp max", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 458,
      iceTitle: "Fragmentation Storm",
      iceStrength: 4,
      credits: 4,
      opponentCredits: 1,
      rig: [],
      subroutines: [fragmentationStormTraceSubroutine()],
      legalActions: [
        continueAction({
          encounterWillEndRun: false,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());

    expect(
      quote.iceQuotes[0]?.cheapestAccessPreservingSequence,
    ).toBeUndefined();
    expect(quote).toMatchObject({
      accessStatus: "conditional_access",
      guaranteedKnownCost: 5,
      canReachAccess: false,
      cannotReachReason: "known_ice_unbreakable",
    });
  });

  it("uses visible public ICE trace caps and encounter-only trace credits", () => {
    const cappedTrace = quoteRunnerRunPath(
      runnerEncounterInput({
        iceDefinitionId: syntheticCardDefinitionId(
          "onr_proteus_024_homing-missile",
        ),
        iceTitle: "Homing Missile",
        iceStrength: 5,
        credits: 15,
        opponentCredits: 10,
        rig: [],
        subroutines: [
          {
            ...fragmentationStormTraceSubroutine(),
            id: "homing-missile-trace",
            amount: 5,
            traceLimit: 5,
          },
        ],
        legalActions: [
          continueAction({
            encounterWillEndRun: false,
            unbrokenSubroutineCount: 1,
          }),
        ],
      }),
      {
        ...runPlan(),
        budget: { ...runPlan().budget, availableCredits: 15 },
      },
    );
    const temporaryPoolTrace = quoteRunnerRunPath(
      runnerEncounterInput({
        iceDefinitionId: syntheticCardDefinitionId("onr_v1_290_pocket-v-r"),
        iceTitle: "Pocket V.R.",
        iceStrength: 4,
        credits: 8,
        opponentCredits: 0,
        encounterTemporaryTraceCredits: 4,
        rig: [],
        subroutines: [
          {
            ...fragmentationStormTraceSubroutine(),
            id: "pocket-vr-trace",
          },
        ],
        legalActions: [
          continueAction({
            encounterWillEndRun: false,
            unbrokenSubroutineCount: 1,
          }),
        ],
      }),
      runPlan(),
    );

    expect(
      cappedTrace.iceQuotes[0]?.cheapestAccessPreservingSequence,
    ).toMatchObject({ totalCost: 15, usesTrace: true });
    expect(
      temporaryPoolTrace.iceQuotes[0]?.cheapestAccessPreservingSequence,
    ).toMatchObject({ totalCost: 8, usesTrace: true });
  });

  it("keeps special visible payment choices distinct from unavoidable threats", () => {
    const puzzle = quoteRunnerRunPath(
      runnerEncounterInput({
        iceDefinitionId: syntheticCardDefinitionId("onr_proteus_030_puzzle"),
        iceTitle: "Puzzle",
        iceStrength: 3,
        rig: [],
        subroutines: [
          {
            id: "puzzle-hard-end-run",
            type: "end_the_run_and_trash_source_at_end_of_turn",
          },
        ],
        legalActions: [
          continueAction({
            encounterWillEndRun: true,
            unbrokenSubroutineCount: 1,
          }),
        ],
      }),
      runPlan(),
    );
    const washedUp = quoteRunnerRunPath(
      runnerEncounterInput({
        iceDefinitionId: syntheticCardDefinitionId(
          "onr_proteus_039_washed-up-solo-construct",
        ),
        iceTitle: "Washed-Up Solo Construct",
        iceStrength: 2,
        credits: 1,
        subroutines: [
          {
            id: "washed-up-pay-or-trash",
            type: "trash_installed_program_unless_runner_pays",
            amount: 1,
          },
        ],
        legalActions: [
          continueAction({
            encounterWillEndRun: false,
            unbrokenSubroutineCount: 1,
          }),
        ],
      }),
      runPlan(),
    );

    expect(puzzle).toMatchObject({
      canReachAccess: false,
      cannotReachReason: "known_ice_unbreakable",
    });
    expect(
      washedUp.iceQuotes[0]?.cheapestAccessPreservingSequence?.steps.map(
        (step) => step.actionType,
      ),
    ).toEqual(["continue_run"]);
    expect(washedUp.canReachAccess).toBe(true);
  });

  it("prefers a cheaper legal break over the guaranteed Trace bid", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 458,
      iceTitle: "Fragmentation Storm",
      iceStrength: 4,
      credits: 6,
      opponentCredits: 1,
      subroutines: [fragmentationStormTraceSubroutine()],
      legalActions: [
        breakAction({ costs: [{ credits: 1 }] }),
        continueAction({
          encounterWillEndRun: false,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());
    const sequence = quote.iceQuotes[0]?.cheapestAccessPreservingSequence;

    expect(sequence?.steps.map((step) => step.actionType)).toEqual([
      "break_subroutine",
    ]);
    expect(sequence).toMatchObject({
      totalCost: 1,
      usesBreak: true,
    });
    expect(sequence?.usesTrace).toBeUndefined();
  });

  it("quotes direct break as the current access-preserving sequence", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 473,
      iceTitle: "Quandary",
      iceStrength: 2,
      breakerStrength: 2,
      legalActions: [
        breakAction({ costs: [] }),
        continueAction({
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());
    const sequence = quote.iceQuotes[0]?.cheapestAccessPreservingSequence;

    expect(sequence?.steps.map((step) => step.actionType)).toEqual([
      "break_subroutine",
    ]);
    expect(sequence?.usesPump).toBe(false);
    expect(sequence?.usesBreak).toBe(true);
    expect(sequence?.totalCost).toBe(0);
  });

  it("quotes a direct break for visible non-ETR survival damage", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 473,
      iceTitle: "Quandary",
      iceStrength: 2,
      breakerStrength: 2,
      subroutines: [
        {
          id: "damage-subroutine",
          type: "do_damage",
          unbrokenRunEffect: { causesDamageOrProgramTrash: true },
        },
      ],
      legalActions: [
        breakAction({ costs: [], subroutineIndex: 0 }),
        continueAction({
          encounterWillEndRun: false,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());
    const sequence = quote.iceQuotes[0]?.cheapestAccessPreservingSequence;

    expect(sequence?.steps.map((step) => step.actionType)).toEqual([
      "break_subroutine",
    ]);
    expect(quote.iceQuotes[0]?.subroutineQuotes).toMatchObject([
      { index: 0, threatClass: "must_break_for_survival" },
    ]);
    expect(quote.canReachAccess).toBe(true);
  });

  it("allows a program-trash threat when the only program self-trashes at run end", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 488,
      iceTitle: "Viral 15",
      iceStrength: 3,
      breaker: rentICon(3),
      subroutines: [viralProgramTrashSubroutine()],
      legalActions: [
        breakAction({
          breakerId: "rent-i-con-1",
          costs: [{ credits: 1 }],
        }),
        continueAction({
          encounterWillEndRun: false,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());
    const currentIceQuote = quote.iceQuotes[0];

    expect(
      currentIceQuote?.cheapestAccessPreservingSequence?.steps.map(
        (step) => step.actionType,
      ),
    ).toEqual(["continue_run"]);
    expect(currentIceQuote?.subroutineQuotes[0]?.threatClass).toBe(
      "irrelevant_to_current_plan",
    );
    expect(currentIceQuote?.cheapestAccessPreservingSequence?.steps.map((step) => step.actionId)).toEqual([
      input.legalActions.find((action) => action.type === "continue_run")!.actionId,
    ]);
  });

  it("protects a run-end self-trash breaker when later known ICE needs it", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 488,
      iceTitle: "Viral 15",
      iceStrength: 3,
      breaker: rentICon(3),
      futureIce: [
        visibleIce({
          instanceId: "future-quandary",
          iceDefinitionId: 473,
          iceTitle: "Future Quandary",
          iceStrength: 2,
        }),
      ],
      subroutines: [viralProgramTrashSubroutine()],
      legalActions: [
        breakAction({
          breakerId: "rent-i-con-1",
          costs: [{ credits: 1 }],
        }),
        continueAction({
          encounterWillEndRun: false,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());
    const currentIceQuote = quote.iceQuotes[0];

    expect(
      currentIceQuote?.cheapestAccessPreservingSequence?.steps.map(
        (step) => step.actionType,
      ),
    ).toEqual(["break_subroutine"]);
    expect(currentIceQuote?.subroutineQuotes[0]?.threatClass).toBe(
      "must_break_for_survival",
    );
  });

  it("prefers same-cost multi-break when it clears damage and ETR together", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 481,
      iceTitle: "Shotgun Wire",
      iceStrength: 5,
      breakerStrength: 7,
      subroutines: [
        {
          id: "shotgun-wire-net-damage",
          type: "do_damage",
          unbrokenRunEffect: { causesDamageOrProgramTrash: true },
        },
        {
          id: "shotgun-wire-etr",
          type: "end_the_run",
        },
      ],
      legalActions: [
        breakAction({
          actionId: "pile-driver-break-damage",
          costs: [{ credits: 3 }],
          subroutineIndexes: [0],
        }),
        breakAction({
          actionId: "pile-driver-break-both",
          costs: [{ credits: 3 }],
          subroutineIndexes: [0, 1],
        }),
        breakAction({
          actionId: "pile-driver-break-etr",
          costs: [{ credits: 3 }],
          subroutineIndexes: [1],
        }),
        continueAction({
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 2,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());
    const sequence = quote.iceQuotes[0]?.cheapestAccessPreservingSequence;

    expect(sequence?.steps.map((step) => step.actionId)).toEqual([
      input.legalActions.find((action) => action.type === "break_subroutine" && action.subroutineIndexes?.length === 2 && action.subroutineIndexes.includes(0) && action.subroutineIndexes.includes(1))!.actionId,
    ]);
    expect(sequence?.totalCost).toBe(3);
    expect(quote.iceQuotes[0]?.subroutineQuotes).toMatchObject([
      { index: 0, threatClass: "must_break_for_survival" },
      { index: 1, threatClass: "must_break_for_access" },
    ]);
  });

  it("does not use a break action that itself ends the run to reach access", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 473,
      iceTitle: "Quandary",
      iceStrength: 2,
      breakerStrength: 2,
      subroutines: [{ id: "q-etr", type: "end_the_run" }],
      legalActions: [
        {
          ...breakAction({ actionId: "break-and-end", costs: [] }),
          payload: {
            iceId: "ice-1",
            subroutineIndex: 0,
            breakerEndsRunAfterBreak: true,
          },
        },
        breakAction({
          actionId: "paid-break",
          costs: [{ credits: 2 }],
          subroutineIndex: 0,
        }),
        continueAction({
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());
    const sequence = quote.iceQuotes[0]?.cheapestAccessPreservingSequence;
    expect(sequence?.steps.map(({ actionId }) => actionId)).toEqual([
      input.legalActions.find((action) => action.type === "break_subroutine" && action.payload?.breakerEndsRunAfterBreak !== true)!.actionId,
    ]);
  });

  it("targets the required ETR subroutine instead of a cheaper harmless break", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 473,
      iceTitle: "Quandary",
      iceStrength: 2,
      breakerStrength: 2,
      subroutines: [
        { id: "harmless-subroutine", type: "corp_gain_credit" },
        { id: "etr-subroutine", type: "end_the_run" },
      ],
      legalActions: [
        breakAction({
          actionId: "break-harmless",
          costs: [],
          subroutineIndex: 0,
        }),
        breakAction({
          actionId: "break-etr",
          costs: [{ credits: 3 }],
          subroutineIndex: 1,
        }),
        continueAction({
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 2,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());
    const sequence = quote.iceQuotes[0]?.cheapestAccessPreservingSequence;

    expect(sequence?.steps.map((step) => step.actionId)).toEqual([
      input.legalActions.find((action) => action.type === "break_subroutine" && action.payload?.subroutineIndex === 1)!.actionId,
    ]);
    expect(sequence?.totalCost).toBe(3);
    expect(quote.iceQuotes[0]?.subroutineQuotes).toMatchObject([
      { index: 0, threatClass: "may_allow" },
      { index: 1, threatClass: "must_break_for_access" },
    ]);
  });

  it("quotes Codecracker pumping before a future break against Quandary generically", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 473,
      iceTitle: "Quandary",
      iceStrength: 2,
      legalActions: [
        pumpAction({ costs: [{ credits: 1 }] }),
        continueAction({
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());
    const sequence = quote.iceQuotes[0]?.cheapestAccessPreservingSequence;

    expect(sequence?.steps.map((step) => step.actionType)).toEqual([
      "pump_breaker",
      "pump_breaker",
    ]);
    expect(sequence?.usesPump).toBe(true);
    expect(sequence?.usesBreak).toBe(true);
    expect(sequence?.totalCost).toBe(2);
    expect(sequence?.riskTags).toContain("break_action_expected_after_pump");
    expect(quote.canReachAccess).toBe(true);
  });

  it("quotes Codecracker pumping before a future break against Keeper generically", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 464,
      iceTitle: "Keeper",
      iceStrength: 4,
      legalActions: [
        pumpAction({ costs: [{ credits: 1 }] }),
        continueAction({
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());
    const sequence = quote.iceQuotes[0]?.cheapestAccessPreservingSequence;

    expect(sequence?.steps.map((step) => step.actionType)).toEqual([
      "pump_breaker",
      "pump_breaker",
      "pump_breaker",
      "pump_breaker",
    ]);
    expect(sequence?.totalCost).toBe(4);
    expect(quote.expectedRemainingCredits).toBe(3);
  });

  it("uses visible non-noisy recurring credits as non-cash pump budget against Keeper", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 464,
      iceTitle: "Keeper",
      iceStrength: 4,
      credits: 2,
      extraRig: [quietPrograms()],
      legalActions: [
        pumpAction({ costs: [{ credits: 1 }] }),
        continueAction({
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());
    const sequence = quote.iceQuotes[0]?.cheapestAccessPreservingSequence;

    expect(sequence?.steps.map((step) => step.actionType)).toEqual([
      "pump_breaker",
      "pump_breaker",
      "pump_breaker",
      "pump_breaker",
    ]);
    expect(sequence?.totalCost).toBe(4);
    expect(sequence?.cashCost).toBe(2);
    expect(sequence?.restrictedCreditCost).toBe(2);
    expect(quote.expectedRemainingCredits).toBe(0);
    expect(quote.canReachAccess).toBe(true);
  });

  it("uses bad-publicity run credits before cash in the remaining path quote", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 464,
      iceTitle: "Keeper",
      iceStrength: 4,
      credits: 0,
      legalActions: [
        pumpAction({ costs: [{ credits: 1 }] }),
        continueAction({
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });
    input.playerView.run!.badPublicityCredits = 4;

    const quote = quoteRunnerRunPath(input, runPlan());
    const sequence = quote.iceQuotes[0]?.cheapestAccessPreservingSequence;

    expect(sequence?.totalCost).toBe(4);
    expect(sequence?.cashCost).toBe(0);
    expect(sequence?.restrictedCreditCost).toBe(4);
    expect(quote.expectedRemainingCredits).toBe(0);
    expect(quote.canReachAccess).toBe(true);
  });

  it("does not re-quote passed outer ICE while breaking the inner ICE", () => {
    const passedKeeper = visibleIce({
      instanceId: "passed-keeper",
      iceDefinitionId: 464,
      iceTitle: "Keeper",
      iceStrength: 4,
    });
    const input = runnerEncounterInput({
      iceDefinitionId: 473,
      iceTitle: "Quandary",
      iceStrength: 2,
      credits: 2,
      passedOuterIce: [passedKeeper],
      legalActions: [
        pumpAction({ costs: [{ credits: 1 }] }),
        continueAction({
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());
    const sequence = quote.iceQuotes[0]?.cheapestAccessPreservingSequence;

    expect(
      quote.iceQuotes.map((iceQuote) => iceQuote.iceRef.instanceId),
    ).toEqual(["ice-1"]);
    expect(sequence?.steps.map((step) => step.actionType)).toEqual([
      "pump_breaker",
      "pump_breaker",
    ]);
    expect(quote.totalKnownCost).toBe(2);
    expect(quote.expectedRemainingCredits).toBe(0);
    expect(quote.canReachAccess).toBe(true);
    expect(quote.cannotReachReason).toBeUndefined();
  });

  it("does not spend past a probe run's credit-loss budget after ICE is revealed", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 473,
      iceTitle: "Quandary",
      iceStrength: 2,
      credits: 2,
      legalActions: [
        pumpAction({ costs: [{ credits: 1 }] }),
        continueAction({
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });
    const basePlan = runPlan();
    const probePlan: RunnerRunPlan = {
      ...basePlan,
      objective: {
        kind: "probe_unknown_ice",
        riskBudget: {
          maxCreditLoss: 0,
          maxDamage: 0,
          allowEndTheRun: true,
          evidence: ["run_objective:probe_unknown_ice"],
        },
      },
      budget: { ...basePlan.budget, availableCredits: 2 },
    };

    const quote = quoteRunnerRunPath(input, probePlan);

    expect(
      quote.iceQuotes[0]?.cheapestAccessPreservingSequence,
    ).toBeUndefined();
    expect(quote.canReachAccess).toBe(false);
  });

  it("requires breaking hard future-path modifiers before visible future ICE", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 473,
      iceTitle: "Quandary",
      iceStrength: 2,
      breakerStrength: 2,
      futureIce: [
        visibleIce({
          instanceId: "future-ice-1",
          iceDefinitionId: 473,
          iceTitle: "Future Quandary",
          iceStrength: 2,
        }),
      ],
      subroutines: [
        {
          id: "future-breaking-lock",
          type: "corp_gain_credit",
          unbrokenRunEffect: { preventsFutureBreaking: true },
        },
      ],
      legalActions: [
        breakAction({ costs: [], subroutineIndex: 0 }),
        continueAction({
          encounterWillEndRun: false,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());
    const currentIceQuote = quote.iceQuotes[0];
    const sequence = currentIceQuote?.cheapestAccessPreservingSequence;

    expect(currentIceQuote?.subroutineQuotes[0]?.threatClass).toBe(
      "must_break_for_access",
    );
    expect(sequence?.steps.map((step) => step.actionType)).toEqual([
      "break_subroutine",
    ]);
    expect(sequence?.steps.map((step) => step.actionId)).toEqual([
      input.legalActions.find((action) => action.type === "break_subroutine")!.actionId,
    ]);
    expect(quote.canReachAccess).toBe(true);
  });

  it("does not re-quote passed ICE after the active run reaches the server", () => {
    const input = runnerServerMovementInput({
      iceDefinitionId: 464,
      iceTitle: "Keeper",
      iceStrength: 4,
      credits: 0,
    });

    const quote = quoteRunnerRunPath(input, runPlan());

    expect(quote.iceQuotes).toEqual([]);
    expect(quote.totalKnownCost).toBe(0);
    expect(quote.expectedRemainingCredits).toBe(0);
    expect(quote.reserveViolation).toBe(false);
    expect(quote.canReachAccess).toBe(true);
    expect(quote.cannotReachReason).toBeUndefined();
  });

  it("does not quote a pump-break sequence when the breaker cannot cover the ICE", () => {
    const input = runnerEncounterInput({
      iceDefinitionId: 465,
      iceTitle: "Laser Wire",
      iceStrength: 2,
      legalActions: [
        pumpAction({ costs: [{ credits: 1 }] }),
        continueAction({
          encounterWillEndRun: true,
          unbrokenSubroutineCount: 1,
        }),
      ],
    });

    const quote = quoteRunnerRunPath(input, runPlan());

    expect(
      quote.iceQuotes[0]?.cheapestAccessPreservingSequence,
    ).toBeUndefined();
    expect(quote.canReachAccess).toBe(false);
    expect(quote.cannotReachReason).toBe("known_ice_unbreakable");
  });
});

function runnerEncounterInput(params: {
  iceDefinitionId: number;
  iceTitle: string;
  iceStrength: number;
  credits?: number;
  opponentCredits?: number;
  encounterTemporaryTraceCredits?: number;
  rig?: VisibleCard[];
  breaker?: VisibleCard;
  extraRig?: VisibleCard[];
  breakerStrength?: number;
  futureIce?: VisibleCard[];
  passedOuterIce?: VisibleCard[];
  subroutines?: NonNullable<VisibleCard["effectiveRunQuote"]>["subroutines"];
  legalActions: LegalAction[];
}): AiDecisionInput {
  const ice = visibleIce(params);
  const futureIce = params.futureIce ?? [];
  const passedOuterIce = params.passedOuterIce ?? [];
  return {
    side: "runner",
    playerView: {
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
      stateVersion: 86,
      traceRulesProfile: "modern_open",
      side: "runner",
      activeSide: "runner",
      timingPoint: "run.encounter",
      phase: "runner_action",
      turn: 1,
      click: 1,
      winner: null,
      agendaPointsToWin: 7,
      own: {
        identity: { instanceId: "runner-id", known: true },
        gripOrHq: [],
        heapOrArchives: [],
        scoreArea: [],
        rig: params.rig ?? [
          params.breaker ?? {
            instanceId: "codecracker-1",
            known: true,
            title: "Codecracker",
            definitionId: 226,
            type: "program",
            subtypes: ["icebreaker"],
            strength: params.breakerStrength ?? 0,
          },
          ...(params.extraRig ?? []),
        ],
        clicks: 3,
        credits: params.credits ?? 7,
        tags: 0,
        badPublicity: 0,
      },
      opponent: {
        identity: { instanceId: "corp-id", known: true },
        gripOrHqCount: 5,
        heapOrArchives: [],
        scoreArea: [],
        rig: [],
        clicks: 3,
        credits: params.opponentCredits ?? 5,
        tags: 0,
        badPublicity: 0,
      },
      servers: [
        {
          id: "rd",
          label: "R&D",
          ice: [...futureIce, ice, ...passedOuterIce],
          root: [],
        },
      ],
      run: {
        attackedServerId: "rd",
        phase: "encounter_ice",
        position: { kind: "ice", serverId: "rd", iceIndex: futureIce.length },
        encounteredIce: ice,
        successful: false,
      },
      publicEvents: [],
    },
    eventTail: [],
    legalActions: params.legalActions.map((action) => {
      if (action.type !== "continue_run") return action;
      const ids = ice.effectiveRunQuote!.subroutines.map(
        (subroutine) => subroutine.id,
      );
      // These fixtures start with the whole quoted encounter still open.
      expect(action.payload?.unbrokenSubroutineCount).toBe(ids.length);
      return {
        ...action,
        payload: { ...action.payload },
        encounterSubroutineIds: ids,
      };
    }),
    difficulty: "normal",
    seed: "runner-run-plan-path-quote-test",
    decisionId: "runner-run-plan-path-quote-test:86:runner",
    actionNumber: 1,
    profileId: "runner-run-plan-profile",
  } as unknown as AiDecisionInput;
}

function runnerServerMovementInput(params: {
  iceDefinitionId: number;
  iceTitle: string;
  iceStrength: number;
  credits: number;
}): AiDecisionInput {
  const ice = visibleIce(params);
  return {
    side: "runner",
    playerView: {
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
      stateVersion: 167,
      side: "runner",
      activeSide: "runner",
      timingPoint: "run.jack_out_window",
      phase: "runner_action",
      turn: 1,
      click: 3,
      winner: null,
      agendaPointsToWin: 7,
      own: {
        identity: { instanceId: "runner-id", known: true },
        gripOrHq: [],
        heapOrArchives: [],
        scoreArea: [],
        rig: [
          {
            instanceId: "codecracker-1",
            known: true,
            title: "Codecracker",
            definitionId: 226,
            type: "program",
            subtypes: ["icebreaker"],
            strength: params.iceStrength,
          },
        ],
        clicks: 1,
        credits: params.credits,
        tags: 0,
        badPublicity: 0,
      },
      opponent: {
        identity: { instanceId: "corp-id", known: true },
        gripOrHqCount: 5,
        heapOrArchives: [],
        scoreArea: [],
        rig: [],
        clicks: 3,
        credits: 5,
        tags: 0,
        badPublicity: 0,
      },
      servers: [
        {
          id: "rd",
          label: "R&D",
          ice: [ice],
          root: [],
        },
      ],
      run: {
        attackedServerId: "rd",
        phase: "movement",
        position: { kind: "server", serverId: "rd" },
        encounteredIce: ice,
        successful: false,
      },
      publicEvents: [],
    },
    eventTail: [],
    legalActions: [],
    difficulty: "normal",
    seed: "runner-run-plan-path-quote-server-movement-test",
    decisionId: "runner-run-plan-path-quote-server-movement-test:167:runner",
    actionNumber: 3,
    profileId: "runner-run-plan-profile",
  } as unknown as AiDecisionInput;
}

function visibleIce(params: {
  instanceId?: string;
  iceDefinitionId: number;
  iceTitle: string;
  iceStrength: number;
  encounterTemporaryTraceCredits?: number;
  subroutines?: NonNullable<VisibleCard["effectiveRunQuote"]>["subroutines"];
}): VisibleCard {
  const ice: VisibleCard = {
    instanceId: params.instanceId ?? "ice-1",
    known: true,
    title: params.iceTitle,
    definitionId: params.iceDefinitionId,
    type: "ice",
    subtypes: params.iceDefinitionId === 465 ? ["wall"] : ["code_gate"],
    rezzed: true,
    strength: params.iceStrength,
  };
  return withEffectiveRunQuote(ice, {
    effectiveStrength: params.iceStrength,
    ...(params.encounterTemporaryTraceCredits !== undefined
      ? {
          encounterTemporaryTraceCredits: params.encounterTemporaryTraceCredits,
        }
      : {}),
    subroutines: params.subroutines ?? [
      {
        id: `${params.iceDefinitionId}:etr`,
        type: "end_the_run",
        sourceDefinitionId: params.iceDefinitionId,
        sourceTitle: params.iceTitle,
      },
    ],
  });
}

function quietPrograms(): VisibleCard {
  return {
    instanceId: "quiet-1",
    known: true,
    title: "Vewy Vewy Quiet",
    definitionId: 283,
    type: "program",
    subtypes: ["stealth"],
    counterDisplays: [
      {
        id: "quiet-1-recurring",
        counterType: "recurring_credit",
        amount: 2,
        displayKind: "recurring_credit",
        label: "Recurring credits",
        ariaLabel: "2 recurring credits",
        creditPool: {
          kind: "recurring_credit",
          uses: ["using_icebreaker_during_run_non_noisy"],
        },
      },
    ],
  } as VisibleCard;
}

function rentICon(strength: number): VisibleCard {
  return {
    instanceId: "rent-i-con-1",
    known: true,
    title: "Rent-I-Con",
    definitionId: 35,
    type: "program",
    subtypes: ["icebreaker"],
    strength,
  };
}

function viralProgramTrashSubroutine(): NonNullable<
  VisibleCard["effectiveRunQuote"]
>["subroutines"][number] {
  return {
    id: "viral-15-program-trash",
    type: "set_run_pass_rezzed_ice_program_trash",
    unbrokenRunEffect: { causesDamageOrProgramTrash: true },
  };
}

function fragmentationStormTraceSubroutine(): NonNullable<
  VisibleCard["effectiveRunQuote"]
>["subroutines"][number] {
  return {
    id: "fragmentation-storm-trace",
    type: "initiate_trace",
    amount: 4,
    traceLimit: 4,
    traceSuccessEffect: {
      type: "end_run_trash_program_and_run_lock",
      amount: 2,
    },
    breakTags: ["trace"],
    unbrokenRunEffect: { createsRunLockOrActionTax: 2 },
  };
}

function runPlan(): RunnerRunPlan {
  return {
    id: "runplan-quote-test",
    side: "runner",
    lifecycle: "active",
    origin: "basic_start_run",
    objective: { kind: "access_rnd_top", expectedValue: 100 },
    targetServer: { id: "rd" },
    accessIntent: {
      server: "rd",
      expectedAccessCount: 1,
      stealAgendaPolicy: "steal_if_affordable",
      trashPolicy: "trash_if_value_positive",
      reserveForStealOrTrash: 0,
    },
    runStartActionId: "run-rd",
    sourceTacticalGoalIds: ["runner.opportunistic_central_run:rd"],
    sourceStrategyEvidence: ["deck_strategy:rd_pressure"],
    budget: {
      availableCredits: 7,
      runOnlyCredits: 0,
      recurringBreakerCredits: 0,
      recurringKillerCredits: 0,
      recurringLinkCredits: 0,
      stealthCredits: 0,
      nonNoisyBreakerCredits: 0,
      reservedCreditsAfterRun: 0,
      reservedCreditsForSteal: 0,
      reservedCreditsForTrash: 0,
      damageSafetyReserve: {
        minimumGripAfterRun: 0,
        preventionCreditsReserved: 0,
        evidence: [],
      },
      tagSafetyReserve: {
        minimumCreditsAfterTags: 0,
        expectedTagCount: 0,
        evidence: [],
      },
    },
    reserve: {
      minimumCreditsAfterRun: 0,
      minimumGripAfterRun: 0,
      preserveStealOrTrashCredits: 0,
      evidence: [],
    },
    pathQuote: {
      server: "rd",
      quoteStatus: "unknown",
      iceQuotes: [],
      totalKnownCost: 0,
      expectedUnknownCost: 0,
      expectedRemainingCredits: 7,
      reserveViolation: false,
      canReachAccess: true,
      requiredSequences: [],
    },
    currentEncounter: {
      server: "rd",
      phase: "encounter_ice",
      iceIndex: 0,
    },
    revalidation: {
      status: "valid",
      reasons: [],
      checkedAtStateVersion: 86,
    },
    abortPolicy: {
      allowJackOutWhenLegal: true,
      abortBelowCredits: 0,
      abortReasons: [],
    },
    visibilityEvidence: [{ kind: "player_view", ref: "run" }],
    debug: { summary: "test run plan", items: [] },
    createdAtStateVersion: 85,
    updatedAtStateVersion: 86,
  };
}

function pumpAction(params: { costs: LegalAction["costs"] }): LegalAction {
  return action("pump_breaker", {
    actionId: "pump-codecracker",
    source: "codecracker-1",
    costs: params.costs,
    payload: {
      breakerId: "codecracker-1",
      iceId: "ice-1",
      pumpStrengthAmount: 1,
    },
  });
}

function breakAction(params: {
  actionId?: string;
  breakerId?: string;
  costs: LegalAction["costs"];
  subroutineIndex?: number;
  subroutineIndexes?: readonly number[];
}): LegalAction {
  const breakerId = params.breakerId ?? "codecracker-1";
  return action("break_subroutine", {
    actionId: params.actionId ?? "break-codecracker",
    source: breakerId,
    costs: params.costs,
    ...(params.subroutineIndexes
      ? { subroutineIndexes: params.subroutineIndexes }
      : {}),
    payload: {
      breakerId,
      iceId: "ice-1",
      ...(!params.subroutineIndexes
        ? { subroutineIndex: params.subroutineIndex ?? 0 }
        : {}),
    },
  });
}

function continueAction(params: {
  encounterWillEndRun: boolean;
  unbrokenSubroutineCount: number;
}): LegalAction {
  return action("continue_run", {
    actionId: "continue-run",
    source: "game_rule",
    costs: [],
    payload: {
      encounterContinue: true,
      encounterWillEndRun: params.encounterWillEndRun,
      unbrokenSubroutineCount: params.unbrokenSubroutineCount,
    },
  });
}

function action(
  type: LegalAction["type"],
  params: {
    actionId: string;
    source: LegalAction["source"];
    costs: LegalAction["costs"];
    subroutineIndexes?: LegalAction["subroutineIndexes"];
    payload: NonNullable<LegalAction["payload"]>;
  },
): LegalAction {
  return {
    actionId: params.actionId,
    side: "runner",
    type,
    label: params.actionId,
    source: params.source,
    timingPoint: "run.encounter",
    costs: params.costs,
    ...(params.subroutineIndexes
      ? { subroutineIndexes: params.subroutineIndexes }
      : {}),
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 86,
    payload: params.payload,
  } as unknown as LegalAction;
}
