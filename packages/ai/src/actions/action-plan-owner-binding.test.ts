import { canonicalCapabilityId, capabilityKey } from "@netgrid/cards";
import type { LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import type { ActionCardSemanticProfile } from "../action-semantic-candidate-types";
import { chooseRunnerAction } from "../index";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  aiInput,
  legalAction,
  visibleCard,
} from "../semantic-ai-runtime-cutover.test-support";

const brokerProfile: ActionCardSemanticProfile = {
  cardId: 366,
  tacticSignals: [],
  actionPlanOwnerBindings: [
    {
      capabilityKey: "store_credits",
      owner: "runner.credit_bank",
      route: "build",
    },
    {
      capabilityKey: "withdraw_credits",
      owner: "runner.credit_bank",
      route: "cash_out",
    },
  ],
};

describe("capability-bound action plan owners", () => {
  it("keeps Broker build and cash-out on distinct exact LegalAction capabilities", () => {
    const build = canonicalAction(366, "store_credits", "runner", 0);
    const cashOut = canonicalAction(366, "withdraw_credits", "runner", 1);
    // Reverse the offers and give both the same human-facing label.
    // The association must be by current action and capability, not position.
    const candidates = buildActionSemanticCandidates({
      legalActions: [cashOut, build],
      cardSemanticProfilesByDefinitionId: { 366: brokerProfile },
    });

    for (const [offer, capabilityKey, route] of [
      [build, "store_credits", "build"],
      [cashOut, "withdraw_credits", "cash_out"],
    ] as const) {
      expect(
        candidates.filter(({ actionId }) => actionId === offer.actionId),
      ).toEqual([
        expect.objectContaining({
          legalActionRef: expect.objectContaining({ actionId: offer.actionId }),
          sourceCardInstanceId: offer.source,
          planOwnerBinding: {
            capabilityKey,
            owner: "runner.credit_bank",
            route,
          },
        }),
      ]);
    }
  });

  it.each([false, true])(
    "ties the credit-bank root, executor and current build offer together (renamed: %s)",
    (renamed) => {
      resetResidentPlanPortfolioMemory();
      try {
        const brokerId = 366;
        const bank = visibleCard(
          renamed ? "renamed-bank" : "original-bank",
          "runner",
          "resource",
          { definitionId: brokerId, title: "Broker" },
        );
        const capability = capabilityKey("store_credits");
        const build = legalAction(
          renamed ? "latest-build-offer" : "original-build-offer",
          "runner",
          "activated_card_ability",
          "Store credits",
          { credits: 0 },
          {
            source: bank.instanceId,
            payload: {
              cardId: bank.instanceId,
              sourceDefinitionId: brokerId,
              cardImplementationCapabilityBindingKind:
                "card_spec_capability_key",
              cardImplementationAbilityId: canonicalCapabilityId(
                brokerId,
                capability,
              ),
              cardImplementationAbilityKey: capability,
              cardImplementationAddsHostedCredits: true,
              hostedCreditAddAmount: 3,
            },
          },
        );
        const gain = legalAction(
          "basic-credit",
          "runner",
          "gain_credit",
          "Gain 1",
          { credits: 0 },
        );
        const input = aiInput(
          "runner",
          renamed ? [gain, build] : [build, gain],
        );
        input.playerView.own.credits = 3;
        const otherBank = visibleCard("same-name-other-bank", "runner", "resource", {
          definitionId: brokerId,
          title: "Broker",
        });
        input.playerView.own.rig = [otherBank, bank];

        const decision = chooseRunnerAction(input);
        expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
        const selectedOffer = input.legalActions.find(
          (offer) => offer.actionId === decision.actionId,
        );
        expect(selectedOffer?.actionId).toBe(build.actionId);
        expect(selectedOffer?.source).toBe(bank.instanceId);
        const plan = decision.decisionDebug?.planFirstDecision;
        const leaf = plan?.portfolio?.find(
          (p) => p.instanceId === plan.leafExecutorInstanceId,
        );
        const root = plan?.portfolio?.find(
          (p) => p.instanceId === plan.rootPlanInstanceId,
        );
        expect(root?.moduleId).toBe("runner.credit_bank");
        expect(leaf?.moduleId).toBe("runner.credit_bank");
        expect(root?.target).toMatchObject({ kind: "bank", id: bank.instanceId });
        expect(leaf?.target).toMatchObject({ kind: "bank", id: bank.instanceId });
        expect(plan?.selectedPlan?.instanceId).toBe(leaf?.instanceId);
        expect(plan?.selectedStep?.stepId).toBeTruthy();
        expect(plan?.route).toMatchObject({
          planInstanceId: leaf!.instanceId,
          stepId: plan!.selectedStep!.stepId,
          capabilityId: "credit_bank_build",
          target: { kind: "bank", id: bank.instanceId },
          actionId: build.actionId,
          stateVersion: input.playerView.stateVersion,
        });
        expect(plan?.executionOrigin).toMatchObject({
          rootPlanInstanceId: root!.instanceId,
          leafPlanInstanceId: leaf!.instanceId,
          stateVersion: input.playerView.stateVersion,
          side: "runner",
        });
      } finally {
        resetResidentPlanPortfolioMemory();
      }
    },
  );

  it("binds Loan and Data Fort owners from their exact capabilities", () => {
    const profiles: Readonly<Record<string, ActionCardSemanticProfile>> = {
      380: {
        cardId: 380,
        tacticSignals: [],
        actionPlanOwnerBindings: [
          {
            capabilityKey: "trash_at_end_of_turn",
            owner: "runner.resource_lifecycle",
          },
        ],
      },
      409: {
        cardId: 409,
        tacticSignals: [],
        actionPlanOwnerBindings: [
          {
            capabilityKey: "hq_to_new_remote_install_rez",
            owner: "corp.score_agenda",
          },
        ],
      },
    };
    const candidates = buildActionSemanticCandidates({
      legalActions: [
        canonicalAction(
          380,
          "trash_at_end_of_turn",
          "runner",
          0,
        ),
        canonicalAction(
          409,
          "hq_to_new_remote_install_rez",
          "corp",
          1,
        ),
      ],
      cardSemanticProfilesByDefinitionId: profiles,
    });
    expect(candidates[0]?.planOwnerBinding?.owner).toBe(
      "runner.resource_lifecycle",
    );
    expect(candidates[1]?.planOwnerBinding?.owner).toBe("corp.score_agenda");
  });

  it("does not fall back card-wide for missing or forged capabilities", () => {
    const forgedAction = canonicalAction(366, "store_credits", "runner", 0);
    forgedAction.payload!.cardImplementationAbilityKey = "forged_route";
    expect(() => buildActionSemanticCandidates({
      legalActions: [forgedAction],
      cardSemanticProfilesByDefinitionId: { 366: brokerProfile },
    })).toThrow(/mismatch|conflict|canonical/i);

    const nonCanonical = canonicalAction(
      366,
      "store_credits",
      "runner",
      1,
    );
    delete nonCanonical.abilityRef;
    if (nonCanonical.payload) {
      delete nonCanonical.payload.cardImplementationCapabilityBindingKind;
      delete nonCanonical.payload.cardImplementationAbilityId;
      delete nonCanonical.payload.cardImplementationAbilityKey;
    }
    expect(
      buildActionSemanticCandidates({
        legalActions: [nonCanonical],
        cardSemanticProfilesByDefinitionId: {
          366: brokerProfile,
        },
      })[0]?.planOwnerBinding,
    ).toBeUndefined();
  });

  it("rejects duplicate owner bindings at the action join", () => {
    expect(() =>
      buildActionSemanticCandidates({
        legalActions: [
          canonicalAction(366, "store_credits", "runner", 0),
        ],
        cardSemanticProfilesByDefinitionId: {
          366: {
            ...brokerProfile,
            actionPlanOwnerBindings: [
              ...brokerProfile.actionPlanOwnerBindings!,
              brokerProfile.actionPlanOwnerBindings![0]!,
            ],
          },
        },
      }),
    ).toThrow("duplicate plan-owner capability binding");
  });
});

function canonicalAction(
  definitionId: number,
  key: string,
  side: "runner" | "corp",
  index: number,
): LegalAction {
  const source = `${side}-source-${index}`;
  const sourceAbilityId = canonicalCapabilityId(definitionId, capabilityKey(key));
  return {
    actionId: `plan-owner-${index}-${key}`,
    side,
    type: "activated_card_ability",
    label: "Plan owner witness",
    source,
    timingPoint: side === "runner" ? "runner_action.main" : "corp_action.main",
    costs: [],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 1,
    abilityRef: { sourceCardInstanceId: source, sourceAbilityId },
    payload: {
      sourceDefinitionId: definitionId,
      cardImplementationCapabilityBindingKind: "card_spec_capability_key",
      cardImplementationAbilityId: sourceAbilityId,
      cardImplementationAbilityKey: key,
    },
  };
}
