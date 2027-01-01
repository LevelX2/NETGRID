import { bindChoiceSource } from "@netgrid/shared";
import {
  canonicalCapabilityId,
  engineCardByDefinitionId,
} from "@netgrid/cards/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import type {
  CorpAccessRecoveryQuote,
  CorpArchivesRecyclingBudget,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  canPayMaintenanceEntryCost,
  isInstalledCorpRoot,
  payMaintenanceEntryCost,
} from "../../mechanics/maintenance-state";
import { normalMaintenanceRepairCost } from "../../mechanics/maintenance-repair";
import { obligationDebtCreditsDue } from "../../mechanics/obligation-debt";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendCorpRunTemporaryCreditsForCurrentRunCost } from "../payment/corp-run-credit-payment";
import { maxHandSize } from "../../ability-engine/effective-values";
import { removeFromAllZones } from "../state/zone-mutation";
import { definitionFor } from "../state/card-server-lookup";
import { corpMandatoryDrawCounts } from "./corp-draw-counts";
import { guaranteedNextCorpTurnFlexibleClicks } from "../turn/corp-future-action-budget";
import { applyCreditGain } from "../economy/credit-gain";
import { cloneGameStateForAction } from "../apply-action-state";

export function corpAccessRecoveryRule(definitionId: number) {
  const rules = cardImplementationForDefinitionId(
    definitionId,
  )?.accessHooks?.filter(
    (h) =>
      h.kind ===
      "recover_other_node_or_upgrade_trashed_by_runner_during_access",
  );
  if (!rules?.length) return;
  if (rules.length !== 1) throw Error("corp_access_recovery_rule_ambiguous");
  const rule = rules[0]!;
  if (
    !Number.isSafeInteger(rule.cost.credits) ||
    rule.cost.credits < 0 ||
    rule.cost.enterMaintenance !== true ||
    rule.destination !== "hq"
  )
    throw Error("corp_access_recovery_rule_invalid");
  return rule;
}

/** Atomic transition shared by execution and the conditional paid quote. */
export function recoverCorpAccessTrash(
  state: GameState,
  sourceId: string,
  targetId: string,
) {
  const source = state.cardInstances[sourceId],
    target = state.cardInstances[targetId];
  const rule = source && corpAccessRecoveryRule(source.definitionId);
  const targetDefinition = target && definitionFor(state, targetId);
  if (
    !rule ||
    sourceId === targetId ||
    !source ||
    source.owner !== "corp" ||
    source.controller !== "corp" ||
    !isInstalledCorpRoot(state, sourceId) ||
    !canPayMaintenanceEntryCost(state, sourceId) ||
    !target ||
    target.owner !== "corp" ||
    target.controller !== "corp" ||
    target.zone.side !== "corp" ||
    target.zone.zone !== "archives" ||
    !state.corp.archives.includes(targetId) ||
    !(
      targetDefinition?.type === "upgrade" ||
      (targetDefinition?.type === "asset" &&
        targetDefinition.subtypes?.includes("node"))
    ) ||
    corpGeneralCreditAvailability(state) < rule.cost.credits
  )
    throw Error("corp_access_recovery_payment_or_target_unavailable");
  spendCorpRunTemporaryCreditsForCurrentRunCost(state, rule.cost.credits);
  payMaintenanceEntryCost(state, sourceId);
  removeFromAllZones(state, targetId);
  state.corp.hq.push(targetId);
  Object.assign(target, {
    zone: { side: "corp", zone: "hq" },
    faceup: false,
    rezzed: false,
  });
}

