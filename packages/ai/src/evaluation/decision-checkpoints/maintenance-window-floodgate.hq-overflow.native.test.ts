import "../../test-fixtures/maintenance-access-catalog-fixture.test-support";
import { afterEach, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { AiDecisionInput, GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { applyMaintenancePreparationFacts } from "../../actions/maintenance-preparation-facts";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { assessMaintenancePreparation } from "../../corp/defense/maintenance-preparation";
import { corpHqOverflowCandidateIsExactCurrentConversion } from "../../corp/hand-management/hand-overflow";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

// Exact replayed state of the original failed pilot, not a fabricated offer or
// a selected replacement seed. Future protection remains unproven on this board.
const fixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/floodgate-hq-overflow-131.json", import.meta.url),
    "utf8",
  ),
) as {
  provenance: { stateHash: string; stateVersion: number };
  state: GameState;
  actorContext: Parameters<typeof buildAiDecisionInput>[2];
};
afterEach(resetResidentPlanPortfolioMemory);
function native() {
  const state = structuredClone(fixture.state);
  expect(validateGameState(state)).toMatchObject({ ok: true });
  expect(hashState(state)).toBe(fixture.provenance.stateHash);
  expect(state.stateVersion).toBe(131);
  const input = buildAiDecisionInput(state, "corp", fixture.actorContext);
  return { state, input };
}
function candidates(input: AiDecisionInput) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}
function heads(input: AiDecisionInput) {
  return input.legalActions.filter(
    (a) =>
      a.type === "install_card" &&
      a.source === "c3va" &&
      a.payload?.serverId !== "new_remote",
  );
}

it("uses the exact state-131 current installation for HQ reduction without claiming unknown future protection, then applies and replays it", () => {
  const { state, input } = native(),
    current = heads(input),
    projected = candidates(input);
  expect(current.map((a) => a.actionId)).toEqual([
    "cc.c3va.hq.c3va",
    "cc.c3va.rd.c3va",
    "cc.c3va.r1.c3va",
  ]);
  expect(state.corp.hq).toHaveLength(6);
  expect(input.playerView.own.maxHandSize).toBe(5);
  for (const action of current) {
    expect(getLegalActions(state, "corp")).toContainEqual(action);
    expect(action.corpMaintenancePreparationQuote).toMatchObject({
      projectionScope: "conditional_access_prices_and_static_entry_facts",
      entryStatus: "not_evaluated",
      actionId: action.actionId,
      stateVersion: 131,
      targetServerId: action.payload!.serverId,
    });
    const candidate = projected.find((c) => c.actionId === action.actionId)!;
    expect(candidate).toMatchObject({
      primaryProjectionStatus: "partial_projected",
      semanticActionType: "install.card",
      costProfile: { clickCost: 1, creditCost: 0, costKnownStatus: "known" },
    });
    expect(
      corpHqOverflowCandidateIsExactCurrentConversion(input, candidate),
    ).toBe(true);
    expect(
      assessMaintenancePreparation(input, candidate, [])?.futureAssessment,
    ).toMatchObject({
      productive: false,
      unknown: true,
      conditionalDenial: { status: "not_valued" },
      quote: { entryStatus: "not_evaluated" },
    });
  }
  const decision = chooseAiAction(input),
    plan = decision.decisionDebug!.planFirstDecision!,
    action = current.find((a) => a.actionId === decision.actionId)!;
  expect(action).toBeDefined();
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(plan.selectedPlan?.moduleId).toBe("corp.hand_and_agenda_management");
  expect(plan.selectedStep!.stepId).toMatch(/:resolve_hq_overflow$/);
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: 131,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.corp.hq).toHaveLength(5);
  expect(result.state.corp.hq).not.toContain(action.source);
  expect(result.state.corp.credits).toBe(state.corp.credits);
  expect(result.state.corp.clicks).toBe(state.corp.clicks - 1);
  expect(result.state.cardInstances[action.source!]?.rezzed).not.toBe(true);
  expect(
    result.state.corp.servers.find((s) => s.id === action.payload!.serverId)!
      .root,
  ).toContain(action.source);
  expect(validateGameState(result.state)).toMatchObject({ ok: true });
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
});

it.each(["blocked", "schema_gap", "hidden_info_blocked"] as const)(
  "does not promote an independently %s current candidate when future maintenance protection is unknown",
  (status) => {
    const { input } = native(),
      action = heads(input)[0]!,
      real = candidates(input).find((c) => c.actionId === action.actionId)!;
    const current = {
      ...real,
      primaryProjectionStatus: status,
      projectionIssues: ["cost_unknown" as const],
    };
    const after = applyMaintenancePreparationFacts(current, action);
    expect({ ...after, evidence: current.evidence }).toEqual(current);
  },
);

it("keeps an actually unproved current payment fail-closed instead of using the incomplete future quote as a cost certificate", () => {
  const { input } = native();
  for (const action of heads(input)) action.costs[0]!.credits = Number.NaN;
  expect(() => candidates(input)).toThrow("invalid_legal_action_cost");
  expect(() => chooseAiAction(input)).toThrow("invalid_legal_action_cost");
});

it("does not admit a zero-click current head as the one-click HQ conversion", () => {
  const { input } = native();
  for (const action of heads(input)) {
    action.costs = [{ clicks: 0, credits: 0 }];
    // Even an internally consistent corrupt cost claim must not satisfy the
    // independent one-click HQ-conversion admission. Cost drift is tested
    // separately at the quote/DTO boundary.
    action.corpMaintenancePreparationQuote!.currentCost = {
      clicks: 0,
      credits: 0,
    };
    const expenses =
      action.corpMaintenancePreparationQuote!.currentPreparationExpenses;
    if (expenses) Object.assign(expenses, { clicks: 0, credits: 0 });
  }
  const projected = candidates(input);
  for (const action of heads(input)) {
    const candidate = projected.find((c) => c.actionId === action.actionId)!;
    expect(
      corpHqOverflowCandidateIsExactCurrentConversion(input, candidate),
    ).toBe(false);
  }
});

it.each(["missing", "drifted"] as const)(
  "rejects a %s current target at the neutral reader/DTO and planner boundary",
  (kind) => {
    const { input } = native(),
      action = heads(input)[0]!;
    if (kind === "missing") delete action.payload!.serverId;
    else action.payload!.serverId = "unproven-fort";
    expect(() => candidates(input)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
    expect(() => buildAiDecisionInputDto(input)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
    expect(() => chooseAiAction(input)).toThrow(
      "invalid_corp_maintenance_preparation_quote",
    );
  },
);

it("rejects missing required maintenance evidence in the Defense owner rather than replacing the quote or assigning a protection value", () => {
  const { input } = native(),
    action = heads(input)[0]!;
  delete action.corpMaintenancePreparationQuote;
  expect(() => chooseAiAction(input)).toThrow("engine_quote_contract_failed");
});
