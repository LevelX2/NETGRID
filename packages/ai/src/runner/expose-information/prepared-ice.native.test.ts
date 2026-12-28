import { addRezzedCorpIceForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { printedInstall } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import { getPlayerView, getLegalActions } from "@netgrid/engine";
import {
  preparedIceFixture,
  encounterMeasuredIce,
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

it.each([false, true])(
  "keeps measurement targets distinct through planning (reverse %s)",
  (reverse) => {
    const { state, ice, source } = preparedIceFixture();
    const second = addRezzedCorpIceForTest(
      state,
      465,
      "rd",
      "other_measurement",
    );
    for (const id of [ice, second])
      Object.assign(state.cardInstances[id]!, { rezzed: false, faceup: false });
    const input = buildAiDecisionInput(state, "runner");
    if (reverse) input.legalActions = [...input.legalActions].reverse();
    const planner =
      chooseAiAction(input).decisionDebug!.planFirstDecision!.turnPlanning!;
    const heads = planner.heads.filter(
      (h) => h.moduleId === "runner.expose_information",
    );
    expect(new Set(heads.map((h) => h.rootPlanInstanceId)).size).toBe(2);
    for (const server of ["hq", "rd"]) {
      const action = input.legalActions.find(
        (a) => a.source === source && a.payload?.targetServerId === server,
      )!;
      expect(
        planner.consideredLines!.some(
          (line) => line.firstActionId === action.actionId,
        ),
      ).toBe(true);
      expect(
        heads.find((h) => h.actionId === action.actionId)?.assessment
          ?.evidenceCodes,
      ).toContain("runner_expose_information_position:" + server + ":0");
    }
  },
);

it("declines redundant information despite enough credits; preserves conditional Engine strength facts", () => {
  const f = preparedIceFixture();
  const input = buildAiDecisionInput(f.state, "runner");
  const decision = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(
    getLegalActions(f.state, "runner").some((a) => a.source === f.source),
  ).toBe(true);
  expect(action.source).not.toBe(f.source);
  applyNativeAuditAction(f.state, action, decision.selectedChoices);
});

it("keeps the complete first-encounter quote through the positive DTO reader", async () => {
  const { measureIce } =
    await import("../../../../engine/src/test-fixtures/prepared-ice-fixture");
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
