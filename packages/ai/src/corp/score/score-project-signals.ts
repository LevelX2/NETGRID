import { currentScoreWouldLoseOnBadPublicity } from "../../actions/corp-score-bad-publicity-outcome";
import { currentCorpPlaybook, termBudget } from "../../corp-deck-playbook";
import { isRemoteServerId } from "@netgrid/shared";
import {
  compareCorpAgendaInstallWindow,
  developmentAfterInstall,
  lastAdvanceOpensScoreWindow,
  lastAdvanceFitsSecondTurn,
  type CorpAgendaWindowObserver,
  ignoredRemoteDecoys,
  protectedExtendedInstallWindow,
} from "./score-agenda-window-comparison";
import type { CorpResidentScoreDefenseBinding } from "./corp-score-defense-continuity";
import { runnerHasNoVisibleBreakerPreparation } from "./score-start-draw-need";
import { corpScoreRouteIdentityKey } from "./corp-score-defense-continuity";
import {
  corpScoringProtectionAssessment,
  corpScoringFactViews,
} from "../defense/agenda-install-risk-projection";
import { candidateTargetIds } from "../../actions/action-candidate-facts";
import {
  CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION,
  type AiDecisionInput,
  type CardDefinitionId,
  type LegalAction,
  type VisibleCard,
  type VisibleCorpScoreContinuationQuote,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { readCorpCounterBankPreparationQuote } from "../../plans/corp-counter-bank-preparation-quote";
import { corpScorePreservesMandatoryDrawHorizon } from "./score-mandatory-draw-horizon";
import { secondTurnScoreReserve } from "./score-funding-windows";
import { type CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import {
  corpSameTurnScoreConversionPaths,
  type CorpScoreConversionPath,
  type CorpScoreConversionStep,
} from "../../plans/tactical-plan-corp-score-conversion";
import {
  corpCandidateProvidesScoreConversion,
  corpScoreConversionProfile,
} from "../../runtime/corp-canonical-card-facts";
import {
  corpCentralDefenseHqAgendaExposureIsDeadline,
  type CorpCentralDefenseAllocation,
} from "../defense/corp-central-defense-allocation";
import {
  corpMatureRemoteAffordableDefenseLayerCertification,
  corpRemoteHasBoundedStagedIce,
} from "../defense/corp-defense-layer-certification";
import { readCorpAgendaInstallScoreHorizon } from "../../actions/corp-agenda-install-score-horizon";
import { type CorpFundedRemoteAccessRiskNeed } from "../../runtime/corp-funded-score-protection";
import { compareExactProbabilities } from "../../runtime/corp-score-protection-assessment";
import {
  corpScorelineActionCanCloseThisTurn,
  corpScorelineFeasibilityForDecisionInput,
  type CorpScorelineFeasibility,
} from "../../runtime/corp-scoreline-feasibility";
import {
  corpCampaignSlotJustCleared,
  type CorpScoreAccelerationSetupBinding,
} from "../../runtime/corp-scoreline/score-hand-support";
import {
  hasExactNonNegativeCostProfile,
  isFiniteNonNegativeInteger,
} from "../../runtime/exact-action-cost-facts";
import { projectKnownCorpCardAccessEffect } from "../../runtime/known-corp-card-access-effect-projection";
import { visibleOwnCardByInstanceId } from "../../runtime/runner-action-source-facts";
import {
  agendaReplacement,
  remoteCapacity,
} from "../scoring-remote/scoring-remote-sites";
import { readCorpAgendaInstallFacts } from "../defense/agenda-install-risk-projection";
import { technicalIdCompare } from "../../runtime/runtime-identifiers";
import {
  candidateIsVisibleCorpAgendaInstall,
  isCorpInstallServerId,
  requireVisibleCandidateSource,
  serverForInstalledCard,
  visibleCardIsAgenda,
  visibleInstalledCard,
  visibleKnownCardType,
} from "../../runtime/visible-action-facts";
import {
  requireVisibleAgendaAdvancementRequirement,
  requireVisibleAgendaPoints,
  requireVisibleCardDefinition,
  visibleHqAgendas,
} from "../../runtime/visible-agenda-facts";
import { corpCandidateIsAmbushInstall } from "../ambush/ambush-install-facts";
import {
  corpExactCurrentBasicLiquidCreditAction,
  corpExactCurrentBasicLiquidCreditCandidate,
} from "../economy/economy-domain-signals";
import { corpScorePriorityClass } from "./corp-score-priority";
import {
  corpFloodInstallCreatesCombinedTerminalExposure,
  corpForcedAgendaDiscardHasSaferTerminalAlternative,
  corpForcedAgendaReplacementHasExactDefense,
} from "./score-flood-exposure";
import { corpInstalledScoreResourceCost } from "./score-reserve-restoration";
import {
  congestedScoreAttempt,
  capacityAdvanceWindow,
  corpHqAgendaCapacityPressure,
  corpHqCapacityScoreAttempt,
} from "./score-hq-capacity-conversion";
import {
  corpFundedScoreProtectionNeed,
  corpConditionalScoreCreditReserve,
  corpScoreProjectHasCurrentProtectionRequote,
  corpScoreProtectionNeedIsSatisfied,
  quotedInstallAdvances,
  remainingAgendaAdvancementCreditsAfterAction,
} from "./score-protection-needs";
export function corpScoredAgendaRevealWithoutPurposeDispositionEvidence(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): string | undefined {
  if (candidate.semanticActionType !== "card_ability.trigger") {
    return undefined;
  }
  const action = input.legalActions.find(
    (legalAction) => legalAction.actionId === candidate.actionId,
  );
  if (
    action?.payload?.agendaAbility !== "v1919_scored_agenda_reveal_rd_top" ||
    !candidate.sourceCardInstanceId ||
    !input.playerView.own.scoreArea.some(
      (card) => card.instanceId === candidate.sourceCardInstanceId,
    )
  ) {
    return undefined;
  }
  return "corp_scored_agenda_reveal_rd_top_has_no_bound_downstream_plan";
}

export function corpCandidateIsScoreAccelerationSupport(
  candidate: ActionSemanticCandidate,
): boolean {
  if (
    ![
      "corp_window.rez",
      "card_ability.trigger",
      "play.corp_operation",
      "score_conversion.move_advancement",
      "score_conversion.place_advancement",
      "score_conversion.gain_action_capacity",
    ].includes(candidate.semanticActionType)
  ) {
    return false;
  }
  return corpCandidateProvidesScoreConversion(candidate);
}

export function corpRemoteCreationLockRemovalAction(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): LegalAction | undefined {
  if (
    candidate.semanticActionType !== "card_ability.trigger" ||
    candidate.costProfile.costKnownStatus !== "known"
  ) {
    return undefined;
  }
  const action = input.legalActions.find(
    (legalAction) => legalAction.actionId === candidate.actionId,
  );
  return action?.targetRequirements.some(
    (requirement) =>
      requirement.id === "newDataFortCreationLockSource" &&
      requirement.kind === "card" &&
      requirement.side === "runner" &&
      requirement.visibility === "public",
  )
    ? action
    : undefined;
}

// Match the progress affordable with basic credits. On the scoring turn,
// reserve the full cost of scoring and only compete for spare clicks when
// the basic line still leaves an installment short.
function scoreIncomeWindow(
  input: AiDecisionInput,
  quote: Extract<VisibleCorpScoreContinuationQuote, { complete: true }>,
  sameTurnCloseout: boolean,
  scoreClicks: number,
  scoreCredits: number,
) {
  const { clicks, credits, corpCreditGainDebt, installRezOnlyCredits } =
    input.playerView.own;
  const advanceClicks = quote.advancementClickCostPerCounter;
  const advanceCredits = quote.advancementCreditCostPerCounter;
  const targetCredits = sameTurnCloseout
    ? scoreCredits
    : quote.creditsRequiredBeforeNextCorpTurn;
  if (
    corpCreditGainDebt ||
    installRezOnlyCredits ||
    credits >= targetCredits ||
    !isFiniteNonNegativeInteger(advanceClicks) ||
    advanceClicks <= 0 ||
    !isFiniteNonNegativeInteger(advanceCredits) ||
    advanceCredits <= 0
  )
    return;

  // Each advancement also displaces one basic income action per click.
  const advances = Math.min(
    quote.remainingAdvancementCounters,
    Math.floor(clicks / advanceClicks),
    Math.floor((credits + clicks) / (advanceCredits + advanceClicks)),
  );
  if (advances === 0) return;
  const incomeClicks =
    clicks - (sameTurnCloseout ? scoreClicks : advances * advanceClicks);
  if (incomeClicks < 2) return;
  if (
    sameTurnCloseout &&
    (quote.terminalScore ||
      termBudget(input, credits + incomeClicks - scoreCredits).covered)
  )
    return;

  return {
    stateVersion: input.playerView.stateVersion,
    clicks: incomeClicks,
    targetCredits,
    sameTurnCloseout,
  };
}

export function corpNextTurnScoreContinuationProjects(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  residentScoreDefenseBinding?: CorpResidentScoreDefenseBinding,
  residentProjectIdentities?: ReadonlyMap<string, string>,
): CorpScoreProjectSignal[] {
  const scoreline = corpScorelineFeasibilityForDecisionInput(input);
  return input.playerView.servers.flatMap((server) =>
    server.root.flatMap((agenda) => {
      const quote = agenda.scoreContinuationQuote;
      if (
        !agenda.known ||
        !visibleCardIsAgenda(input, agenda) ||
        quote?.context !== "installed_agenda" ||
        quote.complete !== true ||
        quote.agendaCardId !== agenda.instanceId ||
        quote.serverId !== server.id ||
        quote.expiresAtStateVersion !== input.playerView.stateVersion ||
        !Number.isSafeInteger(quote.remainingAdvancementCounters) ||
        quote.remainingAdvancementCounters < 0 ||
        !Number.isSafeInteger(quote.creditsRequiredBeforeNextCorpTurn) ||
        quote.creditsRequiredBeforeNextCorpTurn < 0 ||
        !Number.isSafeInteger(quote.nextCorpTurnGuaranteedFlexibleClicks) ||
        quote.nextCorpTurnGuaranteedFlexibleClicks <
          quote.remainingAdvancementCounters ||
        !Number.isSafeInteger(quote.certifiedCreditGainFromFreeClicks) ||
        quote.certifiedCreditGainFromFreeClicks < 0
      ) {
        return [];
      }
      const agendaPoints = requireVisibleAgendaPoints(input, agenda);
      const currentScoreCandidate = candidates.find(
        (candidate) =>
          candidate.semanticActionType === "score.agenda" &&
          input.legalActions.some(
            (action) =>
              action.actionId === candidate.actionId &&
              action.payload?.cardId === agenda.instanceId,
          ),
      );
      if (
        currentScoreCandidate &&
        !corpScorePreservesMandatoryDrawHorizon(
          input,
          currentScoreCandidate,
          agenda,
        )
      ) {
        return [];
      }
      const currentScoreCredits =
        quote.remainingAdvancementCounters *
          quote.advancementCreditCostPerCounter +
        quote.scoreActionCreditCost;
      const currentScoreClicks =
        quote.remainingAdvancementCounters *
          quote.advancementClickCostPerCounter +
        quote.scoreActionClickCost;
      const currentFundingGap = Math.max(
        0,
        currentScoreCredits - input.playerView.own.credits,
      );
      const exactBasicCreditAvailable = candidates.some((candidate) =>
        corpExactCurrentBasicLiquidCreditCandidate(input, candidate),
      );
      const sameTurnCloseout =
        quote.scoreTimingBlockedThisTurn !== true &&
        input.side === "corp" &&
        input.playerView.activeSide === "corp" &&
        input.playerView.timingPoint === "corp_action.main" &&
        [
          quote.advancementCreditCostPerCounter,
          quote.advancementClickCostPerCounter,
          quote.scoreActionCreditCost,
          quote.scoreActionClickCost,
          currentScoreCredits,
          currentScoreClicks,
        ].every(isFiniteNonNegativeInteger) &&
        (currentFundingGap === 0 || exactBasicCreditAvailable) &&
        currentScoreClicks + currentFundingGap <= input.playerView.own.clicks;
      const continuationFundingGap = Math.max(
        0,
        quote.creditsRequiredBeforeNextCorpTurn - input.playerView.own.credits,
      );
      const incomeWindow = exactBasicCreditAvailable
        ? scoreIncomeWindow(
            input,
            quote,
            sameTurnCloseout,
            currentScoreClicks,
            currentScoreCredits,
          )
        : undefined;
      const requiredCreditsForSecondCorpTurn = secondTurnScoreReserve(
        input.playerView,
        quote,
      );
      const lastDrawScoreSurvival =
        scoreline?.deadline === "last_draw_window" &&
        quote.terminalScore &&
        (continuationFundingGap === 0 ||
          (exactBasicCreditAvailable &&
            continuationFundingGap <= input.playerView.own.clicks));
      return [
        {
          projectId: corpScoreProjectId(
            agenda.instanceId,
            server.id,
            residentScoreDefenseBinding,
            residentProjectIdentities,
          ),
          agendaDefinitionId: requireVisibleCardDefinition(
            input,
            agenda,
            "agenda",
          ).id,
          agendaPoints,
          agendaInstanceId: agenda.instanceId,
          serverId: server.id,
          phase:
            quote.remainingAdvancementCounters === 0
              ? ("score_agenda" as const)
              : ("advance_agenda" as const),
          sameTurnCloseout,
          ...(sameTurnCloseout && currentFundingGap > 0
            ? { fundingGap: currentFundingGap }
            : {}),
          ...(quote.terminalScore ? { deadlinePressure: true } : {}),
          terminalScore: quote.terminalScore,
          ...(lastDrawScoreSurvival ? { lastDrawScoreSurvival: true } : {}),
          conversion: corpScoreConversionFacts({
            input,
            agenda,
            serverId: server.id,
            remainingAdvancementClicks: quote.remainingAdvancementCounters,
            remainingScoreCredits: sameTurnCloseout
              ? currentScoreCredits
              : quote.creditsRequiredBeforeNextCorpTurn,
            residentParent: true,
            realizedStrategySupportCount: 0,
          }),
          feasible: true,
          continuationReserve: {
            agendaCardId: quote.agendaCardId,
            serverId: quote.serverId,
            requiredCreditsBeforeNextCorpTurn:
              quote.creditsRequiredBeforeNextCorpTurn,
            ...(requiredCreditsForSecondCorpTurn !== undefined
              ? { requiredCreditsForSecondCorpTurn }
              : {}),
            remainingAdvancementCounters: quote.remainingAdvancementCounters,
            nextCorpTurnGuaranteedFlexibleClicks:
              quote.nextCorpTurnGuaranteedFlexibleClicks,
            certifiedCreditGainFromFreeClicks:
              quote.certifiedCreditGainFromFreeClicks,
            ...(incomeWindow ? { incomeWindow } : {}),
          },
          evidenceCode: `engine_certified_next_turn_score_continuation:${agenda.instanceId}:${server.id}`,
        },
      ];
    }),
  );
}

export function corpRemoteCreationUnlockScoreProjects(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
): CorpScoreProjectSignal[] {
  const action = corpRemoteCreationLockRemovalAction(input, candidate);
  if (
    !action ||
    input.playerView.servers.some((server) => isRemoteServerId(server.id))
  ) {
    return [];
  }
  return input.playerView.own.gripOrHq.flatMap((card) => {
    if (visibleKnownCardType(input, card) !== "agenda") return [];
    const agendaPoints = requireVisibleAgendaPoints(input, card);
    const projectId = corpScoreProjectId(card.instanceId, "new_remote");
    return [
      {
        projectId,
        agendaDefinitionId: requireVisibleCardDefinition(input, card, "agenda")
          .id,
        agendaPoints,
        agendaInstanceId: card.instanceId,
        serverId: "new_remote",
        actionIds: [candidate.actionId],
        phase: "unlock_remote_creation",
        sameTurnCloseout: false,
        terminalScore:
          input.playerView.own.agendaPoints + agendaPoints >=
          input.playerView.agendaPointsToWin,
        feasible: true,
        evidenceCode: `corp_score_remote_creation_lock_removal:${card.instanceId}:new_remote`,
      },
    ];
  });
}

export function scoreProjectForCandidate(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  scorelineFeasibility: CorpScorelineFeasibility | undefined,
  centralDefenseAllocation: CorpCentralDefenseAllocation | undefined,
  preferredDeckoutAgendaRecycleRouteAvailable: boolean,
  preparedScoreContinuationAvailable: boolean,
  residentScoreDefenseBinding?: CorpResidentScoreDefenseBinding,
  recentlyCompromisedRemoteIds: ReadonlySet<string> = new Set(),
  residentProjectIdentities?: ReadonlyMap<string, string>,
  observation?: CorpAgendaWindowObserver & { origins: readonly number[] },
  contestedAction?: string,
  development?: {
    selected: { actionId: string; developmentClicks: number } | undefined;
  },
): CorpScoreProjectSignal[] {
  const obligationRemovalAction = input.legalActions.find(
    (action) =>
      action.actionId === candidate.actionId &&
      action.side === "corp" &&
      action.type === "trigger_ability" &&
      action.source === "game_rule" &&
      action.expiresAtStateVersion === input.playerView.stateVersion &&
      action.payload?.obligationDebtAbility === "remove_obligation" &&
      action.payload?.abilityId === "remove_obligation",
  );
  if (obligationRemovalAction) {
    const agendaPoints =
      obligationRemovalAction.payload?.obligationDebtScoreAgendaPoints;
    const obligationCount =
      obligationRemovalAction.payload?.obligationDebtCountBefore;
    const creditCost =
      obligationRemovalAction.payload?.obligationDebtCreditCost;
    const legalActionCostsAreExact = obligationRemovalAction.costs.every(
      (cost) =>
        (cost.credits === undefined ||
          isFiniteNonNegativeInteger(cost.credits)) &&
        (cost.clicks === undefined || isFiniteNonNegativeInteger(cost.clicks)),
    );
    const quotedCreditCost = obligationRemovalAction.costs.reduce(
      (sum, cost) => sum + (cost.credits ?? 0),
      0,
    );
    const quotedClickCost = obligationRemovalAction.costs.reduce(
      (sum, cost) => sum + (cost.clicks ?? 0),
      0,
    );
    if (
      typeof agendaPoints !== "number" ||
      !Number.isSafeInteger(agendaPoints) ||
      agendaPoints <= 0 ||
      typeof obligationCount !== "number" ||
      !Number.isSafeInteger(obligationCount) ||
      obligationCount <= 0 ||
      typeof creditCost !== "number" ||
      !Number.isSafeInteger(creditCost) ||
      creditCost < 0 ||
      !legalActionCostsAreExact ||
      quotedCreditCost !== creditCost ||
      quotedClickCost <= 0
    ) {
      throw new PlanResolutionFailure("missing_action_semantics", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((action) => action.type),
        unresolvedActionIds: [candidate.actionId],
        owner: "rules_contract",
        removalCondition: [
          "A legal obligation-removal score conversion must quote its positive agenda gain, active obligation count, exact credit cost, and exact action costs.",
          `agendaPoints=${String(agendaPoints)}`,
          `obligationCount=${String(obligationCount)}`,
          `payloadCreditCost=${String(creditCost)}`,
          `legalCreditCost=${quotedCreditCost}`,
          `legalClickCost=${quotedClickCost}`,
          `legalCostsExact=${legalActionCostsAreExact}`,
        ].join(" "),
      });
    }
    return [
      {
        projectId: "obligation-debt-removal",
        agendaPoints,
        actionIds: [candidate.actionId],
        routeSemanticActionTypes: [candidate.semanticActionType],
        phase: "convert_agenda",
        sameTurnCloseout: true,
        sameTurnConversionProof: "engine_quoted_path",
        sameTurnConversionCreditHorizon: {
          stateVersion: input.playerView.stateVersion,
          creditsBeforeScorePayout:
            input.playerView.own.credits - quotedCreditCost,
        },
        sameTurnConversionResourceCost: {
          stateVersion: input.playerView.stateVersion,
          credits: quotedCreditCost,
          clicks: quotedClickCost,
        },
        deadlinePressure: true,
        terminalScore:
          input.playerView.own.agendaPoints + agendaPoints >=
          input.playerView.agendaPointsToWin,
        feasible: true,
        evidenceCode: `corp_obligation_debt_score_conversion:${obligationCount}:${creditCost}:${agendaPoints}`,
      },
    ];
  }
  if (candidateIsVisibleCorpAgendaInstall(input, candidate)) {
    const agenda = requireVisibleCandidateSource(input, candidate);
    const agendaDefinitionId =
      candidate.sourceDefinitionId ?? agenda.definitionId;
    if (!agendaDefinitionId) return [];
    const agendaPoints = requireVisibleAgendaPoints(input, agenda);
    const serverId = candidateTargetIds(candidate).find(isCorpInstallServerId);
    const projectId = corpScoreProjectId(
      candidate.sourceCardInstanceId ?? agendaDefinitionId,
      serverId,
      residentScoreDefenseBinding,
      residentProjectIdentities,
    );
    const sameTurnCloseout = corpScorelineActionCanCloseThisTurn(
      scorelineFeasibility,
      candidate.actionId,
    );
    const matchpointTarget =
      input.playerView.own.agendaPoints + agendaPoints >=
      input.playerView.agendaPointsToWin;
    const scoreActionSemanticsKnown = hasExactNonNegativeCostProfile(candidate);
    const protectionNeed =
      serverId !== undefined && !sameTurnCloseout && scoreActionSemanticsKnown
        ? corpFundedScoreProtectionNeed(
            input,
            candidate,
            agenda,
            projectId,
            serverId,
            matchpointTarget,
            // HQ exposure makes installation urgent; only a real completion
            // deadline reserves every advance in the current turn.
            scorelineFeasibility?.deadline === "last_draw_window" ||
              scorelineFeasibility?.deadline === "current_turn_only",
          )
        : undefined;
    const installProtection = corpScoringProtectionAssessment(protectionNeed);
    // A forced agenda discard creates a new, publicly accessible scoring
    // source in Archives. A legal remote target keeps the same card concealed
    // and preserves a bounded score attempt. An occupied remote requires a
    // replaceable counter bank or current funded post-replacement protection.
    const forcedAgendaDiscardRelief =
      input.playerView.own.gripOrHq.length > input.playerView.own.maxHandSize &&
      input.playerView.own.gripOrHq.every((card) =>
        visibleCardIsAgenda(input, card),
      ) &&
      (serverId === "new_remote" ||
        input.playerView.servers.some((server) => {
          if (server.id !== serverId) return false;
          if (remoteCapacity(input.playerView, server) === "vacant") return true;
          const action = input.legalActions.find(
            (action) => action.actionId === candidate.actionId,
          );
          if (action?.payload?.rootReplacement !== "asset_to_agenda")
            return false;
          const assets = server.root.filter((card) => card.type === "asset");
          return (
            assets.length === 1 &&
            server.root.every(
              (card) =>
                card.known && ["asset", "upgrade"].includes(card.type ?? ""),
            ) &&
            (readCorpCounterBankPreparationQuote(
              input,
              assets[0]!,
              "installed_root",
              server.id,
            )?.advancementCounters === 0 ||
              corpForcedAgendaReplacementHasExactDefense(
                input,
                server.id,
                protectionNeed,
              ))
          );
        })) &&
      (corpAgendaInstallHasCertifiedNearTermScoreHorizon(
        input,
        candidate,
        serverId,
      ) ||
        (serverId !== undefined &&
          corpAgendaInstallScoreHorizonShortfall(input, candidate, serverId) ===
            1)) &&
      hasExactNonNegativeCostProfile(candidate) &&
      (remainingAgendaAdvancementCreditsAfterAction(input, candidate, agenda) +
        candidate.costProfile.creditCost! <=
        input.playerView.own.credits ||
        (input.playerView.own.clicks === 1 &&
          currentCorpPlaybook(input)?.avoidUnfundedDiscard === true &&
          input.playerView.opponent.agendaPoints + agendaPoints <
            input.playerView.agendaPointsToWin &&
          input.playerView.servers.some(
            (s) => s.id === "archives" && s.ice.length === 0,
          ) &&
          input.playerView.servers.some(
            (s) =>
              s.id === serverId &&
              s.ice.length > 0 &&
              remoteCapacity(input.playerView, s) === "vacant",
          ))) &&
      !corpForcedAgendaDiscardHasSaferTerminalAlternative(input, agenda);
    const certifiedNearTermScoreHorizon =
      sameTurnCloseout ||
      corpAgendaInstallHasCertifiedNearTermScoreHorizon(
        input,
        candidate,
        serverId,
      );
    const continuesDefense =
      residentScoreDefenseBinding !== undefined &&
      candidate.sourceCardInstanceId ===
        residentScoreDefenseBinding.agendaInstanceId &&
      serverId === residentScoreDefenseBinding.serverId;
    const capacityAttempt =
      !sameTurnCloseout &&
      !preparedScoreContinuationAvailable &&
      scoreActionSemanticsKnown
        ? congestedScoreAttempt(
            input,
            candidate,
            agenda,
            serverId,
            protectionNeed,
            contestedAction === candidate.actionId &&
              (!residentScoreDefenseBinding || continuesDefense),
          )
        : undefined;
    const hqCapacityScoreAttempt =
      !!capacityAttempt ||
      (!sameTurnCloseout &&
        corpHqCapacityScoreAttempt(
          input,
          candidate,
          agenda,
          serverId,
          protectionNeed,
          certifiedNearTermScoreHorizon,
        ));
    // Preserve the first satisfied condition, including the original short circuit.
    const pressure =
      scorelineFeasibility?.deadline === "last_draw_window" ||
      scorelineFeasibility?.deadline === "current_turn_only"
        ? scorelineFeasibility.deadline
        : corpDeckoutAgendaFloodRequiresScoreDevelopment(input)
          ? "agenda_flood"
          : corpCentralDefenseHqAgendaExposureIsDeadline(
                centralDefenseAllocation,
              )
            ? "hq_exposure"
            : corpHqAgendaCapacityPressure(input) &&
                (hqCapacityScoreAttempt ||
                  corpScoreProtectionNeedIsSatisfied(
                    input,
                    protectionNeed,
                    projectId,
                    serverId,
                  ))
              ? "hq_capacity"
              : forcedAgendaDiscardRelief
                ? "forced_discard"
                : undefined;
    const deadlinePressure = pressure !== undefined;
    if (pressure)
      observation?.pressure?.set(candidate.actionId, {
        project: projectId,
        version: input.playerView.stateVersion,
        // Discard relief was already checked. Retain the actual deadline
        // even when an earlier HQ risk was sufficient for the same priority.
        reason: forcedAgendaDiscardRelief && pressure!=="current_turn_only" &&
          pressure!=="last_draw_window" ? "forced_discard" : pressure,
      });
    const residentBoundedStagedScoreWindow =
      serverId !== undefined &&
      serverId !== "new_remote" &&
      continuesDefense &&
      corpRemoteHasBoundedStagedIce(
        input,
        serverId,
        agendaPoints,
        requireVisibleAgendaAdvancementRequirement(input, agenda),
      );
    const handPressureBoundedStagedScoreWindow =
      serverId !== undefined &&
      serverId !== "new_remote" &&
      input.playerView.own.gripOrHq.length >=
        input.playerView.own.maxHandSize &&
      !input.legalActions.some((action) => {
        if (
          action.side !== "corp" ||
          action.type !== "install_card" ||
          action.payload?.placement !== "ice" ||
          !action.source
        ) {
          return false;
        }
        const source = input.playerView.own.gripOrHq.find(
          (card) => card.instanceId === action.source,
        );
        return source?.known === true && source.type === "ice";
      }) &&
      corpRemoteHasBoundedStagedIce(
        input,
        serverId,
        agendaPoints,
        requireVisibleAgendaAdvancementRequirement(input, agenda),
      );
    const lastViableDeckoutMatchpointWindow =
      !preparedScoreContinuationAvailable &&
      matchpointTarget &&
      scorelineFeasibility?.deadline === "last_draw_window" &&
      corpAgendaInstallCanFundLastDrawScoreHorizon(input, candidate, serverId);
    const boundedStagedScoreWindow =
      residentBoundedStagedScoreWindow || handPressureBoundedStagedScoreWindow;
    const lastDrawAgendaRecycleWindow =
      scorelineFeasibility?.deadline === "last_draw_window" &&
      certifiedNearTermScoreHorizon &&
      corpAgendaRecyclesHqAgendasIntoRd(agendaDefinitionId) &&
      visibleHqAgendas(input).length >= 2;
    const deckoutAgendaFloodScoreWindow =
      !sameTurnCloseout &&
      !preparedScoreContinuationAvailable &&
      scorelineFeasibility?.deadline !== "current_turn_only" &&
      corpDeckoutAgendaFloodRequiresScoreDevelopment(input) &&
      // Development urgency does not certify protection against a terminal
      // steal, including several unprotected accesses in the same Runner turn.
      ((input.playerView.opponent.agendaPoints + agendaPoints <
        input.playerView.agendaPointsToWin &&
        !corpFloodInstallCreatesCombinedTerminalExposure(
          input,
          agenda,
          serverId,
          candidate.actionId,
        )) ||
        corpScoreProtectionNeedIsSatisfied(
          input,
          protectionNeed,
          projectId,
          serverId,
        )) &&
      !(
        centralDefenseAllocation?.status === "known" &&
        centralDefenseAllocation.evidence.hq.expectedAgendaLoss.numerator === 0
      ) &&
      (!preferredDeckoutAgendaRecycleRouteAvailable ||
        corpAgendaRecyclesHqAgendasIntoRd(agendaDefinitionId));
    const accessPunishingScoreDeceptionWindow =
      !sameTurnCloseout &&
      serverId === "new_remote" &&
      certifiedNearTermScoreHorizon &&
      corpCandidateIsAmbushInstall(input, candidate) &&
      corpAgendaAccessPunishPreventsSteal(input, agenda) &&
      input.playerView.opponent.agendaPoints + agendaPoints <
        input.playerView.agendaPointsToWin &&
      protectionNeed?.baseline.knowledge === "known" &&
      protectionNeed.baseline.preservesScoreCreditReserve === true &&
      protectionNeed.baseline.preservesHardClickReserve === true &&
      compareExactProbabilities(
        protectionNeed.baseline.protection.runnerAccessSuccessProbability,
        { numerator: 1, denominator: 1 },
      ) === 0 &&
      corpAgendaInstallHasCurrentTurnAdvance(input, candidate, serverId);
    const fundedProtectionSupportsExtendedScoreHorizon =
      !sameTurnCloseout &&
      corpFundedProtectionSupportsExtendedScoreHorizon(
        input,
        candidate,
        protectionNeed,
        serverId,
      );
    const matureRemoteScoreHorizonCertification =
      !sameTurnCloseout &&
      !fundedProtectionSupportsExtendedScoreHorizon &&
      installProtection?.knowledge === "known" &&
      installProtection.fundedProtection &&
      installProtection.protection.protectsScore &&
      serverId !== undefined
        ? corpMatureRemoteAffordableDefenseLayerCertification(
            input,
            candidate,
            serverId,
          )
        : undefined;
    const certifiedMatureRemoteScoreHorizon =
      fundedProtectionSupportsExtendedScoreHorizon ||
      matureRemoteScoreHorizonCertification !== undefined;
    const boundedScoreHorizon =
      !!capacityAttempt ||
      forcedAgendaDiscardRelief ||
      certifiedNearTermScoreHorizon ||
      certifiedMatureRemoteScoreHorizon ||
      boundedStagedScoreWindow ||
      lastViableDeckoutMatchpointWindow ||
      lastDrawAgendaRecycleWindow ||
      deckoutAgendaFloodScoreWindow;
    const protectedNearTermScoreWindow =
      certifiedNearTermScoreHorizon &&
      corpScoreProtectionNeedIsSatisfied(
        input,
        protectionNeed,
        projectId,
        serverId,
      ) &&
      installProtection?.knowledge === "known" &&
      (!matchpointTarget ||
        installProtection.agendaPointsAfterDefense + agendaPoints >=
          input.playerView.agendaPointsToWin);
    const installAction = input.legalActions.find(
      (action) => action.actionId === candidate.actionId,
    )!;
    const earlyAdvancementReserve =
      input.playerView.own.clicks === 1 &&
      fundedProtectionSupportsExtendedScoreHorizon &&
      serverId !== undefined &&
      input.playerView.servers.some(
        (s) =>
          s.id === serverId && remoteCapacity(input.playerView, s) === "vacant",
      ) &&
      input.playerView.opponent.agendaPoints + agendaPoints <
        input.playerView.agendaPointsToWin &&
      corpAgendaInstallScoreHorizonShortfall(input, candidate, serverId) ===
        1 &&
      installProtection?.knowledge === "known" &&
      installProtection.protection.runnerAccessSuccessProbability.numerator ===
        0 &&
      runnerHasNoVisibleBreakerPreparation(input)
        ? protectionNeed?.scoreReserve.creditBreakdown.find(
            (r) => r.reserveId === `remaining_advancement:${agenda.instanceId}`,
          )?.credits
        : undefined;
    const postScoreCredits =
      protectionNeed?.scoreReserve.creditBreakdown
        .filter((reserve) => reserve.reserveId.startsWith("post_score_floor:"))
        .reduce((sum, reserve) => sum + reserve.credits, 0) ?? 0;
    const considerBluff =
      !sameTurnCloseout &&
      !matchpointTarget &&
      !deadlinePressure &&
      !preparedScoreContinuationAvailable &&
      !residentScoreDefenseBinding &&
      certifiedNearTermScoreHorizon &&
      agendaPoints > 0 &&
      agendaPoints <= 2 &&
      input.playerView.own.clicks >= 3 &&
      serverId !== undefined &&
      (serverId === "new_remote" ||
        input.playerView.servers.some(
          (s) => s.id === serverId && s.root.every((c) => c.type === "upgrade"),
        )) &&
      input.playerView.opponent.agendaPoints + agendaPoints <
        input.playerView.agendaPointsToWin &&
      installProtection?.knowledge === "known" &&
      installProtection.preservesScoreCreditReserve &&
      installProtection.preservesHardClickReserve &&
      installProtection.totalSelectedAgendaPointCost === 0 &&
      installProtection.creditsAfterDefense >= 0 &&
      compareExactProbabilities(
        installProtection.protection.runnerAccessSuccessProbability,
        { numerator: 1, denominator: 1 },
      ) === 0 &&
      ignoredRemoteDecoys(input);
    const fundedDevelopment =
      protectedNearTermScoreWindow &&
      currentCorpPlaybook(input)?.preferFourAdvanceWindow &&
      requireVisibleAgendaAdvancementRequirement(input, agenda) === 4 &&
      serverId !== undefined &&
      corpAgendaInstallHasCurrentTurnAdvance(input, candidate, serverId);
    const developmentTrial =
      contestedAction === installAction.actionId &&
      input.playerView.own.clicks > 1
        ? developmentAfterInstall(input, installAction)
        : undefined;
    // Only the private comparison can ask for a longer window. The
    // window owner must prove this exact shortfall and reserve below.
    const laterTrial =
      contestedAction === installAction.actionId &&
      !certifiedNearTermScoreHorizon;
    const agendaWindowComparison =
      !sameTurnCloseout && scoreActionSemanticsKnown
        ? compareCorpAgendaInstallWindow(
            input,
            installAction,
            postScoreCredits,
            laterTrial
              ? "second_turn_install"
              : considerBluff || fundedDevelopment || developmentTrial
                ? "funded_development"
                : "score",
            observation ? { ...observation, project: projectId } : undefined,
          )
        : undefined;
    // The prepared agenda keeps its own parent. A second HQ agenda may
    // compete for this same fort only as a distinct, freshly priced project.
    // It may neither replace an installed agenda nor borrow the staging
    // receipt. An executable resident project still wins in discovery.
    const separateProject =
      laterTrial &&
      input.playerView.own.clicks === 1 &&
      residentScoreDefenseBinding !== undefined &&
      serverId === residentScoreDefenseBinding.serverId &&
      projectId !== residentScoreDefenseBinding.projectId &&
      candidate.sourceCardInstanceId !==
        residentScoreDefenseBinding.agendaInstanceId &&
      input.playerView.own.gripOrHq.some(
        (c) => c.instanceId === residentScoreDefenseBinding.agendaInstanceId,
      );
    // Test only this exact action in a separate portfolio. Preserve the
    // negative protection result and all costs for the final comparison.
    const trialInstall =
      contestedAction === installAction.actionId &&
      !sameTurnCloseout &&
      !deadlinePressure &&
      !preparedScoreContinuationAvailable &&
      // A paid layer can be the preceding step of this very project.
      // Keep its card and concrete site bound. Reprice the exposed install
      // on the actual last click without inheriting any protection status.
      (!residentScoreDefenseBinding ||
        (laterTrial &&
          input.playerView.own.clicks === 1 &&
          (continuesDefense || separateProject))) &&
      (!installAction.payload?.rootReplacement ||
        (input.profileId === "corp-maestro-v0.1-hard" &&
          agendaReplacement(
            input,
            installAction,
            readCorpAgendaInstallFacts(input, installAction).projection,
          ) !== undefined)) &&
      agendaPoints > 0 &&
      input.playerView.opponent.agendaPoints + agendaPoints <
        input.playerView.agendaPointsToWin &&
      agendaWindowComparison?.knowledge === "known" &&
      // Both extended windows require their own positive evidence,
      // including when the transfer does not increase exposure.
      (developmentTrial !== undefined ||
        laterTrial ||
        agendaWindowComparison.disposition === "increases_access_exposure") &&
      // A second-turn proposal also needs a nonterminal window at
      // the last click. It cannot convert before the next Runner turn.
      ((!laterTrial && input.playerView.own.clicks === 1) ||
        (!agendaWindowComparison.before.terminalAccessPossible &&
          !agendaWindowComparison.after.terminalAccessPossible)) &&
      installProtection?.knowledge === "known" &&
      installProtection.totalSelectedAgendaPointCost === 0 &&
      !installProtection.rezSearchIncomplete &&
      (installProtection.minimumAdditionalCreditsToSatisfy === undefined ||
        installProtection.minimumAdditionalCreditsToSatisfy === 0);
    const comparableContestedScoreWindow =
      (certifiedNearTermScoreHorizon || (laterTrial && trialInstall)) &&
      agendaWindowComparison?.knowledge === "known" &&
      (agendaWindowComparison.disposition !== "increases_access_exposure" ||
        trialInstall) &&
      installProtection?.knowledge === "known" &&
      installProtection.creditsAfterDefense >= 0 &&
      installProtection.agendaPointsAfterDefense >= 0 &&
      installProtection.preservesScoreCreditReserve &&
      installProtection.preservesHardClickReserve;
    const bluffWindow =
      considerBluff &&
      agendaWindowComparison?.knowledge === "known" &&
      !agendaWindowComparison.after.terminalAccessPossible &&
      !agendaWindowComparison.before.terminalAccessPossible &&
      agendaWindowComparison.after.maximumAccessiblePoints <=
        agendaWindowComparison.before.maximumAccessiblePoints + agendaPoints;
    const continuedCampaignSlotRelease =
      certifiedNearTermScoreHorizon &&
      serverId !== undefined &&
      input.playerView.own.clicks === 1 &&
      corpCampaignSlotJustCleared(input, serverId);
    const earlyProtectedInstall =
      earlyAdvancementReserve !== undefined &&
      protectedExtendedInstallWindow(
        input,
        installAction,
        earlyAdvancementReserve + postScoreCredits,
      );
    const developmentClickAvailable =
      input.playerView.own.clicks >=
        (capacityAttempt?.comparisonOnly ||
        boundedStagedScoreWindow ||
        earlyProtectedInstall ||
        protectedNearTermScoreWindow ||
        comparableContestedScoreWindow ||
        continuedCampaignSlotRelease
          ? 1
          : 2) || deadlinePressure;
    const protectedScoreWindow =
      forcedAgendaDiscardRelief ||
      hqCapacityScoreAttempt ||
      sameTurnCloseout ||
      lastViableDeckoutMatchpointWindow ||
      lastDrawAgendaRecycleWindow ||
      deckoutAgendaFloodScoreWindow ||
      accessPunishingScoreDeceptionWindow ||
      corpScoreProtectionNeedIsSatisfied(
        input,
        protectionNeed,
        projectId,
        serverId,
      ) ||
      certifiedMatureRemoteScoreHorizon ||
      boundedStagedScoreWindow;
    const admittedScoreWindow =
      protectedScoreWindow || comparableContestedScoreWindow || bluffWindow;
    const recentlyCompromisedTarget =
      !forcedAgendaDiscardRelief &&
      serverId !== undefined &&
      serverId !== "new_remote" &&
      recentlyCompromisedRemoteIds.has(serverId) &&
      !sameTurnCloseout &&
      !deckoutAgendaFloodScoreWindow &&
      (!comparableContestedScoreWindow || trialInstall) &&
      !corpScoreProjectHasCurrentProtectionRequote(input, {
        ...(protectionNeed ? { protectionNeed } : {}),
        projectId,
        serverId,
        ...(matureRemoteScoreHorizonCertification
          ? { scoreHorizonCertification: matureRemoteScoreHorizonCertification }
          : {}),
      });
    const fundingGap =
      forcedAgendaDiscardRelief ||
      hqCapacityScoreAttempt ||
      lastViableDeckoutMatchpointWindow ||
      lastDrawAgendaRecycleWindow ||
      deckoutAgendaFloodScoreWindow ||
      certifiedMatureRemoteScoreHorizon ||
      accessPunishingScoreDeceptionWindow ||
      bluffWindow ||
      comparableContestedScoreWindow
        ? 0
        : installProtection?.knowledge === "known"
          ? installProtection.minimumAdditionalCreditsToSatisfy
          : undefined;
    const feasible =
      sameTurnCloseout ||
      (scorelineFeasibility?.deadline !== "current_turn_only" &&
        scorelineFeasibility?.feasible !== false &&
        scoreActionSemanticsKnown &&
        (boundedScoreHorizon || (laterTrial && comparableContestedScoreWindow)) &&
        !recentlyCompromisedTarget &&
        developmentClickAvailable &&
        admittedScoreWindow &&
        (fundingGap ?? 0) === 0);
    const routeAssessment: NonNullable<
      CorpScoreProjectSignal["routeAssessment"]
    > =
      scorelineFeasibility?.deadline === "current_turn_only" &&
      !sameTurnCloseout
        ? "corp_current_turn_scoreline_unreachable"
        : forcedAgendaDiscardRelief
          ? "corp_forced_agenda_discard_score_attempt"
          : recentlyCompromisedTarget
            ? "corp_recently_compromised_score_remote_requires_reprotection"
            : lastDrawAgendaRecycleWindow
              ? "corp_last_draw_hq_agenda_recycle_install"
              : deckoutAgendaFloodScoreWindow
                ? "corp_deckout_agenda_flood_score_install"
                : capacityAttempt?.comparisonOnly
                  ? "corp_contested_install_trial"
                  : hqCapacityScoreAttempt
                    ? "corp_hq_capacity_score_conversion_attempt"
                  : accessPunishingScoreDeceptionWindow
                    ? "corp_access_punishing_agenda_deception_score_install"
                    : bluffWindow
                      ? "corp_uncontested_decoy_bluff"
                      : !scoreActionSemanticsKnown
                        ? "corp_score_protection_assessment_unknown"
                        : !developmentClickAvailable
                          ? "corp_last_click_score_install_deferred"
                          : installProtection?.knowledge === "unknown"
                            ? "corp_score_protection_assessment_unknown"
                            : fundingGap !== undefined && fundingGap > 0
                              ? "corp_score_protection_funding_gap"
                              : lastViableDeckoutMatchpointWindow
                                ? "corp_last_viable_deckout_matchpoint_install"
                                : certifiedMatureRemoteScoreHorizon
                                  ? "corp_engine_certified_mature_remote_score_install"
                                  : boundedStagedScoreWindow
                                    ? "corp_bounded_staged_score_install"
                                    : comparableContestedScoreWindow &&
                                        !protectedNearTermScoreWindow
                                      ? trialInstall
                                        ? "corp_contested_install_trial"
                                        : "corp_comparable_contested_score_window"
                                      : !protectedScoreWindow
                                        ? "corp_score_protection_required"
                                        : !boundedScoreHorizon
                                          ? "corp_score_horizon_unbounded"
                                          : protectedScoreWindow
                                            ? "corp_funded_protected_score_install"
                                            : "corp_score_protection_required";
    return [
      {
        projectId,
        agendaDefinitionId,
        agendaPoints,
        ...(candidate.sourceCardInstanceId
          ? { agendaInstanceId: candidate.sourceCardInstanceId }
          : {}),
        actionIds: [candidate.actionId],
        ...(serverId ? { serverId } : {}),
        phase: "install_agenda",
        sameTurnCloseout,
        deadlinePressure,
        ...(lastViableDeckoutMatchpointWindow &&
        certifiedNearTermScoreHorizon &&
        feasible
          ? { lastDrawScoreSurvival: true }
          : {}),
        ...(protectionNeed ? { protectionNeed } : {}),
        ...(agendaWindowComparison ? { agendaWindowComparison } : {}),
        ...(capacityAttempt && feasible
          ? {
              capacityAttempt,
              ...(capacityAttempt.development
                ? { installDevelopment: capacityAttempt.development }
                : {}),
            }
          : {}),
        ...(trialInstall && developmentTrial && feasible
          ? { installDevelopment: developmentTrial }
          : {}),
        ...(matureRemoteScoreHorizonCertification
          ? {
              scoreHorizonCertification: matureRemoteScoreHorizonCertification,
            }
          : {}),
        terminalScore: matchpointTarget,
        conversion: corpScoreConversionFacts({
          input,
          agenda,
          serverId,
          remainingAdvancementClicks:
            quotedInstallAdvances(input, candidate, agenda) ??
            requireVisibleAgendaAdvancementRequirement(input, agenda),
          remainingScoreCredits: remainingAgendaAdvancementCreditsAfterAction(
            input,
            candidate,
            agenda,
          ),
          residentParent: continuesDefense,
          realizedStrategySupportCount: candidate.strategySupport.length,
        }),
        ...(fundingGap !== undefined && fundingGap > 0 ? { fundingGap } : {}),
        feasible,
        routeAssessment,
        evidenceCode: `${routeAssessment}:${serverId ?? "unbound"}${
          routeAssessment === "corp_score_protection_assessment_unknown"
            ? `:${!scoreActionSemanticsKnown ? "missing_action_semantics" : installProtection?.knowledge === "unknown" ? installProtection.unknownReason : ""}`
            : routeAssessment === "corp_score_protection_funding_gap"
              ? `:${fundingGap}`
              : ""
        }`,
      },
    ];
  }
  if (
    candidate.semanticActionType === "score.advance_card" ||
    candidate.semanticActionType === "score.agenda"
  ) {
    const target =
      candidate.sourceCardInstanceId ??
      candidateTargetIds(candidate).find(
        (targetId) => serverForInstalledCard(input, targetId) !== undefined,
      );
    if (!target) {
      if (candidate.semanticActionType !== "score.agenda") return [];
      throw new PlanResolutionFailure("missing_action_semantics", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((action) => action.type),
        owner: "action_semantics",
        removalCondition:
          "Every legal agenda score action must identify its visible agenda target.",
      });
    }
    const installedCard = visibleInstalledCard(input, target);
    if (
      !installedCard ||
      visibleKnownCardType(input, installedCard) !== "agenda"
    ) {
      return [];
    }
    if (
      candidate.semanticActionType === "score.advance_card" &&
      input.legalActions.some(
        (action) =>
          action.type === "score_agenda" &&
          action.side === "corp" &&
          action.expiresAtStateVersion === input.playerView.stateVersion &&
          action.source === target &&
          action.payload?.cardId === target,
      )
    ) {
      // Readiness alone gives an extra counter no scoring purpose. A real
      // overadvance payoff can still enter through its quoted conversion.
      return [];
    }
    if (currentScoreWouldLoseOnBadPublicity(input, target)) return [];
    const serverId = serverForInstalledCard(input, target);
    const projectId = corpScoreProjectId(
      target,
      serverId,
      residentScoreDefenseBinding,
      residentProjectIdentities,
    );
    const completeScoreCost = corpInstalledScoreResourceCost(
      input,
      installedCard,
      serverId,
    );
    const sameTurnCloseout =
      candidate.semanticActionType === "score.agenda" ||
      corpScorelineActionCanCloseThisTurn(
        scorelineFeasibility,
        candidate.actionId,
      ) ||
      visibleAgendaAdvanceCanCloseThisTurn(input, candidate, installedCard);
    const agendaPoints = requireVisibleAgendaPoints(input, installedCard);
    const scoreDrawHorizonSafe =
      candidate.semanticActionType !== "score.agenda" ||
      corpScorePreservesMandatoryDrawHorizon(input, candidate, installedCard);
    const matchpointTarget =
      input.playerView.own.agendaPoints + agendaPoints >=
      input.playerView.agendaPointsToWin;
    const lastViableDeckoutMatchpointWindow =
      candidate.semanticActionType === "score.advance_card" &&
      matchpointTarget &&
      scorelineFeasibility?.deadline === "last_draw_window";
    const preventsTerminalSteal =
      sameTurnCloseout &&
      input.playerView.opponent.agendaPoints + agendaPoints >=
        input.playerView.agendaPointsToWin;
    const deckoutAgendaFloodScoreWindow =
      corpDeckoutAgendaFloodRequiresScoreDevelopment(input);
    const scorelinePressure =
      scorelineFeasibility?.deadline === "last_draw_window" ||
      scorelineFeasibility?.deadline === "current_turn_only"
        ? scorelineFeasibility.deadline
        : deckoutAgendaFloodScoreWindow
          ? "agenda_flood"
          : undefined;
    const scorelineDeadlinePressure = scorelinePressure !== undefined;
    const scoreActionSemanticsKnown =
      candidate.semanticActionType !== "score.advance_card" ||
      hasExactNonNegativeCostProfile(candidate);
    const protectionNeed =
      candidate.semanticActionType === "score.advance_card" &&
      serverId !== undefined &&
      !sameTurnCloseout &&
      scoreActionSemanticsKnown
        ? corpFundedScoreProtectionNeed(
            input,
            candidate,
            installedCard,
            projectId,
            serverId,
            matchpointTarget,
            scorelineDeadlinePressure ||
              (development?.selected?.actionId === candidate.actionId
                ? development.selected
                : false),
          )
        : undefined;
    const fundedWindowProtected =
      sameTurnCloseout ||
      lastViableDeckoutMatchpointWindow ||
      deckoutAgendaFloodScoreWindow ||
      corpScoreProtectionNeedIsSatisfied(
        input,
        protectionNeed,
        projectId,
        serverId,
      );
    const matureRemoteScoreHorizonCertification =
      candidate.semanticActionType === "score.advance_card" &&
      !fundedWindowProtected &&
      serverId !== undefined
        ? corpMatureRemoteAffordableDefenseLayerCertification(
            input,
            candidate,
            serverId,
          )
        : undefined;
    const certifiedMatureRemoteScoreHorizon =
      matureRemoteScoreHorizonCertification !== undefined;
    const exposedInstalledAgenda =
      candidate.semanticActionType === "score.advance_card" &&
      protectionNeed !== undefined &&
      !fundedWindowProtected &&
      !certifiedMatureRemoteScoreHorizon;
    const capacityDevelopment =
      !sameTurnCloseout &&
      !scorelineDeadlinePressure &&
      scoreActionSemanticsKnown &&
      candidate.semanticActionType === "score.advance_card" &&
      serverId &&
      capacityAdvanceWindow(
        input,
        candidate.actionId,
        installedCard,
        serverId,
        corpConditionalScoreCreditReserve(
          input,
          installedCard,
          matchpointTarget,
        ),
      );
    const canSpendLastClick =
      exposedInstalledAgenda &&
      input.playerView.own.clicks === 1 &&
      !scorelineDeadlinePressure &&
      serverId !== undefined &&
      protectionNeed.baseline.knowledge === "known" &&
      !protectionNeed.baseline.rezSearchIncomplete &&
      protectionNeed.baseline.preservesScoreCreditReserve &&
      protectionNeed.baseline.preservesHardClickReserve &&
      protectionNeed.baseline.totalSelectedAgendaPointCost === 0 &&
      input.playerView.opponent.agendaPoints + agendaPoints <
        input.playerView.agendaPointsToWin;
    // A second-turn marker competes in a separate ordinary portfolio.
    // It does not open next turn's score or create a priority obligation.
    const advanceTrial =
      contestedAction === candidate.actionId &&
      canSpendLastClick &&
      lastAdvanceFitsSecondTurn(
        input,
        candidate.actionId,
        serverId,
        installedCard,
        corpConditionalScoreCreditReserve(
          input,
          installedCard,
          matchpointTarget,
        ),
      );
    const deadlinePressure =
      scorelineDeadlinePressure || (exposedInstalledAgenda && !advanceTrial);
    if (deadlinePressure)
      observation?.pressure?.set(candidate.actionId, {
        project: projectId,
        version: input.playerView.stateVersion,
        reason: scorelinePressure ?? "exposed_agenda",
      });
    const fundingGap =
      lastViableDeckoutMatchpointWindow ||
      deckoutAgendaFloodScoreWindow ||
      certifiedMatureRemoteScoreHorizon
        ? 0
        : protectionNeed?.baseline.knowledge === "known"
          ? protectionNeed.baseline.minimumAdditionalCreditsToSatisfy
          : undefined;
    const exposedAgendaProgressRoute =
      exposedInstalledAgenda &&
      (input.playerView.own.clicks >= 2 ||
        !!capacityDevelopment ||
        advanceTrial ||
        (development &&
          canSpendLastClick &&
          lastAdvanceOpensScoreWindow(
            input,
            candidate.actionId,
            serverId,
            installedCard,
          ))) &&
      scorelineFeasibility?.deadline !== "current_turn_only" &&
      scorelineFeasibility?.feasible !== false &&
      scoreActionSemanticsKnown &&
      (fundingGap ?? 0) === 0;
    const feasible =
      scoreDrawHorizonSafe &&
      (sameTurnCloseout ||
        exposedAgendaProgressRoute ||
        (scorelineFeasibility?.deadline !== "current_turn_only" &&
          scorelineFeasibility?.feasible !== false &&
          scoreActionSemanticsKnown &&
          (fundedWindowProtected || certifiedMatureRemoteScoreHorizon) &&
          (fundingGap ?? 0) === 0));
    const routeAssessment: NonNullable<
      CorpScoreProjectSignal["routeAssessment"]
    > = !scoreDrawHorizonSafe
      ? "corp_score_mandatory_draw_exceeds_deck"
      : scorelineFeasibility?.deadline === "current_turn_only" &&
          !sameTurnCloseout
        ? "corp_current_turn_scoreline_unreachable"
        : deckoutAgendaFloodScoreWindow
          ? "corp_deckout_agenda_flood_score_advance"
          : exposedAgendaProgressRoute
            ? advanceTrial
              ? "corp_contested_advance_trial"
              : "corp_exposed_agenda_progress_preserves_conversion_clock"
            : !scoreActionSemanticsKnown
              ? "corp_score_protection_assessment_unknown"
              : protectionNeed?.baseline.knowledge === "unknown"
                ? "corp_score_protection_assessment_unknown"
                : fundingGap !== undefined && fundingGap > 0
                  ? "corp_score_protection_funding_gap"
                  : certifiedMatureRemoteScoreHorizon
                    ? "corp_engine_certified_mature_remote_score_advance"
                    : lastViableDeckoutMatchpointWindow
                      ? "corp_last_viable_deckout_matchpoint_advance"
                      : fundedWindowProtected
                        ? "corp_funded_protected_score_advance"
                        : candidate.semanticActionType === "score.advance_card"
                          ? "corp_score_protection_required"
                          : "visible_legal_score_conversion";
    return [
      {
        projectId,
        agendaDefinitionId: requireVisibleCardDefinition(
          input,
          installedCard,
          "agenda",
        ).id,
        agendaPoints,
        agendaInstanceId: target,
        actionIds: [candidate.actionId],
        ...(serverId ? { serverId } : {}),
        phase:
          candidate.semanticActionType === "score.agenda"
            ? "score_agenda"
            : "advance_agenda",
        sameTurnCloseout,
        ...(sameTurnCloseout && completeScoreCost
          ? {
              sameTurnConversionProof: "engine_quoted_path" as const,
              sameTurnConversionResourceCost: completeScoreCost,
            }
          : {}),
        deadlinePressure,
        ...(capacityDevelopment && feasible
          ? { capacityDevelopment: true as const }
          : {}),
        ...(development &&
        exposedAgendaProgressRoute &&
        !scorelineDeadlinePressure
          ? { exposureOnlyAdvance: true as const }
          : {}),
        ...(preventsTerminalSteal ? { preventsTerminalSteal: true } : {}),
        ...(lastViableDeckoutMatchpointWindow
          ? { lastDrawScoreSurvival: true }
          : {}),
        ...(protectionNeed ? { protectionNeed } : {}),
        ...(matureRemoteScoreHorizonCertification
          ? {
              scoreHorizonCertification: matureRemoteScoreHorizonCertification,
            }
          : {}),
        terminalScore: matchpointTarget,
        conversion: corpScoreConversionFacts({
          input,
          agenda: installedCard,
          serverId,
          remainingAdvancementClicks:
            candidate.semanticActionType === "score.agenda"
              ? 0
              : Math.max(
                  0,
                  requireVisibleAgendaAdvancementRequirement(
                    input,
                    installedCard,
                  ) -
                    Math.max(0, installedCard.advancementCounters ?? 0) -
                    1,
                ),
          remainingScoreCredits:
            candidate.semanticActionType === "score.agenda"
              ? 0
              : remainingAgendaAdvancementCreditsAfterAction(
                  input,
                  candidate,
                  installedCard,
                ),
          residentParent:
            target === residentScoreDefenseBinding?.agendaInstanceId &&
            serverId === residentScoreDefenseBinding?.serverId,
          realizedStrategySupportCount: candidate.strategySupport.length,
        }),
        ...(fundingGap !== undefined && fundingGap > 0 ? { fundingGap } : {}),
        feasible,
        routeAssessment,
        evidenceCode:
          routeAssessment === "visible_legal_score_conversion"
            ? routeAssessment
            : `${routeAssessment}:${serverId ?? "unbound"}${
                routeAssessment === "corp_score_protection_assessment_unknown"
                  ? `:${!scoreActionSemanticsKnown ? "missing_action_semantics" : protectionNeed?.baseline.knowledge === "unknown" ? protectionNeed.baseline.unknownReason : ""}`
                  : routeAssessment === "corp_score_protection_funding_gap"
                    ? `:${fundingGap}`
                    : ""
              }`,
      },
    ];
  }
  return [];
}

