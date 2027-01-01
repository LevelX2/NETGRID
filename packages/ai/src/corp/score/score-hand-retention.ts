import { placementDeadline } from "./score-placement-deadline";
import { singleTargetOperations } from "./score-placement";
import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import {
  isRemoteServerId,
  type AiDecisionInput,
  type VisibleCard,
} from "@netgrid/shared";
import {
  currentCorpPlaybook,
  hasInstallmentOperation,
  termBudget,
} from "../../corp-deck-playbook";
import { readCorpCounterBankPreparationQuote } from "../../plans/corp-counter-bank-preparation-quote";
import { corpFixedOperationPlayCredits } from "../../runtime/corp-canonical-card-facts";
import { agendaScoreWinsMatch } from "../../runtime/visible-agenda-facts";

/** The cleanup comparison can price plain action bursts as a group. More
 * complex conversion effects keep their existing per-card disposition. */
export function fixedCorpScoreActionBurst(definitionId: number) {
  const credits = corpFixedOperationPlayCredits(definitionId);
  if (credits === undefined) return undefined;
  const abilities = planningCardByDefinitionId(definitionId)?.engine.abilities;
  if (abilities?.length !== 1) return undefined;
  const [ability] = abilities;
  if (
    ability?.kind !== "on_play" ||
    ability.costs !== "printed" ||
    ability.condition !== undefined ||
    ability.effects.length !== 1
  )
    return undefined;
  const [effect] = ability.effects;
  return effect?.kind === "gain_actions" &&
    effect.recipient === "corp" &&
    effect.amount > 1
    ? { credits, netActions: effect.amount - 1 }
    : undefined;
}

/** Bounded retention estimate. Ordinary advance/install costs, no extra
 * funding and no claim that the Runner will leave an agenda alone. */
export function prepareCorpScoreHandRetention(input: AiDecisionInput) {
  const { own, servers } = input.playerView;
  const credits =
    corpGeneralCredits(own) -
    (own.corpEndTurnCreditObligation?.creditsDue ?? 0);
  const installed = servers
    .flatMap(visibleInstalledRoot);
  const placements =
    input.profileId === "corp-maestro-v0.1-hard" &&
    singleTargetOperations(own.gripOrHq).some((op) => op.cost <= credits);
  const burstsByInstance = new Map(
    own.gripOrHq.flatMap((card) => {
      const burst =
        card.known && card.definitionId
          ? fixedCorpScoreActionBurst(card.definitionId)
          : undefined;
      return burst && burst.credits <= credits
        ? [[card.instanceId, burst] as const]
        : [];
    }),
  );
  // A vacant fort can use a single contract. Count it once across the
  // whole surviving hand. Only the next real action can prove the stop.
  const keepContract =
    currentCorpPlaybook(input)?.reuseFinancedFort &&
    !own.gripOrHq.some((c) => !c.known || c.type === "agenda") &&
    own.gripOrHq.filter((c) => c.type === "ice").length > 1 &&
    hasInstallmentOperation(input) &&
    servers.some((s) => {
      const ice = s.ice[0];
      if (
        !isRemoteServerId(s.id) ||
        s.root.length ||
        s.ice.length !== 1 ||
        !ice?.known ||
        ice.rezzed ||
        !ice.effectiveRezCostQuote?.complete
      )
        return false;
      const cost = ice.effectiveRezCostQuote.finalCredits;
      if (typeof cost !== "number" || cost <= 0) return false;
      const available =
        own.credits - (own.corpEndTurnCreditObligation?.creditsDue ?? 0);
      const budget = termBudget(input, available, cost);
      return budget.covered && budget.creditsAfter >= 3 && credits < cost + 3;
    });
  const transferSources = new Set(
    keepContract
      ? own.gripOrHq
          .filter(
            (c) =>
              readCorpCounterBankPreparationQuote(input, c, "corp_hq") !==
              undefined,
          )
          .map((c) => c.instanceId)
      : [],
  );
  return (remainingHq: readonly VisibleCard[]): number => {
    if (
      keepContract &&
      remainingHq.some((c) => hasInstallmentOperation(input, c.instanceId))
    ) {
      // Prefer keeping a complementary transfer source over duplicate ICE.
      const transfer = remainingHq.some((c) =>
        transferSources.has(c.instanceId),
      );
      return (
        440 + (transfer && remainingHq.some((c) => c.type === "ice") ? 75 : 0)
      );
    }
    if (!burstsByInstance.size && !placements) return 0;
    const bursts = remainingHq.flatMap((card) => {
      const burst = burstsByInstance.get(card.instanceId);
      return burst ? [burst] : [];
    });
    if (bursts.length === 0 && !placements) return 0;
    let value = 0;
    function considerAgenda(card: VisibleCard, installClicks: number) {
      const definition = card.definitionId
        ? planningCardFactsByDefinitionId(card.definitionId)
        : undefined;
      if (
        !card.known ||
        definition?.type !== "agenda" ||
        card.advancementRequirement === undefined
      )
        return;
      const advances = Math.max(
        0,
        card.advancementRequirement - (card.advancementCounters ?? 0),
      );
      const clicks = advances + installClicks;
      const points = card.agendaPoints ?? definition.agendaPoints;
      const matchpoint =
        points !== undefined && agendaScoreWinsMatch(input, card);
      if (clicks <= 3) return;
      if (placements) {
        const route = placementDeadline(
          input,
          card,
          remainingHq,
          advances,
          installClicks,
          credits,
          0,
        );
        // Use the existing ceiling for a funded score and the actual
        // fraction of work saved on a longer route. Count the hand once.
        if (route && route.slack >= 0) {
          const closeout = matchpoint ? 660 : 440;
          value = Math.max(
            value,
            route.turns <= 1
              ? closeout
              : Math.round((closeout * (clicks - route.clicks)) / clicks),
          );
        }
      }
      for (const [index, first] of bursts.entries()) {
        // One retained burst can advance a longer score setup. Redundant
        // copies have no further value unless they open a funded closeout.
        // An unsupported HQ agenda only provides a small development option.
        if (
          first.credits +
            Math.min(advances, 3 + first.netActions - installClicks) <=
          credits
        )
          value = Math.max(value, installClicks === 0 ? 180 : 70);
        if (
          3 + first.netActions >= clicks &&
          first.credits + advances <= credits
        ) {
          value = Math.max(value, matchpoint ? 660 : 440);
          continue;
        }
        if (
          bursts
            .slice(index + 1)
            .some(
              (second) =>
                3 + first.netActions + second.netActions >= clicks &&
                first.credits + second.credits + advances <= credits,
            )
        )
          value = Math.max(value, matchpoint ? 660 : 440);
      }
    }
    for (const card of installed) considerAgenda(card, 0);
    for (const card of remainingHq) considerAgenda(card, 1);
    return value;
  };
}
