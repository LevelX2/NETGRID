import { apply, assertReplay, offer } from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { printedRez } from "../../test-fixtures/printed-card.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  CARD_DEFINITIONS_BY_ID,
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
import {
  corpCentralRezShortfall,
  corpSpendConsumesKnownCentralRezReserve,
} from "./corp-defense-domain-signals";
import { readCorpCentralAgendaExposure } from "./corp-central-defense-facts-adapter";
import { assessMaintenancePreparation } from "./maintenance-preparation";
import { quoteAccessTrashCost } from "../../../../engine/src/ability-engine/trash-cost-modifiers";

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
  expect(action.side).toBe("corp");
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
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
  expect(candidate.sourceCardInstanceId).toBe(action.source);
  return { input, action, candidate };
}

function stateWith(credits: number, clicks: number): GameState {
  const state = structuredClone(fixture.state) as GameState;
  state.corp.credits = credits;
  state.corp.clicks = clicks;
  return state;
}

it("keeps Security Zone's static trash protection separate from Maintenance and the other central funding claim", () => {
  const state = stateWith(8, 3);
  const before = hashState(state);
  const { input, action, candidate } = inspect(state);
  expect(state.cardInstances[action.source]!.definitionId).toBe(626);
  expect(action.costs).toEqual([{ credits: printedRez(626) }]);
  expect(action.payload).not.toHaveProperty(
    "corpMaintenancePreparationQuoteJson",
  );
  expect(
    assessMaintenancePreparation(input, candidate, [], allocation),
  ).toBeUndefined();
  const targetId = "c3k5";
  const hqRoot = state.corp.servers.find((server) => server.id === "hq")!.root;
  expect(hqRoot).toContain(action.source);
  expect(hqRoot).toContain(targetId);
  expect(state.cardInstances[action.source]!.rezzed).toBe(false);
  const target =
    CARD_DEFINITIONS_BY_ID[state.cardInstances[targetId]!.definitionId]!;
  const initialCost = quoteAccessTrashCost(
    state,
    targetId,
    target,
    target.trashCost!,
  );
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.cardInstances[action.source]!.rezzed).toBe(true);
  expect(result.state.corp.credits).toBe(state.corp.credits - printedRez(626));
  expect(result.state.cardInstances[action.source]!.maintenance).not.toBe(true);
  expect(
    quoteAccessTrashCost(result.state, targetId, target, target.trashCost!)
      .totalCost,
  ).toBe(initialCost.totalCost + 3);
  const other = input.playerView.servers
    .find((server) => server.id === "rd")!
    .ice.find((ice) => ice.instanceId === "c2q5")!;
  expect(other.definitionId).toBe(441);
  expect(other.effectiveRezCostQuote).toMatchObject({
    complete: true,
    cardId: other.instanceId,
    targetServerId: "rd",
    finalCredits: printedRez(441),
    expiresAtStateVersion: state.stateVersion,
  });
  const funding = currentOffer(input, "gain_credit");
  expect(funding.payload?.gainCreditsAmount).toBe(1);
  expect(corpSpendConsumesKnownCentralRezReserve(input, allocation, 0, 3)).toBe(
    true,
  );
  expect(
    corpSpendConsumesKnownCentralRezReserve(input, allocation, 0, 3, paidScope),
  ).toBe(true);
  expect(hashState(state)).toBe(before);
});

