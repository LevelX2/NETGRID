import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import { createHash } from "node:crypto";
import { restoreFixtureInput } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { corpIceRezSupportTargetHasNoCurrentEffect } from "../../corp/defense/corp-defense-rez-support-facts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

const positions = JSON.parse(
  readFileSync(
    new URL(
      "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta551-rez-support-effect.json",
      import.meta.url,
    ),
    "utf8",
  ),
).states;
function capture(key: string) {
  const f = positions[key] as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
    observedActionId: string;
  };
  const input = restoreFixtureInput(f.input);
  return { ...f, input: { ...input, ...buildAiDecisionInputDto(input) } };
}
function hash(input: AiDecisionInputWithDeckCapabilities) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        view: input.playerView,
        actions: input.legalActions,
        events: input.eventTail,
      }),
    )
    .digest("hex");
}
function decide(key: string) {
  const f = capture(key),
    before = hash(f.input);
  expect(Object.values(f.validation).every(Boolean)).toBe(true);
  restoreAiRuntimeCheckpoint(
    f.input,
    f.input.ownDeckSnapshot!.deckSnapshotId,
    f.runtime,
  );
  const result = chooseAiAction(f.input);
  expect(result.fallbackUsed).toBe(false);
  const action = f.input.legalActions.find(
    (a) => a.actionId === result.actionId,
  )!;
  expect(action).toBeDefined();
  expect(action.expiresAtStateVersion).toBe(f.input.playerView.stateVersion);
  expect(result.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: f.input.playerView.stateVersion,
  });
  expect(
    result.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
  ).toBeTruthy();
  expect(
    result.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
  ).toBeTruthy();
  expect(hash(f.input)).toBe(before);
  return { ...f, result, action };
}
describe("native action ICE rez-support current effect", () => {
  beforeEach(resetResidentPlanPortfolioMemory);
  it.each(["emptyInstallment", "emptyTemporary"])(
    "does not buy the complete empty target in %s",
    (key) => {
      const { input, action, result, observedActionId } = decide(key);
      const target = input.playerView.servers
        .flatMap((s) => s.ice)
        .find((i) => i.definitionId === 89)!;
      expect(target.effectivePostRezRunQuote).toMatchObject({
        complete: true,
        effectiveRunQuote: { subroutines: [] },
      });
      expect(
        action.type === "play_operation" &&
          action.payload?.targetCardId === target.instanceId,
      ).toBe(false);
      expect(
        result.decisionDebug?.planFirstDecision?.dispositions.some(
          (d) =>
            d.actionId === observedActionId &&
            d.ownerModuleId === "corp.defend_servers" &&
            d.evidenceCode.startsWith("corp_rez_support_empty_current_effect:"),
        ),
      ).toBe(true);
    },
  );
  it.each(["stopper"])(
    "does not exclude the nonempty stopper as an empty rez-support target in %s",
    (key) => {
      const { input, observedActionId, result } = decide(key);
      const operation = input.legalActions.find(
        (a) => a.actionId === observedActionId,
      )!;
      expect(operation.type).toBe("play_operation");
      const server = input.playerView.servers.find((s) =>
        s.ice.some((i) => i.instanceId === operation.payload?.targetCardId),
      )!;
      const target = server.ice.find(
        (i) => i.instanceId === operation.payload?.targetCardId,
      )!;
      expect(
        corpIceRezSupportTargetHasNoCurrentEffect(input, target, server.id),
      ).toBe(false);
      expect(
        result.decisionDebug?.planFirstDecision?.dispositions.some(
          (d) =>
            d.actionId === observedActionId &&
            d.evidenceCode.startsWith("corp_rez_support_empty_current_effect:"),
        ),
      ).toBe(false);
    },
  );
  it.each([
    "income",
    "variable",
    "emptyOuter",
    "emptyOverflowInstallment",
    "emptyOverflowTemporary",
  ])(
    "requires current operation payout quotes when explicitly removed in %s",
    (key) => {
      const { input } = capture(key);
      const operations = input.legalActions.filter(
        (a) =>
          a.type === "play_operation" &&
          a.payload?.operationFreeRezRunQuoteJson,
      );
      expect(operations.length).toBeGreaterThan(0);
      for (const action of operations)
        delete action.payload!.operationFreeRezRunQuoteJson;
      expect(() => chooseAiAction(input)).toThrowError(
        expect.objectContaining({
          code: "missing_action_semantics",
          context: expect.objectContaining({ owner: "action_semantics" }),
        }),
      );
    },
  );
});

// Binding-corruption variants test only the absence claim, not new LegalActions.
describe("rez-support empty-effect proof boundary", () => {
  it.each(["paid", "activeDynamic", "income", "variable"])(
    "does not call the native %s target empty",
    (key) => {
      const { input } = capture(key);
      const targetId =
        key === "paid"
          ? 92
          : key === "activeDynamic"
            ? 89
            : key === "income"
              ? 72
              : 81;
      const server = input.playerView.servers.find((s) =>
        s.ice.some((i) => i.definitionId === targetId),
      )!;
      const ice = server.ice.find((i) => i.definitionId === targetId)!;
      expect(
        corpIceRezSupportTargetHasNoCurrentEffect(input, ice, server.id),
      ).toBe(false);
    },
  );
  it.each([
    "missing",
    "stale",
    "source",
    "definition",
    "server",
    "inner_source",
  ])("does not infer emptiness from %s binding", (key) => {
    const { input } = capture("emptyInstallment"),
      server = input.playerView.servers.find((s) =>
        s.ice.some((i) => i.definitionId === 89),
      )!,
      ice = server.ice[0]!;
    expect(
      corpIceRezSupportTargetHasNoCurrentEffect(input, ice, server.id),
    ).toBe(true);
    const post = ice.effectivePostRezRunQuote!;
    if (key === "missing") delete ice.effectivePostRezRunQuote;
    if (key === "stale") post.expiresAtStateVersion--;
    if (key === "source") post.cardId = "other";
    if (key === "definition")
      post.iceDefinitionId = syntheticCardDefinitionId("other");
    if (key === "server") post.targetServerId = "rd";
    if (key === "inner_source" && post.complete)
      post.effectiveRunQuote.iceInstanceId = "other";
    expect(
      corpIceRezSupportTargetHasNoCurrentEffect(input, ice, server.id),
    ).toBe(false);
  });
});