export function corpAgendaRecyclesHqAgendasIntoRd(
  agendaDefinitionId: number,
): boolean {
  return (
    AI_HINTS_BY_CARD.get(agendaDefinitionId)?.strategySupportPairs?.some(
      (support) =>
        support.evidence.includes("hq.corp_agenda_flood_control") &&
        support.evidence.includes("rnd.corp_agenda_recycle"),
    ) === true
  );
}

function corpDeckoutAgendaFloodRequiresScoreDevelopment(
  input: AiDecisionInput,
): boolean {
  const remainingDeckCards = input.playerView.own.stackOrRdCount;
  if (
    typeof remainingDeckCards !== "number" ||
    !Number.isSafeInteger(remainingDeckCards) ||
    remainingDeckCards < 0 ||
    remainingDeckCards > 6
  ) {
    return false;
  }
  const agendas = visibleHqAgendas(input);
  const visibleAgendaPoints = agendas.reduce(
    (sum, agenda) => sum + requireVisibleAgendaPoints(input, agenda),
    0,
  );
  return agendas.length >= 2 || visibleAgendaPoints >= 4;
}

export function corpPreferredDeckoutAgendaRecycleRouteAvailable(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
): boolean {
  if (!corpDeckoutAgendaFloodRequiresScoreDevelopment(input)) return false;
  return candidates.some((candidate) => {
    if (
      candidate.semanticActionType !== "install.card" ||
      !candidate.sourceDefinitionId ||
      !corpAgendaRecyclesHqAgendasIntoRd(candidate.sourceDefinitionId)
    ) {
      return false;
    }
    const action = input.legalActions.find(
      (legalAction) => legalAction.actionId === candidate.actionId,
    );
    const serverId = action?.payload?.serverId;
    return (
      action?.type === "install_card" &&
      action.payload?.placement === "root" &&
      typeof serverId === "string" &&
      corpAgendaInstallHasCertifiedNearTermScoreHorizon(
        input,
        candidate,
        serverId,
      )
    );
  });
}

