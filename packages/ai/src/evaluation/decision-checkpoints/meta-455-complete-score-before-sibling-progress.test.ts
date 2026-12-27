import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { getPlayerView, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import checkpoint from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-455-r9-g28-d442.json";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { candidates } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import {
  allocateCorpCentralDefenseFromAiFacts,
  readKnownCorpCentralAgendaThreat,
} from "../../corp/defense/corp-central-defense-facts-adapter";
import { corpSelectedCentralDirectInstallRouteState } from "../../corp/defense/defense-discovery-support";
import { corpMissingConcreteDefenseDrawNeed } from "../../runtime/corp-economy/corp-defensive-draw";
import { assessCorpScoreProtection } from "../../runtime/corp-score-protection-assessment";
import { assessBestFundedCorpScoreProtection } from "../../runtime/corp-funded-score-protection";
import { corpSameTurnScoreConversionPaths } from "../../plans/tactical-plan-corp-score-conversion";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import {
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import {
  applyNativeDecision,
  expectNativeReplay,
} from "./native-checkpoint-position.test-support";

afterEach(resetResidentPlanPortfolioMemory);

function shortAgendaId(input: AiDecisionInputWithDeckCapabilities) {
  return input.playerView.servers.find(s => s.id === "r1")!.root
    .find(c => c.definitionId === 415)!.instanceId;
}
function longAgendaId(input: AiDecisionInputWithDeckCapabilities) {
  return input.playerView.servers.find(s => s.id === "r2")!.root
    .find(c => c.definitionId === 426)!.instanceId;
}

it("keeps the currently funded score instead of scattering the last two clicks across agendas", () => {
  const input = structuredClone(
    checkpoint.input,
  ) as unknown as AiDecisionInputWithDeckCapabilities;
  const runtime = structuredClone(
    checkpoint.runtime,
  ) as unknown as AiRuntimeCheckpointV1;
  // Isolate the equal-priority Score comparison. The native Runner's four
  // points also create terminal HQ pressure, covered separately below.
  input.playerView.opponent.agendaPoints = 0;
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  restoreResidentPlanPortfolioMemorySnapshot(
    input,
    runtime.residentPlanPortfolio!,
  );
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const parent = expectedPlanId("corp.score_agenda", `agenda:${shortAgendaId(input)}:r1`);
  expect(action.type).toBe("advance_card");
  expect(action.source).toBe(shortAgendaId(input));
  expect(decision.fallbackUsed).toBe(false);
  expect(
    decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
  ).toBe(parent);
  expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  expect(decision.decisionDebug?.planFirstDecision?.route?.stepId).toContain(
    parent,
  );
  const score = residentPlanPortfolioSnapshot(input)!.instances.find(
    (p) => p.instanceId === parent,
  )!;
  expect(score.moduleState).toMatchObject({
    signal: {
      sameTurnCloseout: true,
      sameTurnConversionProof: "engine_quoted_path",
      sameTurnConversionResourceCost: {
        stateVersion: input.playerView.stateVersion,
        credits: 2,
        clicks: 2,
      },
    },
  });
});

function nativePosition(clicks: 2 | 3 | 4) {
  resetResidentPlanPortfolioMemory();
  // This companion is an authored current board. Only remaining capacity
  // varies; four clicks explicitly model an extra-action position, not the
  // captured turn's history. The builder initializes the current turn record,
  // validates the state, and then obtains every offer/quote from the Engine.
  const position = corpVisibleBoardCompanion(
    structuredClone(
      checkpoint.input,
    ) as unknown as AiDecisionInputWithDeckCapabilities,
    {
      modify: (state) => {
        state.corp.clicks = clicks;
      },
    },
  );
  const { input } = position;
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    structuredClone(checkpoint.runtime) as unknown as AiRuntimeCheckpointV1,
  );
  return position;
}

