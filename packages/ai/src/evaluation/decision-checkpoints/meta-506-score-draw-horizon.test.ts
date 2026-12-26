import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
afterEach(resetResidentPlanPortfolioMemory);
function native(refresh = true, isolatedScoreWindow = true) {
  const cp = JSON.parse(
    readFileSync(
      new URL("./fixtures/meta-ten-repairs/506-g39-d306.json", import.meta.url),
      "utf8",
    ),
  );
  assertReplayFacts(cp.validation);
  if (refresh) {
    expect(cp.postFixLegalAction.expiresAtStateVersion).toBe(cp.stateVersion);
    cp.input.legalActions = cp.input.legalActions.map(
      (a: { actionId: string }) =>
        a.actionId === cp.postFixLegalAction.actionId
          ? cp.postFixLegalAction
          : a,
    );
  }
  const input = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  } as AiDecisionInputWithDeckCapabilities;
  // This control owns the score/draw contract. The older capture's unrelated
  // Sterdroid rez lacks the current pulse quote and is tested separately below.
  if (isolatedScoreWindow)
    input.legalActions = input.legalActions.filter(
      (action) => action.type !== "rez_card",
    );
  input.playerView.legalActions = input.legalActions;
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  return { input, cp };
}
it("retains the actual current Engine draw fact through the DTO and holds the nonwinning score", () => {
  const { input, cp } = native();
  const score = input.legalActions.find((a) => a.type === "score_agenda")!;
  expect(score.payload).toMatchObject({
    cardId: input.playerView.servers.flatMap(s => s.root)
      .find(c => c.definitionId === 7)!.instanceId,
    corpScoreMandatoryDrawQuoteSchemaVersion: "corp-score-mandatory-draw-horizon-v1",
    corpScoreMandatoryDrawQuoteStateVersion: input.playerView.stateVersion,
    corpScoreMandatoryDrawCurrentBaseCount: cp.postFixLegalAction.payload.corpScoreMandatoryDrawCurrentBaseCount,
    corpScoreMandatoryDrawAddedCount: cp.postFixLegalAction.payload.corpScoreMandatoryDrawAddedCount,
    corpScoreMandatoryDrawAfterBaseCount: cp.postFixLegalAction.payload.corpScoreMandatoryDrawAfterBaseCount,
    corpScoreAgendaPointsAfter: cp.postFixLegalAction.payload.corpScoreAgendaPointsAfter,
  });
  const result = chooseAiAction(input);
  expect(result.actionId).toBe(currentOffer(input, "end_turn").actionId);
  expect(result.fallbackUsed).toBe(false);
  expect(result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
    "corp.complete_turn",
  );
  expect(result.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: result.actionId,
    stateVersion: cp.stateVersion,
  });
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  expect(
    portfolio.instances.some(
      (i) =>
        i.moduleId === "corp.score_agenda" &&
        (i.moduleState as { signal?: { routeAssessment?: string } }).signal
          ?.routeAssessment === "corp_score_mandatory_draw_exceeds_deck" &&
        i.viability !== "ready",
    ),
  ).toBe(true);
});
it("rejects the raw unrelated Sterdroid rez without its current Engine pulse quote", () => {
  const { input } = native(true, false);
  const definitions = visibleSourceDefinitionsByInstanceId(input.playerView);
  const rez = input.legalActions.find(
    (a) => a.type === "rez_card" && definitions[a.source] === 28,
  );
  expect(rez).toBeDefined();
  expect(rez!.payload?.corpTemporaryIceStrengthPulseQuoteJson).toBeTypeOf(
    "string",
  );
  delete rez!.payload!.corpTemporaryIceStrengthPulseQuoteJson;
  expect(() => chooseAiAction(input)).toThrow(
    expect.objectContaining({
      code: "missing_action_semantics",
      context: expect.objectContaining({
        owner: "rules_contract",
        unresolvedActionIds: [rez?.actionId],
      }),
    }),
  );
});
it.each(["absent", "stale", "contradictory"])(
  "fails closed for the %s mandatory score fact",
  (boundary) => {
    const { input } = native(boundary !== "absent");
    const p = input.legalActions.find(
      (a) => a.type === "score_agenda",
    )!.payload!;
    if (boundary === "absent") {
      expect(p.corpScoreMandatoryDrawQuoteSchemaVersion).toBe(
        "corp-score-mandatory-draw-horizon-v1",
      );
      for (const key of Object.keys(p))
        if (key.startsWith("corpScoreMandatoryDraw"))
          delete p[key as keyof typeof p];
    }
    if (boundary === "stale")
      p.corpScoreMandatoryDrawQuoteStateVersion =
        Number(p.corpScoreMandatoryDrawQuoteStateVersion) + 1;
    if (boundary === "contradictory")
      p.corpScoreMandatoryDrawAfterBaseCount = 2;
    expect(() => chooseAiAction(input)).toThrow(/missing_action_semantics/);
  },
);