/** The install quote certifies clicks only. Score must also account for the
 * standard one-credit advancement reserve and every required basic-credit
 * click before admitting a terminal last-draw route. This is not a protection
 * certificate, nor a future LegalAction. Every later step is revalidated.
 */
function corpAgendaInstallCanFundLastDrawScoreHorizon(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  serverId: string | undefined,
): boolean {
  if (
    !hasExactNonNegativeCostProfile(candidate) ||
    !corpAgendaInstallHasCertifiedNearTermScoreHorizon(
      input,
      candidate,
      serverId,
    )
  )
    return false;
  const payload = input.legalActions.find(
    (action) => action.actionId === candidate.actionId,
  )!.payload!;
  const advancementReserve =
    payload.agendaInstallScoreHorizonQuoteAdvancementRequirement as number;
  const nextClicks =
    payload.agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks as number;
  const creditsAfterInstall =
    input.playerView.own.credits - candidate.costProfile.creditCost!;
  const clicksAfterInstall =
    input.playerView.own.clicks - candidate.costProfile.clickCost!;
  if (
    !isFiniteNonNegativeInteger(creditsAfterInstall) ||
    !isFiniteNonNegativeInteger(clicksAfterInstall)
  )
    return false;
  const fundingClicks = Math.max(0, advancementReserve - creditsAfterInstall);
  if (
    fundingClicks > 0 &&
    !input.legalActions.some((action) =>
      corpExactCurrentBasicLiquidCreditAction(input, action),
    )
  )
    return false;
  return advancementReserve + fundingClicks <= clicksAfterInstall + nextClicks;
}

