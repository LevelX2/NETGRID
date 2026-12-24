import { describe, expect, it } from "vitest";
import { buildCandidatePathBinding } from "./candidate-path-binding";
import { buildLegalActionWitness } from "./legalaction-witness";
import { buildSemanticActionSignature } from "./semantic-action-signature";
import { resolveCandidateTargetIdentity } from "./target-identity-resolver";
import {
  buildPlayerActionFromCandidateBinding,
  buildPlayerActionFromWitness,
} from "./playeraction-dry-run-builder";
import type { LegalAction } from "@netgrid/shared";

describe("playeraction dry-run builder", () => {
  it("builds a no-target basic action when a real actionId is present", () => {
    const binding = buildCandidatePathBinding({
      signature: buildSemanticActionSignature({
        actionType: "gain_credit",
        semanticActionType: "economy",
        sourceKind: "basic_action",
        targetIdentity: "none",
      }),
      actionId: "rb.1",
      stateVersion: 12,
      side: "runner",
      intentContractId: "test.economy",
    });
    const result = buildPlayerActionFromCandidateBinding({
      binding,
      targetIdentity: resolveCandidateTargetIdentity({
        actionType: "gain_credit",
        targetIdentity: "none",
      }),
      legalActionIds: ["rb.1"],
    });

    expect(result.status).toBe("built");
    expect(result.playerAction).toMatchObject({
      side: "runner",
      actionId: "rb.1",
      clientKnownStateVersion: 12,
    });
  });

  it("builds a server-targeted run action when the target is stable", () => {
    const binding = buildCandidatePathBinding({
      signature: buildSemanticActionSignature({
        actionType: "start_run",
        semanticActionType: "run_pressure",
        sourceKind: "basic_action",
        targetIdentity: "server:rd",
      }),
      actionId: "rs.rd",
      stateVersion: 20,
      side: "runner",
      intentContractId: "test.run",
    });
    const result = buildPlayerActionFromCandidateBinding({
      binding,
      targetIdentity: resolveCandidateTargetIdentity({
        actionType: "start_run",
        targetIdentity: "server:rd",
      }),
      matchId: "bound-test-match",
      legalActionIds: ["rs.rd", "rs.other.rd"],
    });

    expect(result.status).toBe("built");
    expect(result.playerAction).toMatchObject({
      matchId: "bound-test-match",
      side: "runner",
      actionId: "rs.rd",
      clientKnownStateVersion: 20,
    });
    expect(result.playerAction?.selectedTargets).toEqual({ serverId: "rd" });
  });

  it("blocks a resolved target that differs from the bound target", () => {
    const binding = buildCandidatePathBinding({
      signature: buildSemanticActionSignature({
        actionType: "start_run",
        semanticActionType: "run_pressure",
        sourceKind: "basic_action",
        targetIdentity: "server:rd",
      }),
      actionId: "rs.rd",
      stateVersion: 20,
      side: "runner",
      intentContractId: "test.run",
    });
    const result = buildPlayerActionFromCandidateBinding({
      binding,
      targetIdentity: resolveCandidateTargetIdentity({
        actionType: "start_run",
        targetIdentity: "server:hq",
      }),
      legalActionIds: ["rs.rd"],
    });
    expect(result.status).toBe("blocked");
    expect(result.blockers).toContain("target_identity_differs_from_binding");
    expect(result.playerAction).toBeUndefined();
  });

  it("uses the Engine's choice payload for a bound option", () => {
    const targetIdentity = "choice:choice_1:option_a";
    const binding = buildCandidatePathBinding({
      signature: buildSemanticActionSignature({
        actionType: "resolve_choice",
        semanticActionType: "choice.resolve",
        sourceKind: "game_rule",
        targetIdentity,
      }),
      actionId: "rn.test",
      stateVersion: 20,
      side: "runner",
      intentContractId: "test.choice",
    });
    const result = buildPlayerActionFromCandidateBinding({
      binding,
      targetIdentity: resolveCandidateTargetIdentity({
        actionType: "resolve_choice",
        targetIdentity,
      }),
      legalActionIds: ["rn.test"],
    });
    expect(result.status).toBe("built");
    expect(result.playerAction).toMatchObject({
      actionId: "rn.test",
      clientKnownStateVersion: 20,
      side: "runner",
    });
    expect(result.playerAction?.selectedChoices).toEqual({
      choiceId: "choice_1",
      selectedOptionIds: ["option_a"],
    });
  });

  it("blocks when target identity is missing", () => {
    const binding = buildCandidatePathBinding({
      signature: buildSemanticActionSignature({
        actionType: "start_run",
        semanticActionType: "run_pressure",
        sourceKind: "basic_action",
        targetIdentity: "server:unknown",
      }),
      actionId: "rs.unknown",
      stateVersion: 20,
      side: "runner",
      intentContractId: "test.run",
    });
    const result = buildPlayerActionFromCandidateBinding({
      binding,
      targetIdentity: resolveCandidateTargetIdentity({
        actionType: "start_run",
        targetIdentity: "server:unknown",
      }),
      legalActionIds: ["rs.unknown"],
    });

    expect(result.status).toBe("blocked");
    expect(result.blockers).toContain("server_target_missing");
  });

  it("blocks when the actionId is not present in the reviewed LegalActions", () => {
    const binding = buildCandidatePathBinding({
      signature: buildSemanticActionSignature({
        actionType: "gain_credit",
        semanticActionType: "economy",
        sourceKind: "basic_action",
        targetIdentity: "none",
      }),
      actionId: "rb.1",
      stateVersion: 12,
      side: "runner",
      intentContractId: "test.economy",
    });
    const result = buildPlayerActionFromCandidateBinding({
      binding,
      targetIdentity: resolveCandidateTargetIdentity({
        actionType: "gain_credit",
        targetIdentity: "none",
      }),
      legalActionIds: ["r8.1"],
    });

    expect(result.status).toBe("blocked");
    expect(result.blockers).toContain("action_not_in_legal_actions");
    expect(result.playerAction).toBeUndefined();
  });

  it("blocks redacted action refs before building a PlayerAction", () => {
    const binding = buildCandidatePathBinding({
      signature: buildSemanticActionSignature({
        actionType: "gain_credit",
        semanticActionType: "economy",
        sourceKind: "basic_action",
        targetIdentity: "none",
      }),
      redactedActionRef: "redacted:basic",
      stateVersion: 12,
      side: "runner",
      intentContractId: "test.economy",
    });
    const result = buildPlayerActionFromCandidateBinding({
      binding,
      targetIdentity: resolveCandidateTargetIdentity({
        actionType: "gain_credit",
        targetIdentity: "none",
      }),
    });

    expect(result.status).toBe("blocked");
    expect(result.blockers).toContain("action_id_redacted");
  });
});

