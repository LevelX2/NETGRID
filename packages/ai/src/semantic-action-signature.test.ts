import { describe, expect, it } from "vitest";
import { buildActionSemanticCandidates } from "./action-semantic-candidate";
import {
  buildSemanticActionSignature,
  semanticActionSignatureFromCandidate,
  signatureInputIsRedactionSafe,
} from "./semantic-action-signature";

describe("semantic action signatures", () => {
  it("builds the same signature for the same semantic legal-action shape", () => {
    const input = {
      actionType: "install_card",
      semanticActionType: "board_development",
      sourceKind: "visible_card_or_ability",
      sourceDefinitionId: 213,
      abilityId: "install",
      targetIdentity: "ownCard:grip:onr_v1_001_afreet",
      costClass: "known:known,click:1,credit:3",
      timingClass: "phase:main,turn:runner",
    };

    const signature = buildSemanticActionSignature(input);
    expect(signature.sourceDefinitionId).toBe(input.sourceDefinitionId);
    expect(signature.signatureKey).toBe(
      buildSemanticActionSignature({ ...input }).signatureKey,
    );
    // Same semantic kind, cost, target and ability; a different definition
    // is not the same semantic signature (physical instances bind elsewhere).
    expect(signature.signatureKey).not.toBe(
      buildSemanticActionSignature({ ...input, sourceDefinitionId: 214 })
        .signatureKey,
    );
  });

  it("separates otherwise identical actions by target identity", () => {
    const first = buildSemanticActionSignature({
      actionType: "start_run",
      semanticActionType: "run_pressure",
      sourceKind: "basic_action",
      targetIdentity: "server:rd",
      costClass: "known:known,click:1",
      timingClass: "phase:main,turn:runner",
    });
    const second = buildSemanticActionSignature({
      actionType: "start_run",
      semanticActionType: "run_pressure",
      sourceKind: "basic_action",
      targetIdentity: "server:hq",
      costClass: "known:known,click:1",
      timingClass: "phase:main,turn:runner",
    });

    expect(first.signatureKey).not.toBe(second.signatureKey);
  });

  it("blocks hidden-info markers from the emitted signature fields", () => {
    const unsafe = buildSemanticActionSignature({
      actionType: "trigger_ability",
      semanticActionType: "unknown",
      sourceKind: "card",
      targetIdentity: "cardInstances.runner.hidden.0",
      costClass: "known:unknown",
      timingClass: "phase:main",
    });

    expect(
      signatureInputIsRedactionSafe({
        targetIdentity: "deckTop.0",
        actionType: "draw_card",
      }),
    ).toBe(false);
    expect(JSON.stringify(unsafe)).not.toContain("cardInstances");
    expect(unsafe.targetIdentity).toBe("unknown_hidden_blocked");
  });

  it("redacts a forbidden marker even in the base action labels", () => {
    const signature = buildSemanticActionSignature({
      actionType: "privatePayload",
      semanticActionType: "decisionDebug.explanation",
      sourceKind: "deckTop",
    });

    expect(signature).toMatchObject({
      actionType: "unknown",
      semanticActionType: "unknown",
      sourceKind: "unknown",
    });
    expect(signatureInputIsRedactionSafe(signature)).toBe(true);
  });

  it("distinguishes different multi-break sets with the same first target", () => {
    const signatureFor = (
      subroutineIndexes: readonly number[],
      label = "Break subroutines",
    ) => {
      const [candidate] = buildActionSemanticCandidates({
        legalActions: [
          {
            actionId: "runner.multi-break",
            type: "break_subroutine",
            label,
            source: "runner-visible-breaker",
            side: "runner",
            timingPoint: "run.encounter_ice",
            expiresAtStateVersion: 1,
            costs: [],
            visibility: "public",
            targetRequirements: [],
            payload: { iceId: "visible-ice" },
            subroutineIndexes,
          },
        ],
      });
      return semanticActionSignatureFromCandidate(candidate!).signatureKey;
    };

    expect(signatureFor([0, 1])).not.toBe(signatureFor([0, 2]));
    expect(signatureFor([0, 1])).toBe(signatureFor([0, 1], "Renamed offer"));
  });

  it("bounds hidden-info marker detection to exact tokens", () => {
    const signature = buildSemanticActionSignature({
      actionType: "trigger_ability",
      semanticActionType: "unknown",
      sourceKind: "card",
      targetIdentity: "server:hq",
      costClass: "privatePayloadish_cost",
      timingClass: "phase:main",
    });

    expect(
      signatureInputIsRedactionSafe({
        actionType: "trigger_ability",
        costClass: "privatePayloadish_cost",
      }),
    ).toBe(true);
    expect(signature.targetIdentity).toBe("server:hq");
    expect(signature.costClass).toBe("privatePayloadish_cost");
  });
});
