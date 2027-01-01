import { actionCreditCost } from "../../runtime/action-cost";
import type { AiDecisionInput } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import type { CorpScoreConversionStep } from "../../plans/corp-score-conversion-contracts";

/** Conditional same-turn completion. The Engine owns cost, history and source facts;
 * Score owns the optional payments. Current Choices are still revalidated normally. */
export function scoreNormalAdvanceCompletions(
  input: AiDecisionInput,
  targetCardId: string,
  serverId: string,
  remaining: number,
  prefix: readonly CorpScoreConversionStep[],
): CorpScoreConversionStep[][] | undefined {
  if (
    input.playerView.pendingChoice ||
    input.playerView.run ||
    input.playerView.activeSide !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main"
  )
    return [];
  const server = input.playerView.servers.find((s) => s.id === serverId);
  const quote = server?.corpAdvancePlanQuote;
  if (!quote) {
    if (
      server?.root.some(
        (c) =>
          c.known &&
          !c.maintenance &&
          c.definitionId !== undefined &&
          planningCardByDefinitionId(c.definitionId)?.engine
            .normalAdvanceReward,
      )
    )
      throw Error("corp_normal_advance_completion_quote_missing");
    return undefined; // Ordinary advancement has no local reward capability.
  }
  if (
    quote.schemaVersion !== "corp-basic-advance-plan-v2" ||
    quote.stateVersion !== input.playerView.stateVersion ||
    quote.serverId !== serverId
  )
    throw Error("corp_normal_advance_completion_quote_stale");
  if (
    quote.assumedActiveSourceCardIds.some((id) =>
      prefix.some((s) => s.sourceCardId === id),
    )
  )
    return []; // A source-changing prefix invalidates the unchanged-source quote.
  type Reward = (typeof quote.rewards)[number];
  type Variant = {
    amount: number;
    sources: Reward[];
    rez: CorpScoreConversionStep[];
  };
  let variants: Variant[] = [{ amount: 0, sources: [], rez: [] }];
  const definitions = new Map(
    server!.root.map((c) => [c.instanceId, c.definitionId]),
  );
  for (const reward of quote.rewards) {
    const source = server!.root.find(
      (c) => c.instanceId === reward.sourceCardId,
    );
    if (
      !source?.known ||
      source.definitionId === undefined ||
      source.maintenance ||
      (source.rezzed === true) === !!reward.rez ||
      reward.creditsByActiveCopies.length !==
        quote.rewards.filter(
          (r) => definitions.get(r.sourceCardId) === source.definitionId,
        ).length
    )
      throw Error("corp_normal_advance_completion_source_invalid");
    if (prefix.some((s) => s.sourceCardId === source.instanceId)) continue;
    if (reward.rez) {
      const rez = input.legalActions.find(
        (a) => a.actionId === reward.rez!.actionId,
      );
      if (
        !rez ||
        rez.side !== "corp" ||
        rez.type !== "rez_card" ||
        rez.source !== source.instanceId ||
        rez.expiresAtStateVersion !== input.playerView.stateVersion ||
        rez.costs.some((c) => Object.keys(c).some((k) => k !== "credits")) ||
        actionCreditCost(rez) !== reward.rez.credits
      )
        throw Error("corp_normal_advance_completion_rez_binding_invalid");
    }
    const rez: CorpScoreConversionStep[] = reward.rez
      ? [
          {
            kind: "rez_score_support",
            actionId: reward.rez.actionId,
            sourceCardId: source.instanceId,
            targetCardId,
            targetServerId: serverId,
            advancementAmount: 0,
            clickCost: 0,
            creditCost: reward.rez.credits,
            generatedClicks: 0,
            evidence: [
              "score_conversion:engine_quoted_normal_advance_source_rez",
            ],
          },
        ]
      : [];
    variants = [
      ...variants,
      ...variants
        .filter((v) => v.amount < remaining - 1)
        .map((v) => ({
          amount: v.amount + reward.amount,
          sources: [...v.sources, reward],
          rez: [...v.rez, ...rez],
        })),
    ];
  }
  return variants.flatMap((v) => {
    const count = Math.max(remaining > 0 ? 1 : 0, remaining - v.amount);
    if (
      count > quote.basicCreditCosts.length ||
      (remaining === 0 && v.amount > 0)
    )
      return [];
    // All active copies count, including declined bonuses. A planned rez also
    // reprices rewards selected earlier in this same variant.
    const active = quote.rewards.filter((r) => !r.rez || v.sources.includes(r));
    const credits = v.sources.reduce((total, reward) => {
      const copies = active.filter(
        (r) =>
          definitions.get(r.sourceCardId) ===
          definitions.get(reward.sourceCardId),
      ).length;
      const price = reward.creditsByActiveCopies[copies - 1];
      if (price === undefined || !Number.isSafeInteger(price) || price < 0)
        throw Error("corp_normal_advance_completion_price_invalid");
      return total + price;
    }, 0);
    const steps: CorpScoreConversionStep[] = Array.from(
      { length: count },
      (_, i) => ({
        kind: "basic_advance",
        targetCardId,
        targetServerId: serverId,
        advancementAmount: 1 + (i === 0 ? v.amount : 0),
        clickCost: 1,
        creditCost: quote.basicCreditCosts[i]! + (i === 0 ? credits : 0),
        generatedClicks: 0,
        evidence: [
          "score_conversion:basic_advance",
          "score_conversion:engine_quoted_normal_advance",
          ...(i === 0 && v.sources.length
            ? [
                `normal_advance_reward_sources:${v.sources.map((s) => s.sourceCardId).join(",")}`,
              ]
            : []),
        ],
      }),
    );
    return [[...v.rez, ...steps]];
  });
}
