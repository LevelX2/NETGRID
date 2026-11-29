import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";
import { readCorpCentralAgendaExposure } from "./corp-central-defense-facts-adapter";
import { assessMaintenancePreparation } from "./maintenance-preparation";

const fixture = JSON.parse(
  readFileSync(
    new URL("./fixtures/paid-profile-central-funding.json", import.meta.url),
    "utf8",
  ),
);
const original = JSON.parse(
  readFileSync(
    new URL(
      "../../evaluation/decision-checkpoints/fixtures/floodgate-conditional-price-245.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
// The saved peer fixture declares a known RD allocation owner-service input.
// It does not claim a naturally played state or a full planner allocation result.
const allocation = fixture.allocation;
const paidScope = {
  kind: "bound_fixed_rez_profile" as const,
  paidIceInstanceId: "c2p1",
};
afterEach(resetResidentPlanPortfolioMemory);

function inspect(state: GameState) {
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const input = buildAiDecisionInput(state, "corp", fixture.actorContext);
  const action = input.legalActions.find(
    (action) => action.type === "rez_card" && action.source === "c3va",
  )!;
  expect(action).toBeDefined();
  const candidate = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).find((candidate) => candidate.actionId === action.actionId)!;
  return {
    input,
    action,
    assessment: assessMaintenancePreparation(input, candidate, [], allocation)!
      .futureAssessment,
  };
}

function stateWith(credits: number, clicks: number): GameState {
  const state = structuredClone(fixture.state) as GameState;
  state.corp.credits = credits;
  state.corp.clicks = clicks;
  return state;
}

it("preserves the saved red fixture's other central funding claim through the complete maintenance assessment", () => {
  const state = stateWith(8, 3);
  expect(hashState(state)).toBe("fnv1a:11e04049");
  const { input, assessment } = inspect(state);
  const other = input.playerView.servers
    .find((server) => server.id === "rd")!
    .ice.find((ice) => ice.instanceId === "c2q5")!;
  expect(other.effectiveRezCostQuote).toMatchObject({
    complete: true,
    finalCredits: 10,
    expiresAtStateVersion: 245,
  });
  expect(input.legalActions).toContainEqual(
    expect.objectContaining({
      type: "gain_credit",
      source: "basic_action",
      costs: [{ clicks: 1 }],
      payload: expect.objectContaining({ gainCreditsAmount: 1 }),
    }),
  );
  expect(corpSpendConsumesKnownCentralRezReserve(input, allocation, 0, 3)).toBe(
    true,
  );
  expect(
    corpSpendConsumesKnownCentralRezReserve(input, allocation, 0, 3, paidScope),
  ).toBe(true);
  expect(
    assessment.profileAdmissions.find(
      (profile) => profile.kind === "fixed_rez",
    ),
  ).toMatchObject({
    rezIceInstanceId: "c2p1",
    additionalRezCredits: 7,
    status: "not_funded",
    reason: "central_rez_reserve",
  });
  expect(hashState(state)).toBe("fnv1a:11e04049");
});

it.each([
  [7, 3, "not_funded", "credits"],
  [8, 1, "funded", "exact_expenses_and_reserves_admitted"],
  [8, 2, "not_funded", "central_rez_reserve"],
  [8, 3, "not_funded", "central_rez_reserve"],
  [17, 3, "lost_funded_route", "central_rez_reserve"],
  [18, 3, "funded", "exact_expenses_and_reserves_admitted"],
  [19, 3, "funded", "exact_expenses_and_reserves_admitted"],
] as const)(
  "keeps actual expense/reserve boundaries at Corp%s/clicks%s",
  (credits, clicks, status, reason) => {
    const { assessment, input, action } = inspect(stateWith(credits, clicks));
    expect(action.costs).toEqual([{ credits: 1 }]);
    expect(
      assessment.profileAdmissions.find(
        (profile) => profile.kind === "fixed_rez",
      ),
    ).toMatchObject({
      additionalRezCredits: 7,
      status,
      reason,
    });
    if (credits === 8) {
      expect(
        corpSpendConsumesKnownCentralRezReserve(
          input,
          allocation,
          0,
          clicks,
          paidScope,
        ),
      ).toBe(clicks >= 2);
    }
  },
);

it("excludes exactly the paid HQ instance and retains the claim if a different instance is named", () => {
  const state = stateWith(8, 3);
  state.cardInstances.c2q5!.rezzed = true;
  state.cardInstances.c2q5!.faceup = true;
  const { input } = inspect(state);
  const hq = {
    status: "known",
    selectedServerId: "hq",
    evidence: { hq: { threat: "material" }, rd: { threat: "none" } },
  } as typeof allocation;
  expect(corpSpendConsumesKnownCentralRezReserve(input, hq, 0, 0)).toBe(true);
  expect(
    corpSpendConsumesKnownCentralRezReserve(input, hq, 0, 0, paidScope),
  ).toBe(false);
  expect(
    corpSpendConsumesKnownCentralRezReserve(input, hq, 0, 0, {
      ...paidScope,
      paidIceInstanceId: "c2q5",
    }),
  ).toBe(true);
});

it("retains the distinct terminal-score funding exception at a genuine terminal exposure and preserves its cash reserve", () => {
  const state = stateWith(8, 3);
  state.agendaPointsToWin = 6;
  // Isolate the RD funding claim from the separately already rezzed HQ ICE.
  state.cardInstances.c2p1!.rezzed = true;
  state.cardInstances.c2p1!.faceup = true;
  const { input } = inspect(state);
  const exposure = readCorpCentralAgendaExposure(input, "rd")!;
  expect(exposure.maximumPoints).toBe(
    input.playerView.agendaPointsToWin - input.playerView.opponent.agendaPoints,
  );
  expect(corpSpendConsumesKnownCentralRezReserve(input, allocation, 0, 3)).toBe(
    true,
  );
  expect(
    corpSpendConsumesKnownCentralRezReserve(input, allocation, 0, 3, {
      kind: "funded_terminal_score_admission",
    }),
  ).toBe(false);
  state.corp.credits = 18;
  const cash = inspect(state).input;
  expect(
    corpSpendConsumesKnownCentralRezReserve(cash, allocation, 9, 3, {
      kind: "funded_terminal_score_admission",
    }),
  ).toBe(true);
});

it("preserves original245's separate7/7 and1/1 profiles and its exact unforced c9 owner route/replay", () => {
  const state = structuredClone(original.state) as GameState;
  expect(hashState(state)).toBe("fnv1a:79d793dd");
  const { input, assessment } = inspect(state);
  expect(assessment.entryBudget).toMatchObject({
    complete: true,
    profiles: [
      {
        kind: "current",
        frames: [
          { maximumRemainingNormalCredits: 7 },
          { maximumRemainingNormalCredits: 7 },
        ],
      },
      {
        kind: "fixed_rez",
        frames: [
          { maximumRemainingNormalCredits: 1 },
          { maximumRemainingNormalCredits: 1 },
        ],
      },
    ],
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({
    actionId: "c9",
    fallbackUsed: false,
    timeoutUsed: false,
  });
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("corp.complete_turn");
  expect(plan.route).toMatchObject({
    actionId: "c9",
    stateVersion: state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const selected = input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  );
  if (!selected)
    throw Error("Chosen original245 action is not a current offer");
  const after = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: selected.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  expect(after.ok).toBe(true);
  if (!after.ok) throw Error(after.error.message);
  expect(validateGameState(after.state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    state,
    after.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after.state));
});