function expectTerminalDefenseDrawNeed(
  input: AiDecisionInputWithDeckCapabilities,
) {
  expect(input.playerView.own).toMatchObject({ credits: 5, agendaPoints: 3 });
  expect(input.playerView.opponent).toMatchObject({
    credits: 4,
    agendaPoints: 4,
  });
  expect(readKnownCorpCentralAgendaThreat({ input, serverId: "hq" })).toEqual({
    serverId: "hq",
    threat: "terminal",
    maximumAccessibleAgendaPointValue: 4,
    matchpoint: 3,
  });
  const hq = input.playerView.servers.find((server) => server.id === "hq")!;
  const protectionParams = {
    serverIce: hq.ice,
    runnerRig: input.playerView.opponent.rig!,
    runnerCredits: input.playerView.opponent.credits,
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  };
  expect(assessCorpScoreProtection(protectionParams)).toMatchObject({
    knowledge: "known",
    runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
    protectsScore: false,
  });
  // Even spending every remaining click on credits cannot make the existing
  // Filter/Quandary pair stop this Runner. A missing draw head must therefore
  // come from the score-click guard, not an already sufficient rez route.
  expect(
    assessBestFundedCorpScoreProtection({
      ...protectionParams,
      targetServerId: "hq",
      observedAtStateVersion: input.playerView.stateVersion,
      availableCorpCredits:
        input.playerView.own.credits + input.playerView.own.clicks,
      availableCorpClicks: 0,
      availableCorpAgendaPoints: input.playerView.own.agendaPoints,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
    }),
  ).toMatchObject({
    knowledge: "known",
    fundedProtection: false,
    protection: {
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
      runnerCreditsRemainingOnBestAccessPath: 0,
    },
    selectedRezCosts: [{ iceInstanceId: hq.ice.find(c => c.definitionId === 473)!.instanceId, iceDefinitionId: 473 }],
  });
  const allocation = allocateCorpCentralDefenseFromAiFacts({ input });
  expect(allocation).toMatchObject({ status: "known", selectedServerId: "hq" });
  const direct = corpSelectedCentralDirectInstallRouteState(
    input,
    candidates(input),
    allocation,
  );
  expect(direct).toEqual({ knowledge: "known", disposition: "effect_missing" });
  expect(
    corpMissingConcreteDefenseDrawNeed(
      input,
      currentOffer(input, "draw_card"),
      undefined,
      allocation,
      direct,
    ),
  ).toMatchObject({
    serverId: "hq",
    urgent: true,
    centralPressure: "terminal",
    remainingActionCapacity: input.playerView.own.clicks - 1,
  });
}

function expectCurrentScoreOptions(input: AiDecisionInputWithDeckCapabilities) {
  const paths = corpSameTurnScoreConversionPaths(input);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const options = [
    { agendaId: shortAgendaId(input), serverId: "r1", cost: 2 },
    ...(input.playerView.own.clicks >= 3
      ? [{ agendaId: longAgendaId(input), serverId: "r2", cost: 3 }]
      : []),
  ];
  for (const { agendaId, serverId, cost } of options) {
    expect(paths.find((path) => path.agendaCardId === agendaId)).toMatchObject({
      targetServerId: serverId,
      sameTurnGuaranteed: true,
      clicksRequired: cost,
      creditsRequired: cost,
    });
    const advance = input.legalActions.find(
      (action) => action.type === "advance_card" && action.source === agendaId,
    )!;
    expect(advance).toMatchObject({
      expiresAtStateVersion: input.playerView.stateVersion,
      costs: [{ clicks: 1, credits: 1 }],
    });
    expect(
      portfolio.instances.find(
        (plan) =>
          plan.instanceId ===
          expectedPlanId("corp.score_agenda", `agenda:${agendaId}:${serverId}`),
      ),
    ).toMatchObject({
      phase: "advance_agenda",
      moduleState: {
        signal: {
          feasible: true,
          actionIds: [advance.actionId],
          sameTurnCloseout: true,
          sameTurnConversionProof: "engine_quoted_path",
          sameTurnConversionResourceCost: {
            stateVersion: input.playerView.stateVersion,
            credits: cost,
            clicks: cost,
          },
        },
      },
    });
  }
  if (input.playerView.own.clicks === 2)
    expect(
      portfolio.instances.find((plan) => plan.dedupeKey === `agenda:${longAgendaId(input)}:r2`),
    ).toMatchObject({ moduleState: { signal: { sameTurnCloseout: false } } });
}

