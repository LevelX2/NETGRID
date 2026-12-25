import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { quoteAccessTrashCost } from "../../../../engine/src/ability-engine/trash-cost-modifiers";
import { afterEach, expect, it, vi } from "vitest";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { GameState, AiDecisionInput } from "@netgrid/shared";
import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
  buildMatchPlayerOffer,
  getPlayerView,
  CARD_DEFINITIONS_BY_ID,
} from "@netgrid/engine";
import { moveCorpCardToHq } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import * as registry from "../../../../engine/src/card-implementations/registry";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { assessMaintenancePreparation } from "./maintenance-preparation";
import { corpServerProtectionClaims } from "./corp-server-protection-reserve";
import {
  maintenanceReceiverSupports,
  type MaintenanceReceiverSupport,
} from "./maintenance-current-head";

const fixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/maintenance-current-head-271.json", import.meta.url),
    "utf8",
  ),
);
afterEach(() => {
  vi.restoreAllMocks();
  resetResidentPlanPortfolioMemory();
});
function state() {
  const model = structuredClone(fixture.state) as GameState;
  // Current receiver model: no successful prior Runner run or new ICE in
  // either turn; the installed board is present at this Corp turn's start.
  // These are explicit test conditions, not repairs in the runtime path.
  beginCorpDevelopmentTurn(model);
  model.runnerTurnRunHistory = { current: null, previous: [] };
  if (!model.corpTurnFlags) throw Error("fixture_corp_turn_flags_missing");
  model.corpTurnFlags = {
    ...model.corpTurnFlags,
    installedIceThisTurn: false,
    installedIceLastTurn: false,
  };
  return model;
}
function inspect(
  s: GameState,
  supports: readonly MaintenanceReceiverSupport[] = [],
  score: any[] = [],
) {
  const input = buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    profileId: "corp-ai-v1.4.2-normal",
    decisionId: "regenerated-native-current-head-not-physical-capture",
    actionNumber: s.stateVersion,
    ownDeckSnapshot: fixture.ownDeckSnapshot,
  });
  const action = input.legalActions.find(
    (a) => a.type === "rez_card" && a.source === "c3va",
  )!;
  const candidate = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: s.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).find((c) => c.actionId === action.actionId)!;
  return {
    input,
    action,
    candidate,
    assessment: assessMaintenancePreparation(
      input,
      candidate,
      score,
      undefined,
      supports,
    )!,
  };
}
function receiver(s: GameState, definitionId: number) {
  moveCorpCardToHq(s, 576);
  const id = moveCorpCardToHq(s, definitionId);
  s.corp.hq = s.corp.hq.filter((cardId) => cardId !== id);
  s.corp.servers.find((server) => server.id === "hq")!.root.push(id);
  s.cardInstances[id]!.zone = {
    side: "corp",
    zone: "serverRoot",
    serverId: "hq",
  };
  return id;
}
function activeIncome() {
  const s = state(),
    id = receiver(s, 538);
  Object.assign(s.cardInstances[id]!, {
    rezzed: true,
    faceup: true,
    counters: { bit: 12 },
  });
  return { s, id };
}

