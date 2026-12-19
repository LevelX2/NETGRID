import {
  runnerTagReceiptRigBinding,
  type AiDecisionInput,
} from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { quoteInstalledFixedTagAvoidance } from "./installed-tag-avoidance-quote";
import {
  cloneRunnerRunPathCreditBudget,
  normalizeRunnerRunPathCreditBudget,
  spendGeneralCredits,
  spendTraceEligibleCredits,
} from "./visible-run-credit-budget";
import type { KnownRezzedIcePathAssessment } from "./visible-run-analysis-contracts";

/** Reserve the successful-run phase on the existing path ledger. No new action
 * or choice is created. Conditional prevention boundaries remain explicit. */
export function projectSuccessfulRunTagTolls(
  input: AiDecisionInput,
  serverId: string,
  path: KnownRezzedIcePathAssessment,
  handAfterActionCost: number,
  selfTags: number,
) {
  const tolls =
    input.playerView.servers
      .find((s) => s.id === serverId)
      ?.root.flatMap((c) =>
        c.known && c.rezzed && !c.maintenance && c.definitionId
          ? (AI_HINTS_BY_CARD.get(c.definitionId)?.effects?.flatMap((e) =>
              e.payOrTakeTags
                ? [{ ...e.payOrTakeTags, source: c.instanceId }]
                : [],
            ) ?? [])
          : [],
      ) ?? [];
  const q = input.playerView.runnerTagReceiptDamageQuote;
  const unchanged = {
    path,
    damage: 0,
    tags: selfTags,
    fundingGap: 0,
    finalUnfundedToll: undefined as number | undefined,
    consumedSourceIds: [] as string[],
    evidence: [] as string[],
    unknown: undefined as string | undefined,
  };
  if (
    (!tolls.length && (!selfTags || !q?.packets.length)) ||
    !path.canReachAccess
  )
    return unchanged;
  const ledger = path.creditBudgetAfterPath;
  if (!ledger) throw Error("successful_run_toll_path_ledger_missing");
  if (ledger.traceEligibleCredits === undefined)
    throw Error("successful_run_toll_trace_ledger_missing");
  const budget = normalizeRunnerRunPathCreditBudget(ledger),
    consumed = new Set<string>();
  let firstReceipt = Boolean(q?.packets.length),
    damage = 0,
    tags = 0,
    totalCost = 0,
    fundingGap = 0;
  let finalUnfundedToll: number | undefined;
  const evidence: string[] = [];
  let unknown: string | undefined;
  const hasPublicReaction = input.playerView.opponent.scoreArea.some(
    (c) =>
      c.known &&
      c.definitionId &&
      AI_HINTS_BY_CARD.get(c.definitionId)?.effects?.some(
        (e) => e.firstTagReceiptDamage,
      ),
  );
  if (
    hasPublicReaction &&
    (!q ||
      q.stateVersion !== input.playerView.stateVersion ||
      q.rigBinding !==
        runnerTagReceiptRigBinding(input.playerView.own.rig ?? []))
  )
    unknown = "runner_tag_receipt_current_rig_projection_missing";
  function tagDamage(amount: number): number | undefined {
    if (!firstReceipt || amount === 0) return 0;
    if (
      path.consumedBreakerId ||
      path.maintenanceSourceIds?.length ||
      path.visibleIceRunHazards?.some(
        (h) =>
          (h.damagePreventionApplied ?? 0) > 0 ||
          (h.freeDamagePreventionApplied ?? 0) > 0 ||
          (h.runDamagePreventionApplied ?? 0) > 0,
      )
    ) {
      unknown = "runner_tag_receipt_after_path_source_cost_projection_required";
      return;
    }
    const b = q!.budgets.find((b) => b.credits === budget.traceEligibleCredits);
    if (!b || !b.complete) {
      unknown = "runner_tag_receipt_damage_response_projection_required";
      return;
    }
    if (b.hasTagAvoidanceResponse) {
      unknown = "runner_tag_receipt_compound_avoidance_projection_required";
      return;
    }
    return b.minimumDamage;
  }
  const receive = (amount: number) => {
    const hit = tagDamage(amount);
    if (hit === undefined) return;
    damage += hit;
    tags += amount;
    firstReceipt = false;
  };
  for (const [index, toll] of tolls.entries()) {
    if (unknown) break;
    const pay = cloneRunnerRunPathCreditBudget(budget);
    spendGeneralCredits(pay, toll.creditCost, false);
    const payable = pay.credits >= 0;
    const ordinaryCost = budget.traceEligibleCredits - pay.traceEligibleCredits;
    const avoid = quoteInstalledFixedTagAvoidance(
      input.playerView.own.rig ?? [],
      toll.tags,
      budget.traceEligibleCredits,
      consumed,
    );
    if (
      avoid &&
      (!payable || avoid.cost + avoid.trashedSourceIds.length < ordinaryCost)
    ) {
      spendTraceEligibleCredits(budget, avoid.cost);
      totalCost += avoid.cost;
      avoid.trashedSourceIds.forEach((id) => consumed.add(id));
      evidence.push(
        `successful_run_toll_avoid:${toll.source}:${toll.tags}:${avoid.cost}`,
      );
    } else if (payable) {
      Object.assign(budget, pay);
      totalCost += toll.creditCost;
      evidence.push(
        `successful_run_toll_pay:${toll.source}:${toll.creditCost}`,
      );
    } else {
      const hit = tagDamage(toll.tags);
      if (hit !== undefined && damage + hit > handAfterActionCost) {
        fundingGap = -pay.credits;
        // A follow-up funding quote can only cover the whole remaining toll
        // sequence when this is the last mandatory payment, with no self-tag.
        if (index === tolls.length - 1 && selfTags === 0)
          finalUnfundedToll = toll.creditCost;
        // The attempted payment is a funding deficit, not a completed
        // access ledger. Preserve the last entirely paid path prefix.
        evidence.push(
          `successful_run_toll_funding_before_lethal_tag:${toll.source}:${fundingGap}`,
        );
        break;
      } else receive(toll.tags);
    }
  }
  // The safe path ends before an unaffordable lethal toll.
  if (fundingGap === 0) {
    if (selfTags > 0 && !unknown && firstReceipt) {
      const avoid = quoteInstalledFixedTagAvoidance(
        input.playerView.own.rig ?? [],
        selfTags,
        budget.traceEligibleCredits,
        consumed,
      );
      if (avoid) {
        spendTraceEligibleCredits(budget, avoid.cost);
        totalCost += avoid.cost;
        avoid.trashedSourceIds.forEach((id) => consumed.add(id));
      } else receive(selfTags);
    } else tags += selfTags;
  }
  if (damage) evidence.push(`successful_run_first_tag_damage:${damage}`);
  return {
    path: {
      ...path,
      ...(fundingGap > 0 ? { blocked: true, canReachAccess: false } : {}),
      successfulRunTollCredits: totalCost,
      creditsAfterPath: budget.credits,
      creditBudgetAfterPath: budget,
    },
    damage,
    tags,
    fundingGap,
    finalUnfundedToll,
    consumedSourceIds: [...consumed],
    evidence,
    unknown,
  };
}
