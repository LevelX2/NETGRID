import { referencesDefaultDeckCard } from "./compact-card-reference.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { withCorpSameTurnScoreDefenseReserve } from "../../corp/score/score-reserve-restoration";
import { corpServerProtectionClaims } from "../../corp/defense/corp-server-protection-reserve";

afterEach(resetResidentPlanPortfolioMemory);
function checkpoint() {
  return JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-493-r5-g32-d190.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };
}
function decide(cp: ReturnType<typeof checkpoint>) {
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    cp.input,
    cp.input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const before = JSON.stringify([cp.input.playerView, cp.input.legalActions]);
  const result = chooseAiAction(cp.input);
  expect(result.fallbackUsed).toBe(false);
  expect(cp.input.legalActions).toContainEqual(
    expect.objectContaining({
      actionId: result.actionId,
      expiresAtStateVersion: cp.input.playerView.stateVersion,
    }),
  );
  expect(JSON.stringify([cp.input.playerView, cp.input.legalActions])).toBe(
    before,
  );
  return result;
}
it.each([12, 16])("preserves the funded terminal R&D route against acceleration at %i credits", (credits) => {
  const cp = checkpoint();
  cp.input.playerView.own.credits = credits;
  expect(cp.input.playerView.own).toMatchObject({
    credits,
    clicks: 2,
    agendaPoints: 0,
  });
  expect(corpServerProtectionClaims(cp.input, undefined, { includeMaterialTax: true }).claims)
    .toContainEqual(expect.objectContaining({ serverId: "rd", credits: 6, terminal: true }));
  const result = decide(cp);
  expect(result.actionId).not.toSatisfy((reference: string | undefined) => referencesDefaultDeckCard(reference, 509));
  const scores = residentPlanPortfolioSnapshot(cp.input)!
    .instances.filter((p) => p.moduleId === "corp.score_agenda")
    .map(
      (p) =>
        p.moduleState as {
          signal: {
            agendaDefinitionId?: number;
            sameTurnConversionProof?: string;
            feasible: boolean;
            routeAssessment?: string;
          };
        },
    );
  expect(
    scores.some(
      (p) =>
        p.signal.agendaDefinitionId === 413 &&
        p.signal.sameTurnConversionProof === "engine_quoted_path" &&
        !p.signal.feasible &&
        p.signal.routeAssessment ===
          "corp_same_turn_score_consumes_funded_defense_reserve",
    ),
  ).toBe(true);
});
it("retains the exact acceleration action when the complete score leaves six credits", () => {
  const cp = checkpoint();
  cp.input.playerView.own.credits = 17;
  const result = decide(cp),
    plan = result.decisionDebug!.planFirstDecision!;
  expect(result.actionId).toSatisfy((reference: string | undefined) => referencesDefaultDeckCard(reference, 509));
  expect(plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
});
it("preserves terminal own-score precedence", () => {
  const cp = checkpoint();
  cp.input.playerView.own.agendaPoints = 6;
  const result = decide(cp);
  expect(result.actionId).toSatisfy((reference: string | undefined) => referencesDefaultDeckCard(reference, 509));
  expect(
    result.decisionDebug!.planFirstDecision!.priority?.effectiveClass,
  ).toBe("P1");
});
it("does not reserve breakable tax under ordinary nonterminal central pressure", () => {
  const cp = checkpoint();
  cp.input.playerView.opponent.agendaPoints = 0;
  expect(decide(cp).actionId).toSatisfy((reference: string | undefined) => referencesDefaultDeckCard(reference, 509));
});
it("does not reserve the already paid ICE again", () => {
  const cp = checkpoint();
  cp.input.playerView.servers
    .find((s) => s.id === "rd")!
    .ice.find((c) => c.definitionId === 471)!.rezzed =
    true;
  expect(decide(cp).actionId).toSatisfy((reference: string | undefined) => referencesDefaultDeckCard(reference, 509));
});
it("fails closed when the funded claim loses its complete current score horizon", () => {
  const cp = checkpoint();
  decide(cp);
  const signal = (
    residentPlanPortfolioSnapshot(cp.input)!.instances.find(
      (p) =>
        p.moduleId === "corp.score_agenda" &&
        (p.moduleState as { signal: CorpScoreProjectSignal }).signal
          .agendaDefinitionId === 413,
    )!.moduleState as { signal: CorpScoreProjectSignal }
  ).signal;
  const withoutHorizon = { ...signal, feasible: true };
  delete withoutHorizon.sameTurnConversionCreditHorizon;
  delete withoutHorizon.sameTurnConversionResourceCost;
  expect(() =>
    withCorpSameTurnScoreDefenseReserve(cp.input, withoutHorizon),
  ).toThrow("resource_claim_conflict");
});
