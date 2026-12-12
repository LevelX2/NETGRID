import { currentRunBypassesIce } from "../../run-analysis/current-run-bypass";
import type { AiDecisionInput } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { validateCorpIceRezReservePreparation } from "../../actions/corp-ice-rez-reserve-preparation-facts";
import { visibleCorpIceDefenseProfile } from "../../runtime/semantic-runtime-corp-effective-defense";
import { corpServerAgendaExposure } from "./corp-server-protection-reserve";
import type { CorpExactCardRezSupportAssessment } from "./defense-runtime-types";
import { corpEffectiveDefenseActivationCredits } from "../../runtime/corp-exact-ice-rez-route";
import type {
  CorpGenericDefenseSignal,
  CorpDefenseSignal,
} from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { assessCorpSpendAgainstScoreFundingMilestones } from "../score/corp-score-funding";
import { corpGenericDefensePriorityClass } from "../../plans/corp-defense-funding-contract";

/** A finite reserve serves a priced installed ICE, never free general income. */
export function corpIceRezReservePreparationAssessment(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  sourceServerId: string,
  boundTargetId?: string,
): CorpExactCardRezSupportAssessment | undefined {
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (!action?.corpIceRezReservePreparationQuote) return undefined;
  const q = validateCorpIceRezReservePreparation(action);
  const source =
    q?.context === "install_then_rez"
      ? input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === action.source,
        )
      : input.playerView.servers
          .find((s) => s.id === sourceServerId)
          ?.root.find((c) => c.instanceId === action.source);
  if (
    !q ||
    input.side !== "corp" ||
    q.stateVersion !== input.playerView.stateVersion ||
    q.sourceServerId !== sourceServerId ||
    !source?.known ||
    source.rezzed ||
    source.maintenance ||
    source.definitionId !== q.sourceDefinitionId ||
    q.regularCreditsBeforeActivation !== input.playerView.own.credits
  )
    return undefined;
  if (!q.preparationPayable || q.regularCreditsAfterActivation === null)
    return {
      productive: false,
      serverId: sourceServerId,
      value: 0,
      evidenceCode:
        "corp_ice_rez_reserve_setup_current_credit_budget_insufficient_future_unknown",
    };
  let unknown = q.unquotedTargetCardInstanceIds.length > 0;
  for (const target of q.targets) {
    if (
      boundTargetId !== undefined &&
      target.targetCardInstanceId !== boundTargetId
    )
      continue;
    if (
      target.creditPayableBefore ||
      !target.creditPayableAfter ||
      target.mandatoryAgendaPoints > input.playerView.own.agendaPoints
    )
      continue;
    const server = input.playerView.servers.find(
        (s) => s.id === target.serverId,
      ),
      ice = server?.ice.find(
        (c) => c.instanceId === target.targetCardInstanceId,
      );
    const cost = ice?.effectiveRezCostQuote,
      post = ice?.effectivePostRezRunQuote;
    if (
      !server ||
      !ice?.known ||
      ice.definitionId !== target.targetDefinitionId ||
      ice.rezzed ||
      cost?.complete !== true ||
      cost.context !== "installed" ||
      cost.expiresAtStateVersion !== q.stateVersion ||
      cost.finalCredits !== target.rezCredits ||
      post?.complete !== true ||
      post.cardId !== ice.instanceId ||
      post.iceDefinitionId !== ice.definitionId ||
      post.targetServerId !== server.id ||
      post.expiresAtStateVersion !== q.stateVersion
    ) {
      unknown = true;
      continue;
    }
    const run = input.playerView.run;
    if (run) {
      if (
        run.phase !== "approach_ice" ||
        run.position?.kind !== "ice" ||
        run.attackedServerId !== server.id ||
        server.ice[run.position.iceIndex]?.instanceId !== ice.instanceId ||
        run.bypassFirstIceRemaining === true ||
        currentRunBypassesIce(run, ice.instanceId)
      )
        continue;
    } else {
      const exposure = corpServerAgendaExposure(input, server.id);
      if (!exposure) {
        unknown = true;
        continue;
      }
      if (exposure.expectedPoints <= 0) continue;
    }
    const functionFacts = visibleCorpIceDefenseProfile(
      ice,
      post.effectiveRunQuote.subroutines,
    );
    const normalActivation = corpEffectiveDefenseActivationCredits(
      post.effectiveRunQuote,
    );
    if (
      normalActivation === undefined ||
      normalActivation > q.regularCreditsAfterActivation
    ) {
      unknown = true;
      continue;
    }
    if (
      !functionFacts.hasImmediateStop &&
      !functionFacts.hasMeaningfulTaxOrDamage &&
      !functionFacts.hasEncounterDisruption
    )
      continue;
    // Unit progress on the existing Defense preparation route. Later denial
    // remains unknown and this does not create a general cash gain or bonus.
    return {
      productive: true,
      serverId: sourceServerId,
      value: 1,
      receiverIceInstanceId: ice.instanceId,
      evidenceCode: `corp_current_priced_ice_rez_reserve_preparation:${ice.instanceId}:future_run_unknown`,
    };
  }
  return unknown
    ? undefined
    : {
        productive: false,
        serverId: sourceServerId,
        value: 0,
        evidenceCode:
          "corp_ice_rez_reserve_has_no_bound_current_funding_need_future_unknown",
      };
}

