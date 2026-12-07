import { corpZoneTransitionProjectionStatus } from "../../actions/action-economy-projection";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { currentCorpHandArchiveChoiceFacts } from "./hand-archive-choice-facts";
import { assessCorpAccessRecovery } from "./hand-access-recovery";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import {
  corpFaceupNonAgendaArchives,
  corpHandArchiveFunction,
  currentCorpHandArchiveAbility,
  currentCorpHandArchiveRestoration,
} from "../../actions/corp-hand-archive-facts";
import type { CorpHandManagementSignal } from "./hand-management-types";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import type { PlanActionDisposition } from "../../plans/plan-scheduler";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
} from "../../runtime/plan-bound-choice-contract";
import type { DiscardKeepScorer } from "../../runtime/discard-choice-selection";
import { selectedCorpDiscardChoiceOptionIds } from "../../runtime/corp-discard-choice-selection";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { currentCorpInstalledDrawQuote } from "../../actions/corp-installed-draw-quote";
import { currentCorpActivatedDrawFacts } from "../../actions/corp-activated-draw-facts";
import { corpCandidatePreservesVoluntaryDrawHorizon } from "../../runtime/corp-draw-action-facts";
import type { CorpAmbushSignal } from "../../plans/corp-tactical-plan-contracts";

export function corpHandArchiveMandatoryDrawCount(
  input: AiDecisionInput,
): number {
  const count = input.playerView.corpMandatoryBaseDrawQuote?.baseCount;
  if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 1)
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "rules_contract",
      removalCondition:
        "Supply the current Engine mandatory-draw count for the Archives recycling horizon.",
    });
  return count;
}

