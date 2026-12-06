import {
  basicTagActionCosts,
  visibleRunnerPreparationIncomePerClick,
} from "@netgrid/engine";
import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  CorpPrintedModeFollowupRoute,
  VisibleCard,
  VisiblePrintedTraceResponse,
} from "@netgrid/shared";
import { fixedTaggedDamageOperation } from "../../runtime/corp-fixed-tag-damage-operation-facts";
import { corpVisibleSingleSubroutineHasFreeBreak } from "../../runtime/corp-score-protection-assessment";
import { corpRepeatableActionIncomeProfile } from "../economy/repeatable-income-profile";
import { readVisiblePrintedModeFamily } from "../../run-analysis/visible-modal-subroutine";

/** Value units are an owner-local opportunity comparison, never a statement
 * that a future repair, tag removal or resource-trash action has occurred. */
export function corpModeActionOpportunity(input: AiDecisionInput): number {
  return Math.max(
    1,
    ...input.playerView.servers
      .flatMap((server) => server.root)
      .filter((card) => card.known && card.rezzed && !card.maintenance)
      .flatMap((card) => {
        const profile = corpRepeatableActionIncomeProfile(card.definitionId);
        return profile ? [profile.credits] : [];
      }),
  );
}

export function runnerRigAfterModeResponse(
  rig: readonly VisibleCard[],
  response?: VisiblePrintedTraceResponse,
): VisibleCard[] {
  if (!response) return rig.slice();
  return rig
    .filter(
      (card) => !response.consumedPublicSourceIds.includes(card.instanceId),
    )
    .map((card) => {
      const pools = response.remainingTraceCreditSources.filter(
        (source) => source.sourceCardInstanceId === card.instanceId,
      );
      return {
        ...card,
        ...(response.tappedPublicSourceIds.includes(card.instanceId)
          ? { tapped: true }
          : {}),
        ...(pools.length
          ? {
              counters: {
                ...card.counters,
                ...Object.fromEntries(
                  pools.map((source) => [source.counter, source.amount]),
                ),
              },
              ...(card.counterDisplays
                ? {
                    counterDisplays: card.counterDisplays.map((display) => {
                      const pool = pools.find(
                        (source) => source.counter === display.counterType,
                      );
                      return pool
                        ? { ...display, amount: pool.amount }
                        : display;
                    }),
                  }
                : {}),
            }
          : {}),
      };
    });
}

function publicMaterialValue(
  card: VisibleCard,
  actionValue: number,
): number | undefined {
  if (!card.known || !card.definitionId) return undefined;
  // Installed views do not carry the hand-card cost field. The known printed
  // material commitment comes from the canonical public mechanical definition;
  // it is not an invented future install price or a promised replacement.
  const cost = planningCardByDefinitionId(card.definitionId)?.engine
    .characteristics.numeric.installCost;
  if (typeof cost !== "number" || !Number.isSafeInteger(cost) || cost < 0)
    return undefined;
  // Only money counters count as money. Virus or arbitrary counters do not.
  const stored =
    (card.counters?.bit ?? 0) + (card.counters?.recurring_credit ?? 0);
  return cost + actionValue + stored;
}

export function modeResponseMaterialPressure(
  input: AiDecisionInput,
  response: VisiblePrintedTraceResponse | undefined,
): number | undefined {
  if (!response) return 0;
  const rig = input.playerView.opponent.rig;
  if (!rig) return undefined;
  const actionValue = visibleRunnerPreparationIncomePerClick(rig);
  let value =
    response.runnerFutureActionsForgone * actionValue +
    response.runnerRestrictedCreditsSpent;
  for (const sourceId of response.consumedPublicSourceIds) {
    const source = rig.find((card) => card.instanceId === sourceId);
    const material = source && publicMaterialValue(source, actionValue);
    if (material === undefined) return undefined;
    value += material;
  }
  return value;
}

/** Conditional pressure from a newly enabled real public purpose. The Runner
 * can keep the tag, remove it later or prevent it now; none is booked as a
 * guaranteed future payment. Existing tagged purposes are not counted twice. */