it("re-evaluates the real271 receiver prerequisites, obtains a normal completion route, applies only that actual chosen action and replays", () => {
  const s = state(),
    before = hashState(s),
    p = inspect(s);
  expect(hashState(s)).toBe(before);
  const receiverId = "c3k5";
  const hq = s.corp.servers.find((fort) => fort.id === "hq")!;
  expect(hq.root).toContain(p.action.source);
  expect(hq.root).toContain(receiverId);
  expect(s.cardInstances[receiverId]!.definitionId).toBe(576);
  const hqIceIds = s.corp.hq.filter((id) =>
    CARD_DEFINITIONS_BY_ID[s.cardInstances[id]!.definitionId]!.type === "ice",
  );
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    currentReceiverFunctions: [
      {
        kind: "fort_ice_swap",
        active: false,
        unrezzedFortIceIds: [],
        hqIceIds,
      },
    ],
    entryFacts: { complete: false, reason: "unsupported_entry_mechanics" },
  });
  expect(p.assessment.currentHead).toMatchObject({
    status: "deferred",
    reason: "receiver_current_function_has_no_prerequisites_or_bound_support",
  });
  expect(p.assessment.futureAssessment.unknown).toBe(true);
  expect(p.assessment.futureAssessment.parentPotential.status).toBe("unknown");
  const decision = chooseAiAction(p.input),
    plan = decision.decisionDebug!.planFirstDecision!;
  const chosen = p.input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(plan.selectedPlan?.moduleId).toBe("corp.complete_turn");
  expect(chosen.type).toBe("end_turn");
  expect(plan.route).toMatchObject({
    actionId: chosen.actionId,
    stateVersion: s.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const result = applyAction(s, {
    matchId: s.matchId,
    side: "corp",
    actionId: chosen.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(validateGameState(result.state).ok).toBe(true);
  expect(result.state.cardInstances[p.action.source]!.rezzed).toBe(false);
  expect(result.state.cardInstances[receiverId]!.rezzed).toBe(false);
  expect(result.state.corp.credits).toBe(s.corp.credits);

  const replay = replayEvents(
    s,
    result.state.eventLog.slice(s.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  expect(hashState(s)).toBe(before);
  const evidence = process.env.NETGRID_CURRENT_HEAD_EVIDENCE_DIR;
  if (evidence) {
    mkdirSync(evidence, { recursive: true });
    writeFileSync(
      join(evidence, "regenerated-actor271.json"),
      JSON.stringify(
        {
          evidenceKind: "regenerated_actor_not_physical_capture",
          provenance: fixture.provenance,
          actor: p.input,
        },
        null,
        2,
      ) + "\n",
    );
    writeFileSync(
      join(evidence, "regenerated-271-single-step-proof.json"),
      JSON.stringify(
        {
          evidenceKind: "bounded_native_single_step_not_a_new_game",
          beforeHash: hashState(s),
          stateVersion: 271,
          currentQuote: p.action.corpMaintenancePreparationQuote,
          assessment: p.assessment,
          decision,
          chosenAction: chosen,
          selectedOwner: plan.selectedPlan?.moduleId,
          selectedStep: plan.selectedStep,
          route: plan.route,
          applied: true,
          appliedEventCount: result.state.eventLog.length - s.eventLog.length,
          afterHash: hashState(result.state),
          replay,
        },
        null,
        2,
      ) + "\n",
    );
  }
});

it("keeps the separate lock-free sensitivity and receiver-value uncertainty while deferring only the same currently functionless head", () => {
  const s = state();
  s.runnerTurnFlags!.runLockActionsPending = 0;
  const p = inspect(s);
  expect(p.assessment.currentHead.status).toBe("deferred");
  expect(p.assessment.futureAssessment).toMatchObject({
    unknown: true,
    evidenceCode: expect.stringContaining(
      "conditional_receiver_valuation_required",
    ),
    entryBudget: { complete: true },
  });
});

it("admits protection of active exposed income while the original run-lock entry evidence remains unavailable", () => {
  const { s, id } = activeIncome(),
    p = inspect(s);
  expect(p.assessment.currentHead).toMatchObject({
    status: "admitted",
    value: 1,
  });
  expect(p.assessment.futureAssessment.entryBudget).toMatchObject({
    complete: false,
    reason: "unsupported_entry_mechanics",
  });
  const d = chooseAiAction(p.input),
    plan = d.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(d.actionId).toBe(p.action.actionId);
  expect(plan.route).toMatchObject({
    actionId: p.action.actionId,
    stateVersion: s.stateVersion,
  });
  const receiverDef = CARD_DEFINITIONS_BY_ID[538]!;
  const before = quoteAccessTrashCost(s, id, receiverDef, receiverDef.trashCost!).totalCost;
  const paid = applyAction(s, {
    matchId: s.matchId, side: "corp", actionId: d.actionId!,
    clientKnownStateVersion: s.stateVersion,
    ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
  });
  if (!paid.ok) throw Error(paid.error.message);
  expect(paid.state.cardInstances[p.action.source]!.rezzed).toBe(true);
  expect(paid.state.corp.credits).toBe(s.corp.credits - 1);
  expect(paid.state.cardInstances[id]!.counters?.bit).toBe(s.cardInstances[id]!.counters?.bit);
  expect(quoteAccessTrashCost(
    paid.state, id, receiverDef, receiverDef.trashCost!,
  ).totalCost).toBe(before + 1); // isolated synthetic maintenance source
  expect(replayEvents(s, paid.state.eventLog.slice(s.eventLog.length))).toMatchObject({
    ok: true, actualFinalStateHash: hashState(paid.state),
  });
});

it("uses an active closed fort function only with both actual prerequisites", () => {
  const s = state();
  s.cardInstances.c3k5!.rezzed = true;
  s.cardInstances.c3k5!.faceup = true;
  s.cardInstances.c2q5!.rezzed = false;
  s.cardInstances.c2q5!.faceup = false;
  expect(inspect(s).assessment.currentHead.status).toBe("admitted");
  s.corp.hq = s.corp.hq.filter((id) => id !== "c2p1");
  s.corp.archives.push("c2p1");
  s.cardInstances.c2p1!.zone = { side: "corp", zone: "archives" };
  expect(inspect(s).assessment.currentHead.status).toBe("deferred");
});

it("requires a real current portfolio/support binding for an inactive but concretely preparable function", () => {
  const s = state();
  s.cardInstances.c2q5!.rezzed = false;
  s.cardInstances.c2q5!.faceup = false;
  const p = inspect(s),
    activation = p.input.legalActions.find(
      (a) => a.type === "rez_card" && a.source === "c3k5",
    )!;
  expect(activation).toBeDefined();
  expect(p.assessment.currentHead.status).toBe("deferred");
  const supports = maintenanceReceiverSupports(p.input, {
    defenseNeeds: [
      {
        kind: "generic",
        phase: "activate_run_defense",
        defenseId: "controlled-current-receiver-activation",
        serverId: "hq",
        sourceCardInstanceId: "c3k5",
        sourceDefinitionIds: [576],
        actionIds: [activation.actionId],
        urgent: false,
        value: 1,
        evidenceCode: "controlled_exact_current_support",
      },
    ],
    economyNeeds: [],
  });
  expect(inspect(s, supports).assessment.currentHead.status).toBe("admitted");
  expect(
    inspect(
      s,
      supports.map((binding) => ({ ...binding, stateVersion: s.stateVersion - 1 })),
    ).assessment.currentHead.status,
  ).toBe("deferred");
  expect(
    inspect(
      s,
      supports.map((binding) => ({ ...binding, serverId: "rd" })),
    ).assessment.currentHead.status,
  ).toBe("deferred");
});

it("does not turn an unmodeled receiver family or a mere root presence into current relevance", () => {
  const s = state();
  receiver(s, 524);
  const p = inspect(s);
  expect(
    p.action.corpMaintenancePreparationQuote?.currentReceiverFunctions,
  ).toMatchObject([{ definitionId: 524, kind: "unknown", active: false }]);
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "unmodeled_background_transition",
  });
  expect(p.assessment.currentHead.status).toBe("unknown");
});

it("retains unknown receiver purpose even when its current transition is closed but its functional family is not", () => {
  const original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const implementation = original(id);
      return id === 576 && implementation
        ? { ...implementation, lifecycle: {} }
        : implementation;
    },
  );
  const p = inspect(state());
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    currentReceiverFunctions: [{ kind: "unknown" }],
    currentPreparationExpenses: { clicks: 0, credits: 1 },
  });
  expect(p.assessment.currentHead.status).toBe("unknown");
});