export function corpHandArchiveCurrentNeed(
  input: AiDecisionInput,
  card: VisibleCard,
) {
  const ability = card.definitionId
      ? corpHandArchiveFunction(card.definitionId)
      : undefined,
    e = ability?.effects[0];
  if (
    (e?.kind === "corp_draw_then_discard" ||
      e?.kind === "corp_rd_top_reorder_then_draw") &&
    input.playerView.own.gripOrHq.length <= 2 &&
    input.playerView.own.stackOrRdCount >=
      currentCorpInstalledDrawQuote(
        input,
        card,
        ability!.capabilityKey,
        e.drawCount,
      ).requiredRdCount
  )
    return "refill_thin_hq" as const;
  if (
    e?.kind === "corp_faceup_archives_card_to_rd_bottom" &&
    input.playerView.own.stackOrRdCount <
      Math.max(2, corpHandArchiveMandatoryDrawCount(input)) &&
    corpFaceupNonAgendaArchives(input).length > 0
  )
    return "restore_mandatory_draw_horizon" as const;
  return undefined;
}
/** An actual next-draw shortfall is survival; an optional buffer remains P3. */
export function corpHandArchivePriority(
  input: AiDecisionInput,
  need: ReturnType<typeof corpHandArchiveCurrentNeed>,
): "P2" | "P3" | "P5" {
  return need === "restore_mandatory_draw_horizon"
    ? input.playerView.own.stackOrRdCount <
      corpHandArchiveMandatoryDrawCount(input)
      ? "P2"
      : "P3"
    : "P5";
}
export function corpHandArchiveRequiredUses(
  input: AiDecisionInput,
  need: ReturnType<typeof corpHandArchiveCurrentNeed>,
) {
  return need === "restore_mandatory_draw_horizon"
    ? Math.max(
        1,
        corpHandArchiveMandatoryDrawCount(input) -
          input.playerView.own.stackOrRdCount,
      )
    : 1;
}
/** A recognized legal function stays hand-owned after its bounded need ends. */
export function corpHandArchiveNoNeedDisposition(
  input: AiDecisionInput,
  action: LegalAction,
): PlanActionDisposition | undefined {
  const active = currentCorpHandArchiveAbility(input, action);
  const repair =
    action.type === "repair_card"
      ? currentCorpHandArchiveRestoration(input, action)
      : undefined;
  const facts =
    active ??
    (repair && {
      source: repair.target,
      effect: corpHandArchiveFunction(repair.target.definitionId!)!.effects[0]!,
    });
  if (!facts || corpHandArchiveCurrentNeed(input, facts.source)) return;
  return {
    actionId: action.actionId,
    disposition: "explicitly_nonproductive",
    ownerModuleId: "corp.hand_and_agenda_management",
    evidenceCode:
      facts.effect.kind === "corp_faceup_archives_card_to_rd_bottom"
        ? "corp_hand_archive_current_mandatory_draw_horizon_sufficient"
        : input.playerView.own.gripOrHq.length <= 2
          ? "corp_hand_archive_optional_draw_conflicts_with_mandatory_horizon"
          : "corp_hand_archive_current_hq_refill_not_needed",
  };
}
/** Both real normal repair and the real operation compete for the same specific restored function. */
export function corpHandArchiveFunctionSignals(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  ambushes: readonly CorpAmbushSignal[] = [],
): CorpHandManagementSignal[] {
  if (
    input.side !== "corp" ||
    input.playerView.run ||
    input.playerView.pendingChoice
  )
    return [];
  const repairs = input.legalActions
    .flatMap((action) => {
      const r = currentCorpHandArchiveRestoration(input, action),
        need = r && corpHandArchiveCurrentNeed(input, r.target);
      return r &&
        need &&
        input.playerView.own.clicks >=
          r.cost.clicks + corpHandArchiveRequiredUses(input, need) &&
        (need !== "restore_mandatory_draw_horizon" ||
          corpFaceupNonAgendaArchives(input).length >=
            corpHandArchiveRequiredUses(input, need)) &&
        input.playerView.own.credits >= r.cost.credits &&
        candidates.some((c) => c.actionId === action.actionId)
        ? [{ action, r, need }]
        : [];
    })
    .sort(
      (a, b) =>
        a.r.cost.clicks - b.r.cost.clicks ||
        a.r.cost.credits - b.r.cost.credits ||
        a.action.actionId.localeCompare(b.action.actionId),
    );
  const chosenTargets = new Set<string>(),
    result: CorpHandManagementSignal[] = [];
  const shape = {
    agendaCount: input.playerView.own.gripOrHq.filter(
      (c) => c.type === "agenda",
    ).length,
    handSize: input.playerView.own.gripOrHq.length,
    maximumHandSize: input.playerView.own.maxHandSize,
  };
  for (const { action, r, need } of repairs) {
    if (chosenTargets.has(r.target.instanceId)) continue;
    chosenTargets.add(r.target.instanceId);
    result.push({
      ...shape,
      handPlanId: `restore-hand-archive:${r.target.instanceId}`,
      phase: "hand_archive_restoration",
      actionIds: [action.actionId],
      exactActionRoute: true,
      routeAllowed: true,
      concretePurposeCode: `Restore the installed function for ${need}, using its exact current legal payment.`,
      priorityClass: corpHandArchivePriority(input, need),
      value: 200 - r.cost.credits,
      evidenceCode: `corp_hand_archive_restoration:${need}:${r.mode}`,
    });
  }
  for (const action of input.legalActions) {
    const candidate = candidates.find((c) => c.actionId === action.actionId);
    const direct = currentCorpActivatedDrawFacts(input, action);
    if (direct) {
      const zone =
        candidate && corpZoneTransitionProjectionStatus(candidate, action);
      if (
        direct.complete &&
        zone?.status === "guaranteed" &&
        (!direct.cost.consumesSource ||
          !ambushes.some(
            (s) =>
              s.sourceInstanceId === action.source &&
              s.affordableOrSupportable &&
              s.phase !== "recycle" &&
              s.phase !== "recycle_rd",
          )) &&
        shape.handSize <= 2 &&
        zone.projection.netHqDelta > 0 &&
        shape.handSize + zone.projection.netHqDelta <=
          direct.handLimitAfterCosts &&
        (!direct.cost.consumesSource ||
          zone.projection.netHqDelta > Math.max(1, direct.cost.clicks)) &&
        corpCandidatePreservesVoluntaryDrawHorizon(input, candidate!)
      ) {
        result.push({
          ...shape,
          handPlanId: `use-hand-archive:${direct.sourceCardInstanceId}`,
          phase: "hand_archive_restoration",
          actionIds: [action.actionId],
          exactActionRoute: true,
          routeAllowed: true,
          concretePurposeCode:
            "Refill thin HQ with the bound draw ability after its full source cost, then observe the new hand.",
          priorityClass: "P5",
          value:
            zone.projection.netHqDelta * 100 -
            direct.cost.credits * 10 -
            (direct.cost.consumesSource ? 50 : 0),
          evidenceCode: "corp_hand_archive_current_function:activated_draw",
        });
      }
      continue;
    }
    if (
      action.type === "play_operation" &&
      action.payload?.virusHandMode === "draw_bottom" &&
      candidate &&
      actionMatchesCurrentDecision(input, action)
    ) {
      const quote = corpZoneTransitionProjectionStatus(candidate, action);
      const mandatoryDrawCount =
        input.playerView.corpMandatoryBaseDrawQuote?.baseCount;
      if (!Number.isSafeInteger(mandatoryDrawCount) || mandatoryDrawCount! < 1)
        throw unresolvedChoiceFailure(
          input,
          action,
          "Require the current Engine mandatory-draw quote before voluntary HQ refill.",
        );
      if (
        quote.status === "guaranteed" &&
        quote.projection.kind === "draw_then_bottom_one_hq_into_rd" &&
        shape.handSize <= 2 &&
        quote.projection.netHqDelta > 0 &&
        shape.handSize + quote.projection.netHqDelta <= shape.maximumHandSize &&
        input.playerView.own.stackOrRdCount -
          quote.projection.netRdConsumption >=
          mandatoryDrawCount!
      ) {
        result.push({
          ...shape,
          handPlanId: `use-hand-archive:${action.source}`,
          phase: "hand_archive_restoration",
          actionIds: [action.actionId],
          exactActionRoute: true,
          routeAllowed: true,
          concretePurposeCode:
            "Refill thin HQ through the selected draw/bottom mode, then observe the new hand.",
          priorityClass: "P5",
          value: 250,
          evidenceCode: "corp_hand_archive_current_function:draw_bottom",
        });
      }
      continue;
    }
    const q = currentCorpHandArchiveAbility(input, action),
      need = q && corpHandArchiveCurrentNeed(input, q.source);
    if (!q || !need || !candidates.some((c) => c.actionId === action.actionId))
      continue;
    result.push({
      ...shape,
      handPlanId: `use-hand-archive:${q.source.instanceId}`,
      phase: "hand_archive_restoration",
      actionIds: [action.actionId],
      exactActionRoute: true,
      routeAllowed: true,
      concretePurposeCode: `Use the available installed function for ${need}, then observe the actual new hand/deck.`,
      priorityClass: corpHandArchivePriority(input, need),
      value: 250,
      evidenceCode: `corp_hand_archive_current_function:${need}`,
    });
  }
  return result;
}
export function corpHandArchiveChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  keep: DiscardKeepScorer | undefined,
): CorpHandManagementSignal | undefined {
  const c = input.playerView.pendingChoice;
  if (input.side !== "corp" || !c?.source.startsWith("corp_hand_archive."))
    return;
  const action = exactCurrentChoiceAction(input, c);
  if (
    !action ||
    !keep ||
    !candidates.some(
      (x) =>
        x.actionId === action.actionId &&
        x.semanticActionType === "choice.resolve",
    )
  )
    throw Error("corp_hand_archive_choice_plan_missing");
  const q = currentCorpHandArchiveChoiceFacts(input, action);
  let selected: string[];
  if (q.mode === "rd_reorder_draw") {
    const ranked = q.cards.map((entry, index) => ({
      ...entry,
      index,
      value: keep(input, entry.card).total,
    }));
    if (ranked.some((entry) => !Number.isFinite(entry.value)))
      throw unresolvedChoiceFailure(
        input,
        action,
        "Require finite hand values for the private R&D prefix.",
      );
    ranked.sort((a, b) => b.value - a.value || a.index - b.index);
    const first = ranked[0]!;
    // Only the next draw is committed. Preserve the remaining prefix order.
    selected = [
      first.option.id,
      ...q.cards
        .filter((entry) => entry.option.id !== first.option.id)
        .map((entry) => entry.option.id),
    ];
  } else if (q.mode === "draw_bottom") {
    const ranked = q.cards.map((entry) => ({
      ...entry,
      value: keep(input, entry.card).total,
    }));
    if (ranked.some((entry) => !Number.isFinite(entry.value)))
      throw unresolvedChoiceFailure(
        input,
        action,
        "Require finite hand values for the exact mandatory HQ bottom choice.",
      );
    ranked.sort(
      (a, b) =>
        a.value - b.value || a.card.instanceId.localeCompare(b.card.instanceId),
    );
    selected = [ranked[0]!.option.id];
  } else if (q.mode === "draw_discard") {
    const batch = selectedCorpDiscardChoiceOptionIds(input, c, c.options, keep);
    if (!batch)
      throw unresolvedChoiceFailure(
        input,
        action,
        "Use the current Corp hand owner's exact safe discard batch.",
      );
    selected = batch.selectedOptionIds;
  } else if (q.mode === "hq_before_access") {
    const agendas = q.cards
      .filter(({ card }) => card.type === "agenda")
      .sort(
        (a, b) =>
          (b.card.agendaPoints ?? 0) - (a.card.agendaPoints ?? 0) ||
          a.card.instanceId.localeCompare(b.card.instanceId),
      );
    const count = Math.min(
      c.maxSelections,
      input.playerView.own.stackOrRdCount,
      agendas.length,
    );
    selected = agendas.slice(0, count).map((x) => x.option.id);
  } else if (q.mode === "access_recovery") {
    selected = [assessCorpAccessRecovery(input, q, keep)];
  } else {
    selected = q.cards
      .slice()
      .sort(
        (a, b) =>
          keep(input, b.card).total - keep(input, a.card).total ||
          a.card.instanceId.localeCompare(b.card.instanceId),
      )
      .slice(0, 1)
      .map((x) => x.option.id);
  }
  return {
    handPlanId: `hand-archive-choice:${c.choiceId}`,
    phase: "hand_archive_window",
    actionIds: [action.actionId],
    exactActionRoute: true,
    routeAllowed: true,
    agendaCount: input.playerView.own.gripOrHq.filter(
      (x) => x.type === "agenda",
    ).length,
    handSize: input.playerView.own.gripOrHq.length,
    maximumHandSize: input.playerView.own.maxHandSize,
    concretePurposeCode:
      "Resolve the exact current hand/archive choice with the existing hand owner.",
    priorityClass: "P5",
    value: 1000,
    evidenceCode: `corp_hand_archive_choice:${q.mode}`,
    handArchiveChoiceBinding: {
      actionId: action.actionId,
      choiceId: c.choiceId,
      stateVersion: input.playerView.stateVersion,
      sourceId: q.source.instanceId,
      selectedOptionIds: selected,
    },
  };
}
export function selectedCorpHandArchiveOptions(
  input: AiDecisionInput,
  action: LegalAction,
  portfolio: ResidentPlanPortfolio | undefined,
) {
  const e = portfolio?.instances.find(
      (x) => x.instanceId === portfolio.executorInstanceId,
    ),
    state = e?.moduleState as
      | { kind?: unknown; signal?: CorpHandManagementSignal }
      | undefined,
    b = state?.signal?.handArchiveChoiceBinding,
    q = currentCorpHandArchiveChoiceFacts(input, action);
  if (
    e?.moduleId !== "corp.hand_and_agenda_management" ||
    state?.kind !== "hand" ||
    state.signal?.phase !== "hand_archive_window" ||
    !b ||
    b.actionId !== action.actionId ||
    b.choiceId !== q.choice.choiceId ||
    b.stateVersion !== input.playerView.stateVersion ||
    b.sourceId !== q.source.instanceId ||
    b.selectedOptionIds.length < q.choice.minSelections ||
    b.selectedOptionIds.length > q.choice.maxSelections ||
    b.selectedOptionIds.some(
      (id) =>
        !q.choice.options.some((o) => o.id === id && o.selectable !== false),
    )
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Transfer only the unchanged current hand executor's bound private choice payload.",
    );
  return [...b.selectedOptionIds];
}