export function corpAgendaInstallHasCertifiedNearTermScoreHorizon(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  serverId: string | undefined,
): boolean {
  if (!serverId || !candidate.sourceCardInstanceId) return false;
  const action = input.legalActions.find(
    (legalAction) => legalAction.actionId === candidate.actionId,
  );
  return (
    action?.source === candidate.sourceCardInstanceId &&
    action.payload?.serverId === serverId &&
    readCorpAgendaInstallScoreHorizon(input, action) !== undefined
  );
}

function corpAgendaInstallHasCurrentTurnAdvance(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  serverId: string,
): boolean {
  if (!candidate.sourceCardInstanceId) return false;
  const action = input.legalActions.find(
    (legalAction) => legalAction.actionId === candidate.actionId,
  );
  const payload = action?.payload;
  return (
    payload?.agendaInstallScoreHorizonQuoteSchemaVersion ===
      CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION &&
    payload.agendaInstallScoreHorizonQuoteComplete === true &&
    payload.agendaInstallScoreHorizonQuoteCardId ===
      candidate.sourceCardInstanceId &&
    payload.agendaInstallScoreHorizonQuoteTargetServerId === serverId &&
    payload.agendaInstallScoreHorizonQuoteExpiresAtStateVersion ===
      input.playerView.stateVersion &&
    isFiniteNonNegativeInteger(
      payload.agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances,
    ) &&
    payload.agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances >= 1
  );
}

