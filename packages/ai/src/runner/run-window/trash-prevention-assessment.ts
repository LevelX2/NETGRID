import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import type { AiDecisionInput } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
import { inputWithRunContinuationBoard } from "../../actions/runner-run-continuation-board";
import { currentRunRemainingIce } from "../../runtime/current-encounter";
import { currentRunPathContext } from "../../run-analysis/current-run-path-context";
import { runnerRunPathCreditBudgetAfterEncounter } from "../../run-analysis/visible-run-credit-budget";
import { runnerEncounterCreditBudgetForInput } from "../../runtime/runner-encounter-credit-budget";
import type { paidTrashPreventionFacts } from "./trash-prevention-facts";

type Fact = NonNullable<
  ReturnType<typeof paidTrashPreventionFacts>
>["options"][number];
/** The Run owner compares native decline/payment outcomes before its invocation.
 * Best current target; conservative over alternative funding responses. */
export function selectPaidTrashPreventionOption(
  input: AiDecisionInput,
  options: readonly Fact[],
) {
  const assess = (fact: Fact) => {
    const targets = new Map<
      string | null,
      Array<{ pathRank: number; value: number }>
    >();
    for (const o of fact.quote.outcomes) {
      const projected = inputWithRunContinuationBoard(input, o.after);
      const projectedRun = {
        ...input.playerView.run!,
        badPublicityCredits: o.runCredits.badPublicityCredits,
      };
      delete projectedRun.runnerRunTemporaryCredits;
      if (o.runCredits.runnerRunTemporaryCredits)
        projectedRun.runnerRunTemporaryCredits = {
          ...o.runCredits.runnerRunTemporaryCredits,
        };
      if (o.currentEncounterIce)
        projectedRun.encounteredIce = o.currentEncounterIce;
      projected.playerView = { ...projected.playerView, run: projectedRun };
      const path = [
        ...currentRunRemainingIce(projected),
        ...(o.currentEncounterIce?.effectiveRunQuote?.subroutines.length
          ? [o.currentEncounterIce]
          : []),
      ];
      const server = o.after.servers.find(
        (s) => s.id === input.playerView.run!.attackedServerId,
      );
      const result =
        server && path.every((c) => c.known && c.rezzed && c.effectiveRunQuote)
          ? assessKnownRezzedIcePath(
              path,
              o.after.own.rig ?? [],
              runnerRunPathCreditBudgetAfterEncounter(
                runnerEncounterCreditBudgetForInput(projected),
              ),
              visibleInstalledRoot(server),
              o.after.corpCredits,
              currentRunPathContext(projected),
            )
          : undefined;
      const known =
        result &&
        !result.conditionalRiskReasons?.length &&
        !result.conditionalAccessReasons?.length;
      const pathRank =
        o.runEnded || (known && !result.canReachAccess) ? 2 : known ? 0 : 1;
      const lostHardware = (input.playerView.own.rig ?? [])
        .filter(
          (card) =>
            card.type === "hardware" &&
            !o.after.own.rig?.some(
              (after) => after.instanceId === card.instanceId,
            ),
        )
        .map((card) => card.instanceId);
      const lostValue = [...o.lostProgramInstanceIds, ...lostHardware].reduce(
        (n, id) => {
          const card = input.playerView.own.rig?.find(
            (c) => c.instanceId === id,
          );
          if (!card?.definitionId)
            throw Error("trash_prevention_lost_installation_unbound");
          const cost = planningCardByDefinitionId(card.definitionId)?.engine
            .characteristics.numeric.installCost;
          if (typeof cost !== "number")
            throw Error("trash_prevention_installation_value_missing");
          return n + 1 + cost;
        },
        0,
      );
      const shutdown = (input.playerView.own.rig ?? []).filter(
        (c) =>
          !c.maintenance &&
          o.after.own.rig?.some(
            (a) => a.instanceId === c.instanceId && a.maintenance,
          ),
      ).length;
      const value =
        -lostValue -
        shutdown -
        Math.max(0, input.playerView.own.credits - o.after.own.credits);
      const outcomes = targets.get(o.protectedTargetId) ?? [];
      outcomes.push({ pathRank, value });
      targets.set(o.protectedTargetId, outcomes);
    }
    const best = [...targets.values()]
      .map((group) => ({
        pathRank: Math.max(...group.map((a) => a.pathRank)),
        value: Math.min(...group.map((a) => a.value)),
      }))
      .sort((a, b) => a.pathRank - b.pathRank || b.value - a.value)[0]!;
    return { fact, ...best };
  };
  return options
    .map(assess)
    .sort(
      (a, b) =>
        a.pathRank - b.pathRank ||
        b.value - a.value ||
        a.fact.credits - b.fact.credits ||
        Number(a.fact.option.id !== "pass") -
          Number(b.fact.option.id !== "pass") ||
        a.fact.option.id.localeCompare(b.fact.option.id),
    )[0]!.fact;
}