it("admits a funded current income-protection head independently of unavailable later Runner payment projection", () => {
  const original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const implementation = original(id);
      return id === 283 && implementation?.restrictedHostedCreditSource
        ? {
            ...implementation,
            restrictedHostedCreditSource: {
              ...implementation.restrictedHostedCreditSource,
              usableFor: ["trash_upgrades"],
            },
          }
        : implementation;
    },
  );
  const { s } = activeIncome(),
    p = inspect(s);
  expect(p.action.corpMaintenancePreparationQuote).toMatchObject({
    complete: false,
    reason: "runner_payment_projection_required",
    currentPreparationExpenses: {
      clicks: 0,
      credits: 1,
      remainingRezCredits: 0,
    },
    currentReceiverFunctions: [{ kind: "hosted_credit_income", active: true }],
  });
  expect(p.assessment.currentHead.status).toBe("admitted");
  expect(p.assessment.futureAssessment).toMatchObject({
    unknown: true,
    conditionalPriceKnown: false,
    conditionalDenial: { status: "not_valued" },
    parentPotential: { status: "unknown" },
  });
});

it("defers without receivers without claiming that future entry/value is known", () => {
  const s = state();
  moveCorpCardToHq(s, 576);
  const p = inspect(s);
  expect(p.assessment.currentHead).toMatchObject({
    status: "deferred",
    reason: "no_current_receiver",
  });
  expect(p.assessment.futureAssessment.unknown).toBe(true);
});