function corpFundedProtectionSupportsExtendedScoreHorizon(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  need: CorpFundedRemoteAccessRiskNeed | undefined,
  serverId: string | undefined,
): boolean {
  if (!need || !serverId || serverId === "new_remote") return false;
  const servers = corpScoringFactViews(input, need).map((view) =>
    view.servers.find((candidate) => candidate.id === serverId)
  );
  const baseline = corpScoringProtectionAssessment(need)!;
  if (!servers.length || servers.some((server) => !server) || baseline.knowledge !== "known") {
    return false;
  }
  if (
    baseline.fundedProtection === true &&
    baseline.preservesScoreCreditReserve === true &&
    baseline.preservesHardClickReserve === true &&
    baseline.protection.protectsScore === true
  ) {
    const fundedRezIds = new Set(
      baseline.selectedRezCosts.map((entry) => entry.iceInstanceId),
    );
    if (servers.every((server) => server!.ice.filter(
      (ice) => ice.rezzed === true || fundedRezIds.has(ice.instanceId),
    ).length >= 2)) return true;
    const horizonShortfall = corpAgendaInstallScoreHorizonShortfall(
      input,
      candidate,
      serverId,
    );
    return (
      horizonShortfall !== undefined &&
      horizonShortfall <= 1 &&
      compareExactProbabilities(
        baseline.protection.runnerAccessSuccessProbability,
        { numerator: 0, denominator: 1 },
      ) === 0
    );
  }
  return false;
}