it.each([
  [7, 3],
  [8, 1],
  [8, 2],
  [8, 3],
  [17, 3],
  [18, 3],
  [19, 3],
] as const)(
  "preserves the independently quoted R&D reserve at Corp%s/clicks%s",
  (credits, clicks) => {
    const state = stateWith(credits, clicks);
    const { input } = inspect(state);
    const quote = input.playerView.servers
      .find((s) => s.id === "rd")!
      .ice.find((ice) => ice.instanceId === "c2q5")!.effectiveRezCostQuote;
    expect(quote).toMatchObject({
      complete: true,
      cardId: "c2q5",
      targetServerId: "rd",
      finalCredits: printedRez(441),
      expiresAtStateVersion: state.stateVersion,
    });
    const funding = currentOffer(input, "gain_credit");
    expect(funding.payload?.gainCreditsAmount).toBe(1);
    // Basic funding can add one credit per remaining click. Spending down to
    // zero loses that known ten-credit rez exactly when it was fundable before.
    expect(
      corpSpendConsumesKnownCentralRezReserve(
        input,
        allocation,
        0,
        clicks,
        paidScope,
      ),
    ).toBe(credits + clicks >= printedRez(441));
    const required = printedRez(441);
    expect(
      corpCentralRezShortfall(input, allocation, {
        credits: 0, clicks, corpCreditGainDebt: 0,
      }, paidScope),
    ).toEqual(
      credits + clicks < required
        ? undefined
        : {
            server: "rd",
            window: credits >= required ? "current" : "reachable",
            claimCredits: required,
            gap: required - (credits >= required ? 0 : clicks),
          },
    );
    expect(
      corpSpendConsumesKnownCentralRezReserve(
        input,
        allocation,
        credits,
        clicks,
        paidScope,
      ),
    ).toBe(false);
  },
);

it("leaves a nominal HQ rez price out of the reserve when it buys no access reduction", () => {
  const state = stateWith(8, 3);
  state.cardInstances.c2q5!.rezzed = true;
  state.cardInstances.c2q5!.faceup = true;
  const { input } = inspect(state);
  const hq = {
    status: "known",
    selectedServerId: "hq",
    evidence: { hq: { threat: "material" }, rd: { threat: "none" } },
  } as typeof allocation;
  expect(corpSpendConsumesKnownCentralRezReserve(input, hq, 0, 0)).toBe(false);
  expect(
    corpSpendConsumesKnownCentralRezReserve(input, hq, 0, 0, paidScope),
  ).toBe(false);
  expect(
    corpSpendConsumesKnownCentralRezReserve(input, hq, 0, 0, {
      ...paidScope,
      paidIceInstanceId: "c2q5",
    }),
  ).toBe(false);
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

it("retains an ordinary owner route and deterministic replay with the current static Security Zone", () => {
  const state = structuredClone(original.state) as GameState;
  const { input, candidate } = inspect(state);
  expect(
    assessMaintenancePreparation(input, candidate, [], allocation),
  ).toBeUndefined();
  const decision = chooseAiAction(input);
  const selected = currentOffer(input, "end_turn");
  expect(decision).toMatchObject({
    actionId: selected.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.selectedPlan?.moduleId).toBe("corp.complete_turn");
  expect(plan.route).toMatchObject({
    actionId: selected.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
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

it.each([
  // Initial pool, clicks, debt, actual pool after basic gains, lost reserve gap.
  [8, 2, 0, 10, 8],
  [8, 2, 1, 9, null],
  [8, 2, 2, 8, null],
  [8, 3, 1, 10, 8],
  [10, 2, 2, 10, 10],
] as const)(
  "settles the remaining debt once before claiming reachability at %i credits, %i clicks and %i debt",
  (credits, clicks, debt, available, gap) => {
    const state = stateWith(credits, clicks);
    if (debt)
      state.actionEconomy = {
        ...state.actionEconomy,
        corpCreditForfeitDebt: { remaining: debt },
      };
    const { input } = inspect(state);
    expect(input.playerView.own.corpCreditGainDebt ?? 0).toBe(debt);
    let funded = structuredClone(state);
    for (let step = 0; step < clicks; step++)
      funded = apply(funded, offer(funded, "corp", (a) => a.type === "gain_credit"));
    expect(funded.corp.credits).toBe(available);
    assertReplay(state, funded);
    const required = printedRez(441);
    expect(corpSpendConsumesKnownCentralRezReserve(input, allocation, 0, clicks, paidScope))
      .toBe(available >= required);
    expect(corpCentralRezShortfall(input, allocation, {
      credits: 0, clicks, corpCreditGainDebt: debt,
    }, paidScope))
      .toEqual(gap === null ? undefined : {
        server: "rd",
        claimCredits: required,
        window: credits >= required ? "current" : "reachable",
        gap,
      });
  },
);
