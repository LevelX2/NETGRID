import { addRezzedCorpIceForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { printedInstall } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import { getPlayerView } from "@netgrid/engine";
import {
  preparedIceFixture,
  encounterMeasuredIce,
  measureIce,
} from "../../../../engine/src/test-fixtures/prepared-ice-fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput as buildRuntimeInput } from "../../runtime/ai-decision-input";
import type { GameState, CardDefinitionId } from "@netgrid/shared";
function buildAiDecisionInput(state: GameState, side: "runner") {
  const counts = new Map<CardDefinitionId, number>();
  for (const card of Object.values(state.cardInstances))
    if (card.owner === side)
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildRuntimeInput(state, side, {
    ownDeckSnapshot: {
      side,
      deckSnapshotId: "prepared-ice-native",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { applyNativeAuditAction } from "../../test-fixtures/runner-plan-audit.test-support";
import { sanitizeVisibleEffectiveIceRunQuote } from "../../actions/visible-effective-ice-run-quote";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
afterEach(resetResidentPlanPortfolioMemory);

it("uses the Information owner from native installation through paid measurement and review", () => {
  const f = preparedIceFixture(false);
  f.state.cardInstances[f.ice]!.rezzed = false;
  f.state.cardInstances[f.ice]!.faceup = false;
  let state = f.state;
  const types = ["install_card", "activated_card_ability", "resolve_choice"];
  for (const type of types) {
    const input = buildAiDecisionInput(state, "runner");
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(
      action.type,
      `step=${type}; source=${action.source}; owner=${decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId}`,
    ).toBe(type);
    if (type !== "resolve_choice") {
      expect(action.source).toBe(f.source);
      expect(
        decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe("runner.expose_information");
    }
    expect(decision.fallbackUsed).toBe(false);
    state = applyNativeAuditAction(state, action, decision.selectedChoices);
  }
  expect(state.runner.credits).toBe(
    f.state.runner.credits - printedInstall(1232) - 1,
  );
  expect(state.preparedIceEncounters).toMatchObject([
    { targetIceId: f.ice, amount: -2 },
  ]);
  expect(AI_HINTS_BY_CARD.get(1232)?.effects).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        target: "ice.first_target_encounter_next_run",
        amount: -2,
      }),
      expect.objectContaining({ kind: "expose_info", scope: "ice" }),
    ]),
  );
  // Controlled continuation after the Information boundary, not a claimed AI run plan.
  state = encounterMeasuredIce(state);
  expect(state.run?.encounterIceStrengthBonuses?.[0]?.amount).toBe(-2);
});

it("compares all four source and ICE pairs once at the head and picks the same pair in either offer order", () => {
  const { state, ice } = preparedIceFixture(true, 2);
  const second = addRezzedCorpIceForTest(state, 465, "rd", "other_measurement");
  for (const id of [ice, second])
    Object.assign(state.cardInstances[id]!, { rezzed: false, faceup: false });
  const input = buildAiDecisionInput(state, "runner");
  const offers = input.legalActions.filter(
    (a) => a.type === "activated_card_ability",
  );
  expect(offers).toHaveLength(4);
  expect(new Set(offers.map((a) => a.source)).size).toBe(2);
  for (const source of new Set(offers.map((a) => a.source))) {
    expect(
      offers
        .filter((a) => a.source === source)
        .map((a) => a.payload?.targetServerId)
        .sort(),
    ).toEqual(["hq", "rd"]);
  }
  function compare(current: typeof input) {
    const decision = chooseAiAction(current);
    const planner = decision.decisionDebug!.planFirstDecision!.turnPlanning!;
    const heads = planner.heads.filter(
      (h) => h.moduleId === "runner.expose_information",
    );
    expect(heads.map((h) => h.actionId).sort()).toEqual(
      offers.map((a) => a.actionId).sort(),
    );
    expect(new Set(heads.map((h) => h.rootPlanInstanceId)).size).toBe(4);
    expect(new Set(heads.map((h) => h.candidateId)).size).toBe(4);
    for (const offer of offers) {
      const head = heads.find((h) => h.actionId === offer.actionId)!;
      expect(head.assessment?.evidenceCodes).toContain(
        "runner_expose_information_position:" +
          offer.payload?.targetServerId +
          ":0",
      );
      expect(planner.consideredLines).toContainEqual(
        expect.objectContaining({
          firstActionId: offer.actionId,
          rootPlanInstanceId: head.rootPlanInstanceId,
        }),
      );
    }
    expect(
      heads.filter((h) => h.selectedInLine).map((h) => h.actionId),
    ).toEqual([decision.actionId]);
    return decision.actionId;
  }
  const first = compare(input);
  releaseAiMatchRuntime(state.matchId);
  const reversed = structuredClone(input);
  reversed.legalActions = [...input.legalActions].reverse();
  reversed.playerView.legalActions = [
    ...input.playerView.legalActions,
  ].reverse();
  expect(compare(reversed)).toBe(first);
});

it("omits a legal measurement of known ICE and keeps the unseen alternative on the same source", () => {
  const { state, source } = preparedIceFixture();
  const second = addRezzedCorpIceForTest(state, 465, "rd", "other_measurement");
  Object.assign(state.cardInstances[second]!, { rezzed: false, faceup: false });
  const input = buildAiDecisionInput(state, "runner");
  const offers = input.legalActions.filter(
    (a) => a.source === source && a.type === "activated_card_ability",
  );
  expect(offers.map((a) => a.payload?.targetServerId).sort()).toEqual([
    "hq",
    "rd",
  ]);
  const unknown = offers.find((a) => a.payload?.targetServerId === "rd")!;
  const planner =
    chooseAiAction(input).decisionDebug!.planFirstDecision!.turnPlanning!;
  expect(
    planner.heads
      .filter((h) => h.moduleId === "runner.expose_information")
      .map((h) => h.actionId),
  ).toEqual([unknown.actionId]);
  expect(
    planner.consideredLines?.some((l) => l.firstActionId === unknown.actionId),
  ).toBe(true);
});

it("does not plan or pay for a legal measurement when the only ICE is already known", () => {
  const { state, source } = preparedIceFixture();
  const input = buildAiDecisionInput(state, "runner");
  expect(
    input.legalActions.some(
      (a) => a.source === source && a.type === "activated_card_ability",
    ),
  ).toBe(true);
  const decision = chooseAiAction(input);
  expect(
    decision.decisionDebug!.planFirstDecision!.turnPlanning!.heads.some(
      (h) => h.moduleId === "runner.expose_information",
    ),
  ).toBe(false);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action.source).not.toBe(source);
  const after = applyNativeAuditAction(state, action, decision.selectedChoices);
  expect(after.preparedIceEncounters ?? []).toHaveLength(0);
});

it("keeps the complete first-encounter quote through the positive DTO reader", () => {
  const f = preparedIceFixture();
  const state = measureIce(f.state);
  const quote = getPlayerView(state, "runner").servers.find(
    (s) => s.id === "hq",
  )!.ice[0]!.effectiveRunQuote!;
  expect(quote.preparedIceEncounter).toMatchObject({
    assumption: "same_installations_at_first_target_encounter",
    stateVersion: state.stateVersion,
    boundRunId: null,
    sources: [
      { sourceCardInstanceId: f.source, sourceDefinitionId: 1232, amount: -2 },
    ],
  });
  const dto = buildAiDecisionInput(state, "runner").playerView.servers.find(
    (s) => s.id === "hq",
  )!.ice[0]!.effectiveRunQuote!;
  expect(dto).toEqual(quote);
  const invalid = structuredClone(quote);
  invalid.preparedIceEncounter!.sources[0]!.createdAtStateVersion =
    state.stateVersion + 1;
  expect(() => sanitizeVisibleEffectiveIceRunQuote(invalid)).toThrow(
    "prepared_ice_encounter_quote_source_invalid",
  );
});