it("rejects receiver/HQ/order/cost and money drift at the original binding instead of inventing relevance", () => {
  for (const change of [
    (input: AiDecisionInput) => {
      const q = input.legalActions.find(
        (a) => a.source === "c3va",
      )!.corpMaintenancePreparationQuote!;
      q.currentReceiverFunctions![0] = {
        cardInstanceId: "c3k5",
        definitionId: 576,
        active: false,
        kind: "fort_ice_swap",
        hqIceIds: [],
        unrezzedFortIceIds: [],
      };
    },
    (input: AiDecisionInput) => {
      input.legalActions.find(
        (a) => a.source === "c3va",
      )!.corpMaintenancePreparationQuote!.currentCost!.credits = 2;
    },
    (input: AiDecisionInput) => {
      input.legalActions
        .find((a) => a.source === "c3va")!
        .corpMaintenancePreparationQuote!.rootOrder.reverse();
    },
    (input: AiDecisionInput) => {
      input.playerView.own.credits = 0;
    },
    (input: AiDecisionInput) => {
      const ice = input.playerView.own.gripOrHq.find(
        (c) => c.instanceId === "c2p1",
      )!;
      Object.assign(ice, { known: false });
    },
  ]) {
    const p = inspect(state());
    change(p.input);
    expect(() =>
      assessMaintenancePreparation(p.input, p.candidate, []),
    ).toThrow();
  }
});

it("preserves an exact current score reserve even for a known active receiver", () => {
  const { s } = activeIncome();
  expect(
    inspect(
      s,
      [],
      [
        {
          serverId: "r1",
          projectId: "controlled-score-owner-funding-parent",
          fundingMilestone: {
            kind: "score_credit_milestone",
            basis: { kind: "score_continuation_floor" },
            targetCredits: 8,
            observedCredits: 8,
            remainingGap: 0,
            priorityClass: "P3",
            hardness: "hard",
            deadline: "next_corp_turn",
            releaseCondition:
              "parent_invalidated_or_higher_priority_preemption",
          },
        },
      ],
    ).assessment.currentHead,
  ).toMatchObject({
    status: "deferred",
    reason: "current_preparation_consumes_score_reserve",
  });
});

it("keeps the maintenance head when the priced R&D layers lack a certified reserve", () => {
  const { s } = activeIncome();
  s.corp.credits = 2;
  const p = inspect(s);
  expect(
    p.input.playerView.servers
      .find((server) => server.id === "rd")!
      .ice.some(
        (ice) =>
          !ice.rezzed &&
          ice.effectiveRezCostQuote?.complete &&
          ice.effectiveRezCostQuote.finalCredits === 2,
      ),
  ).toBe(true);
  expect(
    corpServerProtectionClaims(p.input, undefined, { includeMaterialTax: true })
      .claims.some((claim) => claim.serverId === "rd"),
  ).toBe(false);
  expect(p.assessment.currentHead).toMatchObject({
    status: "admitted",
    reason: "bound_current_receiver_function",
  });
});

it("does not invent a funded current head when the real Engine cannot offer its cost", () => {
  const s = state();
  s.corp.credits = 0;
  const input = buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: fixture.ownDeckSnapshot,
  });
  expect(
    input.legalActions.some(
      (action) => action.type === "rez_card" && action.source === "c3va",
    ),
  ).toBe(false);
});

it("keeps private current function/HQ facts out of the opponent offer", () => {
  const s = state(),
    offer = buildMatchPlayerOffer(getPlayerView(s, "runner"));
  expect(JSON.stringify(offer)).not.toContain("currentReceiverFunctions");
  expect(JSON.stringify(offer)).not.toContain("hqIceIds");
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(s, "corp"))),
  ).not.toContain("currentReceiverFunctions");
});
