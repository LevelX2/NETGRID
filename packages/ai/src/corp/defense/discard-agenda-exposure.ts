import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { quoteAgendaDefinitionSelfStealCreditCost } from "@netgrid/engine";
import type { AiDecisionInput } from "@netgrid/shared";

import { assessBestFundedCorpScoreProtection } from "../../runtime/corp-funded-score-protection";
import { corpPlannedHqAccessCount } from "./corp-central-defense-facts-adapter";
import { scoreProtectionRunnerFacts } from "./score-protection-runner-facts";

/** First-run risks and conditional pairs share one preparation and two
 * real run clicks. Expected HQ points are not a certificate of a win. */
export function prepareDiscardAgendaExposure(
  input: AiDecisionInput,
  discardedCount: number,
  hqPoints: number | undefined,
  archivePoints: number | undefined,
) {
  const view = input.playerView;
  const accesses = corpPlannedHqAccessCount(input);
  if (
    view.timingPoint !== "corp_discard.select_cards" ||
    view.activeSide !== "corp" ||
    hqPoints === undefined ||
    archivePoints === undefined ||
    !view.opponent.rig ||
    view.opponent.rig.some((card) => !card.known) ||
    view.runnerNextTurnBasicClicks === undefined ||
    !Number.isSafeInteger(view.runnerNextTurnBasicClicks) ||
    view.runnerNextTurnBasicClicks <= 0 ||
    view.runnerNextTurnCreditClicks === undefined ||
    !Number.isSafeInteger(view.runnerNextTurnCreditClicks) ||
    view.runnerNextTurnCreditClicks < 0 ||
    accesses === undefined
  )
    return undefined;

  const runner = scoreProtectionRunnerFacts(input);
  function access(
    id: "hq" | "archives",
    preparation = runner,
    afterArchives = false,
    remaining?: { corp: number; points: number; runner: number },
  ) {
    const server = view.servers.find((s) => s.id === id);
    if (!server) return undefined;
    const ice = server.ice.map((card) => {
      if (
        !afterArchives ||
        !card.rezzed ||
        card.maintenance ||
        !card.definitionId
      )
        return card;
      const effect = planningCardByDefinitionId(card.definitionId)?.engine
        .iceEncounter;
      if (effect?.kind !== "optional_strength_with_encounter_end_counter")
        return card;
      const strength = card.corpDiscardHqStrength;
      if (
        !strength ||
        strength.stateVersion !== view.stateVersion ||
        strength.serverId !== id ||
        strength.assumption !== "same_board_accept_strength" ||
        strength.quote.iceInstanceId !== card.instanceId ||
        strength.quote.iceDefinitionId !== card.definitionId
      )
        throw Error("corp_discard_hq_strength_quote_unbound");
      return {
        ...card,
        strength: strength.quote.effectiveStrength,
        effectiveRunQuote: strength.quote,
      };
    });
    const result = assessBestFundedCorpScoreProtection({
      ...preparation,
      ...(remaining
        ? {
            runnerCreditPoolHorizon: "depleted" as const,
            runnerRunOnlyCredits: 0,
            runnerCredits: remaining.runner,
            runnerPublicPreparedBreakers: [],
            runnerPreparationCreditClicks: 0,
            requireCompleteRezAssessment: true,
          }
        : {}),
      serverIce: ice,
      serverRoot: visibleInstalledRoot(server),
      targetServerId: id,
      observedAtStateVersion: view.stateVersion,
      availableCorpCredits: remaining?.corp ?? corpGeneralCredits(view.own),
      availableCorpClicks: 0,
      availableCorpAgendaPoints: remaining?.points ?? view.own.agendaPoints,
      scoreReserve: { creditBreakdown: [], hardClickReserve: 0 },
      maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    });
    if (result.knowledge !== "known" || result.rezSearchIncomplete)
      return undefined;
    const probability = result.protection.runnerAccessSuccessProbability;
    return {
      probability: probability.numerator / probability.denominator,
      protection: result.protection,
      remaining: {
        runner: result.protection.runnerCreditsRemainingOnBestAccessPath,
        corp: result.creditsAfterDefense,
        points: result.agendaPointsAfterDefense,
      },
    };
  }

  const archives = access("archives")?.probability;
  if (archives === undefined || archives === 0) return undefined;
  const hq = access("hq")?.probability;
  if (hq === undefined) return undefined;
  // A pair is a reachable path, not two independent threat estimates.
  const fort = view.servers.find((s) => s.id === "archives");
  const spareClicks = Math.min(
    view.runnerNextTurnBasicClicks - 2,
    view.runnerNextTurnCreditClicks - 1,
  );
  const canCombine =
    spareClicks >= 0 &&
    hq === 1 &&
    archives === 1 &&
    !!fort &&
    !fort.archivesInstalledRoot?.length &&
    !fort.statuses?.length &&
    [...view.own.heapOrArchives, ...view.own.gripOrHq].every((card) => {
      if (!card.known || !card.definitionId) return false;
      const definition = planningCardByDefinitionId(card.definitionId);
      return (
        definition !== undefined &&
        (card.type !== "agenda" ||
          quoteAgendaDefinitionSelfStealCreditCost(
            card.definitionId,
            "archives",
          ) === 0) &&
        !definition.engine.accessEffects?.some(
          (effect) =>
            effect.kind === "on_access" &&
            effect.sourceZones.includes("archives") &&
            !effect.ignoreIfAccessedFrom?.includes("archives"),
        )
      );
    });
  const prepared = canCombine && scoreProtectionRunnerFacts(input, spareClicks);
  function pair(first: "hq" | "archives") {
    if (!prepared || !fort) return false;
    // Open Archives leaves every preparation and payment for the second
    // target. A protected first target instead consumes its own invoice.
    if (first === "archives" && !fort.ice.length)
      return access("hq", prepared, true)?.probability === 1;
    if (
      input.profileId !== "corp-maestro-v0.1-hard" ||
      prepared.runnerPreparationCreditClicks === undefined ||
      prepared.runnerPublicPreparedBreakers?.length ||
      prepared.runnerSetAside.length ||
      prepared.runnerRig.some(
        (c) =>
          c.definitionId &&
          planningCardByDefinitionId(c.definitionId)?.engine
            .encounterCompletionIceCounters?.sourceStrain,
      ) ||
      (first === "hq" &&
        view.own.gripOrHq.some(
          (c) =>
            !c.definitionId ||
            (c.type === "agenda" &&
              quoteAgendaDefinitionSelfStealCreditCost(c.definitionId, "hq") !==
                0) ||
            planningCardByDefinitionId(
              c.definitionId,
            )?.engine.accessEffects?.some(
              (e) =>
                e.kind === "on_access" &&
                e.sourceZones.includes("hq") &&
                !e.ignoreIfAccessedFrom?.includes("hq"),
            ),
        ))
    )
      return false;
    // Price a sufficient path with regular cash only. No recurring or
    // conditional pool is refreshed between the two runs.
    const a = access(first, prepared, false, {
      runner: prepared.runnerCredits + prepared.runnerPreparationCreditClicks,
      corp: corpGeneralCredits(view.own),
      points: view.own.agendaPoints,
    });
    if (
      a?.probability !== 1 ||
      a.protection.runnerActionsLost ||
      a.protection.spentBreakerIds?.length ||
      a.protection.possibleOverloadStop
    )
      return false;
    const second = first === "hq" ? "archives" : "hq";
    const b = access(second, prepared, second === "hq", a.remaining);
    return b?.probability === 1 && !b.protection.possibleOverloadStop;
  }
  const afterArchives = pair("archives");
  const afterHq = pair("hq");
  const size = view.own.gripOrHq.length - discardedCount;
  return (moved: number) => {
    const accessedPoints = (hqPoints - moved) * Math.min(accesses, size);
    const exposed = archivePoints + moved;
    const combined = exposed + (size > 0 ? accessedPoints / size : 0);
    return {
      hq: size > 0 ? (hq * accessedPoints) / size : 0,
      archives: archives * exposed,
      ...(afterArchives ? { archivesThenHq: combined } : {}),
      ...(afterHq ? { hqThenArchives: combined } : {}),
    };
  };
}