export function conditionalModeTagPressure(
  input: AiDecisionInput,
  tagsAdded: number,
  regularCreditsAfterRoute: number,
  rig: readonly VisibleCard[],
): number {
  if (tagsAdded <= 0) return 0;
  const costs = basicTagActionCosts();
  const removalEffort =
    tagsAdded *
    (costs.removeTag.credits +
      costs.removeTag.clicks * visibleRunnerPreparationIncomePerClick(rig));
  const currentTags = input.playerView.opponent.tags;
  const damagePurpose = input.playerView.own.gripOrHq.some((card) => {
    const payoff =
      card.known && card.definitionId
        ? fixedTaggedDamageOperation(card.definitionId)
        : undefined;
    return (
      payoff &&
      payoff.minimumTags > currentTags &&
      payoff.minimumTags <= currentTags + tagsAdded &&
      payoff.credits <= regularCreditsAfterRoute
    );
  });
  const resourceValues =
    currentTags === 0 && regularCreditsAfterRoute >= costs.trashResource.credits
      ? rig
          .filter(
            (card) =>
              card.known &&
              card.type === "resource" &&
              card.controller === "runner",
          )
          .flatMap((card) => {
            const material = publicMaterialValue(
              card,
              visibleRunnerPreparationIncomePerClick(rig),
            );
            return material === undefined ? [] : [material];
          })
      : [];
  const purpose = Math.max(damagePurpose ? 4 : 0, ...resourceValues, 0);
  return Math.min(removalEffort, purpose);
}

/** Newly lost operational sources are priced once on BOTH routes. A following
 * Iris overload therefore offsets an Argus overload, rather than charging only
 * the first source. The current action's best unconditional income prices its
 * restoration click; near-term repeated ordinary tax remains a separate loss. */
export function modeSourceRestorationBurden(
  input: AiDecisionInput,
  route: CorpPrintedModeFollowupRoute,
  rig: readonly VisibleCard[],
): number {
  const opportunity = corpModeActionOpportunity(input);
  const furtherRuns =
    Math.max(0, input.playerView.opponent.clicks) +
    (input.playerView.run?.pendingSequenceRunCount ?? 0);
  let value = 0;
  for (const after of route.sourcesAfter) {
    const before = route.sourcesBefore.find(
      (source) => source.instanceId === after.instanceId,
    );
    if (!before || before.maintenance || !after.maintenance) continue;
    const maintenance = route.maintenanceSources.find(
      (source) => source.instanceId === after.instanceId,
    );
    if (!maintenance)
      throw Error("corp_mode_new_source_restoration_quote_missing");
    const card = input.playerView.servers
      .flatMap((server) => server.ice)
      .find((source) => source.instanceId === after.instanceId);
    if (!card?.known || !card.definitionId)
      throw Error("corp_mode_restoration_source_missing");
    const encounter = route.encounters.find(
      (source) => source.instanceId === after.instanceId,
    );
    const effectiveRunQuote =
      encounter?.effectiveRunQuote ?? card.effectiveRunQuote;
    if (!effectiveRunQuote)
      throw Error("corp_mode_restoration_run_quote_missing");
    const { maintenance: _maintenance, ...operationalCard } = card;
    const ice = {
      ...operationalCard,
      rezzed: true,
      effectiveRunQuote,
    };
    // A current temporary pump is not a promise of free breaks next run.
    const baseStrengths = rig.every(
      (program) =>
        program.type !== "program" ||
        program.strength ===
          planningCardFactsByDefinitionId(program.definitionId!)?.strength,
    );
    if (
      baseStrengths &&
      corpVisibleSingleSubroutineHasFreeBreak({ ice, runnerRig: rig })
    )
      continue;
    value +=
      maintenance.repairCost.credits +
      maintenance.repairCost.actions * opportunity;
    const family =
      effectiveRunQuote.subroutines.length === 1
        ? readVisiblePrintedModeFamily(effectiveRunQuote.subroutines[0]!)
        : undefined;
    // Remaining-action loss is not a recurring credit tax. Its current
    // bounded amount is priced separately from the Engine's outcome quote.
    if (family && family.family !== "action_loss_or_end_run")
      value += furtherRuns * family.normal.subroutine.amount!;
  }
  return value;
}
