import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import {
  visibleRunnerNextTurnPreparationCreditGain,
  visibleRunnerPreparationIncomePerClick,
} from "@netgrid/engine";
import { corpScoredAgendaFreeRezProfile } from "../../runtime/corp-canonical-card-facts";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
import { assessCorpScoreProtection } from "../../runtime/corp-score-protection-assessment";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { fixedScoreRezTarget } from "./scored-agenda-free-rez-defense-target";
import type { CorpAgendaWindowRisk } from "./corp-agenda-window-risk";

// Conditional on the current rig, this agenda surviving and the ICE still
// being inactive. No target ID, activation funds or binding crosses the draw.
export function forecastScoreRez(
  input: AiDecisionInput,
  agenda: VisibleCard,
  risk: Extract<CorpAgendaWindowRisk, { knowledge: "known" }>,
  reserved: ReadonlyMap<string, number>,
) {
  if (!corpScoredAgendaFreeRezProfile(agenda.definitionId)) return;
  const v = input.playerView;
  const sites = v.servers.filter((s) => s.ice.some((c) => !c.rezzed));
  if (!sites.length) return { status: "no_target" as const };
  // Which site has the greatest need can change on an intervening run.
  // Never run the mandatory score choice on an incomplete future frame.
  if (sites.length !== 1) return { status: "multiple_sites" as const };
  const site = sites[0]!;
  const target = fixedScoreRezTarget(input, agenda.instanceId);
  if (!target || target.serverId !== site.id)
    return { status: "unquoted" as const };
  const cost = target.credits;
  const facts = { site: site.id, cost };
  if (reserved.has(target.iceInstanceId))
    return { ...facts, status: "already_reserved" as const };
  const before = risk.servers.find((s) => s.serverId === "rd");
  if (
    site.id !== "rd" ||
    !cost ||
    !before?.accessProbability.numerator ||
    !before.maximumPoints
  )
    return { ...facts, status: "no_rd_gain" as const };

  const ice = site.ice.find((c) => c.instanceId === target.iceInstanceId);
  const post = ice?.effectivePostRezRunQuote;
  const rig = v.opponent.rig;
  const clicks = v.runnerNextTurnBasicClicks;
  if (
    !ice ||
    ice.temporaryTurnRezLocked ||
    ice.counters?.bug ||
    !post?.complete ||
    post.context !== "installed_post_rez" ||
    post.unrezzedOuterContinuation ||
    post.cardId !== ice.instanceId ||
    post.iceDefinitionId !== ice.definitionId ||
    post.targetServerId !== site.id ||
    post.projectedServerId !== site.id ||
    post.expiresAtStateVersion !== v.stateVersion ||
    post.effectiveRunQuote.iceInstanceId !== ice.instanceId ||
    post.effectiveRunQuote.iceDefinitionId !== ice.definitionId ||
    !rig ||
    !clicks ||
    v.runnerNextTurnCreditClicks !== clicks - 1
  )
    return { ...facts, status: "unquoted" as const };

  // Allow the Runner to save throughout the intervening turn. Require
  // a direct stop by this ICE alone, independent of other paid layers.
  const path = assessCorpScoreProtection({
    serverIce: [
      { ...ice, rezzed: true, effectiveRunQuote: post.effectiveRunQuote },
    ],
    serverRoot: visibleInstalledRoot(site),
    runnerRig: rig,
    runnerCredits:
      v.opponent.credits +
      risk.runnerClicks * visibleRunnerPreparationIncomePerClick(rig),
    runnerPreparationCreditClicks: visibleRunnerNextTurnPreparationCreditGain(
      rig,
      clicks - 1,
    ),
    runnerPublicPreparedBreakers: visibleRunnerHeapBreakerPreparations(
      input,
      clicks - 1,
      {
        atRunnerTurnStart: true,
      },
    ),
    runnerRunOnlyCredits: v.runnerNextRunBadPublicityCredits ?? 0,
    runnerCreditPoolHorizon: "next_runner_turn",
    runnerActionsAfterRunStart: clicks - 1,
    runnerDeckCount: v.opponent.deckCount,
    runnerSetAside: v.specialZones?.setAside ?? [],
    ...(v.opponent.memoryUsed !== undefined
      ? { runnerMemoryUsed: v.opponent.memoryUsed }
      : {}),
    ...(v.opponent.memoryLimit !== undefined
      ? { runnerMemoryLimit: v.opponent.memoryLimit }
      : {}),
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
  if (path.knowledge !== "known")
    return { ...facts, status: "unquoted" as const };
  return {
    ...facts,
    status:
      path.runnerAccessSuccessProbability.numerator === 0
        ? ("conditional_rd_stop" as const)
        : ("breakable" as const),
  };
}
