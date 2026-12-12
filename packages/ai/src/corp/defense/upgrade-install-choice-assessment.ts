import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { currentRootRezPreparationFacts } from "../../actions/root-rez-preparation-facts";
import {
  corpRegionReplacementComponent,
  corpUpgradeInstallPlacementComponent,
  corpUpgradePlacementAssessment,
} from "../../runtime/corp-upgrade-placement";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import { assessCorpFortSupportPreparation } from "./fort-support-rez-preparation";

/** Defense-owned placement assessment shared with direct preparation/placement.
 * Hand owns the bundle, observation boundary and exact option binding. */
export function assessCorpUpgradeInstallChoice(
  input: AiDecisionInput,
  action: LegalAction,
  optionId: string,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation: CorpCentralDefenseAllocation | undefined,
): number {
  const option = input.playerView.pendingChoice?.options.find(
    (o) => o.id === optionId,
  );
  const sourceCard =
    input.playerView.pendingChoice?.source ===
    "corp.exchange_rezzed_upgrade_from_rd"
      ? option?.card
      : input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === option?.value,
        );
  if (!option || !sourceCard?.definitionId)
    throw Error("corp_upgrade_install_choice_source_missing");
  const params = {
    input,
    action,
    sourceCard,
    serverId: option.metadata?.targetServerId,
    roles: rolesForDeckDoctrineCard(sourceCard.definitionId),
    actionSemanticCandidate: undefined,
    installOptionId: optionId,
  };
  const placement = corpUpgradePlacementAssessment(params);
  if (
    (option.metadata?.secondaryAmount ?? 0) > 0 &&
    placement?.recommendation === "defer"
  )
    return -1;
  const preparation = currentRootRezPreparationFacts(input, action, optionId);
  if (preparation) {
    const assessments = assessCorpFortSupportPreparation(
      input,
      action,
      candidate,
      preparation,
      scoreProjects,
      allocation,
    );
    return assessments.length
      ? Math.max(...assessments.map((s) => s.value))
      : 0;
  }
  if (placement?.recommendation === "defer") return -1;
  const component =
    corpRegionReplacementComponent(params) ??
    corpUpgradeInstallPlacementComponent(params);
  // An explicit bounded assessment: unestablished utility is not a positive purpose.
  return component?.value ?? 0;
}
