import { describe, expect, it } from "vitest";
import {
  buildCandidatePathBinding,
  candidatePathBindingIsRedactionSafe,
} from "./candidate-path-binding";
import { buildSemanticActionSignature } from "./semantic-action-signature";

describe("candidate path bindings", () => {
  it("keeps the binding stable for the same redacted legal-action path", () => {
    const signature = buildSemanticActionSignature({
      actionType: "gain_credit",
      semanticActionType: "economy",
      sourceKind: "basic_action",
      targetIdentity: "none",
      costClass: "hard_gate:none,economy:not_projected",
      timingClass: "snapshot_context:scoreline_relevant",
    });
    const input = {
      signature,
      redactedActionRef: "redacted:test-ref",
      stateVersion: 42,
      side: "runner" as const,
      intentContractId: "test.economy",
    };

    expect(buildCandidatePathBinding(input).bindingKey).toBe(
      buildCandidatePathBinding({ ...input }).bindingKey,
    );
    expect(buildCandidatePathBinding(input).proofStatus).toBe("bound");
  });

  it("separates otherwise identical bindings by target identity", () => {
    const base = {
      actionType: "start_run",
      semanticActionType: "run_pressure",
      sourceKind: "basic_action",
      costClass: "hard_gate:none",
      timingClass: "snapshot_context:reachability_relevant",
    };

    const hq = buildCandidatePathBinding({
      signature: buildSemanticActionSignature({
        ...base,
        targetIdentity: "server:hq",
      }),
      redactedActionRef: "redacted:run",
      stateVersion: 7,
      side: "runner",
      intentContractId: "test.run",
    });
    const rd = buildCandidatePathBinding({
      signature: buildSemanticActionSignature({
        ...base,
        targetIdentity: "server:rd",
      }),
      redactedActionRef: "redacted:run",
      stateVersion: 7,
      side: "runner",
      intentContractId: "test.run",
    });

    expect(hq.bindingKey).not.toBe(rd.bindingKey);
  });

  it("keeps an equivalent relocated offer bound without reusing its old action identity", () => {
    const signature = buildSemanticActionSignature({
      actionType: "gain_credit",
      semanticActionType: "economy",
      sourceKind: "basic_action",
      targetIdentity: "none",
    });
    const input = {
      signature,
      actionId: "current-credit",
      stateVersion: 8,
      side: "runner" as const,
      intentContractId: "test.economy",
    };
    const previous = buildCandidatePathBinding(input);
    const nextVersion = buildCandidatePathBinding({
      ...input,
      stateVersion: 9,
    });
    const nextOffer = buildCandidatePathBinding({
      ...input,
      stateVersion: 9,
      actionId: "fresh-credit",
    });
    expect(nextOffer).toMatchObject({
      actionId: "fresh-credit",
      proofStatus: "bound",
      side: input.side,
      stateVersion: 9,
      signatureKey: previous.signatureKey,
    });
    expect(nextVersion.bindingKey).not.toBe(previous.bindingKey);
    expect(nextOffer.bindingKey).not.toBe(nextVersion.bindingKey);
  });

  it("keeps unresolved target identity as an explicit blocker", () => {
    const binding = buildCandidatePathBinding({
      signature: buildSemanticActionSignature({
        actionType: "install_card",
        semanticActionType: "coverage_setup",
        sourceKind: "visible_card_or_ability",
        sourceDefinitionId: 491,
        targetIdentity: "unknown_target",
      }),
      redactedActionRef: "redacted:install",
      stateVersion: 11,
      side: "corp",
      intentContractId: "test.coverage",
    });

    expect(binding.proofStatus).toBe("blocked");
    expect(binding.blockers).toContain("target_identity_unresolved");
  });

  it("redacts hidden-info markers before emitting a binding", () => {
    const binding = buildCandidatePathBinding({
      signature: buildSemanticActionSignature({
        actionType: "trigger_ability",
        semanticActionType: "unknown",
        sourceKind: "card",
        targetIdentity: "cardInstances.runner.hidden.0",
      }),
      redactedActionRef: "redacted:hidden",
      stateVersion: 1,
      side: "corp",
      intentContractId: "test.hidden",
    });

    expect(candidatePathBindingIsRedactionSafe(binding)).toBe(true);
    expect(JSON.stringify(binding)).not.toContain("cardInstances");
    expect(binding.blockers).toContain("hidden_target_identity_blocked");
  });

  it("clears copied identity keys and evidence when the binding is unsafe", () => {
    const binding = buildCandidatePathBinding({
      signature: buildSemanticActionSignature({
        actionType: "start_run",
        targetIdentity: "server:hq",
      }),
      actionId: "privatePayload.private-record",
      stateVersion: 4,
      side: "runner",
      intentContractId: "test.run",
      blockedReason: "deckTop.private-record",
      evidence: ["reconnectToken.private-record"],
    });
    expect(binding.proofStatus).toBe("blocked");
    expect(binding.blockers).toEqual(["hidden_info_marker_detected"]);
    expect(candidatePathBindingIsRedactionSafe(binding)).toBe(true);
    expect(JSON.stringify(binding)).not.toContain("private-record");
  });

  it("bounds hidden-info marker detection to exact tokens", () => {
    const binding = buildCandidatePathBinding({
      signature: buildSemanticActionSignature({
        actionType: "trigger_ability",
        semanticActionType: "unknown",
        sourceKind: "card",
        targetIdentity: "server:hq",
        costClass: "known:unknown",
      }),
      redactedActionRef: "redacted:visible",
      stateVersion: 1,
      side: "corp",
      intentContractId: "test.visible",
      evidence: ["cardInstancesish-visible"],
    });

    expect(binding.targetIdentity).toBe("server:hq");
    expect(binding.redactedActionRef).toBe("redacted:visible");
    expect(binding.blockers).not.toContain("hidden_info_marker_detected");
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY, -1, 1.5])(
    "rejects an invalid state version (%s)",
    (stateVersion) => {
      expect(() =>
        buildCandidatePathBinding({
          signature: buildSemanticActionSignature({
            actionType: "gain_credit",
            targetIdentity: "none",
          }),
          redactedActionRef: "redacted:test-ref",
          stateVersion,
          side: "runner",
          intentContractId: "test.economy",
        }),
      ).toThrow("candidate_path_binding_state_version_invalid");
    },
  );
});
