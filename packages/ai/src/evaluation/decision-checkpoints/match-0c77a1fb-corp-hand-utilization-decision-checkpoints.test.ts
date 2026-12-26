import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { corpContext } from "../../runtime/plan-first/corp";
import type { CorpPlanDomain } from "../../plans/corp-tactical-plan-contracts";
import { describe, expect, it } from "vitest";

import accountsBeforeDefenseDrawJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-0c77a1fb-02-accounts-before-defense-draw-d5.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match 0c77a1fb Corp hand-utilization checkpoints", () => {
  it("converts Accounts Receivable instead of spending the last click on a speculative defense draw", () => {
    const result = runAiDecisionCheckpoint(
      accountsBeforeDefenseDrawJson as unknown as AiDecisionCheckpointV1,
    );

    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const input = result.input;
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId: buildActionCardSemanticProfilesByDefinitionId(),
    });
    const context = corpContext(input, candidates, undefined, undefined);
    const inventory = (context.domain as CorpPlanDomain).handInventoryFacts!;
    expect(inventory).toMatchObject({
      authority: "plan_input",
      selectionInfluence: "draw_admission_and_cleanup_projection",
    });
    for (const card of input.playerView.own.gripOrHq) {
      const record = inventory.records.find((row) => row.sourceInstanceId === card.instanceId);
      expect(record?.sourceDefinitionId).toBe(card.definitionId);
      expect(record!.domainClaims.length + record!.dispositions.length).toBeGreaterThan(0);
    }
  });
});
