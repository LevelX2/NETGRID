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
  isCorpHandArchiveChoiceSource,
  corpFaceupNonAgendaArchives,
  corpHandArchiveFunction,
  corpHqBeforeAccessFunction,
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
import { currentCorpInstalledDrawQuote } from "../../actions/corp-installed-draw-quote";
import { currentCorpActivatedDrawFacts } from "../../actions/corp-activated-draw-facts";
import {
  corpCandidatePreservesVoluntaryDrawHorizon,
  requireCorpMandatoryGrossDrawCount,
} from "../../runtime/corp-draw-action-facts";
import type { CorpAmbushSignal } from "../../plans/corp-tactical-plan-contracts";
import type { CorpHandInventoryFacts } from "./hand-inventory-facts";

type CorpHandArchiveNeed =
  | { kind: "discard_for_liquidity"; priority: "P5"; requiredUses: 1 }
  | { kind: "refill_thin_hq"; priority: "P5"; requiredUses: 1 }
  | { kind: "restore_hq_access_safeguard"; priority: "P4"; requiredUses: 0 }
  | {
      kind: "restore_mandatory_draw_horizon";
      priority: "P2" | "P3";
      requiredUses: number;
      mandatoryDrawCount: number;
      targetCount: number;
    };

export function corpHandArchiveCurrentNeed(
  input: AiDecisionInput,
  card: VisibleCard,
): CorpHandArchiveNeed | undefined {
  const ability = card.definitionId
      ? corpHandArchiveFunction(card.definitionId)
      : undefined,
    e = ability?.effects[0];
  const { gripOrHq, maxHandSize, stackOrRdCount } = input.playerView.own;
  if (
    !e && card.definitionId !== undefined && corpHqBeforeAccessFunction(card.definitionId) &&
    gripOrHq.some((held) => held.type === "agenda") && stackOrRdCount > 0
  ) return { kind: "restore_hq_access_safeguard", priority: "P4", requiredUses: 0 };

  if (
    (e?.kind === "corp_draw_then_discard" ||
      e?.kind === "corp_rd_top_reorder_then_draw") &&
    gripOrHq.length <= 2
  ) {
    const draw = currentCorpInstalledDrawQuote(
      input,
      card,
      ability!.capabilityKey,
      e.drawCount,
    );
    const gain =
      draw.netRdConsumption -
      (e.kind === "corp_draw_then_discard" ? e.discardCount : 0);
    if (
      gain > 0 &&
      gripOrHq.length + gain <= maxHandSize &&
      stackOrRdCount >= draw.requiredRdCount
    ) {
      return { kind: "refill_thin_hq", priority: "P5", requiredUses: 1 };
    }
  }
  if (
    e?.kind === "corp_discard_then_gain_draw" &&
    e.gainCredits > 1 &&
    gripOrHq.length >= 2 &&
    gripOrHq.some((card) =>
      e.target === "ice_in_hq" ? card.type === "ice" : card.type !== "agenda",
    )
  ) {
    const draw =
      e.drawCount > 0
        ? currentCorpInstalledDrawQuote(
            input,
            card,
            ability!.capabilityKey,
            e.drawCount,
          )
        : undefined;
    if (
      !draw ||
      (stackOrRdCount >= draw.requiredRdCount &&
        gripOrHq.length - 1 + draw.grossDrawCount <= maxHandSize)
    )
      return { kind: "discard_for_liquidity", priority: "P5", requiredUses: 1 };
  }
  if (e?.kind === "corp_faceup_archives_card_to_rd_bottom") {
    const mandatoryDrawCount = requireCorpMandatoryGrossDrawCount(input);
    const shortfall = mandatoryDrawCount - stackOrRdCount;
    if (stackOrRdCount < Math.max(2, mandatoryDrawCount))
      return {
        kind: "restore_mandatory_draw_horizon",
        priority: shortfall > 0 ? "P2" : "P3",
        requiredUses: Math.max(1, shortfall),
        mandatoryDrawCount,
        targetCount: corpFaceupNonAgendaArchives(input).length,
      };
  }
}

