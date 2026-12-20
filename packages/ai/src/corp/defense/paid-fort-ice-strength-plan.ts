import type { AiDecisionInput, LegalAction } from "@netgrid/shared";

import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { visibleIcePathTraceContext } from "../../run-analysis/trace-rules-profile-planning";
import { quoteCorpRemotePath } from "../../runtime/corp-remote-maturity-assessment";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import {
  assessKnownRezzedIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../../visible-run-analysis";
import { readCorpActionRiskProjection } from "./corp-action-risk-projection";
import type { CorpCentralDefenseAllocation } from "./corp-central-defense-allocation";
import { corpSpendConsumesKnownCentralRezReserve } from "./corp-defense-domain-signals";
import { corpCardRoutePreservesScoreReserve } from "./defense-discovery-support";
import { sameStructure } from "./current-encounter-strength-quote";
import {
  paidEmptyFortIceStrengthDisposition,
  readPaidFortIceStrengthOffer,
} from "./paid-fort-ice-strength";

export function assessPaidFortIceStrength(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scoreProjects: readonly CorpScoreProjectSignal[],
  allocation?: CorpCentralDefenseAllocation,
): { evidenceCode: string; signal?: CorpGenericDefenseSignal } | undefined {
  if (
    input.side !== "corp" ||
    candidate.semanticActionType !== "corp.defense.paid_fort_ice_strength"
  )
    return undefined;
  const action = input.legalActions.find(
    (a) => a.actionId === candidate.actionId,
  );
  if (!action || !actionMatchesCurrentDecision(input, action)) return undefined;
  const offer = readPaidFortIceStrengthOffer(action);
  const view = input.playerView;
  if (
    !offer ||
    candidate.sourceCardInstanceId !== action.source ||
    candidate.sourceDefinitionId !==
      offer.paidFortIceStrengthSourceDefinitionId ||
    candidate.costProfile.creditCost !== offer.paidFortIceStrengthCost ||
    view.run ||
    view.turnSerial === undefined ||
    offer.paidFortIceStrengthRunnerTurnSerial !== view.turnSerial + 1 ||
    !view.own.scoreArea.some(
      (c) =>
        c.known &&
        c.instanceId === action.source &&
        c.definitionId === offer.paidFortIceStrengthSourceDefinitionId,
    )
  )
    return undefined;
  const fort = view.servers.find(
    (s) => s.id === offer.paidFortIceStrengthServerId,
  );
  if (!fort || fort.ice.length !== offer.paidFortIceStrengthCost)
    return undefined;
  const empty = paidEmptyFortIceStrengthDisposition(input, action);
  if (empty) return { evidenceCode: empty };
  const defer = (reason: string) => ({
    evidenceCode: `corp_defense_scored_fort_strength_decline:${reason}:${fort.id}`,
  });
  // This voluntary purchase is a turn closure, never a way to forfeit a normal click.
  if (view.own.clicks > 0) return defer("normal_click_capacity_remains");
  if (
    fort.id !== "hq" &&
    fort.id !== "rd" &&
    !(fort.id === "archives" ? view.own.heapOrArchives : fort.root).some(
      (c) => c.known && c.type === "agenda",
    )
  )
    return defer("no_current_protected_agenda");
  const ordinary = input.legalActions.find(
    (a) =>
      a.type === "end_turn" &&
      a.source === "game_rule" &&
      actionMatchesCurrentDecision(input, a),
  );
  if (!ordinary) return undefined;
  const paid = projectedNextRunnerWindow(input, action);
  const unpaid = projectedNextRunnerWindow(input, ordinary);
  if (!paid || !unpaid) return defer("no_complete_next_runner_window");
  const before = unpaid.servers.find((s) => s.id === fort.id);
  const after = paid.servers.find((s) => s.id === fort.id);
  const currentIds = fort.ice.map((ice) => ice.instanceId);
  if (
    !before ||
    !after ||
    [before, after].some(
      (s) =>
        s.ice.length !== currentIds.length ||
        s.ice.some((ice, i) => ice.instanceId !== currentIds[i]),
    ) ||
    paid.own.credits !== unpaid.own.credits - offer.paidFortIceStrengthCost ||
    paid.opponent.credits !== unpaid.opponent.credits ||
    paid.runnerNextRunBadPublicityCredits !==
      unpaid.runnerNextRunBadPublicityCredits ||
    !sameStructure(paid.opponent.rig, unpaid.opponent.rig)
  )
    return defer("native_after_paths_not_comparable");
  const rig = unpaid.opponent.rig ?? [];
  const restricted = (s: typeof before) =>
    s.statuses?.some(
      (status) =>
        status.kind === "run_payment_restriction" &&
        status.restriction === "runner_stealth_bit_payment_sources",
    ) === true;
  if (restricted(before) !== restricted(after))
    return defer("native_after_paths_not_comparable");
  const credits = unpaid.opponent.credits;
  const budget = runnerRunPathCreditBudgetWithVisiblePools(
    credits + (unpaid.runnerNextRunBadPublicityCredits ?? 0),
    rig,
    {
      liquidCredits: credits,
      creditPoolHorizon: "next_runner_turn",
      excludeStealthCredits: restricted(before),
    },
  );
  const trace = visibleIcePathTraceContext(input);
  const beforePath = fundedFortPath(
    before,
    unpaid.stateVersion,
    unpaid.own.credits,
  );
  const afterPath = fundedFortPath(after, paid.stateVersion, paid.own.credits);
  if (!beforePath || !afterPath)
    return defer("next_runner_rez_or_effect_not_funded_and_certified");
  const quote = (s: typeof before, path: NonNullable<typeof beforePath>) =>
    quoteCorpRemotePath({
      assessment: assessKnownRezzedIcePath(
        path.ice,
        rig,
        budget,
        [...visibleInstalledRoot(s)],
        path.afterRezCredits,
        trace,
      ),
      expectedKnownIceCount: currentIds.length,
      runnerCreditBudgetBefore: budget,
    });
  const a = quote(before, beforePath);
  const b = quote(after, afterPath);
  const addedTax = b.generalCreditTax - a.generalCreditTax;
  const deniesAccess =
    a.accessStatus === "reachable" && b.accessStatus === "blocked";
  if (
    !deniesAccess &&
    !(
      a.accessStatus === "reachable" &&
      b.accessStatus === "reachable" &&
      addedTax >= offer.paidFortIceStrengthCost
    )
  )
    return defer("no_material_proven_access_delta");
  if (
    !corpCardRoutePreservesScoreReserve(
      input,
      candidate,
      fort.id,
      scoreProjects,
      "P5",
      afterPath.rezCost,
    ).preservesReserve ||
    corpSpendConsumesKnownCentralRezReserve(
      input,
      allocation,
      afterPath.afterRezCredits,
      0,
    )
  )
    return defer("preserve_score_or_rez_reserve");

  const evidenceCode = deniesAccess
    ? "corp_defense_scored_fort_strength_proven_access_denial"
    : "corp_defense_scored_fort_strength_material_break_tax";
  return {
    evidenceCode,
    signal: {
      kind: "generic",
      phase: "purchase_paid_fort_ice_strength",
      defenseId: `paid-fort-strength:${action.source}:${fort.id}:${action.actionId}`,
      serverId: fort.id,
      sourceDefinitionIds: [offer.paidFortIceStrengthSourceDefinitionId],
      sourceCardInstanceId: action.source,
      actionIds: [action.actionId],
      value: deniesAccess ? 160 : addedTax * 8,
      urgent: false,
      evidenceCode,
    },
  };
}

function projectedNextRunnerWindow(
  input: AiDecisionInput,
  action: LegalAction,
) {
  if (!action.payload?.corpActionRiskProjectionJson) return undefined;
  const quote = readCorpActionRiskProjection(input, action);
  const view = quote.complete ? quote.projectedView : undefined;
  return view?.activeSide === "runner" &&
    view.turnSerial === (input.playerView.turnSerial ?? 0) + 1 &&
    view.timingPoint === "runner_action.main"
    ? view
    : undefined;
}

type Fort = AiDecisionInput["playerView"]["servers"][number];

/** Use actual projected Engine strengths. Only one independently quoted
 * future rez is supported; several such quotes do not prove a joint path. */
function fundedFortPath(fort: Fort, version: number, credits: number) {
  if (fort.ice.filter((ice) => !ice.rezzed).length > 1) return undefined;
  let rezCost = 0;
  const ice = [];
  for (const card of fort.ice) {
    if (!card.known) return undefined;
    let run = card.effectiveRunQuote;
    if (!card.rezzed) {
      const rez = card.effectiveRezCostQuote;
      const after = card.effectivePostRezRunQuote;
      if (
        rez?.complete !== true ||
        rez.context !== "installed" ||
        rez.cardId !== card.instanceId ||
        rez.targetServerId !== fort.id ||
        rez.projectedServerId !== fort.id ||
        rez.expiresAtStateVersion !== version ||
        rez.costKind !== "fixed" ||
        !Number.isSafeInteger(rez.finalCredits) ||
        rez.finalCredits < 0 ||
        rez.mandatoryAdditionalCosts.agendaPoints !== 0 ||
        after?.complete !== true ||
        after.context !== "installed_post_rez" ||
        after.cardId !== card.instanceId ||
        after.iceDefinitionId !== card.definitionId ||
        after.targetServerId !== fort.id ||
        after.projectedServerId !== fort.id ||
        after.expiresAtStateVersion !== version
      )
        return undefined;
      rezCost += rez.finalCredits;
      run = after.effectiveRunQuote;
    }
    if (
      !run ||
      run.iceInstanceId !== card.instanceId ||
      run.iceDefinitionId !== card.definitionId ||
      !Number.isFinite(run.encounterStrength)
    )
      return undefined;
    ice.push({ ...card, rezzed: true, effectiveRunQuote: run });
  }
  return credits < rezCost
    ? undefined
    : { ice, rezCost, afterRezCredits: credits - rezCost };
}
