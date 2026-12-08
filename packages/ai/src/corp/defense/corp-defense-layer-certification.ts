import { visibleIcePathTraceContext } from "../../run-analysis/trace-rules-profile-planning";
import {
  visibleRunnerNextTurnPreparationCreditGain,
  visibleRunnerPreparationIncomePerClick,
} from "@netgrid/engine";
import { type AiDecisionInput, type VisibleCard } from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { corpRemoteHasEngineQuotedFundableScoreFriction } from "../score/corp-score-defense-continuity";
import { type CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import {
  assessEngineCertifiedPostRezIcePath,
  runnerRunPathCreditBudgetWithVisiblePools,
} from "../../visible-run-analysis";
import { runnerRunPathCreditBudgetAfterEncounter } from "../../run-analysis/visible-run-credit-budget";
import { corpEffectiveDefenseActivationCredits } from "../../runtime/corp-exact-ice-rez-route";
import { assessCorpScoreRushRisk } from "../../runtime/corp-score-rush-risk";
import { isFiniteNonNegativeInteger } from "../../runtime/exact-action-cost-facts";
import {
  visiblePreparedRunnerBreakerCandidates,
  visibleRunnerInRunStackInstallPotential,
} from "../../runtime/corp-score-protection-assessment";
import { visibleRunnerHeapBreakerPreparations } from "../../runtime/corp-public-heap-breaker-preparation";
type CorpCertifiedDefenseLayer = Readonly<{
  iceInstanceId: string;
  credits: number;
  agendaPoints: number;
}>;

export function corpMatureRemoteAffordableDefenseLayerCertification(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  serverId: string,
): CorpScoreProjectSignal["scoreHorizonCertification"] | undefined {
  const server = input.playerView.servers.find(
    (candidateServer) => candidateServer.id === serverId,
  );
  const installCredits = candidate.costProfile.creditCost;
  if (
    !server ||
    !isFiniteNonNegativeInteger(installCredits) ||
    installCredits > input.playerView.own.credits
  ) {
    return undefined;
  }
  const layers = server.ice.flatMap((ice) => {
    const layer = corpCertifiedDefenseLayer(input, serverId, ice);
    return layer ? [layer] : [];
  });
  const availableCredits = input.playerView.own.credits - installCredits;
  const availableAgendaPoints = input.playerView.own.agendaPoints;
  for (let left = 0; left < layers.length; left += 1) {
    for (let right = left + 1; right < layers.length; right += 1) {
      if (
        layers[left]!.credits + layers[right]!.credits <= availableCredits &&
        layers[left]!.agendaPoints + layers[right]!.agendaPoints <=
          availableAgendaPoints &&
        corpCertifiedDefenseLayerPairProvidesMatureRunnerPath(
          input,
          server,
          [layers[left]!.iceInstanceId, layers[right]!.iceInstanceId],
          availableCredits - layers[left]!.credits - layers[right]!.credits,
        )
      ) {
        return {
          kind: "affordable_engine_quoted_defense_layers",
          observedAtStateVersion: input.playerView.stateVersion,
          serverId,
          layerInstanceIds: [
            layers[left]!.iceInstanceId,
            layers[right]!.iceInstanceId,
          ],
          requiredCredits: layers[left]!.credits + layers[right]!.credits,
          requiredAgendaPoints:
            layers[left]!.agendaPoints + layers[right]!.agendaPoints,
        };
      }
    }
  }
  return undefined;
}

function corpCertifiedDefenseLayerPairProvidesMatureRunnerPath(
  input: AiDecisionInput,
  server: AiDecisionInput["playerView"]["servers"][number],
  financedLayerInstanceIds: readonly [string, string],
  visibleCorpCredits: number,
): boolean {
  const runnerRig = input.playerView.opponent.rig ?? [];
  if (
    visibleRunnerInRunStackInstallPotential(
      runnerRig,
      input.playerView.opponent.deckCount,
    )
  ) {
    return false;
  }
  if (
    input.playerView.activeSide === "corp" &&
    input.playerView.runnerNextTurnCreditClicks === undefined
  )
    return false;
  const runnerCredits =
    input.playerView.opponent.credits +
    (input.playerView.activeSide === "corp"
      ? visibleRunnerNextTurnPreparationCreditGain(
          runnerRig,
          input.playerView.runnerNextTurnCreditClicks!,
        )
      : 0);
  const prepared = visiblePreparedRunnerBreakerCandidates({
    serverIce: [],
    runnerRig,
    runnerCredits,
    runnerSetAside: input.playerView.specialZones?.setAside ?? [],
    ...(input.playerView.opponent.memoryUsed !== undefined
      ? { runnerMemoryUsed: input.playerView.opponent.memoryUsed }
      : {}),
    ...(input.playerView.opponent.memoryLimit !== undefined
      ? { runnerMemoryLimit: input.playerView.opponent.memoryLimit }
      : {}),
    maximumRunnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
  });
  if (prepared.status === "unknown") return false;
  return [
    { rig: runnerRig, credits: runnerCredits },
    ...prepared.candidates.map((candidate) => ({
      rig: [...runnerRig, candidate.card],
      credits: runnerCredits - candidate.installCreditCost,
    })),
    ...visibleRunnerHeapBreakerPreparations(input).map((candidate) => ({
      rig: [...runnerRig, candidate.card],
      credits: candidate.remainingGeneralCredits,
    })),
  ].every((runner) => {
    const assessment = assessEngineCertifiedPostRezIcePath(
      [...server.ice],
      server.id,
      input.playerView.stateVersion,
      new Set(financedLayerInstanceIds),
      runner.rig,
      runnerRunPathCreditBudgetAfterEncounter({
        ...runnerRunPathCreditBudgetWithVisiblePools(
          runner.credits,
          runner.rig,
          {
            creditPoolHorizon:
              input.playerView.activeSide === "corp"
                ? "next_runner_turn"
                : "current",
          },
        ),
        runOnlyCredits: input.playerView.runnerNextRunBadPublicityCredits ?? 0,
      }),
      [...server.root],
      visibleCorpCredits,
      {
        ...visibleIcePathTraceContext(input),
        targetServerId: server.id,
        visibleCorpCredits,
        visibleRemoteServerCount: input.playerView.servers.filter(
          (candidate) =>
            candidate.id !== "hq" &&
            candidate.id !== "rd" &&
            candidate.id !== "archives",
        ).length,
      },
    );
    // A conservative Runner damage break requirement is not an access barrier.
    return (
      !assessment.canReachAccess &&
      assessment.knownPathBlockedOnlyByDamage !== true
    );
  });
}

function corpCertifiedDefenseLayer(
  input: AiDecisionInput,
  serverId: string,
  ice: VisibleCard,
): CorpCertifiedDefenseLayer | undefined {
  if (ice.known === false || ice.type !== "ice") return undefined;
  const quote =
    ice.rezzed === true
      ? ice.effectiveRunQuote
      : ice.effectivePostRezRunQuote?.complete === true &&
          ice.effectivePostRezRunQuote.cardId === ice.instanceId &&
          ice.effectivePostRezRunQuote.targetServerId === serverId &&
          ice.effectivePostRezRunQuote.projectedServerId === serverId &&
          ice.effectivePostRezRunQuote.expiresAtStateVersion ===
            input.playerView.stateVersion
        ? ice.effectivePostRezRunQuote.effectiveRunQuote
        : undefined;
  if (
    !quote ||
    quote.iceInstanceId !== ice.instanceId ||
    quote.iceDefinitionId !== ice.definitionId
  ) {
    return undefined;
  }
  const activationCredits = corpEffectiveDefenseActivationCredits(quote);
  if (activationCredits === undefined) return undefined;
  if (ice.rezzed === true) {
    return {
      iceInstanceId: ice.instanceId,
      credits: activationCredits,
      agendaPoints: 0,
    };
  }
  const rezQuote = installedDefenseRezQuote(input, serverId, ice);
  if (!rezQuote) return undefined;
  return {
    iceInstanceId: ice.instanceId,
    credits: rezQuote.finalCredits + activationCredits,
    agendaPoints: rezQuote.mandatoryAdditionalCosts.agendaPoints,
  };
}

function installedDefenseRezQuote(
  input: AiDecisionInput,
  serverId: string,
  ice: VisibleCard,
) {
  const quote = ice.effectiveRezCostQuote;
  if (
    quote?.context !== "installed" ||
    quote.cardId !== ice.instanceId ||
    quote.targetServerId !== serverId ||
    quote.projectedServerId !== serverId ||
    quote.expiresAtStateVersion !== input.playerView.stateVersion ||
    quote.complete !== true ||
    !isFiniteNonNegativeInteger(quote.finalCredits) ||
    !isFiniteNonNegativeInteger(quote.mandatoryAdditionalCosts.agendaPoints)
  )
    return undefined;
  return quote;
}

type CorpArchivesRunWindow = "next_runner_turn" | "current_runner_turn";

/** Assesses the direct run using the current Engine quotes and remaining Corp credits. */
export function assessCorpArchivesPaidAccess(
  input: AiDecisionInput,
  server: AiDecisionInput["playerView"]["servers"][number],
  window: CorpArchivesRunWindow,
  corpCredits = input.playerView.own.credits,
): "reachable" | "blocked" | "unknown" {
  const view = input.playerView;
  const runnerRig = view.opponent.rig;
  const currentTurn = window === "current_runner_turn";
  if (input.side !== "corp" || server.id !== "archives") return "unknown";
  if (server.statuses?.some((status) => status.kind === "run_prohibited"))
    return "blocked";
  if (
    currentTurn &&
    (view.activeSide !== "runner" || view.opponent.clicks < 1 || view.run)
  )
    return "unknown";
  if (server.ice.length === 0) return "reachable";

  let prepClicks = 0;
  if (!currentTurn) {
    const basicClicks = view.runnerNextTurnBasicClicks;
    if (
      view.phase !== "corp_discard_phase" ||
      !isFiniteNonNegativeInteger(basicClicks) ||
      basicClicks === 0
    )
      return "unknown";
    prepClicks = basicClicks - 1;
  }
  const expiringCredits = currentTurn
    ? 0
    : (view.own.installRezOnlyCredits ?? 0);
  const archivesCredits = corpCredits - expiringCredits;
  if (
    !Number.isSafeInteger(corpCredits) ||
    corpCredits > view.own.credits ||
    !Number.isSafeInteger(expiringCredits) ||
    expiringCredits < 0 ||
    archivesCredits < 0
  )
    return "unknown";
  if (
    !runnerRig ||
    server.statuses?.some(
      (status) =>
        status.kind === "run_payment_restriction" ||
        status.kind === "during_run_ice_rez_support",
    )
  )
    return "unknown";
  const multipleWithUnrezzedIce =
    server.ice.length > 1 && server.ice.some((ice) => !ice.rezzed);
  if (multipleWithUnrezzedIce) {
    const proof = server.corpArchivesFixedRezComposition;
    if (
      proof?.stateVersion !== view.stateVersion ||
      proof.iceOrder.length !== server.ice.length ||
      server.ice.some((ice, index) => proof.iceOrder[index] !== ice.instanceId)
    )
      return "unknown";
  }

  const runOnlyCredits = view.runnerNextRunBadPublicityCredits ?? 0;
  const runnerCredits =
    view.opponent.credits +
    (currentTurn
      ? 0
      : visibleRunnerNextTurnPreparationCreditGain(
          runnerRig,
          prepClicks,
          visibleRunnerPreparationIncomePerClick(runnerRig),
        ));
  const runnerBudget = runnerRunPathCreditBudgetWithVisiblePools(
    runnerCredits + runOnlyCredits,
    runnerRig,
    {
      liquidCredits: runnerCredits,
      creditPoolHorizon: currentTurn ? "current" : "next_runner_turn",
    },
  );
  const traceContext = {
    ...visibleIcePathTraceContext(input),
    targetServerId: server.id,
    visibleRemoteServerCount: view.servers.filter(
      (candidate) => !["hq", "rd", "archives"].includes(candidate.id),
    ).length,
  };
  const assessPath = (
    path: VisibleCard[],
    visibleCorpCredits: number,
  ): "reachable" | "blocked" | "unknown" => {
    if (path.length === 0) return "reachable";
    const assessment = assessEngineCertifiedPostRezIcePath(
      path,
      server.id,
      view.stateVersion,
      new Set(path.map((ice) => ice.instanceId)),
      runnerRig,
      runnerBudget,
      [],
      visibleCorpCredits,
      { ...traceContext, visibleCorpCredits },
    );
    if (
      assessment.assessedKnownIceCount !== path.length ||
      assessment.conditionalAccessReasons?.length ||
      assessment.conditionalRiskReasons?.length ||
      assessment.preRunPreparation
    )
      return "unknown";
    if (assessment.canReachAccess) return "reachable";
    return currentTurn &&
      view.opponent.clicks === 1 &&
      assessment.knownPathBlockedByEtr &&
      !assessment.knownPathBlockedOnlyByDamage &&
      !visibleRunnerInRunStackInstallPotential(
        runnerRig,
        view.opponent.deckCount,
      )
      ? "blocked"
      : "unknown";
  };

  if (!currentTurn && multipleWithUnrezzedIce) {
    return allFixedRezBranchesReachable(
      input,
      server,
      (path) => assessPath(path, archivesCredits) === "reachable",
    )
      ? "reachable"
      : "unknown";
  }

  const path: VisibleCard[] = [];
  let visibleCorpCredits = archivesCredits;
  let availableAgendaPoints = view.own.agendaPoints;
  for (const ice of server.ice) {
    if (ice.rezzed !== true) {
      const rez = installedDefenseRezQuote(input, server.id, ice);
      if (rez?.costKind !== "fixed") return "unknown";
      // A layer beyond the whole remaining budget cannot enter this paid path.
      // Joint funding shortfalls still leave several possible rez orders.
      if (
        currentTurn &&
        (rez.finalCredits > corpCredits ||
          rez.mandatoryAdditionalCosts.agendaPoints > view.own.agendaPoints)
      )
        continue;
    }
    const layer = corpCertifiedDefenseLayer(input, server.id, ice);
    if (
      !layer ||
      layer.credits > visibleCorpCredits ||
      layer.agendaPoints > availableAgendaPoints
    )
      return "unknown";
    path.push(ice);
    visibleCorpCredits -= layer.credits;
    availableAgendaPoints -= layer.agendaPoints;
  }
  return assessPath(path, visibleCorpCredits);
}

function allFixedRezBranchesReachable(
  input: AiDecisionInput,
  server: AiDecisionInput["playerView"]["servers"][number],
  canReach: (path: VisibleCard[]) => boolean,
): boolean {
  const ceiling = server.corpArchivesFixedRezComposition?.rezCreditCeiling;
  if (ceiling !== undefined && !isFiniteNonNegativeInteger(ceiling))
    return false;
  const rezCosts = new Map<string, number>();
  for (const layer of server.ice) {
    if (layer.rezzed === true) continue;
    const cost = installedDefenseRezQuote(input, server.id, layer);
    if (
      cost?.costKind !== "fixed" ||
      cost.mandatoryAdditionalCosts.agendaPoints !== 0
    )
      return false;
    rezCosts.set(layer.instanceId, cost.finalCredits);
  }
  // Bound the exact branch check at 64 direct paths.
  if (rezCosts.size > 6) return false;

  const path: VisibleCard[] = [];
  function visit(index: number, remaining?: number): boolean {
    const layer = server.ice[index];
    if (!layer) return canReach(path);
    const cost = rezCosts.get(layer.instanceId);
    if (cost !== undefined) {
      if (!visit(index + 1, remaining)) return false;
      if (remaining !== undefined) {
        if (cost > remaining) return true;
        remaining -= cost;
      }
    }
    path.push(layer);
    const reachable = visit(index + 1, remaining);
    path.pop();
    return reachable;
  }
  // An unquoted ceiling leaves all independent fixed branches possible.
  return visit(0, ceiling);
}

export function corpRemoteHasBoundedStagedIce(
  input: AiDecisionInput,
  serverId: string,
  exposedAgendaPoints: number,
  remainingAdvancementClicks: number | undefined,
): boolean {
  const server = input.playerView.servers.find(
    (candidate) =>
      candidate.id === serverId &&
      !["hq", "rd", "archives"].includes(candidate.id),
  );
  if (!server || remainingAdvancementClicks === undefined) return false;
  const hasNearTermFundableStagedIce =
    corpRemoteHasEngineQuotedFundableScoreFriction(input, serverId, 3);
  if (!hasNearTermFundableStagedIce) return false;
  return (
    assessCorpScoreRushRisk({
      input,
      server,
      agendaPoints: exposedAgendaPoints,
      remainingAdvancementClicks,
    }).admission === "accepted"
  );
}
