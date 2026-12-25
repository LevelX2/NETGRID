import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { applyAction, createGameAfterSetup } from "@netgrid/engine";
import { DEMO_DECKS, type LegalAction } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { toRunnerTurn } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  runnerCentralRunDispositions,
  runnerDirectCentralRunDispositions,
} from "./central-pressure-dispositions";

afterEach(resetResidentPlanPortfolioMemory);

it("keeps every native G38 action owned when one activated R&D route violates its reserve", () => {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta1010-unowned-multiaccess.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
    {
      preserveLiveCommitment: true,
    },
  );
  const before = JSON.stringify(input);
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    input.legalActions.some(
      (a: { actionId: string }) => a.actionId === decision.actionId,
    ),
  ).toBe(true);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  const multiaccess = input.legalActions.filter(
    (a: LegalAction) => a.payload?.runAccessCount === 3,
  );
  const rd = currentOffer(
    { ...input, legalActions: multiaccess },
    "activated_card_ability",
    "rd",
  );
  expect(rd.payload).toMatchObject({ runActionKind: "make_run", runStartTaxCredits: 0 });
  expect(rd.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0)).toBe(1);
  expect(rd.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0)).toBe(0);
  expect(rd.costs.flatMap((cost) => cost.maintenanceSourceCardId ? [cost.maintenanceSourceCardId] : []))
    .toEqual([rd.source]);
  expect(plan.dispositions).toContainEqual(
    expect.objectContaining({
      actionId: rd.actionId,
      ownerModuleId: "runner.pressure_central",
      disposition: "explicitly_nonproductive",
    }),
  );
  expect(JSON.stringify(input)).toBe(before);
});

function nativeRun(unrezzedRd = false) {
  const runnerDeck = {
    ...DEMO_DECKS.demo_runner_001,
    cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 701, quantity: 1 }],
  };
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "native-unbound-multiaccess",
      runnerDeck,
      corpDeck: DEMO_DECKS.demo_corp_001,
    }),
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerProgramInstalled(701)
    .withRunnerCredits(5)
    .withRunnerClicks(2);
  if (unrezzedRd) {
    RealEngineFixtureBuilder.forState(state)
      .withCorpIceOnServer("rd", 589)
      .withCorpCredits(9)
      .withRunnerCredits(2)
      .withRunnerClicks(1);
  }
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const evaluation = evaluateRunnerRunTargets({
    input,
    actionCandidates: candidates,
  }).find(
    (t) =>
      t.runActionProjection.sourceCardId === 701 && t.targetServerId === "rd",
  )!;
  expect(evaluation).toBeDefined();
  expect(
    candidates.find((c) => c.actionId === evaluation.actionId)
      ?.semanticActionType,
  ).toBe("run.make_run");
  return { state, input, candidates, evaluation };
}

it("keeps an unbound activated run owned when its unknown ICE reserve is blocked", () => {
  // Controlled current-rules position: Panorama installed, one unknown R&D
  // ICE, and insufficient liquid credits for the last-click reserve.
  const { state, input, candidates, evaluation } = nativeRun(true);
  expect(evaluation.prerunReserveQuote?.status).toBe("blocked");
  expect(evaluation.recommendation).toBe("gain_credits_first");
  const dispositions = runnerCentralRunDispositions({
    input,
    candidates,
    runTargets: [evaluation],
    signals: [],
    forgoUnsafeRunCapacity: false,
    independentlyOwnedActionIds: new Set(),
    existingDispositions: [],
  });
  expect(dispositions).toContainEqual(
    expect.objectContaining({
      actionId: evaluation.actionId,
      ownerModuleId: "runner.pressure_central",
      disposition: "explicitly_nonproductive",
    }),
  );
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(decision.actionId).not.toBe(evaluation.actionId);
  expect(input.legalActions.some((a) => a.actionId === decision.actionId)).toBe(
    true,
  );
  const selected = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  );
  if (!selected) throw Error("Missing selected native action");
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: selected.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "unbound-card-run-owned",
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(applied.ok).toBe(true);
});

it("retains a genuinely funded activated multiaccess route", () => {
  const { input, candidates, evaluation } = nativeRun();
  expect(evaluation.routeQuote?.fundingGap).toBe(0);
  expect(evaluation.routeQuote?.reachability).toBe("guaranteed_access");
  expect(
    runnerCentralRunDispositions({
      input,
      candidates,
      runTargets: [evaluation],
      signals: [
        {
          pressureId: "central:rd",
          serverId: "rd",
          purpose: "access",
          strategyLineIds: [],
          priorityClass: "P4",
          reachable: true,
          marginalValue: evaluation.score,
          evidenceCode: "native_funded_run",
          runActionIds: [evaluation.actionId],
        },
      ],
      forgoUnsafeRunCapacity: false,
      independentlyOwnedActionIds: new Set(),
      existingDispositions: [],
    }),
  ).toEqual([]);
  expect(
    runnerCentralRunDispositions({
      input,
      candidates,
      runTargets: [evaluation],
      signals: [],
      forgoUnsafeRunCapacity: false,
      independentlyOwnedActionIds: new Set(),
      existingDispositions: [],
    }),
  ).toEqual([]);
});

