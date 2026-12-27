import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { describe, expect, it } from "vitest";
import { applyAction } from "@netgrid/engine";

import tychoFalseSameTurnJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e653f50a-01-tycho-false-same-turn.json";
import avoidZeroNeedArchivesIceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e653f50a-03-avoid-zero-need-archives-ice.json";
import validHostileSameTurnJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-e653f50a-04-valid-hostile-same-turn.json";
import rdBeforeBackgroundRemoteJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-74e2369-06-rd-before-background-remote.json";
import rdBeforeThirdEmptyRemoteLayerJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-74e2369-07-rd-before-third-empty-remote-layer.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";
import { bindHistoricalRunEventCadence } from "./checkpoint-cadence-fixture.test-support";

describe("match e653f50a Corp remediation decision checkpoints", () => {
  it.each([
    ["rejects the false Tycho same-turn conversion", tychoFalseSameTurnJson],
    [
      "does not ICE zero-need Archives and activates current global ICE support",
      avoidZeroNeedArchivesIceJson,
    ],
    [
      "keeps the real Hostile Takeover same-turn conversion",
      validHostileSameTurnJson,
    ],
    [
      "uses HQ capacity to install the first R&D layer before opening a remote, even though rez remains unfunded",
      rdBeforeBackgroundRemoteJson,
    ],
    [
      "avoids a third empty-remote ICE layer while allowing a protected score plan",
      rdBeforeThirdEmptyRemoteLayerJson,
    ],
  ])("%s", (_label, json) => {
    const checkpoint = fixture(json);
    const result = runAiDecisionCheckpoint(checkpoint);

    expect(result.ok, `${result.code ?? "ok"}: ${result.message}`).toBe(true);
    if (json === rdBeforeBackgroundRemoteJson) {
      expect(result.decision?.evidence).toContain(
        `plan_assessment_evidence:corp_agenda_capacity_defense_conversion:rd:${result.selectedAction!.actionId}`,
      );
      expect(result.selectedAction).toMatchObject({
        costs: [{ clicks: 1 }],
        payload: { placement: "ice", postInstallRezQuoteFinalCredits: 13 },
      });
      expect(result.input.playerView.own.credits).toBe(5);
    }
    if (
      json === tychoFalseSameTurnJson &&
      result.selectedAction?.type === "draw_card"
    ) {
      const { action } = expectCurrentPlanBinding(
        result.input,
        result.decision!,
        { root: "corp.defend_servers", executor: "corp.defend_servers" },
      );
      expect(action).toMatchObject({
        source: "basic_action",
        costs: [{ clicks: 1 }],
      });
      expect(result.decision!.reasonCode).toBe(
        "plan_first.corp.defend_servers",
      );
      expect(result.decision!.evidence).toContain(
        "plan_assessment_evidence:corp_missing_concrete_defense_draw:hq",
      );
    }
    if (json === avoidZeroNeedArchivesIceJson) {
      const before = structuredClone(checkpoint.engine.testOnlyGameState);
      before.eventLog = structuredClone(checkpoint.engine.eventPrefix);
      const { action, plan } = expectCurrentPlanBinding(
        result.input,
        result.decision!,
        { root: "corp.defend_servers", executor: "corp.defend_servers" },
      );
      const servers = result.input.playerView.servers;
      const forts = servers.filter((s) =>
        s.root.some((c) => c.definitionId === 532),
      );
      expect(forts).toHaveLength(1);
      const fort = forts[0]!;
      const encoder = fort.root.find((c) => c.definitionId === 532)!;
      expect(encoder.rezzed).toBe(false);
      expect(action).toMatchObject({
        source: encoder.instanceId,
        costs: [{ credits: 0 }],
        payload: { serverId: fort.id, rootRez: true },
      });
      const gates = servers
        .find((s) => s.id === "hq")!
        .ice.filter((c) => c.subtypes?.includes("code_gate"));
      expect(gates).toHaveLength(2);
      expect(plan.assessmentEvidenceCodes).toContain(
        `corp_rez_structured_ice_support_matches:${gates.map((c) => c.instanceId).join(",")}`,
      );
      const paid = applyAction(before, {
        matchId: before.matchId,
        side: "corp",
        actionId: result.decision!.actionId!,
        clientKnownStateVersion: before.stateVersion,
      });
      expect(paid.ok).toBe(true);
      if (!paid.ok) throw Error(JSON.stringify(paid.error));
      expect(paid.state.cardInstances[encoder.instanceId]!.rezzed).toBe(true);
      expect(paid.state.corp.credits).toBe(before.corp.credits);
      expect(paid.state.corp.clicks).toBe(before.corp.clicks);
      const archivesIce = (state: typeof before) =>
        state.corp.servers.find(s => s.id === "archives")!.ice;
      expect(archivesIce(paid.state)).toEqual(archivesIce(before));
    }
  });
});

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return bindHistoricalRunEventCadence(
    structuredClone(value) as AiDecisionCheckpointV1,
  );
}