function corpAgendaAccessPunishPreventsSteal(
  input: AiDecisionInput,
  agenda: VisibleCard,
): boolean {
  if (!agenda.definitionId) return false;
  const projection = projectKnownCorpCardAccessEffect({
    input,
    sourceDefinitionId: agenda.definitionId,
    sourceCard: agenda,
  });
  return (
    projection.status === "complete" &&
    projection.corpCanPayActivation !== false &&
    projection.damage?.runnerSurvivable === false
  );
}

function corpAgendaInstallScoreHorizonShortfall(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  serverId: string,
): number | undefined {
  if (!candidate.sourceCardInstanceId) return undefined;
  const action = input.legalActions.find(
    (legalAction) => legalAction.actionId === candidate.actionId,
  );
  const payload = action?.payload;
  const remaining =
    payload?.agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn;
  const nextClicks =
    payload?.agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks;
  if (
    payload?.agendaInstallScoreHorizonQuoteSchemaVersion !==
      CORP_AGENDA_INSTALL_SCORE_HORIZON_QUOTE_SCHEMA_VERSION ||
    payload.agendaInstallScoreHorizonQuoteCardId !==
      candidate.sourceCardInstanceId ||
    payload.agendaInstallScoreHorizonQuoteTargetServerId !== serverId ||
    payload.agendaInstallScoreHorizonQuoteExpiresAtStateVersion !==
      input.playerView.stateVersion ||
    !isFiniteNonNegativeInteger(remaining) ||
    !isFiniteNonNegativeInteger(nextClicks)
  ) {
    return undefined;
  }
  return Math.max(0, remaining - nextClicks);
}

