import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import traceCheckpoint from "../../../../data/scenarios/ai-decision-checkpoints/cp-03575-01-trace-bid-economy.json";
import { createGame, getLegalActions, getPlayerView } from "@netgrid/engine";
import type {
  AiDecisionInput,
  CardDefinitionId,
  GameState,
  PublicGameEvent,
  Side,
  TraceRulesProfile,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import { reconstructBeliefState } from "../belief-state";
import {
  assessTraceBidCandidates,
  visibleTraceSuccessEffect,
} from "./trace-bid-assessment";
import { latestTraceContext } from "./trace-context";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

describe("Blind Trace bid assessment", () => {
  it("binds a lethal Runner safety floor to quoted Link strength rather than the credit payment", () => {
    const input = decisionInput({
      profile: "classic_blind",
      side: "runner",
      sourceDefinitionId: 460,
      printedTrace: 5,
      bidMax: 6,
      ownCredits: 8,
      opponentCredits: 3,
      visibleOpponentBidCapacity: 3,
      runnerGripCount: 1,
    });
    const choice = requiredChoice(input);
    choice.options = choice.options
      .filter((o) => Number(o.value) % 2 === 0)
      .map((o) => ({ ...o, metadata: { amount: Number(o.value) / 2 } }));
    const result = assess(input);
    expect(result.assessment.stakes).toBe("terminal");
    expect(result.candidates.map((c) => c.bid)).toEqual([6]);
    delete choice.options[1]!.metadata;
    expect(() => assess(input)).toThrow(/missing_action_semantics/);
  });
  it.each([
    [0, "terminal"],
    [2, "high"],
    [3, "high"],
  ])(
    "classifies Homewrecker damage with %i grip as %s",
    (runnerGripCount, stakes) => {
      const input = decisionInput({
        profile: "classic_blind",
        side: "runner",
        sourceDefinitionId: 460,
        printedTrace: 5,
        bidMax: 5,
        runnerGripCount,
      });
      expect(assess(input).assessment.stakes).toBe(stakes);
      const choice = requiredChoice(input);
      const blocked = assess(input).selectedOptionId;
      choice.options.find((option) => option.id === blocked)!.selectable =
        false;
      expect(
        assess(input).candidates.map(({ optionId }) => optionId),
      ).not.toContain(blocked);
    },
  );

  it("uses only the indexed subroutine of the current trace source", () => {
    const input = decisionInput({
      profile: "classic_blind",
      side: "runner",
      sourceDefinitionId: 460,
      printedTrace: 5,
      bidMax: 5,
    });
    const trace = input.playerView.trace!;
    const tag = { type: "add_tag", amount: 1 } as const;
    const damage = { type: "net_damage", amount: 2 } as const;
    const ice = {
      instanceId: "unrelated_ice",
      definitionId: trace.sourceDefinitionId,
      effectiveRunQuote: {
        subroutines: [
          {
            type: "initiate_trace",
            traceSuccessEffect: tag,
          },
        ] as Array<{
          type: "initiate_trace";
          traceSuccessEffect: typeof tag | typeof damage;
        }>,
      },
    };
    input.playerView.run = {
      encounteredIce: ice,
    } as unknown as NonNullable<AiDecisionInput["playerView"]["run"]>;
    const context = latestTraceContext(input);
    expect(visibleTraceSuccessEffect(input, context)?.type).toBe(
      "end_run_trash_hardware_and_unpreventable_meat_damage",
    );
    ice.effectiveRunQuote.subroutines.push({
      type: "initiate_trace",
      traceSuccessEffect: damage,
    });
    trace.sourceCardInstanceId = "unrelated_ice";
    trace.sourceSubroutineIndex = 0;
    expect(visibleTraceSuccessEffect(input, context)).toEqual(tag);
    trace.sourceSubroutineIndex = 1;
    expect(visibleTraceSuccessEffect(input, context)).toEqual(damage);
  });

  it("projects the native trace subroutine only for its visible encounter source", () => {
    const state = structuredClone(
      traceCheckpoint.engine.testOnlyGameState,
    ) as unknown as GameState;
    const version = state.stateVersion;
    expect(getPlayerView(state, "runner").trace?.sourceSubroutineIndex).toBe(0);
    state.trace!.sourceCardInstanceId = state.corp.identity;
    expect(
      getPlayerView(state, "runner").trace?.sourceSubroutineIndex,
    ).toBeUndefined();
    expect(state.stateVersion).toBe(version);
  });

  it("does not certify a no-support ceiling for after-reveal Link responses", () => {
    const input = decisionInput({
      profile: "classic_blind",
      side: "corp",
      sourceDefinitionId: 461,
      printedTrace: 5,
      bidMax: 5,
      ownCredits: 10,
    });
    expect(assess(input).candidates.every((c) => c.bid <= 1)).toBe(true);
    input.playerView.opponent.rig = [
      {
        instanceId: "public-signpost",
        definitionId: 275,
        known: true,
      },
    ];
    expect(assess(input).candidates.some((c) => c.bid > 1)).toBe(true);
  });
  it.each(["classic_blind", "classic_blind_corp_ties"] as const)(
    "caps a fixed Hunter effect at the printed Base Link capacity under %s",
    (profile) => {
      const input = decisionInput({
        profile,
        side: "corp",
        sourceDefinitionId: 461,
        printedTrace: 12,
        bidMax: 12,
        ownCredits: 30,
        opponentCredits: 6,
      });
      input.playerView.opponent.rig = [
        {
          instanceId: "public-bakdoor",
          definitionId: 216,
          known: true,
        },
      ];
      const context = latestTraceContext(input);
      expect(context.runnerMaximumPreRevealStrength).toBe(6);
      const result = assess(input);
      expect(
        result.candidates.every(
          (c) => c.bid <= (profile === "classic_blind" ? 7 : 6),
        ),
      ).toBe(true);
    },
  );
  it.each([
    ["classic_blind", 4, 1],
    ["classic_blind", 0, 0],
    ["classic_blind_corp_ties", 4, 0],
  ] as const)(
    "keeps only the best fixed Hunter bid without opposition (%s, cap %i)",
    (profile, bidMax, expected) => {
      const input = decisionInput({
        profile,
        side: "corp",
        sourceDefinitionId: 461,
        printedTrace: 5,
        bidMax,
        ownCredits: bidMax,
        opponentCredits: 0,
      });
      expect(latestTraceContext(input).runnerMaximumPreRevealStrength).toBe(0);
      expect(assess(input).candidates.map((c) => c.bid)).toEqual([expected]);
    },
  );
  it("preserves saving when a guaranteed tag would exhaust the reserve", () => {
    const input = decisionInput({
      profile: "classic_blind",
      side: "corp",
      sourceDefinitionId: 461,
      printedTrace: 5,
      bidMax: 4,
      ownCredits: 4,
      runnerLink: 3,
      opponentCredits: 0,
    });
    expect(latestTraceContext(input).runnerLink).toBe(3);
    expect(assess(input).assessment.rationalTarget).toBe(0);
  });
  it("keeps low-stakes variance inside legal rational candidates and skips Modern", () => {
    const blind = decisionInput({
      profile: "classic_blind",
      side: "corp",
      sourceDefinitionId: syntheticCardDefinitionId("unknown_low_stakes_trace"),
      printedTrace: 3,
      bidMax: 3,
    });
    const assessment = assess(blind);

    expect(assessment.assessment).toMatchObject({
      stakes: "low",
      behavioralBias: "polarized",
      printedTrace: 3,
      effectiveTraceLimit: 3,
    });
    expect(assessment.candidates.length).toBeGreaterThan(1);
    expect(
      assessment.candidates.every(
        (candidate) =>
          candidate.bid >= 0 &&
          candidate.bid <= 3 &&
          Number.isInteger(candidate.weight) &&
          candidate.weight > 0,
      ),
    ).toBe(true);

    const modern = decisionInput({
      profile: "modern_open",
      side: "corp",
      sourceDefinitionId: syntheticCardDefinitionId("unknown_low_stakes_trace"),
      printedTrace: 3,
      bidMax: 8,
    });
    expect(
      assessTraceBidCandidates(
        modern,
        requiredChoice(modern),
        latestTraceContext(modern),
      ),
    ).toBeUndefined();
  });

  it("tightens variance for a terminal Trace and preserves the credit reserve in ordinary cases", () => {
    const low = assess(
      decisionInput({
        profile: "classic_blind",
        side: "runner",
        sourceDefinitionId: syntheticCardDefinitionId("unknown_low_stakes_trace"),
        printedTrace: 5,
        bidMax: 5,
        ownCredits: 5,
      }),
    );
    const terminal = assess(
      decisionInput({
        profile: "classic_blind",
        side: "runner",
        sourceDefinitionId: 460 as CardDefinitionId,
        printedTrace: 5,
        bidMax: 5,
        ownCredits: 5,
        runnerGripCount: 1,
      }),
    );

    expect(terminal.assessment.stakes).toBe("terminal");
    expect(terminal.assessment.reserveTarget).toBe(0);
    expect(terminal.candidates.length).toBeLessThanOrEqual(
      low.candidates.length,
    );
    expect(low.assessment.reserveTarget).toBeGreaterThan(0);
    expect(low.assessment.rationalTarget).toBeLessThanOrEqual(3);
  });

  it("accounts for structured Tag, run-lock, Link, low-credit and specialized-credit situations", () => {
    const tagInput = decisionInput({
      profile: "classic_blind",
      side: "corp",
      sourceDefinitionId: 448 as CardDefinitionId,
      printedTrace: 5,
      bidMax: 5,
    });
    const tag = assess(tagInput);
    const punishInput = structuredClone(tagInput);
    punishInput.playerView.own.gripOrHq.push({
      instanceId: "visible_punish",
      definitionId: 514,
      title: "Scorched Earth",
      type: "operation",
      known: true,
      owner: "corp",
      controller: "corp",
    });
    const punish = assess(punishInput);
    const runLock = assess(
      decisionInput({
        profile: "classic_blind",
        side: "corp",
        sourceDefinitionId:
          83 as CardDefinitionId,
        printedTrace: 0,
        effectiveTraceLimit: 5,
        bidMax: 5,
      }),
    );
    const highLink = assess(
      decisionInput({
        profile: "classic_blind",
        side: "corp",
        sourceDefinitionId: 448 as CardDefinitionId,
        printedTrace: 5,
        bidMax: 5,
        runnerLink: 4,
      }),
    );
    const lowCredits = assess(
      decisionInput({
        profile: "classic_blind",
        side: "corp",
        sourceDefinitionId: 448 as CardDefinitionId,
        printedTrace: 5,
        bidMax: 1,
        ownCredits: 1,
      }),
    );
    const specializedCredits = assess(
      decisionInput({
        profile: "classic_blind",
        side: "corp",
        sourceDefinitionId: 448 as CardDefinitionId,
        printedTrace: 5,
        bidMax: 5,
        ownCredits: 2,
      }),
    );

    expect(tag.assessment.outcomeValue).toBeGreaterThan(3);
    expect(punish.assessment.outcomeValue).toBeGreaterThan(
      tag.assessment.outcomeValue,
    );
    expect(punish.assessment.stakes).toBe("high");
    expect(runLock.assessment).toMatchObject({
      stakes: "normal",
      behavioralBias: "aggressive",
      outcomeValue: 8,
    });
    expect(highLink.assessment.rationalTarget).toBeLessThanOrEqual(
      tag.assessment.rationalTarget,
    );
    expect(lowCredits.candidates.every((candidate) => candidate.bid <= 1)).toBe(
      true,
    );
    expect(
      specializedCredits.candidates.every((candidate) => candidate.bid <= 1),
    ).toBe(true);
  });

  it("uses the profile tie rule in both sides' utility instead of a resolver shortcut", () => {
    const corpRunnerTies = assess(
      decisionInput({
        profile: "classic_blind",
        side: "corp",
        sourceDefinitionId: 448 as CardDefinitionId,
        printedTrace: 5,
        bidMax: 5,
      }),
    );
    const corpCorpTies = assess(
      decisionInput({
        profile: "classic_blind_corp_ties",
        side: "corp",
        sourceDefinitionId: 448 as CardDefinitionId,
        printedTrace: 5,
        bidMax: 5,
      }),
    );
    const runnerRunnerTies = assess(
      decisionInput({
        profile: "classic_blind",
        side: "runner",
        sourceDefinitionId: 448 as CardDefinitionId,
        printedTrace: 5,
        bidMax: 5,
      }),
    );
    const runnerCorpTies = assess(
      decisionInput({
        profile: "classic_blind_corp_ties",
        side: "runner",
        sourceDefinitionId: 448 as CardDefinitionId,
        printedTrace: 5,
        bidMax: 5,
      }),
    );

    expect(corpCorpTies.candidates).not.toEqual(corpRunnerTies.candidates);
    expect(runnerCorpTies.candidates).not.toEqual(runnerRunnerTies.candidates);
    expect(corpCorpTies.assessment.rationalTarget).toBeLessThanOrEqual(
      corpRunnerTies.assessment.rationalTarget,
    );
    expect(runnerCorpTies.assessment.rationalTarget).toBeGreaterThanOrEqual(
      runnerRunnerTies.assessment.rationalTarget,
    );
  });

  it("cannot observe the opposing hidden bid before reveal", () => {
    const lowHiddenBid = decisionInput({
      profile: "classic_blind",
      side: "runner",
      sourceDefinitionId: 448 as CardDefinitionId,
      printedTrace: 5,
      bidMax: 5,
      hiddenCorpBid: 0,
    });
    const highHiddenBid = decisionInput({
      profile: "classic_blind",
      side: "runner",
      sourceDefinitionId: 448 as CardDefinitionId,
      printedTrace: 5,
      bidMax: 5,
      hiddenCorpBid: 5,
    });

    expect(lowHiddenBid.playerView.trace?.corpBid).toBeUndefined();
    expect(highHiddenBid.playerView.trace?.corpBid).toBeUndefined();
    expect(assess(highHiddenBid)).toEqual(assess(lowHiddenBid));
  });

  it("uses side-safe specialized opponent capacity for both Blind bidders", () => {
    const corpNormalOnly = decisionInput({
      profile: "classic_blind",
      side: "corp",
      sourceDefinitionId: 448 as CardDefinitionId,
      printedTrace: 6,
      bidMax: 6,
      opponentCredits: 3,
      visibleOpponentBidCapacity: 3,
    });
    const corpWithVisibleRunnerPool = decisionInput({
      profile: "classic_blind",
      side: "corp",
      sourceDefinitionId: 448 as CardDefinitionId,
      printedTrace: 6,
      bidMax: 6,
      opponentCredits: 3,
      visibleOpponentBidCapacity: 6,
    });
    const runnerNormalOnly = decisionInput({
      profile: "classic_blind",
      side: "runner",
      sourceDefinitionId: 448 as CardDefinitionId,
      printedTrace: 5,
      bidMax: 6,
      opponentCredits: 3,
      visibleOpponentBidCapacity: 3,
    });
    const runnerWithVisibleCorpPool = decisionInput({
      profile: "classic_blind",
      side: "runner",
      sourceDefinitionId: 448 as CardDefinitionId,
      printedTrace: 5,
      bidMax: 6,
      opponentCredits: 3,
      visibleOpponentBidCapacity: 5,
    });

    const strategicCandidates = (input: AiDecisionInput) =>
      assess(input).candidates.map(({ bid, utility, weight }) => ({
        bid, utility, weight,
      }));
    // Classic cash/hosted credits create no Link without a printed converter.
    expect(strategicCandidates(corpWithVisibleRunnerPool)).toEqual(
      strategicCandidates(corpNormalOnly),
    );
    expect(strategicCandidates(runnerWithVisibleCorpPool)).not.toEqual(
      strategicCandidates(runnerNormalOnly),
    );

    corpWithVisibleRunnerPool.playerView.opponent.rig = [
      {
        instanceId: "concealed_trace_support_slot",
        known: false,
        concealed: true,
        hiddenRunnerResource: true,
        type: "resource",
        owner: "runner",
        controller: "runner",
      },
    ];
    // A concealed rig cannot certify the same exact no-support bound.
    expect(strategicCandidates(corpWithVisibleRunnerPool)).not.toEqual(
      strategicCandidates(
        decisionInput({
          profile: "classic_blind",
          side: "corp",
          sourceDefinitionId: 448 as CardDefinitionId,
          printedTrace: 6,
          bidMax: 6,
          opponentCredits: 3,
          visibleOpponentBidCapacity: 6,
        }),
      ),
    );
  });

  it("keeps weighted variance above the safe bid floor for a known lethal tag follow-up", () => {
    const input = decisionInput({
      profile: "classic_blind",
      side: "runner",
      sourceDefinitionId: 496 as CardDefinitionId,
      printedTrace: 5,
      bidMax: 10,
      ownCredits: 10,
      opponentCredits: 6,
      visibleOpponentBidCapacity: 5,
      runnerGripCount: 4,
    });
    input.playerView.opponent.clicks = 2;
    const hqLook = runnerHqLookEvent(
      [519] as CardDefinitionId[],
      input.playerView.stateVersion,
    );
    input.playerView.publicEvents = [hqLook];
    input.eventTail = [hqLook];

    expect(
      reconstructBeliefState(input).runnerOpponentModel?.hqHandMemory.ledger
        .safeDefinitions,
    ).toEqual([
      expect.objectContaining({
        definitionId: 519,
        count: 1,
      }),
    ]);

    const result = assess(input);

    expect(result.assessment).toMatchObject({
      stakes: "terminal",
      visibleOpponentBidCapacity: 5,
    });
    expect(result.candidates.length).toBeGreaterThan(1);
    expect(result.candidates.every((candidate) => candidate.bid >= 1)).toBe(
      true,
    );
    expect(
      new Set(result.candidates.map((candidate) => candidate.weight)).size,
    ).toBeGreaterThan(1);
  });
});

function runnerHqLookEvent(
  definitionIds: CardDefinitionId[],
  stateVersion: number,
): PublicGameEvent {
  return {
    eventId: stateVersion + 1,
    type: "resolve_choice",
    stateVersionBefore: Math.max(0, stateVersion - 1),
    stateVersionAfter: stateVersion,
    visibilityClass: "hidden_info_barrier",
    publicPayload: {
      actor: "runner",
      actionType: "resolve_choice",
      hiddenZoneAction: "p3_33_private_look",
      privateLookZone: "hq",
      privateLookCount: definitionIds.length,
      knownHqDefinitionIds: definitionIds,
    },
  };
}

function assess(input: AiDecisionInput) {
  const result = assessTraceBidCandidates(
    input,
    requiredChoice(input),
    latestTraceContext(input),
  );
  if (!result) throw new Error("Expected Blind Trace assessment.");
  return result;
}

function requiredChoice(input: AiDecisionInput) {
  const choice = input.playerView.pendingChoice;
  if (!choice) throw new Error("Expected visible Trace Choice.");
  return choice;
}

function decisionInput(input: {
  profile: TraceRulesProfile;
  side: Side;
  sourceDefinitionId: CardDefinitionId;
  printedTrace: number;
  effectiveTraceLimit?: number;
  bidMax: number;
  ownCredits?: number;
  runnerLink?: number;
  runnerGripCount?: number;
  hiddenCorpBid?: number;
  opponentCredits?: number;
  visibleOpponentBidCapacity?: number;
}): AiDecisionInput {
  const state = traceState(input);
  const playerView = getPlayerView(state, input.side);
  if (input.visibleOpponentBidCapacity !== undefined && playerView.trace) {
    playerView.trace.visibleOpponentBidCapacity =
      input.visibleOpponentBidCapacity;
  }
  return {
    matchId: state.matchId,
    side: input.side,
    playerView,
    eventTail: [],
    legalActions: getLegalActions(state, input.side),
    difficulty: "hard",
    variationKey: "trace-assessment",
    decisionId: `trace-assessment:${input.profile}:${input.side}`,
    actionNumber: state.stateVersion,
    profileId: "default",
  };
}

function traceState(input: {
  profile: TraceRulesProfile;
  side: Side;
  sourceDefinitionId: CardDefinitionId;
  printedTrace: number;
  effectiveTraceLimit?: number;
  bidMax: number;
  ownCredits?: number;
  runnerLink?: number;
  runnerGripCount?: number;
  hiddenCorpBid?: number;
  opponentCredits?: number;
  visibleOpponentBidCapacity?: number;
}): GameState {
  const state = createGame({
    seed: `trace-assessment:${input.profile}:${input.side}`,
    setupMode: "completed",
    traceRulesProfile: input.profile,
  });
  if (input.side === "corp")
    RealEngineFixtureBuilder.forState(state).withCorpHqSize(0);
  const effectiveTraceLimit = input.effectiveTraceLimit ?? input.printedTrace;
  state.activeSide = input.side;
  if (input.side === "corp") {
    state.corp.credits = input.ownCredits ?? 5;
    state.runner.credits = input.opponentCredits ?? 5;
  } else {
    state.runner.credits = input.ownCredits ?? 5;
    state.corp.credits = input.opponentCredits ?? 5;
  }
  if (input.runnerGripCount !== undefined) {
    state.runner.grip = state.runner.grip.slice(0, input.runnerGripCount);
  }
  state.trace = {
    traceId: 1,
    sourceCardInstanceId: state.corp.identity,
    sourceDefinitionId: input.sourceDefinitionId,
    traceRulesProfile: input.profile,
    traceLimit: input.printedTrace,
    effectiveTraceLimit,
    corpBidMax: effectiveTraceLimit,
    status: input.side === "corp" ? "corp_bid" : "runner_bid",
    bidsRevealed: input.profile === "modern_open" && input.side === "runner",
    ...(input.side === "runner"
      ? {
          corpBid: input.hiddenCorpBid ?? 2,
          traceValue: input.hiddenCorpBid ?? 2,
        }
      : {}),
    runnerLink: input.runnerLink ?? 0,
    successEffect: { type: "add_tag", amount: 1 },
  };
  state.pendingChoice = {
    choiceId: `1.${input.side}.bid.${state.stateVersion}`,
    side: input.side,
    source: "trace:1",
    prompt: "Gebot wählen",
    kind: "bid_amount",
    options: Array.from({ length: input.bidMax + 1 }, (_, bid) => ({
      id: `bid_${bid}`,
      label: `${bid} Credits`,
      publicLabel: "Gebot festlegen",
      value: bid,
      // Component fixture with an explicitly quoted unit-rate Link conversion.
      ...(input.side === "runner" ? { metadata: { amount: bid } } : {}),
    })),
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion,
    visibility:
      input.profile === "modern_open" ? "public" : "hidden_info_barrier",
  };
  return state;
}