/** Reuse an already published Defense need and its ordinary priority. */
export function corpIceRezReserveSupportSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[],
  needs: readonly CorpDefenseSignal[],
): CorpGenericDefenseSignal[] {
  return candidates.flatMap((candidate) => {
    const action = input.legalActions.find(
        (a) => a.actionId === candidate.actionId,
      ),
      q = action && validateCorpIceRezReservePreparation(action);
    if (
      !action ||
      !q ||
      !q.preparationPayable ||
      q.regularCreditsAfterActivation === null
    )
      return [];
    for (const need of needs) {
      if (
        need.kind !== "generic" ||
        need.phase !== "fund_rez_reserve" ||
        !need.targetIceInstanceId ||
        need.rezReserveNeed?.observedAtStateVersion !==
          input.playerView.stateVersion
      )
        continue;
      const target = q.targets.find(
        (t) =>
          t.targetCardInstanceId === need.targetIceInstanceId &&
          t.serverId === need.serverId,
      );
      if (!target || target.rezCredits !== need.rezReserveNeed.requiredCredits)
        continue;
      const assessment = corpIceRezReservePreparationAssessment(
        input,
        candidate,
        q.sourceServerId,
        need.targetIceInstanceId,
      );
      if (assessment?.productive !== true) continue;
      const priority = corpGenericDefensePriorityClass([need]);
      const reserve = assessCorpSpendAgainstScoreFundingMilestones({
        currentCredits: input.playerView.own.credits,
        actionCreditCost: q.activationCredits,
        actionPriorityClass: priority,
        scoreProjects,
      });
      if (
        !reserve.preservesMilestone ||
        q.regularCreditsAfterActivation < reserve.protectedCredits
      )
        continue;
      return [
        {
          kind: "generic" as const,
          defenseId: `ice-rez-reserve-support:${need.defenseId}:${candidate.actionId}`,
          serverId: q.sourceServerId,
          phase:
            q.context === "install_then_rez"
              ? ("install_defense_support" as const)
              : ("rez_response" as const),
          sourceDefinitionIds: [q.sourceDefinitionId],
          sourceCardInstanceId: q.sourceCardInstanceId,
          actionIds: [action.actionId],
          followupIceInstanceId: need.targetIceInstanceId,
          urgent: need.urgent,
          value: 1,
          evidenceCode: "corp_current_bound_ice_rez_reserve_support",
          ...(need.centralPressure
            ? { centralPressure: need.centralPressure }
            : {}),
          ...(need.serverId === "hq" || need.serverId === "rd"
            ? q.context === "install_then_rez"
              ? { protectedCentralServerId: need.serverId }
              : {}
            : {}),
          iceRezReserveSourceSupport: {
            context: q.context,
            sourceStateVersion: input.playerView.stateVersion,
            needId: need.defenseId,
            targetIceInstanceId: need.targetIceInstanceId,
          },
        },
      ];
    }
    return [];
  });
}