function recyclingBudget(
  state: GameState,
): CorpArchivesRecyclingBudget | undefined {
  const income = cloneGameStateForAction(state);
  delete income.pendingChoice;
  delete income.run;
  income.phase = "corp_action_phase";
  income.timingPoint = "corp_action.main";
  income.activeSide = "corp";
  const gain = applyCreditGain(income, {
    side: "corp",
    baseAmount: 1,
    source: { kind: "basic_action", reason: "basic_gain_credit" },
  });
  if (income.pendingChoice) return;
  const sources: CorpArchivesRecyclingBudget["sources"] = [];
  const expiring = state.run?.corpRunTemporaryCredits?.remaining ?? 0;
  const creditsDue = obligationDebtCreditsDue(state);
  if (
    !Number.isSafeInteger(expiring) ||
    expiring < 0 ||
    expiring > corpGeneralCreditAvailability(state) ||
    !Number.isSafeInteger(creditsDue) ||
    creditsDue < 0
  )
    throw Error("corp_recycling_budget_credits_invalid");
  for (const id of state.corp.servers.flatMap((s) => s.root)) {
    const card = state.cardInstances[id]!;
    if (card.owner !== "corp" || card.controller !== "corp" || !card.rezzed)
      continue;
    const functions = cardImplementationForDefinitionId(
      card.definitionId,
    )?.abilities?.filter(
      (a) =>
        a.kind === "activated" &&
        a.timing === "corp_main" &&
        !a.condition &&
        !a.limit &&
        a.effects.length === 1 &&
        a.effects[0]?.kind === "corp_faceup_archives_card_to_rd_bottom" &&
        a.costs.every((c) => c.kind === "action" || c.kind === "credit"),
    );
    for (const ability of functions ?? []) {
      if (ability.kind !== "activated") continue;
      const activation = { clicks: 0, credits: 0 };
      for (const cost of ability.costs) {
        if (
          (cost.kind !== "action" && cost.kind !== "credit") ||
          !Number.isSafeInteger(cost.amount) ||
          cost.amount < 0
        )
          throw Error("corp_archives_recycling_price_invalid");
        activation[cost.kind === "action" ? "clicks" : "credits"] +=
          cost.amount;
        if (
          !Number.isSafeInteger(activation.clicks) ||
          !Number.isSafeInteger(activation.credits)
        )
          throw Error("corp_recycling_activation_price_overflow");
      }
      const repair = card.maintenance
        ? normalMaintenanceRepairCost(state, id)
        : { actions: 0, credits: 0 };
      sources.push({
        cardInstanceId: id,
        definitionId: card.definitionId,
        activation,
        restoration: { clicks: repair.actions, credits: repair.credits },
      });
    }
  }
  const mandatoryDraw = corpMandatoryDrawCounts(state);
  return {
    rdCount: state.corp.rd.length,
    mandatoryDrawCount: mandatoryDraw.gross,
    drawsBeforeActionWindow: mandatoryDraw.gross,
    netDrawsBeforeActionWindow: mandatoryDraw.net,
    availableActions: guaranteedNextCorpTurnFlexibleClicks(state),
    generalCredits: corpGeneralCreditAvailability(state) - expiring,
    basicCreditGain: gain.creditedAmount,
    creditsDue,
    handSize: state.corp.hq.length,
    maximumHandSize: maxHandSize(state, "corp"),
    archiveTargetCount: state.corp.archives.filter(
      (id) =>
        state.cardInstances[id]?.faceup &&
        definitionFor(state, id).type !== "agenda",
    ).length,
    sources,
  };
}

export function quoteCorpAccessRecovery(
  state: GameState,
  action: LegalAction,
): CorpAccessRecoveryQuote | undefined {
  const c = state.pendingChoice,
    seq = state.corpHandArchiveSequence;
  if (
    action.side !== "corp" ||
    action.type !== "resolve_choice" ||
    seq?.kind !== "access_recovery" ||
    c?.source !==
      bindChoiceSource("corp_hand_archive.access_recovery", {
        sourceCardId: seq.sourceId,
      })
  )
    return;
  const rule = corpAccessRecoveryRule(seq.sourceDefinitionId),
    target = seq.targets[0];
  const capability = engineCardByDefinitionId(
    seq.sourceDefinitionId,
  )?.engine.accessHooks?.find(
    (h) =>
      h.kind ===
      "recover_other_node_or_upgrade_trashed_by_runner_during_access",
  );
  if (
    !rule ||
    !capability ||
    !target ||
    !state.run ||
    c.choiceId !== action.choiceRequirements?.[0]?.choiceId ||
    action.expiresAtStateVersion !== state.stateVersion ||
    c.stateVersion !== state.stateVersion
  )
    throw Error("corp_access_recovery_quote_binding_invalid");
  const binding = {
    schemaVersion: "corp-access-recovery-quote-v1" as const,
    visibility: "corp_private" as const,
    scope: "current_board_normal_repair_and_basic_income" as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    choiceId: c.choiceId,
    runId: state.run.runId,
    sourceCardInstanceId: seq.sourceId,
    sourceDefinitionId: seq.sourceDefinitionId,
    capabilityId: canonicalCapabilityId(
      seq.sourceDefinitionId,
      capability.capabilityKey,
    ),
    targetCardInstanceId: target.cardId,
    targetDefinitionId: target.definitionId,
    creditCost: rule.cost.credits,
    temporaryCreditsPaid: Math.min(
      rule.cost.credits,
      state.run.corpRunTemporaryCredits?.remaining ?? 0,
    ),
    sourceEntersMaintenance: true as const,
  };
  const projected = cloneGameStateForAction(state);
  recoverCorpAccessTrash(projected, seq.sourceId, target.cardId);
  if (projected.pendingMaintenanceEntryCreditRewards?.remaining.length)
    return {
      ...binding,
      complete: false,
      reason: "payment_continuation_required",
    };
  const before = recyclingBudget(state),
    after = recyclingBudget(projected);
  if (!before || !after)
    return {
      ...binding,
      complete: false,
      reason: "income_continuation_required",
    };
  return { ...binding, complete: true, before, after };
}