describe("player action builder from LegalActionWitness", () => {
  it("builds no-target basic actions", () => {
    const result = buildPlayerActionFromWitness({
      witness: buildLegalActionWitness({
        legalAction: action("gain_credit", { expiresAtStateVersion: 17 }),
        stateVersion: 17,
      }),
      legalActionIds: ["test.gain_credit"],
    });

    expect(result.status).toBe("built");
    expect(result.playerAction).toMatchObject({
      actionId: "test.gain_credit",
      clientKnownStateVersion: 17,
      side: "runner",
    });
    expect(result.playerAction?.selectedTargets).toBeUndefined();
  });

  it("builds server runs", () => {
    const result = buildPlayerActionFromWitness({
      witness: buildLegalActionWitness({
        legalAction: action("start_run", {
          expiresAtStateVersion: 20,
          payload: { serverId: "hq" },
          targetRequirements: [
            { id: "server", kind: "server", allowedServers: ["hq"] },
          ],
        }),
        stateVersion: 20,
      }),
    });

    expect(result.status).toBe("built");
    expect(result.playerAction?.selectedTargets).toEqual({ serverId: "hq" });
  });

  it("keeps an exact hosted-install binding without inventing a second target selection", () => {
    const result = buildPlayerActionFromWitness({
      witness: buildLegalActionWitness({
        legalAction: action("install_card", {
          actionId: "rc.program.hardware_host",
          expiresAtStateVersion: 23,
          payload: {
            cardId: "program_to_install",
            hostOnCardId: "hardware_host",
          },
          targetRequirements: [
            {
              id: "hostProgram",
              kind: "card",
              side: "runner",
              zoneScope: ["runner.rig.hardware"],
              targetCardRef: "hardware_host",
              visibility: "public",
            },
          ],
        }),
        stateVersion: 23,
      }),
      legalActionIds: ["rc.program.hardware_host"],
    });

    expect(result.status).toBe("built");
    expect(result.playerAction).toMatchObject({
      actionId: "rc.program.hardware_host",
      clientKnownStateVersion: 23,
      side: "runner",
    });
    expect(result.playerAction?.selectedTargets).toBeUndefined();
  });

  it("builds exact choice IDs and options containing separators", () => {
    const result = buildPlayerActionFromWitness({
      witness: buildLegalActionWitness({
        legalAction: action("resolve_choice", {
          expiresAtStateVersion: 21,
          choiceRequirements: [
            {
              choiceId: "choice:1",
              minSelections: 1,
              maxSelections: 1,
              optionIds: ["option:a"],
            },
          ],
          targetRequirements: [],
        }),
        stateVersion: 21,
        selectedChoices: {
          choiceId: "choice:1",
          selectedOptionIds: ["option:a"],
        },
      }),
    });

    expect(result.status).toBe("built");
    expect(result.playerAction?.selectedChoices).toEqual({
      choiceId: "choice:1",
      selectedOptionIds: ["option:a"],
    });
  });

  it("blocks a multiple-option selection where one option cannot reconstruct the action", () => {
    const result = buildPlayerActionFromWitness({
      witness: buildLegalActionWitness({
        legalAction: action("resolve_choice", {
          expiresAtStateVersion: 22,
          choiceRequirements: [
            {
              choiceId: "choice_2",
              minSelections: 2,
              maxSelections: 2,
              optionIds: ["option_a", "option_b"],
            },
          ],
        }),
        stateVersion: 22,
        selectedChoices: {
          choiceId: "choice_2",
          selectedOptionIds: ["option_a", "option_b"],
        },
      }),
    });
    expect(result.status).toBe("blocked");
    expect(result.blockers).toContain("choice_option_missing");
  });

  it("blocks a witness from a different state version", () => {
    const result = buildPlayerActionFromWitness({
      witness: buildLegalActionWitness({
        legalAction: action("gain_credit", { expiresAtStateVersion: 1 }),
        stateVersion: 2,
      }),
    });
    expect(result.status).toBe("blocked");
    expect(result.blockers).toContain("witness_state_version_mismatch");
    expect(result.playerAction).toBeUndefined();
  });

  it("blocks hidden targets and missing legal action membership", () => {
    const result = buildPlayerActionFromWitness({
      witness: buildLegalActionWitness({
        legalAction: action("trigger_ability", {
          source: "cardInstances.runner.stack.0",
          targetRequirements: [
            { id: "target", kind: "card", visibility: "engine_only" },
          ],
        }),
        stateVersion: 22,
        selectedTargets: { target: "cardInstances.runner.stack.0" },
      }),
      legalActionIds: ["other"],
    });

    expect(result.status).toBe("blocked");
    expect(result.blockers).toContain("action_not_in_legal_actions");
    expect(result.playerAction).toBeUndefined();
    expect(result.blockers).toContain("witness_hidden_blocked");
  });
});

function action(
  type: LegalAction["type"],
  overrides: Partial<LegalAction> = {},
): LegalAction {
  return {
    actionId: `test.${type}`,
    side: "runner",
    type,
    label: type,
    source: "basic_action",
    timingPoint: "runner_action.main",
    costs: [],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 1,
    ...overrides,
  };
}