function freshInput(
  state: GameState,
  previous: AiDecisionInputWithDeckCapabilities,
) {
  expect(validateGameState(state)).toMatchObject({ ok: true });
  return buildAiDecisionInput(state, "corp", {
    ownDeckSnapshot: previous.ownDeckSnapshot!,
    difficulty: previous.difficulty,
    profileId: previous.profileId,
    eventTail: state.eventLog,
  });
}

it.each([2, 3] as const)(
  "protects every current same-turn score from terminal HQ search with %i clicks",
  (clicks) => {
    const { state: initial, input } = nativePosition(clicks);
    expectTerminalDefenseDrawNeed(input);
    const decision = chooseAiAction(input);
    const { action, root, plan } = expectCurrentPlanBinding(input, decision, {
      root: "corp.score_agenda",
    });
    expect(action).toMatchObject({ type: "advance_card", source: shortAgendaId(input) });
    expect(root.instanceId).toBe(
      expectedPlanId("corp.score_agenda", `agenda:${shortAgendaId(input)}:r1`),
    );
    expect(plan.priority?.effectiveClass).toBe("P3");
    // At three clicks, Babylon also has a complete 3/3 route. Comparing only
    // the selected two-click Hostile Takeover would wrongly admit the draw.
    expectCurrentScoreOptions(input);
    let state = applyNativeDecision(initial, "corp", decision);
    expect(state.cardInstances[shortAgendaId(input)]).toMatchObject({ advancementCounters: 2 });
    expect(state.corp).toMatchObject({ credits: 4, clicks: clicks - 1 });
    expect(validateGameState(state)).toMatchObject({ ok: true });
    if (clicks === 2) {
      // Follow fresh native offers through the actual closeout, including the
      // zero-click score. The old draw expectation would strand this agenda.
      const next = freshInput(state, input);
      const advance = chooseAiAction(next);
      expect(
        expectCurrentPlanBinding(next, advance, { root: "corp.score_agenda" })
          .action,
      ).toMatchObject({ type: "advance_card", source: shortAgendaId(input) });
      state = applyNativeDecision(state, "corp", advance);
      expect(state.cardInstances[shortAgendaId(input)]).toMatchObject({
        advancementCounters: 3,
      });
      expect(state.corp).toMatchObject({ credits: 3, clicks: 0 });
      const ready = freshInput(state, input);
      const score = chooseAiAction(ready);
      expect(
        expectCurrentPlanBinding(ready, score, { root: "corp.score_agenda" })
          .action,
      ).toMatchObject({ type: "score_agenda", source: shortAgendaId(input) });
      state = applyNativeDecision(state, "corp", score);
      expect(state.corp.scoreArea).toContain(shortAgendaId(input));
      expect(getPlayerView(state, "corp").own).toMatchObject({
        agendaPoints: 4,
        credits: 8,
        clicks: 0,
      });
      expect(validateGameState(state)).toMatchObject({ ok: true });
    }
    expectNativeReplay(initial, state);
  },
);

it("preserves the terminal HQ-defense interrupt when extra capacity leaves both score routes reachable", () => {
  const { state, input } = nativePosition(4);
  expectTerminalDefenseDrawNeed(input);
  const decision = chooseAiAction(input);
  const { action, plan } = expectCurrentPlanBinding(input, decision, {
    root: "corp.defend_servers",
  });
  expect(action.actionId).toBe(currentOffer(input, "draw_card").actionId);
  expect(plan.priority?.effectiveClass).toBe("P2");
  expectCurrentScoreOptions(input);
  const drawn = applyNativeDecision(state, "corp", decision);
  expect(drawn.corp).toMatchObject({ credits: 5, clicks: 3 });
  expect(drawn.corp.hq).toHaveLength(state.corp.hq.length + 1);
  const after = freshInput(drawn, input);
  expect(corpSameTurnScoreConversionPaths(after)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        agendaCardId: shortAgendaId(input),
        sameTurnGuaranteed: true,
        clicksRequired: 2,
        creditsRequired: 2,
      }),
      expect.objectContaining({
        agendaCardId: longAgendaId(input),
        sameTurnGuaranteed: true,
        clicksRequired: 3,
        creditsRequired: 3,
      }),
    ]),
  );
  expectNativeReplay(state, drawn);
});