export function sameTurnScoreConversionProjects(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  directScoreProjects: readonly CorpScoreProjectSignal[],
  residentScoreDefenseBinding?: CorpResidentScoreDefenseBinding,
  residentProjectIdentities?: ReadonlyMap<string, string>,
): CorpScoreProjectSignal[] {
  const pathsByActionId = new Map<string, CorpScoreConversionPath[]>();
  const pathsBySource = new Map<string, CorpScoreConversionPath[]>();
  for (const path of corpSameTurnScoreConversionPaths(input, candidates)) {
    const step = path.steps[0];
    if (!step) continue;
    const index = step.actionId === undefined ? pathsBySource : pathsByActionId;
    const key =
      step.actionId ??
      (step.kind === "basic_advance" ? step.targetCardId : step.sourceCardId);
    if (key === undefined) continue;
    const paths = index.get(key);
    if (paths) paths.push(path);
    else index.set(key, [path]);
  }
  return candidates.flatMap((candidate) =>
    scoreConversionProjectsForCandidate(
      input,
      candidate,
      directScoreProjects,
      [
        ...(pathsByActionId.get(candidate.actionId) ?? []),
        ...(candidate.sourceCardInstanceId
          ? (pathsBySource.get(candidate.sourceCardInstanceId) ?? [])
          : []),
      ],
      residentScoreDefenseBinding,
      residentProjectIdentities,
    ),
  );
}

function scoreConversionProjectsForCandidate(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  directScoreProjects: readonly CorpScoreProjectSignal[],
  paths: readonly CorpScoreConversionPath[],
  residentScoreDefenseBinding: CorpResidentScoreDefenseBinding | undefined,
  residentProjectIdentities: ReadonlyMap<string, string> | undefined,
): CorpScoreProjectSignal[] {
  const matchingProjects: CorpScoreProjectSignal[] = [];
  for (const path of paths) {
    const step = path.steps[0];
    if (!step || !candidateMatchesScoreConversionStep(input, candidate, step))
      continue;
    const agenda = visibleOwnCardByInstanceId(input, path.agendaCardId);
    if (!agenda)
      throw new PlanResolutionFailure("missing_action_semantics", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((action) => action.type),
        owner: "action_semantics",
        removalCondition:
          "Every same-turn score conversion path must bind its visible agenda card.",
      });
    const agendaDefinition = requireVisibleCardDefinition(
      input,
      agenda,
      "agenda",
    );
    if (
      candidate.semanticActionType === "score.agenda" &&
      !corpScorePreservesMandatoryDrawHorizon(input, candidate, agenda)
    ) {
      continue;
    }
    const preventsTerminalSteal = sameTurnScoreConversionPreventsTerminalSteal({
      targetServerId: path.targetServerId,
      opponentAgendaPoints: input.playerView.opponent.agendaPoints,
      agendaPoints: path.agendaPoints,
      agendaPointsToWin: input.playerView.agendaPointsToWin,
      visibleHqAgendaIds: visibleHqAgendas(input).map((card) => card.instanceId),
      agendaCardId: path.agendaCardId,
      installedAgendaId: input.playerView.servers
        .find((server) => server.id === path.targetServerId)
        ?.root.find((card) => card.instanceId === path.agendaCardId)
        ?.instanceId,
      hasOtherInstalledAgenda: input.playerView.servers.some((server) =>
        server.root.some(
          (card) =>
            card.instanceId !== path.agendaCardId &&
            visibleCardIsAgenda(input, card),
        ),
      ),
    });
    matchingProjects.push({
      projectId: corpScoreProjectId(
        path.agendaCardId,
        path.targetServerId,
        residentScoreDefenseBinding,
        residentProjectIdentities,
      ),
      agendaDefinitionId: agendaDefinition.id,
      agendaPoints: path.agendaPoints,
      agendaInstanceId: path.agendaCardId,
      serverId: path.targetServerId,
      actionIds: [candidate.actionId],
      routeSemanticActionTypes: [candidate.semanticActionType],
      phase: scorePhaseForConversionStep(step),
      sameTurnCloseout: true,
      sameTurnConversionProof: "engine_quoted_path",
      sameTurnConversionCreditHorizon: {
        stateVersion: input.playerView.stateVersion,
        creditsBeforeScorePayout:
          input.playerView.own.credits +
          (path.fundingPrefix?.grossCreditGain ?? 0) -
          path.creditsRequired,
      },
      ...(!path.fundingPrefix && path.clicksGenerated > 0
        ? {
            sameTurnConversionGeneratedActionCost: {
              stateVersion: input.playerView.stateVersion,
              credits: path.creditsRequired,
              clicksSpent: path.clicksRequired,
              clicksGenerated: path.clicksGenerated,
            },
          }
        : {}),
      ...(!path.fundingPrefix && path.clicksGenerated === 0
        ? {
            sameTurnConversionResourceCost: {
              stateVersion: input.playerView.stateVersion,
              credits: path.creditsRequired,
              clicks: path.clicksRequired,
            },
          }
        : {}),
      ...(step.kind === "recover_score_support" &&
      step.sourceCardId &&
      step.recoveredCardId
        ? {
            recoveryChoiceBinding: {
              sourceCardId: step.sourceCardId,
              recoveredCardId: step.recoveredCardId,
              stateVersion: input.playerView.stateVersion,
            },
          }
        : {}),
      ...(path.fundingPrefix
        ? {
            fundingGap: Math.max(
              0,
              path.creditsRequired -
                path.fundingPrefix.creditCost -
                input.playerView.own.credits,
            ),
            sameTurnFundingActionIds: [path.fundingPrefix.actionId],
          }
        : {}),
      terminalScore:
        input.playerView.own.agendaPoints + path.agendaPoints >=
        input.playerView.agendaPointsToWin,
      conversion: corpScoreConversionFacts({
        input,
        agenda,
        serverId: path.targetServerId,
        remainingAdvancementClicks: path.steps
          .slice(1)
          .filter((routeStep) => routeStep.kind === "basic_advance")
          .reduce((total, routeStep) => total + routeStep.clickCost, 0),
        remainingScoreCredits: path.fundingPrefix
          ? path.creditsRequired - path.fundingPrefix.creditCost
          : path.steps
              .slice(1)
              .reduce((total, routeStep) => total + routeStep.creditCost, 0),
        residentParent: false,
        realizedStrategySupportCount: candidate.strategySupport.length,
      }),
      ...(step.kind === "move_advancement" &&
      step.sourceCardId !== undefined &&
      step.advancementAmount > 0
        ? {
            advancementCounterChoiceBinding: {
              kind: "move_advancement" as const,
              sourceCardId: step.sourceCardId,
              targetCardId: step.targetCardId,
              amount: step.advancementAmount,
            },
          }
        : {}),
      ...(step.kind === "place_advancement" && step.advancementAmount > 0
        ? {
            advancementCounterChoiceBinding: {
              kind: "place_advancement" as const,
              placements: [
                {
                  targetCardId: step.targetCardId,
                  amount: step.advancementAmount,
                },
                ...(step.offTargetCardId !== undefined &&
                step.offTargetAdvancementAmount !== undefined &&
                step.offTargetAdvancementAmount > 0
                  ? [
                      {
                        targetCardId: step.offTargetCardId,
                        amount: step.offTargetAdvancementAmount,
                      },
                    ]
                  : []),
              ],
            },
          }
        : {}),
      ...(preventsTerminalSteal ? { preventsTerminalSteal: true } : {}),
      feasible: true,
      evidenceCode: preventsTerminalSteal
        ? `corp_same_turn_score_conversion_prevents_terminal_steal:${step.kind}`
        : `corp_same_turn_score_conversion:${step.kind}`,
    });
  }
  return matchingProjects.sort((left, right) =>
    compareSameTurnScoreConversionParents(left, right, directScoreProjects),
  );
}

export function sameTurnScoreConversionPreventsTerminalSteal(params: {
  agendaPoints: number;
  targetServerId: string;
  opponentAgendaPoints: number;
  agendaPointsToWin: number;
  visibleHqAgendaIds: readonly string[];
  agendaCardId: string;
  installedAgendaId?: string | undefined;
  hasOtherInstalledAgenda: boolean;
}): boolean {
  // Closing an already installed agenda removes its own terminal steal even
  // when other agendas remain in HQ. This matches the direct Advance/Score
  // claim; it does not certify HQ protection or admit a sibling installation.
  if (
    params.targetServerId !== "new_remote" &&
    params.installedAgendaId === params.agendaCardId &&
    !params.hasOtherInstalledAgenda &&
    params.opponentAgendaPoints + params.agendaPoints >=
      params.agendaPointsToWin
  )
    return true;
  return (
    // This caller certifies a complete same-turn score, not an isolated install.
    // With no installed sibling it removes the only exposed agenda even in a
    // new remote. An installed sibling may consume the shared continuation;
    // do not preempt that score with another unprotected agenda.
    (params.targetServerId !== "new_remote" ||
      !params.hasOtherInstalledAgenda) &&
    params.opponentAgendaPoints >= params.agendaPointsToWin - 1 &&
    ((params.visibleHqAgendaIds.length === 1 &&
      params.visibleHqAgendaIds[0] === params.agendaCardId) ||
      (params.visibleHqAgendaIds.length === 0 &&
        params.installedAgendaId === params.agendaCardId &&
        !params.hasOtherInstalledAgenda))
  );
}

function compareSameTurnScoreConversionParents(
  left: CorpScoreProjectSignal,
  right: CorpScoreProjectSignal,
  directScoreProjects: readonly CorpScoreProjectSignal[],
): number {
  const priorityRank = { P1: 1, P2: 2, P3: 3, P4: 4 } as const;
  const priorityComparison =
    priorityRank[corpScorePriorityClass(left)] -
    priorityRank[corpScorePriorityClass(right)];
  if (priorityComparison !== 0) return priorityComparison;
  const leftDirect = directScoreProjects.find(
    (project) => project.projectId === left.projectId,
  );
  const rightDirect = directScoreProjects.find(
    (project) => project.projectId === right.projectId,
  );
  if (leftDirect?.feasible !== rightDirect?.feasible) {
    return leftDirect?.feasible ? -1 : 1;
  }
  if ((left.serverId === "new_remote") !== (right.serverId === "new_remote")) {
    return left.serverId === "new_remote" ? 1 : -1;
  }
  if (leftDirect && rightDirect) {
    const protectionComparison = compareCorpScoreProtectionProjects(
      leftDirect,
      rightDirect,
    );
    if (protectionComparison !== 0) return protectionComparison;
  }
  return technicalIdCompare(left.projectId, right.projectId);
}

function scorePhaseForConversionStep(
  step: CorpScoreConversionStep,
): CorpScoreProjectSignal["phase"] {
  if (step.kind === "recover_score_support") return "recover_score_support";
  if (step.kind === "install_score_target") return "install_agenda";
  if (step.kind === "basic_advance") return "advance_agenda";
  if (step.kind === "score_ready") return "score_agenda";
  return "convert_agenda";
}

