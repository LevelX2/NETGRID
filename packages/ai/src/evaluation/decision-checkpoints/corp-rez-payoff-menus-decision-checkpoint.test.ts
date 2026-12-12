import { describe, expect, it } from "vitest";

import checkpointJson from "../../../../../data/scenarios/ai-decision-checkpoints/corp-rez-payoff-menus.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("Corp rez payoff decision checkpoint", () => {
  it("rezzes Menus for certified qualitative encounter defense", () => {
    const result = runAiDecisionCheckpoint(
      structuredClone(checkpointJson) as unknown as AiDecisionCheckpointV1,
    );

    expect(result.ok, `${result.code ?? "ok"}: ${result.message}`).toBe(true);
    {
      const pos = result.input.playerView.run?.position;
      if (pos?.kind !== "ice" || pos.serverId !== "rd")
        throw Error("Expected an R&D ICE approach");
      const ice = result.input.playerView.servers.find(
        (s) => s.id === pos.serverId,
      )!.ice[pos.iceIndex]!;
      expect(result.selectedAction).toMatchObject({
        source: ice.instanceId,
        costs: [{ credits: 0 }],
      });
      expect(result.decision?.evidence).toContain(
        `plan_assessment_evidence:engine_certified_ice_rez_qualitative_encounter_defense:rd:${result.selectedAction!.actionId}`,
      );
    }
  });
});