export function corpHandArchiveNeedIsFunded(
  need: CorpHandArchiveNeed,
  availableClicks: number,
): boolean {
  return (
    availableClicks >= need.requiredUses &&
    (need.kind !== "restore_mandatory_draw_horizon" ||
      need.targetCount >= need.requiredUses)
  );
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
      effect: corpHandArchiveFunction(repair.target.definitionId!)?.effects[0],
    });
  if (!facts) return;
  const need = corpHandArchiveCurrentNeed(input, facts.source);
  if (
    need &&
    corpHandArchiveNeedIsFunded(
      need,
      input.playerView.own.clicks - (repair?.cost.clicks ?? 0),
    ) &&
    (!repair || input.playerView.own.credits >= repair.cost.credits)
  )
    return;
  return {
    actionId: action.actionId,
    disposition: "explicitly_nonproductive",
    ownerModuleId: "corp.hand_and_agenda_management",
    evidenceCode: need
      ? `corp_hand_archive_unfunded:${need.kind}`
      : !facts.effect
        ? "corp_hand_archive_no_agenda_needs_hq_access_safeguard"
      : facts.effect.kind === "corp_faceup_archives_card_to_rd_bottom"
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
    input.playerView.timingPoint !== "corp_action.main" ||
    input.playerView.run ||
    input.playerView.pendingChoice
  )
    return [];
  const candidateByAction = new Map(
    candidates.map((candidate) => [candidate.actionId, candidate]),
  );
  const repairs = input.legalActions
    .flatMap((action) => {
      const r = currentCorpHandArchiveRestoration(input, action),
        need = r && corpHandArchiveCurrentNeed(input, r.target);
      return r &&
        need &&
        corpHandArchiveNeedIsFunded(
          need,
          input.playerView.own.clicks - r.cost.clicks,
        ) &&
        input.playerView.own.credits >= r.cost.credits &&
        candidateByAction.has(action.actionId)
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
      routeValues: { [action.actionId]: 200 - r.cost.credits },
      exactActionRoute: true,
      routeAllowed: true,
      concretePurposeCode: `Restore the installed function for ${need.kind}, using its exact current legal payment.`,
      priorityClass: need.priority,
      value: 200 - r.cost.credits,
      evidenceCode: `corp_hand_archive_restoration:${need.kind}:${r.mode}`,
    });
  }
  type CurrentUse = Omit<
    Extract<CorpHandManagementSignal, { routeValues: unknown }>,
    "actionIds" | "routeValues" | "value"
  >;
  const uses = new Map<
    string,
    {
      signal: CurrentUse;
      routes: Record<string, number>;
      bestValue: number;
    }
  >();
  const addUse = (signal: CurrentUse, actionId: string, value: number) => {
    const existing = uses.get(signal.handPlanId);
    if (existing) {
      existing.routes[actionId] = value;
      existing.bestValue = Math.max(existing.bestValue, value);
    } else {
      uses.set(signal.handPlanId, {
        signal,
        routes: { [actionId]: value },
        bestValue: value,
      });
    }
  };
  for (const action of input.legalActions) {
    const candidate = candidateByAction.get(action.actionId);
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
        addUse(
          {
            ...shape,
            handPlanId: `use-hand-archive:${direct.sourceCardInstanceId}:${direct.sourceAbilityId}`,
            phase: "hand_archive_restoration",
            exactActionRoute: true,
            routeAllowed: true,
            concretePurposeCode:
              "Refill thin HQ with the bound draw ability after its full source cost, then observe the new hand.",
            priorityClass: "P5",
            evidenceCode: "corp_hand_archive_current_function:activated_draw",
          },
          action.actionId,
          zone.projection.netHqDelta * 100 -
            direct.cost.credits * 10 -
            (direct.cost.consumesSource ? 50 : 0),
        );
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
      if (
        quote.status === "guaranteed" &&
        quote.projection.kind === "draw_then_bottom_one_hq_into_rd" &&
        shape.handSize <= 2 &&
        quote.projection.netHqDelta > 0 &&
        shape.handSize + quote.projection.netHqDelta <= shape.maximumHandSize &&
        corpCandidatePreservesVoluntaryDrawHorizon(input, candidate)
      ) {
        addUse(
          {
            ...shape,
            handPlanId: `use-hand-archive:${action.source}`,
            phase: "hand_archive_restoration",
            exactActionRoute: true,
            routeAllowed: true,
            concretePurposeCode:
              "Refill thin HQ through the selected draw/bottom mode, then observe the new hand.",
            priorityClass: "P5",
            evidenceCode: "corp_hand_archive_current_function:draw_bottom",
          },
          action.actionId,
          250,
        );
      }
      continue;
    }
    const q = currentCorpHandArchiveAbility(input, action),
      need = q && corpHandArchiveCurrentNeed(input, q.source);
    if (
      !q ||
      !need ||
      !candidate ||
      !corpHandArchiveNeedIsFunded(need, input.playerView.own.clicks)
    )
      continue;
    addUse(
      {
        ...shape,
        handPlanId: `use-hand-archive:${q.source.instanceId}`,
        phase: "hand_archive_restoration",
        exactActionRoute: true,
        routeAllowed: true,
        concretePurposeCode: `Use the available installed function for ${need.kind}, then observe the actual new hand/deck.`,
        priorityClass: need.priority,
        evidenceCode: `corp_hand_archive_current_function:${need.kind}`,
      },
      action.actionId,
      250,
    );
  }
  for (const { signal, routes, bestValue } of uses.values()) {
    result.push({
      ...signal,
      actionIds: Object.keys(routes),
      routeValues: routes,
      value: bestValue,
    });
  }
  return result;
}
export function corpHandArchiveChoiceSignal(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  keep: DiscardKeepScorer | undefined,
  inventory?: CorpHandInventoryFacts,
): CorpHandManagementSignal | undefined {
  const c = input.playerView.pendingChoice;
  if (input.side !== "corp" || !isCorpHandArchiveChoiceSource(c?.source))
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
  } else if (q.mode === "draw_discard" || q.mode === "discard_gain_draw") {
    const batch = selectedCorpDiscardChoiceOptionIds(
      input,
      c,
      c.options,
      keep,
      {
        ...(inventory ? { inventory } : {}),
        // Same finite hand-value scale as paid hand recovery. A new gain
        // response promises no amount; it never becomes a guaranteed bonus.
        discardRewardValues: new Map(
          q.cards.map(({ option, card }) => [
            card.instanceId,
            (option.metadata?.discardCreditGain ?? 0) * 10,
          ]),
        ),
      },
    );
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
    b =
      state?.signal?.phase === "hand_archive_window"
        ? state.signal.handArchiveChoiceBinding
        : undefined,
    q = currentCorpHandArchiveChoiceFacts(input, action);
  if (
    e?.moduleId !== "corp.hand_and_agenda_management" ||
    e.executionState !== "executor" ||
    portfolio?.stateVersion !== input.playerView.stateVersion ||
    state?.kind !== "hand" ||
    state.signal?.phase !== "hand_archive_window" ||
    !b ||
    b.actionId !== action.actionId ||
    b.choiceId !== q.choice.choiceId ||
    b.stateVersion !== input.playerView.stateVersion ||
    b.sourceId !== q.source.instanceId ||
    b.selectedOptionIds.length < q.choice.minSelections ||
    b.selectedOptionIds.length > q.choice.maxSelections ||
    new Set(b.selectedOptionIds).size !== b.selectedOptionIds.length ||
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
