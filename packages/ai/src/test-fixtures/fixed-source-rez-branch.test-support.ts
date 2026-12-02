import type { VisibleCorpIcePostInstallSourceRezBranchesQuote } from "@netgrid/shared";

type Complete = Extract<
  VisibleCorpIcePostInstallSourceRezBranchesQuote,
  { complete: true }
>;

/** Explicit unit facts: callers author the actual install and paid whole-fort states separately. */
export function fixedSourceRezBranchFixture(params: {
  binding: Omit<Complete, "context" | "complete" | "installedIce" | "branches">;
  installedIce: Complete["installedIce"];
  afterSourceRezIce: Complete["branches"][number]["ice"];
  availableCreditsAfterInstall: number;
  sourceRezCredits: number;
}): Complete {
  const { binding, availableCreditsAfterInstall, sourceRezCredits } = params;
  const requiredAdditionalCredits = Math.max(
    0,
    sourceRezCredits - availableCreditsAfterInstall,
  );
  const creditsBeforeSourceRez =
    availableCreditsAfterInstall + requiredAdditionalCredits;
  return {
    ...binding,
    context: "post_install_source_rez_branches",
    complete: true,
    installedIce: params.installedIce,
    branches: [
      {
        sourceRez: {
          actionId: binding.actionId,
          cardId: binding.cardId,
          iceDefinitionId: binding.iceDefinitionId,
          targetServerId: binding.targetServerId,
          projectedServerId: binding.projectedServerId,
          expiresAtStateVersion: binding.expiresAtStateVersion,
          credits: sourceRezCredits,
          mandatoryAdditionalCosts: { agendaPoints: 0 },
          variableRezChoice: null,
        },
        funding: {
          kind: "minimum_credit_precondition",
          availableCreditsAfterInstall,
          requiredAdditionalCredits,
          creditsBeforeSourceRez,
          creditsAfterSourceRez: creditsBeforeSourceRez - sourceRezCredits,
          creditGainOnSourceRez: 0,
        },
        ice: params.afterSourceRezIce,
      },
    ],
  };
}
