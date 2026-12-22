import { canonicalCapabilityId, capabilityKey } from "@netgrid/cards";
import { syntheticCardDefinitionId } from "@netgrid/engine/test-fixtures/synthetic-card-definition-id";
import type { LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import type { ActionSemanticCandidate } from "../action-semantic-candidate";

import { applyCardActionSourceBinding } from "./action-source-binding";

describe("applyCardActionSourceBinding", () => {
  it("requires ability binding only for exact action types", () => {
    expect(
      applyCardActionSourceBinding(
        candidate(),
        action("break_subroutine"),
        [],
        undefined,
      ).projectionIssues,
    ).toContain("ability_unresolved");
    expect(
      applyCardActionSourceBinding(
        candidate(["ability_unresolved"]),
        action("break_subroutine_noise"),
        [],
        undefined,
      ).projectionIssues,
    ).not.toContain("ability_unresolved");
  });

  it("binds canonical AbilityRef exactly and rejects a hybrid ref", () => {
    const abilityId = canonicalCapabilityId(
      366,
      capabilityKey("store_credits"),
    );
    const canonical = {
      ...action("activated_card_ability"),
      source: "source",
      payload: {
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityId: abilityId,
        cardImplementationAbilityKey: "store_credits",
      },
      abilityRef: {
        sourceCardInstanceId: "source",
        sourceAbilityId: abilityId,
      },
    } satisfies LegalAction;
    expect(
      applyCardActionSourceBinding(candidate(), canonical, [], undefined),
    ).toMatchObject({
      sourceCardInstanceId: "source",
      sourceDefinitionId: 366,
      abilityId: abilityId,
      abilityBindingMethod: "canonical_capability_id",
    });
    const sibling: LegalAction = {
      ...canonical,
      actionId: "sibling-current-action",
      source: "sibling-instance",
      abilityRef: {
        sourceCardInstanceId: "sibling-instance",
        sourceAbilityId: abilityId,
      },
    };
    expect(
      applyCardActionSourceBinding(candidate(), sibling, [], undefined),
    ).toMatchObject({
      sourceCardInstanceId: sibling.source,
      sourceDefinitionId: 366,
      abilityId,
    });
    const wrongInstance = { ...sibling, abilityRef: canonical.abilityRef };
    expect(() =>
      applyCardActionSourceBinding(candidate(), wrongInstance, [], undefined),
    ).toThrow("AI038 canonical capability binding is incomplete or conflicts with its source.");

    const hybrid = {
      ...canonical,
      abilityRef: {
        sourceCardInstanceId: "source",
        abilityId: "legacy",
        sourceAbilityId: abilityId,
      },
    } as unknown as LegalAction;
    expect(() =>
      applyCardActionSourceBinding(candidate(), hybrid, [], undefined),
    ).toThrow(/AbilityRef/);

    const wrongDefinition = {
      ...canonical,
      payload: {
        ...canonical.payload,
        sourceDefinitionId: syntheticCardDefinitionId("other_card"),
      },
    } as LegalAction;
    expect(() =>
      applyCardActionSourceBinding(candidate(), wrongDefinition, [], undefined),
    ).toThrow(/definition conflicts/);
    expect(() =>
      applyCardActionSourceBinding(candidate(), canonical, [], {
        source: syntheticCardDefinitionId("other_card"),
      }),
    ).toThrow(/definition conflicts/);

    const { payload: _payload, ...missingPayload } = canonical;
    expect(() =>
      applyCardActionSourceBinding(candidate(), missingPayload, [], undefined),
    ).toThrow(/incomplete/);
  });
});

function candidate(
  projectionIssues: ActionSemanticCandidate["projectionIssues"] = [],
): ActionSemanticCandidate {
  return {
    sourceKind: "basic_action",
    abilityBindingMethod: "unresolved",
    projectionIssues,
    hardGates: [],
    evidence: [],
  } as unknown as ActionSemanticCandidate;
}

function action(type: string): LegalAction {
  return {
    actionId: `test.${type}`,
    side: "runner",
    type: type as LegalAction["type"],
    label: type,
    source: "basic_action",
    timingPoint: "runner_action.main",
    costs: [],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 1,
  };
}
