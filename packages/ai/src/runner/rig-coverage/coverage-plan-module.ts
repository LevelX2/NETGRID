import { currentRunnerProgramSwapInstallProjection } from "../../actions/runner-program-swap-facts";
import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { currentRunnerSparePartMemoryFacts } from "../../actions/runner-spare-part-memory-facts";
import { runnerFundingRouteCandidateIsMaterializable } from "../../plans/runner-funding-candidates";
import { currentMaintenanceFundingPreparations } from "../../actions/runner-normal-maintenance-preparation-facts";
import {
  runnerInstallSourceInstanceId,
  sameRunnerInstallVariant,
  runnerInstallTargetDefinitionId,
} from "../../runtime/runner-action-source-facts";
import {
  runnerRolesCoverCoverageGap,
  type RunnerCoverageGapSignal,
} from "../../plans/runner-coverage-contracts";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import type { AiDeckStrategyProfile } from "../../deck-doctrine-strategy";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import type {
  PlanMaterialization,
  PlanModule,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
import type { ProjectedHandDisposition } from "../../plans/turn-projection";
import type { ResidentPlanPortfolio } from "../../plans/resident-plan-portfolio";
import {
  runnerPlanProposal as proposal,
  runnerPlanAssessment as assessment,
  runnerPlanDomain,
} from "../../plans/runner-plan-module-support";
import type { CoverageState } from "./coverage-types";
import {
  currentLegalActionsById,
  actionMatchesCurrentDecision,
} from "../../actions/current-legal-action";
import { runnerAffordableCoverageSearchActionIds } from "./coverage-search-alternatives";
import { currentRunnerBreakerRepairFacts } from "../../actions/maintenance-breaker-repair-facts";
import { currentMaintenanceRepairEffectFacts } from "../../actions/maintenance-repair-effect-facts";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import { runnerLastSupplyForUnfundedConsumer } from "../../runtime/runner-breaker-supply";

export function runnerCoveragePlanHandDisposition(
  input: AiDecisionInput,
  card: VisibleCard,
  context?: {
    portfolio: ResidentPlanPortfolio | undefined;
    visibleBreakerRoles: (card: VisibleCard) => readonly string[];
  },
): ProjectedHandDisposition | undefined {
  if (input.side !== "runner" || !card.definitionId) return undefined;
  if (runnerLastSupplyForUnfundedConsumer(input, card))
    return "support_for_need";
  const portfolio = context?.portfolio;
  const origin = portfolio?.selectedActionOrigin;
  const choice = input.playerView.pendingChoice;
  const continuation = choice?.continuation;
  const executor = portfolio?.instances.find(
    (instance) =>
      instance.instanceId === origin?.executorInstanceId &&
      instance.executionState === "executor" &&
      instance.moduleId === "runner.rig_and_coverage",
  );
  const coverage = executor?.moduleState as CoverageState | undefined;
  if (
    context &&
    portfolio?.side === "runner" &&
    portfolio.stateVersion < input.playerView.stateVersion &&
    portfolio.executorInstanceId === executor?.instanceId &&
    portfolio.rootForegroundInstanceId === origin?.rootPlanInstanceId &&
    origin?.selectedAtStateVersion === portfolio.stateVersion &&
    origin.immediateChoicePolicy === "trash_lowest_visible_drawn_card" &&
    continuation?.family === "runner_hidden_draw_keep_or_top_replacement" &&
    continuation.createdAtStateVersion === input.playerView.stateVersion &&
    continuation.originActionId === origin.selectedActionId &&
    choice?.side === "runner" &&
    choice.stateVersion === input.playerView.stateVersion &&
    coverage?.kind === "coverage" &&
    coverage.phase === "draw_for_answer"
  ) {
    const requiredRole = coverage.gap.requiredRole;
    const canInstallAnswer = (entry: VisibleCard) =>
      entry.definitionId !== undefined &&
      runnerInstallDefinitionCoversCoverageGap(
        entry.definitionId,
        AI_HINTS_BY_CARD.get(entry.definitionId)?.roles ?? [],
        requiredRole,
      );
    const installedAnswerExists = (input.playerView.own.rig ?? []).some(
      (entry) =>
        runnerRolesCoverCoverageGap(
          context.visibleBreakerRoles(entry),
          requiredRole,
        ),
    );
    const reachableAnswers = [
      ...input.playerView.own.gripOrHq,
      ...(input.playerView.specialZones?.setAside ?? []),
    ].filter(canInstallAnswer);
    if (
      !installedAnswerExists &&
      reachableAnswers.length === 1 &&
      reachableAnswers[0]?.instanceId === card.instanceId
    )
      return "support_for_need";
  }
  const strategyProfile = (
    input as AiDecisionInput & {
      ownDeckStrategyProfile?: AiDeckStrategyProfile;
    }
  ).ownDeckStrategyProfile;
  const doctrine = strategyProfile?.runnerEngineDoctrine;
  const dependency = doctrine?.dependencies.find(
    (entry) =>
      entry.dependencyId === "runner.dependency.breaker_coverage" &&
      entry.criticality === "single_definition",
  );
  const provider = doctrine?.providers.find(
    (entry) =>
      entry.cardId === card.definitionId &&
      entry.capabilities.includes("runner.coverage.breaker") &&
      dependency?.providerIds.includes(entry.providerId),
  );
  if (!dependency || !provider) return undefined;
  const providerDefinitionIds = new Set(
    doctrine!.providers
      .filter((entry) => dependency.providerIds.includes(entry.providerId))
      .map((entry) => entry.cardId),
  );
  const installedProviderExists = (input.playerView.own.rig ?? []).some(
    (entry) =>
      entry.definitionId !== undefined &&
      providerDefinitionIds.has(entry.definitionId),
  );
  if (installedProviderExists) return undefined;
  const reachableProviders = [
    ...input.playerView.own.gripOrHq,
    ...(input.playerView.specialZones?.setAside ?? []),
  ].filter(
    (entry) =>
      entry.definitionId !== undefined &&
      providerDefinitionIds.has(entry.definitionId),
  );
  return reachableProviders.length === 1 &&
    reachableProviders[0]?.instanceId === card.instanceId
    ? "support_for_need"
    : undefined;
}

export function createRunnerCoverageModule(
  rolesForDefinitionId: (definitionId: number) => readonly string[],
): PlanModule {
  return {
    moduleId: "runner.rig_and_coverage",
    side: "runner",
    discover: (context) =>
      runnerPlanDomain<{ coverageGaps: RunnerCoverageGapSignal[] }>(
        context,
      ).coverageGaps.map((gap) => {
        const preparations = coveragePreparationCandidates(context, gap);
        const installs = coverageInstallCandidates(
          context,
          gap,
          rolesForDefinitionId,
        );
        const phase = coveragePhase(
          context,
          gap,
          rolesForDefinitionId,
          preparations,
          installs,
        );
        const routeExists =
          phase === "prepare_coverage"
            ? preparations.length > 0
            : phase === "install_answer"
              ? installs.length > 0
              : phase === "fund_answer"
                ? gap.bankFunding?.stateVersion ===
                    context.input.playerView.stateVersion ||
                  coverageFundingCandidates(context, gap).length > 0
                : coverageAcquisitionCandidates(context, gap, phase).length > 0;
        return proposal({
          moduleId: "runner.rig_and_coverage",
          dedupeKey: gap.gapId,
          moduleState: {
            kind: "coverage",
            gap,
            phase,
          } satisfies CoverageState,
          priorityClass: gap.priorityClass,
          target: { kind: "capability", id: gap.requiredRole },
          routeExists,
          blockerCode: "no_exact_coverage_route",
          evidenceCode: gap.evidenceCode,
          evidenceCodes: [
            gap.evidenceCode,
            ...(gap.recoveryEvidenceCodes ?? []),
          ],
          ...(gap.requesterPlanInstanceId && gap.requesterNeedId
            ? {
                parentInstanceId: gap.requesterPlanInstanceId,
                parentNeedId: gap.requesterNeedId,
              }
            : {}),
        });
      }),
    assess: (instance, context, portfolio) => {
      const current = instance.moduleState as CoverageState;
      const candidates =
        current.phase === "prepare_coverage"
          ? coveragePreparationCandidates(context, current.gap)
          : current.phase === "install_answer"
            ? coverageInstallCandidates(
                context,
                current.gap,
                rolesForDefinitionId,
              )
            : current.phase === "fund_answer"
              ? coverageFundingCandidates(context, current.gap)
              : coverageAcquisitionCandidates(
                  context,
                  current.gap,
                  current.phase,
                );
      const bankNeed =
        current.phase === "fund_answer" &&
        current.gap.bankFunding?.stateVersion ===
          context.input.playerView.stateVersion
          ? current.gap.bankFunding
          : undefined;
      const result = assessment(
        instance,
        current.gap.priorityClass,
        candidates.length > 0,
        current.phase === "prepare_coverage"
          ? 130
          : current.phase === "install_answer"
            ? current.gap.targetServerId
              ? 120
              : 80
            : current.phase === "fund_answer"
              ? 60 + Math.max(0, current.gap.fundingGap ?? 0)
              : 30,
        portfolio.executorInstanceId,
        bankNeed
          ? [
              {
                needId: bankNeed.needId,
                capability: "economy.bank_cashout_all",
                minimum: bankNeed.targetCredits,
                available: context.input.playerView.own.credits,
                deadline: "current_turn",
              },
            ]
          : [],
      );
      if (bankNeed)
        result.blockers = [
          {
            code: "waiting_for_bound_funding_support",
            owner: "plan_module",
            removable: true,
            resumeCondition: { code: bankNeed.needId },
          },
        ];
      return result;
    },
    materialize: (instance, _assessment, context) => {
      const current = instance.moduleState as CoverageState;
      if (current.phase === "prepare_coverage") {
        const candidates = coveragePreparationCandidates(context, current.gap);
        return {
          step: {
            stepId: `${instance.instanceId}:prepare:${current.gap.requiredRole}`,
            capability: {
              capabilityId: `prepare_${current.gap.requiredRole}`,
              semanticActionTypes: [
                ...new Set(
                  candidates.map((entry) => entry.candidate.semanticActionType),
                ),
              ],
              legalActionTypes: [
                ...new Set(
                  candidates.map((entry) => entry.candidate.actionType),
                ),
              ],
            },
            purpose: `Prepare the exact installed answer for ${current.gap.requiredRole}.`,
          },
          candidates,
        };
      }
      if (current.phase === "install_answer") {
        const installCandidates = coverageInstallCandidates(
          context,
          current.gap,
          rolesForDefinitionId,
        );
        return {
          step: {
            stepId: `${instance.instanceId}:install:${current.gap.requiredRole}`,
            capability: {
              capabilityId: `install_${current.gap.requiredRole}`,
              semanticActionTypes: ["install.card"],
              legalActionTypes: [
                ...new Set(
                  installCandidates.map((entry) => entry.candidate.actionType),
                ),
              ],
              requiredSourceRoles: [current.gap.requiredRole],
            },
            purpose: `Install an exact answer for ${current.gap.requiredRole}.`,
          },
          candidates: installCandidates,
        };
      }
      if (current.phase === "fund_answer") {
        const candidates = coverageFundingCandidates(context, current.gap);
        return {
          step: {
            stepId: `${instance.instanceId}:fund:${current.gap.requiredRole}`,
            capability: {
              capabilityId: `fund_install_${current.gap.requiredRole}`,
              semanticActionTypes: [
                ...new Set(
                  candidates.map((entry) => entry.candidate.semanticActionType),
                ),
              ],
            },
            purpose: `Fund the visible in-hand answer for ${current.gap.requiredRole}.`,
          },
          candidates,
        };
      }
      const candidates = coverageAcquisitionCandidates(
        context,
        current.gap,
        current.phase,
      );
      return {
        step: {
          stepId: `${instance.instanceId}:find:${current.gap.requiredRole}`,
          capability: {
            capabilityId: `${current.phase}_${current.gap.requiredRole}`,
            semanticActionTypes: [
              ...new Set(
                candidates.map((entry) => entry.candidate.semanticActionType),
              ),
            ],
          },
          purpose: `Find an answer known to exist for ${current.gap.requiredRole}.`,
        },
        candidates,
      };
    },
  };
}

function coveragePhase(
  context: PlanSchedulerContext,
  gap: RunnerCoverageGapSignal,
  rolesForDefinitionId: (definitionId: number) => readonly string[],
  preparations = coveragePreparationCandidates(context, gap),
  installs = coverageInstallCandidates(context, gap, rolesForDefinitionId),
): CoverageState["phase"] {
  if (
    preparations.some(
      ({ candidate }) => candidate.semanticActionType === "card_state.repair",
    )
  )
    return "prepare_coverage";
  const sameTurnConversionNeedsFunding =
    gap.sameTurnRunConversion !== undefined && (gap.fundingGap ?? 0) > 0;
  return sameTurnConversionNeedsFunding
    ? "fund_answer"
    : preparations.length > 0
      ? "prepare_coverage"
      : installs.length > 0
        ? "install_answer"
        : runnerAffordableCoverageSearchActionIds(
              context.input,
              context.actionCandidates,
              gap,
            ).length > 0
          ? "search_answer"
          : gap.answerInHand && (gap.fundingGap ?? 0) > 0
            ? "fund_answer"
            : runnerCoverageAcquisitionPhase(gap);
}

export function runnerCoverageAcquisitionPhase(
  gap: RunnerCoverageGapSignal,
): CoverageState["phase"] {
  return gap.directSearchActionIds.length > 0
    ? "search_answer"
    : gap.searchEngineSetupActionIds.length > 0
      ? "setup_search_engine"
      : "draw_for_answer";
}

export function runnerCoverageAcquisitionActionIds(
  gap: RunnerCoverageGapSignal,
  phase: CoverageState["phase"],
): readonly string[] {
  return phase === "search_answer"
    ? gap.directSearchActionIds
    : phase === "setup_search_engine"
      ? gap.searchEngineSetupActionIds
      : phase === "draw_for_answer"
        ? gap.drawForAnswerActionIds
        : [];
}

export function runnerCoverageCurrentPhase(params: {
  context: PlanSchedulerContext;
  gap: RunnerCoverageGapSignal;
  rolesForDefinitionId: (definitionId: number) => readonly string[];
}): CoverageState["phase"] {
  return coveragePhase(params.context, params.gap, params.rolesForDefinitionId);
}

/** A projected, equally good direct exchange makes an unbound trash choice
 * redundant only for the same current Coverage installation and payment.
 * Do not suppress a legal sacrifice merely because a swap exists. */
function sameCoverageInstallThroughPreservingSwap(
  input: AiDecisionInput,
  gap: RunnerCoverageGapSignal,
  trash: LegalAction,
  swap: LegalAction,
): boolean {
  const trashValue = gap.installActionValues?.[trash.actionId];
  const swapValue = gap.installActionValues?.[swap.actionId];
  if (
    trash.type !== "install_card" ||
    swap.runnerProgramSwapQuote === undefined ||
    trashValue === undefined ||
    swapValue === undefined ||
    swapValue < trashValue ||
    trash.payload?.targetCardId !== undefined ||
    trash.payload?.selectedCardId !== undefined ||
    trash.payload?.selectedSubtype !== swap.payload?.selectedSubtype ||
    trash.payload?.hostOnCardId !== swap.payload?.hostOnCardId ||
    trash.payload?.hostCardId !== swap.payload?.hostCardId ||
    Number(trash.payload?.runnerInstallPaymentHostedCredits ?? 0) !== 0 ||
    actionClickCost(swap) > actionClickCost(trash) ||
    actionCreditCost(swap) > actionCreditCost(trash)
  )
    return false;
  const exchange = currentRunnerProgramSwapInstallProjection(input, swap);
  return (
    exchange !== undefined &&
    exchange.target.instanceId === trash.payload?.cardId &&
    exchange.quote.removedInstalledCardIds.length === 1 &&
    exchange.quote.removedInstalledCardIds[0] === exchange.returned.instanceId
  );
}

function coverageInstallCandidates(
  context: PlanSchedulerContext,
  gap: RunnerCoverageGapSignal,
  rolesForDefinitionId: (definitionId: number) => readonly string[],
): PlanMaterialization["candidates"] {
  const bound = (
    context.domain as
      | { coveragePaymentInstall?: { actionId: string; gapId: string } }
      | undefined
  )?.coveragePaymentInstall;
  const offers = runnerCoverageInstallOffers(
    context.input,
    context.actionCandidates,
    gap,
    rolesForDefinitionId,
  ).filter(
    ({ candidate }) =>
      !(candidate.actionId === bound?.actionId && gap.gapId !== bound.gapId) &&
      !context.actionDispositions?.some(
        (disposition) =>
          disposition.actionId === candidate.actionId &&
          disposition.disposition === "explicitly_nonproductive",
      ),
  );
  return offers.flatMap(({ candidate, action, roles, source }) => {
    // Dropping a program is optional only for the same admitted installation.
    if (
      action.payload?.runnerProgramTrashBeforeInstall === true &&
      offers.some(
        (other) =>
          other.source === source &&
          source !== undefined &&
          (sameRunnerInstallVariant(action, other.action) ||
            sameCoverageInstallThroughPreservingSwap(
              context.input,
              gap,
              action,
              other.action,
            )),
      )
    )
      return [];
    return [
      {
        candidate,
        sourceRoles: [...new Set([...roles, gap.requiredRole])],
        stepValue:
          (gap.installActionValues?.[candidate.actionId] ?? 100) +
          (typeof action?.payload?.hostOnCardId === "string" &&
          context.input.playerView.own.rig?.some(
            (host) =>
              host.instanceId === action.payload?.hostOnCardId &&
              host.counterDisplays?.some(
                (d) =>
                  d.creditPool?.requireHostedBreakerForIcebreakerUse &&
                  (d.creditPool.capacity ?? d.amount) > 0,
              ),
          )
            ? 20
            : 0),
      },
    ];
  });
}

export function runnerCoverageHasCurrentMaintenanceFundingPreparation(
  input: AiDecisionInput,
  action: LegalAction,
  gap: RunnerCoverageGapSignal,
): boolean {
  return (
    gap.preparationActionIds?.includes(action.actionId) === true &&
    actionMatchesCurrentDecision(input, action) &&
    currentMaintenanceFundingPreparations(input, action)?.some((funding) => {
      const restored = funding.prepared.own.rig?.find(
        (card) => card.instanceId === funding.targetCardId,
      );
      return (
        restored?.definitionId !== undefined &&
        runnerRolesCoverCoverageGap(
          rolesForDeckDoctrineCard(restored.definitionId),
          gap.requiredRole,
        )
      );
    }) === true
  );
}

function coveragePreparationCandidates(
  context: PlanSchedulerContext,
  gap: RunnerCoverageGapSignal,
): PlanMaterialization["candidates"] {
  if (!gap.preparationActionIds?.length) return [];
  const actions = currentLegalActionsById(context.input);
  const actionIds = new Set(gap.preparationActionIds);
  const memorySupportActionIds = new Set(gap.memorySupportActionIds ?? []);
  return context.actionCandidates
    .filter((candidate) => {
      if (!actionIds.has(candidate.actionId)) return false;
      const action = actions.get(candidate.actionId);
      if (
        !action ||
        candidate.actorSide !== "runner" ||
        candidate.stateVersion !== context.input.playerView.stateVersion ||
        action.type !== candidate.actionType
      )
        return false;
      const exactMemorySupportInstall =
        memorySupportActionIds.has(candidate.actionId) &&
        (action.type === "install_card" ||
          currentRunnerSparePartMemoryFacts(context.input, action) !==
            undefined);
      return (
        currentMaintenanceRepairEffectFacts(
          context.input,
          action,
        )?.targets.some(
          ({ card }) =>
            card.definitionId &&
            runnerRolesCoverCoverageGap(
              rolesForDeckDoctrineCard(card.definitionId),
              gap.requiredRole,
            ),
        ) === true ||
        (currentRunnerBreakerRepairFacts(context.input, action) !== undefined &&
          candidate.sourceDefinitionId !== undefined &&
          runnerRolesCoverCoverageGap(
            rolesForDeckDoctrineCard(candidate.sourceDefinitionId),
            gap.requiredRole,
          )) ||
        runnerCoverageHasCurrentMaintenanceFundingPreparation(
          context.input,
          action,
          gap,
        ) ||
        exactMemorySupportInstall ||
        (gap.preInstallIncome?.actionId === candidate.actionId &&
          gap.preInstallIncome.stateVersion ===
            context.input.playerView.stateVersion &&
          gap.preInstallIncome.targetDefinitionId ===
            gap.handAnswerDefinitionId &&
          action.type === "play_event" &&
          action.source === gap.preInstallIncome.sourceCardInstanceId &&
          context.input.playerView.own.gripOrHq.some(
            (card) =>
              card.instanceId === gap.preInstallIncome!.targetCardInstanceId &&
              card.definitionId === gap.preInstallIncome!.targetDefinitionId,
          )) ||
        (gap.installCreditPreparation?.actionId === candidate.actionId &&
          gap.installCreditPreparation.stateVersion ===
            context.input.playerView.stateVersion &&
          gap.installCreditPreparation.targetDefinitionId ===
            gap.handAnswerDefinitionId &&
          action.source === gap.installCreditPreparation.sourceCardInstanceId &&
          action.type === "install_card") ||
        (gap.heapRecoveryPreparation?.actionId === candidate.actionId &&
          gap.heapRecoveryPreparation.stateVersion ===
            context.input.playerView.stateVersion &&
          action.type === "activated_card_ability" &&
          action.source === gap.heapRecoveryPreparation.sourceCardInstanceId &&
          action.payload?.cardImplementationEffectKind ===
            "move_top_trash_to_grip" &&
          action.payload.targetCardId ===
            gap.heapRecoveryPreparation.currentTopCardInstanceId) ||
        (action.type === "trigger_ability" &&
          action.payload?.runnerAbility === "change_icebreaker_subtype" &&
          typeof action.payload.selectedSubtype === "string")
      );
    })
    .map((candidate) => ({
      candidate,
      stepValue: memorySupportActionIds.has(candidate.actionId) ? 120 : 130,
    }));
}

/** Ownership and execution must agree about the role of each native variant. */
export function runnerCoverageInstallOffers(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  gap: RunnerCoverageGapSignal,
  rolesForDefinitionId: (definitionId: number) => readonly string[],
) {
  const actions = currentLegalActionsById(input);
  return candidates.flatMap((candidate) => {
    if (
      candidate.semanticActionType !== "install.card" ||
      candidate.actorSide !== "runner" ||
      candidate.stateVersion !== input.playerView.stateVersion ||
      (gap.installActionIds !== undefined &&
        !gap.installActionIds.includes(candidate.actionId))
    )
      return [];
    const action = actions.get(candidate.actionId);
    if (
      !action ||
      action.type !== candidate.actionType ||
      (action.type === "install_card" &&
        candidate.sourceCardInstanceId &&
        candidate.sourceCardInstanceId !== action.source)
    )
      return [];
    const source = runnerInstallSourceInstanceId(candidate, action);
    const definitionId =
      action.runnerProgramSwapQuote !== undefined ||
      !candidate.sourceDefinitionId
        ? runnerInstallTargetDefinitionId(input, candidate)
        : candidate.sourceDefinitionId;
    if (!definitionId) return [];
    const roles = rolesForDefinitionId(definitionId);
    return runnerInstallDefinitionCoversCoverageGap(
      definitionId,
      roles,
      gap.requiredRole,
      action.payload?.selectedSubtype,
    )
      ? [{ candidate, action, roles, source }]
      : [];
  });
}

export function runnerInstallDefinitionCoversCoverageGap(
  definitionId: number,
  roles: readonly string[],
  requiredRole: RunnerCoverageGapSignal["requiredRole"],
  selectedSubtype?: unknown,
): boolean {
  if (
    selectedSubtype !== undefined &&
    (typeof selectedSubtype !== "string" ||
      `breaker_${selectedSubtype}` !== requiredRole)
  ) {
    return false;
  }
  if (runnerRolesCoverCoverageGap(roles, requiredRole)) return true;
  const profile = AI_HINTS_BY_CARD.get(definitionId)?.breakerProfile;
  return (
    profile?.configurableCoverage === true &&
    (profile.coverageCandidates ?? []).some(
      (coverage) => `breaker_${coverage}` === requiredRole,
    )
  );
}

function coverageAcquisitionCandidates(
  context: PlanSchedulerContext,
  gap: RunnerCoverageGapSignal,
  phase: CoverageState["phase"],
): PlanMaterialization["candidates"] {
  const phaseActionIds = new Set(
    runnerCoverageAcquisitionActionIds(gap, phase),
  );
  if (phaseActionIds.size === 0) return [];
  const affordableAlternatives = new Set(
    runnerAffordableCoverageSearchActionIds(
      context.input,
      context.actionCandidates,
      gap,
    ),
  );
  if (gap.answerInHand && affordableAlternatives.size === 0) return [];
  const directSearchIds = new Set(gap.directSearchActionIds);
  const searchSetupIds = new Set(gap.searchEngineSetupActionIds);
  const drawForAnswerIds = new Set(gap.drawForAnswerActionIds);
  // The phase admits an exact acquisition contract. A draw or setup action
  // cannot execute as a search: its continuation has no bound search target.
  return context.actionCandidates
    .filter((candidate) => {
      if (gap.answerInHand && !affordableAlternatives.has(candidate.actionId))
        return false;
      const isCoverageRoute = phaseActionIds.has(candidate.actionId);
      const isDrawRoute = drawForAnswerIds.has(candidate.actionId);
      const displacedByGeneralHandDevelopment =
        context.actionDispositions?.some(
          (disposition) =>
            disposition.actionId === candidate.actionId &&
            disposition.disposition === "explicitly_nonproductive",
        ) ?? false;
      return (
        isCoverageRoute &&
        (directSearchIds.has(candidate.actionId) || gap.deckHasAnswer) &&
        (!displacedByGeneralHandDevelopment ||
          directSearchIds.has(candidate.actionId) ||
          (gap.deckHasAnswer && isDrawRoute))
      );
    })
    .map((candidate) => ({
      candidate,
      stepValue: directSearchIds.has(candidate.actionId)
        ? 100
        : searchSetupIds.has(candidate.actionId)
          ? 80
          : drawForAnswerIds.has(candidate.actionId)
            ? 60 +
              Math.min(
                4,
                Math.max(
                  0,
                  (candidate.semanticActionType === "draw.card"
                    ? 1
                    : (candidate.economyProjection?.cardsDrawn ?? 1)) - 1,
                ),
              ) *
                5
            : 5,
    }));
}

function coverageFundingCandidates(
  context: PlanSchedulerContext,
  gap: RunnerCoverageGapSignal,
): PlanMaterialization["candidates"] {
  if (gap.bankFunding || !gap.answerInHand || (gap.fundingGap ?? 0) <= 0)
    return [];
  const actionIds = new Set(gap.fundingActionIds);
  return context.actionCandidates
    .filter((candidate) => {
      return (
        !context.actionDispositions?.some(
          (disposition) =>
            disposition.actionId === candidate.actionId &&
            disposition.disposition === "explicitly_nonproductive",
        ) &&
        actionIds.has(candidate.actionId) &&
        runnerFundingRouteCandidateIsMaterializable(candidate)
      );
    })
    .map((candidate) => ({
      candidate,
      stepValue:
        40 +
        Math.min(
          gap.fundingGap ?? 0,
          candidate.economyProjection!.netLiquidCreditGain!,
        ),
    }));
}