it("keeps a funded but inactive native card-run alternative owned while preserving its active route", () => {
  const { candidates, input, evaluation } = nativeRun();
  expect(evaluation.routeQuote?.fundingGap).toBe(0);
  expect(evaluation.routeQuote?.reachability).toBe("guaranteed_access");
  const params = {
    legalActions: input.legalActions,
    candidates,
    signals: [],
    runTargets: [evaluation],
    admissibleRunWindowActionIds: new Set<string>(),
    existingDispositions: [],
  };
  const inactive = runnerDirectCentralRunDispositions(params);
  expect(inactive.dispositions).toContainEqual(expect.objectContaining({
    actionId: evaluation.actionId,
    ownerModuleId: "runner.pressure_central",
    disposition: "explicitly_nonproductive",
  }));
  const active = runnerDirectCentralRunDispositions({
    ...params,
    signals: [{
      pressureId: "central:rd", serverId: "rd", purpose: "access",
      priorityClass: "P4", strategyLineIds: [], reachable: true,
      marginalValue: evaluation.score, evidenceCode: "native_active_route",
      runActionIds: [evaluation.actionId],
    }],
  });
  expect(active.dispositions.some(d => d.actionId === evaluation.actionId)).toBe(false);
  expect(active.activeRunActionIds.has(evaluation.actionId)).toBe(true);
});

it("classifies an inactive direct run once and preserves active or previously assigned runs", () => {
  const { candidates, input } = nativeRun();
  const direct = candidates.find(
    (candidate) =>
      candidate.semanticActionType === "run.start" &&
      candidate.runProjectionSummary?.serverId === "rd",
  )!;
  expect(direct).toBeDefined();
  const params = {
    candidates: [direct, direct],
    legalActions: input.legalActions,
    signals: [],
    runTargets: [],
    admissibleRunWindowActionIds: new Set<string>(),
    existingDispositions: [],
  };
  const inactive = runnerDirectCentralRunDispositions(params);
  expect(inactive.dispositions).toEqual([
    expect.objectContaining({
      actionId: direct.actionId,
      ownerModuleId: "runner.pressure_central",
      disposition: "explicitly_nonproductive",
    }),
  ]);
  expect(
    runnerDirectCentralRunDispositions({
      ...params,
      existingDispositions: inactive.dispositions,
    }).dispositions,
  ).toEqual([]);
  expect(
    runnerDirectCentralRunDispositions({
      ...params,
      admissibleRunWindowActionIds: new Set([direct.actionId]),
    }).dispositions,
  ).toEqual([]);
  const active = runnerDirectCentralRunDispositions({
    ...params,
    signals: [
      {
        pressureId: "central:rd",
        serverId: "rd",
        purpose: "access",
        priorityClass: "P4",
        strategyLineIds: [],
        reachable: true,
        marginalValue: 1,
        evidenceCode: "funded",
        runActionIds: [direct.actionId],
      },
    ],
  });
  expect(active.dispositions).toEqual([]);
  expect(active.activeRunActionIds.has(direct.actionId)).toBe(true);
});

it("keeps exact exclusions owned without duplicating an existing disposition", () => {
  const { input, candidates, evaluation } = nativeRun();
  const params = {
    input,
    candidates,
    runTargets: [evaluation],
    signals: [
      {
        pressureId: "central:rd",
        serverId: "rd" as const,
        purpose: "access" as const,
        strategyLineIds: [],
        priorityClass: "P4" as const,
        reachable: true,
        marginalValue: evaluation.score,
        evidenceCode: "native_funded_sibling",
        runActionIds: [evaluation.actionId],
        runActionExclusions: {
          [evaluation.actionId]: ["exact_route_reserve_not_satisfied"],
        },
      },
    ],
    forgoUnsafeRunCapacity: false,
    independentlyOwnedActionIds: new Set<string>(),
    existingDispositions: [],
  };
  const dispositions = runnerCentralRunDispositions(params);
  expect(dispositions).toEqual([
    {
      actionId: evaluation.actionId,
      ownerModuleId: "runner.pressure_central",
      disposition: "explicitly_nonproductive",
      evidenceCode: "exact_route_reserve_not_satisfied",
    },
  ]);
  expect(
    runnerCentralRunDispositions({
      ...params,
      existingDispositions: dispositions,
    }),
  ).toEqual([]);
  expect(
    runnerCentralRunDispositions({
      ...params,
      independentlyOwnedActionIds: new Set([evaluation.actionId]),
    }),
  ).toEqual([]);
});
