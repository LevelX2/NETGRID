import { canonicalCapabilityId, capabilityKey } from "@netgrid/cards";
import { parseCanonicalCapabilityId } from "@netgrid/cards/planning";
import { describe, expect, it } from "vitest";

import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { legalAction } from "../../semantic-ai-runtime-cutover.test-support";
import {
  rematerializedRunnerCreditBankBuildCandidate,
  runnerCreditBankProspectivePlan,
} from "./credit-bank-prospective-planning";

const stateIdentity = {
  stateVersion: 12,
  sideSafePlanningFingerprint: "broker-prospective-test",
};

describe("runner credit-bank prospective planning", () => {
  it("projects Streetware's repeatable build and automatic payout without imposing Broker's shared limit", () => {
    const plan = runnerCreditBankProspectivePlan({
      installation: { kind: "specification" },
      sourceDefinitionId: 208,
      sourceCardInstanceId: "streetware-1",
      currentCredits: 3,
      currentActions: 4,
      stateIdentity,
    });
    expect(plan).toMatchObject({
      install: { projection: "feasible_in_projection", creditCost: 1 },
      build: {
        kind: "activated",
        projection: "feasible_in_projection",
        capabilityKey: "runner_main_add_three_hosted_credits",
        actionCost: 1,
        hostedCreditsAdded: 3,
      },
      cashOut: { kind: "automatic_lifecycle", creditsPerTrigger: 1 },
    });
    expect(plan?.build).not.toHaveProperty("sharedLimit");
    expect(JSON.stringify(plan)).not.toContain("actionId");
  });

  it("admits Rigged Investments through its automatic lifecycle payout without inventing a cash-out action", () => {
    const plan = runnerCreditBankProspectivePlan({
      installation: { kind: "specification" },
      sourceDefinitionId: 386,
      sourceCardInstanceId: "rigged-1",
      currentCredits: 5,
      currentActions: 4,
      stateIdentity,
    });

    expect(plan).toMatchObject({
      sourceDefinitionId: 386,
      sourceCardInstanceId: "rigged-1",
      owner: "runner.credit_bank",
      install: {
        projection: "feasible_in_projection",
        creditCost: 4,
      },
      build: {
        kind: "install_lifecycle",
        projection: "feasible_in_projection",
        hostedCreditsAdded: 12,
      },
      cashOut: {
        kind: "automatic_lifecycle",
        phase: "start_of_runner_turn",
        creditsPerTrigger: 1,
      },
    });
    expect(plan?.evidenceCodes).toEqual(
      expect.arrayContaining([
        "runner_credit_bank_loaded_by_install_lifecycle",
        "runner_credit_bank_automatic_lifecycle_payout",
      ]),
    );
    expect(JSON.stringify(plan)).not.toContain("actionId");
  });

  it("treats Short-Term Contract's on-install load as the bank build", () => {
    const plan = runnerCreditBankProspectivePlan({
      installation: { kind: "specification" },
      sourceDefinitionId: 390,
      sourceCardInstanceId: "contract-1",
      currentCredits: 1,
      currentActions: 4,
      stateIdentity,
    });

    expect(plan).toMatchObject({
      install: {
        projection: "feasible_in_projection",
        creditCost: 1,
      },
      build: {
        kind: "install_lifecycle",
        projection: "feasible_in_projection",
        resolution: "feasible_in_projection",
        actionCost: 0,
        hostedCreditsAdded: 12,
      },
      cashOut: {
        capabilityKey: "abilities_activated_runner_main_take_hosted_credits",
      },
    });
    expect(plan?.evidenceCodes).toContain(
      "runner_credit_bank_loaded_by_install_lifecycle",
    );
    expect(
      plan && rematerializedRunnerCreditBankBuildCandidate(plan, []),
    ).toBeUndefined();
  });

  it("binds Broker install plus future build from the PlanningCardView without inventing an actionId", () => {
    const plan = runnerCreditBankProspectivePlan({
      installation: { kind: "specification" },
      sourceDefinitionId: 366,
      sourceCardInstanceId: "broker-1",
      currentCredits: 3,
      currentActions: 4,
      stateIdentity,
    });

    expect(plan).toMatchObject({
      sourceDefinitionId: 366,
      sourceCardInstanceId: "broker-1",
      owner: "runner.credit_bank",
      install: {
        availability: "available_by_spec",
        projection: "feasible_in_projection",
        creditCost: 3,
        actionCost: 1,
        remainingActions: 3,
        installChoices: "feasible_in_projection",
      },
      build: {
        availability: "available_by_spec",
        projection: "feasible_in_projection",
        resolution: "requires_engine_quote",
        capabilityKey: "store_credits",
        canonicalCapabilityId: canonicalCapabilityId(
          366,
          capabilityKey("store_credits"),
        ),
        actionCost: 1,
        hostedCreditsAdded: 3,
        sharedLimit: {
          kind: "once_per_turn_per_source",
          scope: "any_ability_on_source",
        },
        futureInvocation: {
          semanticActionType: "card_ability.trigger",
          sourceCardInstanceId: "broker-1",
          sourceAbilityBinding: {
            kind: "card_spec_capability_key",
            sourceAbilityId: 440,
          },
        },
      },
      cashOut: {
        availability: "available_by_spec",
        projection: "blocked",
        resolution: "requires_engine_quote",
        capabilityKey: "withdraw_credits",
      },
    });
    expect(JSON.stringify(plan)).not.toContain("actionId");
  });

  it("keeps a last-action install feasible but blocks the same-turn build projection", () => {
    const plan = runnerCreditBankProspectivePlan({
      installation: { kind: "specification" },
      sourceDefinitionId: 366,
      sourceCardInstanceId: "broker-1",
      currentCredits: 3,
      currentActions: 1,
      stateIdentity,
    });

    expect(plan?.install.projection).toBe("feasible_in_projection");
    expect(plan?.install.remainingActions).toBe(0);
    expect(plan?.build.projection).toBe("blocked");
    expect(plan?.evidenceCodes).toContain(
      "runner_credit_bank_build_requires_later_rematerialization",
    );
  });

  it("rematerializes only the exact current Engine candidate for the same instance, capability and owner", () => {
    const plan = runnerCreditBankProspectivePlan({
      installation: { kind: "specification" },
      sourceDefinitionId: 366,
      sourceCardInstanceId: "broker-1",
      currentCredits: 3,
      currentActions: 2,
      stateIdentity,
    });
    if (!plan) throw new Error("missing prospective Broker plan");

    const exact = candidate({
      actionId: "broker-1-build-current",
      sourceCardInstanceId: "broker-1",
      abilityId: canonicalCapabilityId(366, capabilityKey("store_credits")),
      route: "build",
    });
    const sibling = candidate({
      actionId: "broker-2-build-current",
      sourceCardInstanceId: "broker-2",
      abilityId: canonicalCapabilityId(366, capabilityKey("store_credits")),
      route: "build",
    });
    const cashOut = candidate({
      actionId: "broker-1-cash-current",
      sourceCardInstanceId: "broker-1",
      abilityId: canonicalCapabilityId(366, capabilityKey("withdraw_credits")),
      route: "cash_out",
    });

    expect(
      rematerializedRunnerCreditBankBuildCandidate(plan, [
        sibling,
        cashOut,
        { ...exact, actorSide: "corp" },
        exact,
      ]),
    ).toMatchObject({
      actionId: exact.actionId,
      actorSide: "runner",
      sourceDefinitionId: 366,
      sourceCardInstanceId: "broker-1",
      abilityId: canonicalCapabilityId(366, capabilityKey("store_credits")),
      abilityBindingMethod: "canonical_capability_id",
      planOwnerBinding: { owner: "runner.credit_bank", route: "build" },
    });
    expect(
      rematerializedRunnerCreditBankBuildCandidate(plan, [exact, { ...exact }]),
    ).toBeUndefined();
  });

  it("fails closed for a non-bank specification and an unaffordable install", () => {
    expect(
      runnerCreditBankProspectivePlan({
        installation: { kind: "specification" },
        sourceDefinitionId: 213,
        sourceCardInstanceId: "afreet-1",
        currentCredits: 20,
        currentActions: 4,
        stateIdentity,
      }),
    ).toBeUndefined();
    expect(
      runnerCreditBankProspectivePlan({
        installation: { kind: "specification" },
        sourceDefinitionId: 366,
        sourceCardInstanceId: "broker-1",
        currentCredits: 2,
        currentActions: 4,
        stateIdentity,
      })?.install.projection,
    ).toBe("blocked");
  });
});

function candidate(params: {
  actionId: string;
  sourceCardInstanceId: string;
  abilityId: number;
  route: "build" | "cash_out";
}): ActionSemanticCandidate {
  const ability = parseCanonicalCapabilityId(params.abilityId);
  const action = legalAction(
    params.actionId,
    "runner",
    "activated_card_ability",
    "Broker",
    { credits: 0, clicks: 1 },
    {
      source: params.sourceCardInstanceId,
      payload: {
        cardId: params.sourceCardInstanceId,
        sourceDefinitionId: ability.cardDefinitionId,
        cardImplementationCapabilityBindingKind: "card_spec_capability_key",
        cardImplementationAbilityId: params.abilityId,
        cardImplementationAbilityKey: ability.capabilityKey,
      },
    },
  );
  const [candidate] = buildActionSemanticCandidates({
    legalActions: [action],
    observerSide: "runner",
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  expect(candidate?.planOwnerBinding?.route).toBe(params.route);
  return candidate!;
}
