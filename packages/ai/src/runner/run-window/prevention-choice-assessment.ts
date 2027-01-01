import {
  projectRunnerDrawTaxes,
  visibleRunnerDrawTaxSourceCosts,
} from "@netgrid/engine";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import type { AiDecisionInput } from "@netgrid/shared";
import type { RunnerPreventionFact } from "./prevention-choice-facts";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
import { runnerEncounterCreditBudgetForInput } from "../../runtime/runner-encounter-credit-budget";
import { currentRunRemainingIce } from "../../runtime/current-encounter";
import { currentRunPathContext } from "../../run-analysis/current-run-path-context";
import { runnerRunPathCreditBudgetAfterEncounter } from "../../run-analysis/visible-run-credit-budget";

/** Packet assessment shared by the existing Run and Defense owners. */
export function selectRunnerPreventionOption(
  input: AiDecisionInput,
  options: readonly RunnerPreventionFact[],
) {
  const assess = (fact: RunnerPreventionFact) => {
    const q = fact.quote;
    const remaining = q.packetAmount - q.preventedAmount;
    const damage = q.eventType === "damage" ? remaining : 0;
    const tax = projectRunnerDrawTaxes(
      q.grossDrawCount,
      visibleRunnerDrawTaxSourceCosts(q.servers),
      q.creditsAfterSourcePayment,
    );
    const paidTax = tax.creditsPaid;
    const tags = (q.eventType === "add_tag" ? remaining : 0) + tax.tagsAdded;
    const projected: AiDecisionInput = {
      ...input,
      playerView: {
        ...input.playerView,
        servers: q.servers,
        own: {
          ...input.playerView.own,
          credits: q.creditsAfterSourcePayment - paidTax,
          rig: q.runnerRig,
          runnerTraceSupportQuote: q.runnerTraceSupportQuote,
        },
        ...(input.playerView.run
          ? {
              run: {
                ...input.playerView.run,
                ...(q.currentEncounterIce
                  ? { encounteredIce: q.currentEncounterIce }
                  : {}),
              },
            }
          : {}),
      },
    };
    const path = [
      ...currentRunRemainingIce(projected),
      ...(q.currentEncounterIce?.effectiveRunQuote?.subroutines.length
        ? [q.currentEncounterIce]
        : []),
    ];
    const server = q.servers.find(
      (s) => s.id === input.playerView.run?.attackedServerId,
    );
    const knownPath = path.every(
      (c) => c.known && c.rezzed && c.effectiveRunQuote,
    );
    const blocked =
      knownPath && server
        ? !assessKnownRezzedIcePath(
            path,
            q.runnerRig,
            runnerRunPathCreditBudgetAfterEncounter(
              runnerEncounterCreditBudgetForInput(projected),
            ),
            visibleInstalledRoot(server),
            input.playerView.opponent.credits,
            currentRunPathContext(projected),
          ).canReachAccess
        : undefined;
    const capacity = Math.max(
      0,
      q.maximumHandSizeAfterSourcePayment -
        (q.damageType === "core" ? damage : 0),
    );
    const handValue = Math.min(
      capacity,
      Math.max(0, q.handCountAfterSourcePayment - damage) + q.netDrawHandDelta,
    );
    const unavailable = (input.playerView.own.rig ?? []).filter(
      (c) =>
        !c.maintenance &&
        !q.runnerRig.some(
          (after) => after.instanceId === c.instanceId && !after.maintenance,
        ),
    ).length;
    const compound = fact.option.metadata?.damagePreventionTapsSource === true;
    const costCard = compound
      ? input.playerView.own.rig?.find(
          (card) =>
            card.instanceId === fact.option.metadata?.targetCardInstanceId,
        )
      : undefined;
    const costHint =
      costCard?.definitionId === undefined
        ? undefined
        : AI_HINTS_BY_CARD.get(costCard.definitionId);
    const recurringEconomy =
      costHint?.effects?.some(
        ({ kind, timing, resource, repeatable, economyMode }) =>
          kind === "recurring_economy" ||
          (kind === "counter_economy" &&
            repeatable === true &&
            economyMode === "bank_cashout" &&
            timing === "start_of_turn" &&
            resource === "credits") ||
          (kind === "economy" &&
            resource === "credits" &&
            timing === "start_of_turn"),
      ) ?? false;
    // One card of nonlethal damage is not normally worth a Connection plus
    // disabling a renewable prevention option until the source untaps.
    const compoundCost = compound
      ? 0.65 +
        0.2 * (costCard?.installCost ?? 0) +
        0.6 * Number(recurringEconomy)
      : 0;
    return {
      fact,
      remainingDamage: damage,
      lethal: damage > q.handCountAfterSourcePayment,
      pathRank: !input.playerView.run
        ? 0
        : q.endsRunOnUse
          ? blocked === true
            ? 2
            : 3
          : blocked === undefined
            ? 1
            : blocked
              ? 2
              : 0,
      tags,
      value:
        handValue -
        0.5 * (q.poolCreditCost + paidTax) -
        0.5 * unavailable -
        compoundCost,
    };
  };
  return options.map(assess).sort(
    (a, b) =>
      Number(a.lethal) - Number(b.lethal) ||
      // A partial reduction retains its real packet progress even while the
      // first source alone is lethal. Clamping hand value at zero must not
      // make passing defeat the start of a native multi-source defense.
      (a.lethal ? a.remainingDamage - b.remainingDamage : 0) ||
      a.pathRank - b.pathRank ||
      a.tags - b.tags ||
      b.value - a.value ||
      a.fact.poolCreditCost - b.fact.poolCreditCost ||
      Number(a.fact.option.id !== "pass") -
        Number(b.fact.option.id !== "pass") ||
      a.fact.option.id.localeCompare(b.fact.option.id),
  )[0]!.fact;
}