function candidateMatchesScoreConversionStep(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  step: CorpScoreConversionStep,
): boolean {
  if (step.actionId !== undefined) return step.actionId === candidate.actionId;
  if (step.kind === "basic_advance")
    return (
      candidate.semanticActionType === "score.advance_card" &&
      candidate.sourceCardInstanceId === step.targetCardId &&
      input.legalActions.some(
        (action) =>
          action.actionId === candidate.actionId &&
          action.side === "corp" &&
          action.type === "advance_card" &&
          (action.source === step.targetCardId ||
            action.payload?.cardId === step.targetCardId),
      )
    );
  if (
    !step.sourceCardId ||
    step.sourceCardId !== candidate.sourceCardInstanceId
  ) {
    return false;
  }
  const action = input.legalActions.find(
    (candidateAction) => candidateAction.actionId === candidate.actionId,
  );
  const capability = action?.payload?.scoreConversionCapability;
  if (step.kind === "place_advancement")
    return capability === "place_advancement";
  if (step.kind === "move_advancement")
    return capability === "move_advancement";
  return false;
}

function corpScoreConversionFacts(params: {
  input: AiDecisionInput;
  agenda: VisibleCard;
  serverId: string | undefined;
  remainingAdvancementClicks: number;
  remainingScoreCredits: number;
  residentParent: boolean;
  realizedStrategySupportCount: number;
}): NonNullable<CorpScoreProjectSignal["conversion"]> {
  const {
    input,
    agenda,
    serverId,
    remainingAdvancementClicks,
    remainingScoreCredits,
    residentParent,
    realizedStrategySupportCount,
  } = params;
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === serverId,
  );
  const agendaPoints = requireVisibleAgendaPoints(input, agenda);
  return {
    remainingAdvancementClicks: Math.max(0, remainingAdvancementClicks),
    remainingScoreCredits: Math.max(0, remainingScoreCredits),
    existingRemoteIceCount: server?.ice.length ?? 0,
    existingRemoteRezzedIceCount:
      server?.ice.filter((ice) => ice.rezzed === true).length ?? 0,
    residentParent,
    runnerStealPoints: agendaPoints,
    runnerStealIsMatchpoint:
      input.playerView.opponent.agendaPoints + agendaPoints >=
      input.playerView.agendaPointsToWin,
    realizedStrategySupportCount: Math.max(0, realizedStrategySupportCount),
  };
}

function visibleAgendaAdvanceCanCloseThisTurn(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  agenda: VisibleCard,
): boolean {
  if (candidate.semanticActionType !== "score.advance_card") return false;
  const development = input.legalActions.find(
    (action) => action.actionId === candidate.actionId,
  )?.corpScoreDevelopmentQuote;
  if (development !== undefined)
    return development.complete && development.outcome.kind === "scored";
  const requirement = requireVisibleAgendaAdvancementRequirement(input, agenda);
  const current = agenda.advancementCounters ?? 0;
  const remainingAdvancesAfterAction = Math.max(0, requirement - current - 1);
  const actionCost = candidate.costProfile.creditCost;
  if (!isFiniteNonNegativeInteger(actionCost)) return false;
  return (
    input.playerView.own.clicks >= 1 + remainingAdvancesAfterAction &&
    input.playerView.own.credits >= actionCost + remainingAdvancesAfterAction
  );
}

export function corpScoreProjectAssessmentIsUnknown(
  project: CorpScoreProjectSignal,
): boolean {
  return (
    project.routeAssessment === "corp_score_protection_assessment_unknown" ||
    corpScoringProtectionAssessment(project.protectionNeed)?.knowledge ===
      "unknown"
  );
}

export function compareCorpScoreProtectionProjects(
  left: CorpScoreProjectSignal,
  right: CorpScoreProjectSignal,
): number {
  if (left.terminalScore !== right.terminalScore) {
    return left.terminalScore ? -1 : 1;
  }
  const leftInstalled = left.phase !== "install_agenda";
  const rightInstalled = right.phase !== "install_agenda";
  if (leftInstalled !== rightInstalled) return leftInstalled ? -1 : 1;
  const leftConversion = left.conversion;
  const rightConversion = right.conversion;
  if (
    !leftInstalled &&
    !rightInstalled &&
    leftConversion?.runnerStealIsMatchpoint !==
      rightConversion?.runnerStealIsMatchpoint
  ) {
    return leftConversion?.runnerStealIsMatchpoint ? 1 : -1;
  }
  if (leftConversion?.residentParent !== rightConversion?.residentParent) {
    return leftConversion?.residentParent ? -1 : 1;
  }
  const leftProbability =
    left.protectionNeed?.objective.maximumRunnerAccessSuccessProbability;
  const rightProbability =
    right.protectionNeed?.objective.maximumRunnerAccessSuccessProbability;
  if (leftProbability && rightProbability) {
    const comparison = compareExactProbabilities(
      leftProbability,
      rightProbability,
    );
    if (comparison !== undefined && comparison !== 0) return comparison;
  }
  const leftStartsNewRemote = left.serverId === "new_remote";
  const rightStartsNewRemote = right.serverId === "new_remote";
  if (leftStartsNewRemote !== rightStartsNewRemote) {
    return leftStartsNewRemote ? 1 : -1;
  }
  const leftBaseline = left.protectionNeed?.baseline;
  const rightBaseline = right.protectionNeed?.baseline;
  if (leftBaseline?.knowledge !== rightBaseline?.knowledge) {
    return leftBaseline?.knowledge === "known" ? -1 : 1;
  }
  if (
    leftBaseline?.knowledge === "known" &&
    rightBaseline?.knowledge === "known"
  ) {
    const currentRiskComparison = compareExactProbabilities(
      leftBaseline.protection.runnerAccessSuccessProbability,
      rightBaseline.protection.runnerAccessSuccessProbability,
    );
    if (currentRiskComparison !== undefined && currentRiskComparison !== 0) {
      return currentRiskComparison;
    }
  }
  if (leftConversion && rightConversion) {
    const remainingClicksComparison =
      leftConversion.remainingAdvancementClicks -
      rightConversion.remainingAdvancementClicks;
    if (remainingClicksComparison !== 0) return remainingClicksComparison;
    const remainingCreditsComparison =
      leftConversion.remainingScoreCredits -
      rightConversion.remainingScoreCredits;
    if (remainingCreditsComparison !== 0) return remainingCreditsComparison;
    const rezzedInvestmentComparison =
      rightConversion.existingRemoteRezzedIceCount -
      leftConversion.existingRemoteRezzedIceCount;
    if (rezzedInvestmentComparison !== 0) return rezzedInvestmentComparison;
    const remoteInvestmentComparison =
      rightConversion.existingRemoteIceCount -
      leftConversion.existingRemoteIceCount;
    if (remoteInvestmentComparison !== 0) return remoteInvestmentComparison;
    const strategySupportComparison =
      rightConversion.realizedStrategySupportCount -
      leftConversion.realizedStrategySupportCount;
    if (strategySupportComparison !== 0) return strategySupportComparison;
    const agendaPointComparison = right.agendaPoints - left.agendaPoints;
    if (agendaPointComparison !== 0) return agendaPointComparison;
  }
  return technicalIdCompare(left.projectId, right.projectId);
}

export function corpScoreHorizonCertificationIsCurrent(
  input: AiDecisionInput,
  project: Pick<
    CorpScoreProjectSignal,
    "serverId" | "scoreHorizonCertification"
  >,
): boolean {
  const certification = project.scoreHorizonCertification;
  return (
    certification?.kind === "affordable_engine_quoted_defense_layers" &&
    certification.observedAtStateVersion === input.playerView.stateVersion &&
    certification.serverId === project.serverId &&
    certification.layerInstanceIds.length === 2
  );
}

export function corpScoreProjectId(
  agendaInstanceOrDefinitionId: string | CardDefinitionId,
  serverId: string | undefined,
  residentBinding?: CorpResidentScoreDefenseBinding,
  residentProjectIdentities?: ReadonlyMap<string, string>,
): string {
  if (
    residentBinding?.agendaInstanceId === agendaInstanceOrDefinitionId &&
    residentBinding.serverId === serverId
  )
    return residentBinding.projectId;
  const residentIdentity = residentProjectIdentities?.get(
    corpScoreRouteIdentityKey(agendaInstanceOrDefinitionId, serverId),
  );
  if (residentIdentity !== undefined) return residentIdentity;
  return `agenda:${agendaInstanceOrDefinitionId}:${serverId ?? "unbound"}`;
}

function corpDeferredLastClickScoreProject(
  scoreProjects: readonly CorpScoreProjectSignal[],
): CorpScoreProjectSignal | undefined {
  const priorityRank = { P1: 1, P2: 2, P3: 3, P4: 4 } as const;
  return scoreProjects
    .filter(
      (project) =>
        project.phase !== "select_agenda" &&
        !project.feasible &&
        !project.sameTurnCloseout &&
        (project.fundingGap ?? 0) === 0 &&
        project.routeAssessment === "corp_last_click_score_install_deferred",
    )
    .sort(
      (left, right) =>
        priorityRank[corpScorePriorityClass(left)] -
          priorityRank[corpScorePriorityClass(right)] ||
        technicalIdCompare(left.projectId, right.projectId),
    )[0];
}

export function corpKnownDeferredLastClickScoreProject(
  scoreProjects: readonly CorpScoreProjectSignal[],
): CorpScoreProjectSignal | undefined {
  return corpDeferredLastClickScoreProject(
    scoreProjects.filter(
      (project) => project.protectionNeed?.baseline.knowledge === "known",
    ),
  );
}

export function corpScoreAccelerationSetupBinding(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  scoreProjects: readonly CorpScoreProjectSignal[],
): CorpScoreAccelerationSetupBinding | undefined {
  const parent = corpDeferredLastClickScoreProject(scoreProjects);
  if (!parent) return undefined;
  const setupCandidate = candidates
    .filter((candidate) => {
      if (
        candidate.semanticActionType !== "install.card" ||
        candidateIsVisibleCorpAgendaInstall(input, candidate) ||
        !candidate.sourceCardInstanceId ||
        !candidate.sourceDefinitionId
      ) {
        return false;
      }
      const source = input.playerView.own.gripOrHq.find(
        (card) => card.instanceId === candidate.sourceCardInstanceId,
      );
      const scoreConversion = corpScoreConversionProfile(
        candidate.sourceDefinitionId,
      );
      if (
        source?.counterBankPreparationQuote &&
        scoreConversion?.movesAdvancementCounters
      ) {
        const budget = termBudget(input, input.playerView.own.credits);
        if (
          budget.contracts > 0 &&
          (!budget.covered || budget.creditsAfter <= 0)
        )
          return false;
      }
      return (
        source?.definitionId === candidate.sourceDefinitionId &&
        (scoreConversion?.movesAdvancementCounters === true ||
          scoreConversion?.placesAdvancementCounters === true ||
          (scoreConversion?.rewardsBasicAdvancement === true &&
            parent.serverId !== undefined &&
            candidateTargetIds(candidate).includes(parent.serverId)))
      );
    })
    .sort((left, right) =>
      technicalIdCompare(left.actionId, right.actionId),
    )[0];
  if (
    !setupCandidate?.sourceCardInstanceId ||
    !setupCandidate.sourceDefinitionId
  ) {
    return undefined;
  }
  return {
    parent,
    setupNeed: {
      needId: `score-setup:${parent.projectId}:${setupCandidate.sourceCardInstanceId}`,
      actionId: setupCandidate.actionId,
      sourceCardInstanceId: setupCandidate.sourceCardInstanceId,
      sourceDefinitionId: setupCandidate.sourceDefinitionId,
    },
  };
}
