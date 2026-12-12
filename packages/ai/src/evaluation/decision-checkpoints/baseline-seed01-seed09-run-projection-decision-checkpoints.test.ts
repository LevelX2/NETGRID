import { describe, expect, it } from "vitest";

import seed01Decision196Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-baseline-seed01-01-rd-protocol-known-blocked-d196.json";
import seed01Decision278Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-baseline-seed01-02-rd-protocol-known-blocked-d278.json";
import seed01Decision347Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-baseline-seed01-03-rd-protocol-known-blocked-d347.json";
import seed09Decision290Json from "../../../../../data/scenarios/ai-decision-checkpoints/cp-baseline-seed09-01-rd-protocol-known-blocked-d290.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("baseline Seed 01 and Seed 09 card-run projection checkpoints", () => {
  it.each([
    ["Seed 01 decision 196", seed01Decision196Json],
    ["Seed 01 decision 278", seed01Decision278Json],
    ["Seed 01 decision 347", seed01Decision347Json],
    ["Seed 09 decision 290", seed09Decision290Json],
  ])(
    "does not start the constrained R&D-Protocol run at %s",
    (_label, json) => {
      const result = runAiDecisionCheckpoint(
        structuredClone(json) as unknown as AiDecisionCheckpointV1,
      );

      const runs = result.input.legalActions.filter(
        (a) =>
          a.type === "activated_card_ability" &&
          a.payload?.serverId === "rd" &&
          result.input.playerView.own.rig?.some(
            (c) => c.instanceId === a.source && c.definitionId === 262,
          ),
      );
      expect(runs).toHaveLength(1);
      expect(runs[0]).toMatchObject({
        costs: [{ clicks: 1 }],
        payload: {
          runActionKind: "make_run",
          successfulRunAccessReplacement: "private_look_top_rd",
          successfulRunPrivateLookCount: 5,
        },
      });
      expect(result.selectedAction?.actionId).not.toBe(runs[0]!.actionId);
      expect(result.ok, `${result.code ?? "ok"}: ${result.message}`).toBe(true);
    },
  );
});
