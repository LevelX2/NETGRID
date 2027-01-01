import { independentCorpActionFrames } from "./plan-first/corp";
import {
  resolveCorpInvestmentGainWindow,
  bindSelectedCorpInvestmentGain,
} from "../corp/economy/investment-gain-continuation";
import { resolveCorpPaidBreakCountertraceBid } from "../corp/defense/paid-break-countertrace";
import { canTransferAgenda, singleAgendaOpening } from "../plans/corp-strategic-offers";
import { resolveRunnerConsecutiveProgramWindow } from "./runner-program-install-sequence";
import { resolveTraceBaseLinkDieWindow } from "./trace-base-link-die-choice";
import { scoreBluffVariation } from "../corp/score/score-bluff-variation";
import type {
  AiDecisionInput,
  AiDecision,
  AiTurnPlanningDebug,
  LegalAction,
} from "@netgrid/shared";
import type { AiDecisionRuntimeOptions } from "./choose-ai-action";
import type { PlanFirstLiveDependencies } from "./plan-first/contracts";
import { withDecisionLocalCorpPunishRouteQuotes } from "../corp/punish/punish-route-quote-input";
import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";
import {
  PlanningActionSet,
  buildPlanningStateIdentity,
  turnPlanEngineSelectionKey,
} from "../plans/turn-planning-contracts";
import {
  attachActiveRunContext,
  resolveEngineWindow,
} from "./plan-first/windows";
import { visibleSourceDefinitionsByInstanceId } from "./visible-source-definitions";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import {
  reconcileRunnerCentralAccessVariation,
  certifyRunnerCentralAccessVariation,
} from "../plans/runner-central-access-variation";
import {
  residentPlanPortfolioSnapshot,
  rememberResidentPlanPortfolio,
} from "../plans/resident-plan-portfolio-memory";
import {
  createSidePlanRegistry,
  type PlanSchedulerContext,
  type EngineWindowResolution,
  runPlanScheduler,
  type PlanActionDisposition,
  type PlanSchedulerResult,
} from "../plans/plan-scheduler";
import {
  RUNNER_PLAN_PRIORITY_POLICY,
  CORP_PLAN_PRIORITY_POLICY,
} from "../plans/plan-assessment";
import { turnKey } from "./runtime-identifiers";
import {
  resolveCorpLiquidGainWindow,
  bindSelectedCorpLiquidGain,
} from "../corp/economy/liquid-gain-continuation";
import { bindSelectedCorpPunishRoute } from "../corp/punish/punish-selected-route";
import { resolveCorpHardwareTrashWindow } from "./corp-hardware-trash-choice";
import { resolveCorpPunishTraceWindow } from "../corp/punish/punish-trace-binding";
import { resolveCorpSubroutineModeTraceWindow } from "../corp/defense/subroutine-mode-trace-binding";
import { resolveCorpResourceTrashWindow } from "../corp/punish/resource-trash-choice";
import {
  resolvePlanBoundRunnerRunProgramSearchChoice,
  bindSelectedRunnerRunProgramSearch,
} from "../runner/run-window/run-window-program-search-binding";
import {
  resolvePlanBoundRunnerCoverageMultiSearchChoice,
  bindSelectedRunnerCoverageMultiSearchChoice,
} from "../runner/rig-coverage/coverage-multi-search-choice";
import {
  resolvePlanBoundRunnerDelayedProgramSearchChoice,
  resolvePlanBoundRunnerDevelopmentSearchChoice,
  resolvePlanBoundRunnerEventInstallMemoryChoice,
  resolvePlanBoundRunnerProgramTrashChoice,
  bindSelectedRunnerProgramSearchAction,
  bindSelectedRunnerRecoverySearchAction,
  bindSelectedRunnerProgramInstallTrashChoiceContinuation,
  bindSelectedRunnerEventInstallChoiceContinuation,
  bindSelectedRunnerDelayedProgramSearchChoice,
  advanceRunnerDevelopmentSearchChoice,
} from "../runner/hand-development/development-choice-bindings";
import {
  resolvePlanBoundRunnerCoverageSearchSourceChoice,
  bindSelectedCoverageSearchAction,
  bindSelectedRunnerCoverageSearchChoiceContinuation,
} from "../runner/rig-coverage/coverage-bindings";
import {
  resolvePlanBoundRunnerPostBreakStealthLossChoice,
  resolvePlanBoundRunnerBrokenIceVirusCounterChoice,
} from "../runner/run-window/run-window-break-continuation";
import {
  resolvePlanBoundRunnerCostPenaltyContinuation,
  reconcileSelectedRunnerCostPenaltySupportOrigin,
} from "../runner/run-window/run-window-cost-continuation";
import { resolvePlanBoundRunnerHiddenDrawChoice } from "../runner/run-window/run-window-hidden-draw-continuation";
import { resolvePlanBoundRunnerRandomFortChoice } from "../runner/run-window/run-window-random-fort";
import { resolvePlanBoundRunnerSubroutinePayment } from "../runner/run-window/run-window-subroutine-payment";
import {
  resolvePlanBoundCorpArchivesToHqChoice,
  bindSelectedCorpArchivesToHqChoiceContinuation,
} from "../corp/hand-management/hand-choice-bindings";
import { resolvePlanBoundRunnerRunStartExposureReview } from "../runner/run-window/run-window-start-exposure";
import {
  resolvePlanBoundRunnerOptionalRunChoice,
  bindRunnerOptionalRunChoice,
} from "../runner/run-window/run-window-optional-choices";
import {
  resolvePlanBoundRunnerRunStartOrderChoice,
  advanceSelectedRunnerRunStartOrderOrigin,
} from "../runner/run-window/run-window-start-continuation";
import { resolveRunnerFundingDamageChoice } from "../runner/economy/self-damage-funding-continuation";
import {
  resolvePlanBoundRunnerTraceStartFailureChoice,
  resolvePlanBoundRunnerTraceBaseLinkChoice,
  resolvePlanBoundRunnerTraceSuccessCancelChoice,
} from "../runner/run-window/run-window-trace-continuation";
import {
  resolvePlanBoundRunnerVacuumLinkChoice,
  bindSelectedEngineWindowRunnerVacuumLinkOrigin,
} from "../runner/run-window/run-window-vacuum-link-continuation";
import { resolvePlanBoundCorpDelayedSuccessChoice } from "../corp/defense/defense-choice-continuation";
import { runnerContext } from "./plan-first/runner";
import {
  contestedScoreFrame,
  corpContext,
  newScoreFortCandidates,
  withStrategicDefense,
} from "./plan-first/corp";
import { strategicDefenseInvestments } from "../corp/defense/defense-plan-module";
import { contestedScoreCandidates } from "../corp/score/score-discovery";
import {
  type TurnPlannerCutoverResult,
  resolvePreparedTurnPlannerCutover,
} from "../plans/corp-turn-planner-cutover";
import type { CorpPlanDomain } from "../plans/corp-tactical-plan-contracts";
import {
  reconcileCorpCampaignContinuity,
  corpCampaignDescriptors,
} from "../plans/corp-opponent-campaign-continuity";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import {
  buildCorpTurnPlannerShadow,
  prepareCorpTurnPlanner,
} from "../plans/corp-turn-planner-shadow";
import { prepareRunnerTurnPlanner } from "../plans/runner-turn-planner-shadow";
import { bindSelectedRunnerTargetedPreparationChoiceContinuation } from "../run-analysis/runner-run-preparation-choice-binding";
import { bindSelectedCorpScoreChoiceContinuation } from "../corp/score/score-choice-continuation";
import { bindSelectedCorpDeferredAdvanceWindow } from "../corp/score/score-deferred-advance-window";
import {
  bindSelectedCorpDefenseDrawAttempt,
  bindSelectedCorpDefenseHqHold,
} from "../corp/defense/defense-memory";
import { bindSelectedCorpHqOverflowConversion } from "../corp/hand-management/hand-overflow";
import { bindSelectedPlanActionOrigin } from "../runner/run-window/run-window-selected-origin";
import type { RunnerPlanDomain } from "../plans/runner-tactical-plan-contracts";
import { bindSelectedRunnerExposeInformationMemory } from "../runner/expose-information/expose-information-memory";
import { decisionFromScheduler } from "./plan-first/decision";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import { selectResidentPlanPortfolioExecutor } from "../plans/resident-plan-portfolio";
import { createCorpCorePlanModules } from "../plans/corp-core-plan-modules";
import { createCorpTacticalPlanModules } from "../plans/corp-tactical-plan-modules";
import { createMaestroActionModule } from "../plans/maestro-action-module";
import { corpWindowExit } from "../plans/corp-turn-completion";
import { createTurnCompletionPlanModule } from "../plans/turn-completion-plan-module";
import { createRunnerCorePlanModules } from "../plans/runner-core-plan-modules";
import { createRunnerTacticalPlanModules } from "../plans/runner-tactical-plan-modules";
import { rememberStrategicIntentState } from "../strategic-intent-memory";
export type { PlanFirstLiveDependencies } from "./plan-first/contracts";
export { runnerActionDispositions } from "./plan-first/runner-dispositions";
export { runnerDelegatedFundingActionIds } from "./plan-first/runner-dispositions";

export function choosePlanFirstLiveAction(
  decisionInput: AiDecisionInput,
  options: AiDecisionRuntimeOptions,
  dependencies: PlanFirstLiveDependencies,
): AiDecision {
  const quotedInput = withDecisionLocalCorpPunishRouteQuotes(
    decisionInput,
    options.quoteCorpPunishRoute,
  ) as AiDecisionInputWithDeckCapabilities;
  const actionSet = quotedInput.planningRulesContext
    ? new PlanningActionSet(quotedInput.legalActions)
    : undefined;
  const input = actionSet
    ? {
        ...quotedInput,
        planningStateIdentity: buildPlanningStateIdentity(
          quotedInput,
          actionSet,
        ),
      }
    : quotedInput;
  const candidates = attachActiveRunContext(
    input,
    dependencies.buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: input.side,
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    }),
  );
  const previous = reconcileRunnerCentralAccessVariation(
    input as AiDecisionInputWithDeckCapabilities,
    residentPlanPortfolioSnapshot(input),
  );
  const registry =
    input.side === "runner"
      ? createSidePlanRegistry({
          side: "runner",
          priorityPolicy: RUNNER_PLAN_PRIORITY_POLICY,
          modules: currentRunnerPlanModules(options.runnerHandLimitProbe),
        })
      : createSidePlanRegistry({
          side: "corp",
          priorityPolicy: CORP_PLAN_PRIORITY_POLICY,
          modules: currentCorpPlanModules(),
        });
  const windowContext: PlanSchedulerContext = {
    input,
    actionCandidates: candidates,
    turnKey: turnKey(input),
  };
  const planBoundRunnerEventInstallChoice =
    input.side === "runner" &&
    input.playerView.pendingChoice?.continuation?.family ===
      "runner_grip_install_with_temporary_credits";
  const resolveCurrentEngineWindow = (
    schedulerContext: PlanSchedulerContext,
  ): EngineWindowResolution | undefined => {
    if (planBoundRunnerEventInstallChoice) return undefined;
    return (
      resolveRunnerConsecutiveProgramWindow(schedulerContext) ??
      resolveCorpInvestmentGainWindow(schedulerContext, previous) ??
      resolveCorpLiquidGainWindow(schedulerContext, previous) ??
      resolveCorpPunishTraceWindow(schedulerContext, previous) ??
      resolveCorpSubroutineModeTraceWindow(schedulerContext, previous) ??
      resolveCorpPaidBreakCountertraceBid(schedulerContext, previous) ??
      resolveCorpHardwareTrashWindow(schedulerContext.input, previous) ??
      resolveCorpResourceTrashWindow(schedulerContext, previous) ??
      resolvePlanBoundRunnerRunProgramSearchChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerCoverageMultiSearchChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerDelayedProgramSearchChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerDevelopmentSearchChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerCoverageSearchSourceChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerEventInstallMemoryChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerProgramTrashChoice(schedulerContext, previous) ??
      resolvePlanBoundRunnerPostBreakStealthLossChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerCostPenaltyContinuation(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerHiddenDrawChoice(schedulerContext, previous) ??
      resolvePlanBoundRunnerSubroutinePayment(schedulerContext, previous) ??
      resolvePlanBoundRunnerRandomFortChoice(schedulerContext, previous) ??
      resolvePlanBoundCorpArchivesToHqChoice(schedulerContext, previous) ??
      resolvePlanBoundRunnerRunStartExposureReview(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerOptionalRunChoice(schedulerContext, previous) ??
      resolvePlanBoundRunnerRunStartOrderChoice(schedulerContext, previous) ??
      resolveRunnerFundingDamageChoice(schedulerContext, previous) ??
      resolvePlanBoundRunnerTraceStartFailureChoice(
        schedulerContext,
        previous,
      ) ??
      resolveTraceBaseLinkDieWindow(schedulerContext) ??
      resolvePlanBoundRunnerTraceBaseLinkChoice(schedulerContext, previous) ??
      resolvePlanBoundRunnerTraceSuccessCancelChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerBrokenIceVirusCounterChoice(
        schedulerContext,
        previous,
      ) ??
      resolvePlanBoundRunnerVacuumLinkChoice(schedulerContext, previous) ??
      resolvePlanBoundCorpDelayedSuccessChoice(schedulerContext, previous) ??
      resolveEngineWindow(schedulerContext, previous)
    );
  };
  const boundEngineWindow = resolveCurrentEngineWindow(windowContext);
  let context = boundEngineWindow
    ? windowContext
    : input.side === "runner"
      ? runnerContext(input, candidates, dependencies, previous)
      : corpContext(
          input,
          candidates,
          previous,
          dependencies.discardKeepScore,
          options.corpAgendaProbe?.strategy,
          options.corpProtectionOrder,
          options.corpStrategyRequest?.protectionTrial,
          options.corpStrategyRequest?.scope === "portfolio" &&
            options.corpStrategyRequest.context.position.turnSerial > 0,
          options.corpStrategyRequest?.independentActions
            ? {
                developAgenda: true,
                compareDefense: options.corpStrategyRequest.forecast?.compareDefense,
              }
            : undefined,
        );
  rememberCurrentStrategicIntent(input, options);
  let turnPlannerCutover: TurnPlannerCutoverResult | undefined;
  let turnPlanningDebug: AiTurnPlanningDebug | undefined;
  let result = runPlanScheduler({
    context,
    registry,
    ...(previous ? { previousPortfolio: previous } : {}),
    resolveEngineWindow: boundEngineWindow
      ? () => boundEngineWindow
      : resolveCurrentEngineWindow,
  });
  if (result.lane === "engine_window") {
    context.actionDispositions =
      reconcileSelectedEngineWindowActionDispositions({
        dispositions: context.actionDispositions,
        selectedActionId: result.actionId,
        stateVersion: input.playerView.stateVersion,
        origin: result.origin,
        legalActions: input.legalActions,
      });
  }
  if (input.side === "corp" && result.lane === "plan" && context.domain) {
    const domain = context.domain as CorpPlanDomain;
    result.portfolio.campaigns = reconcileCorpCampaignContinuity({
      input,
      previous: previous?.campaigns ?? [],
      descriptors: corpCampaignDescriptors({
        domain,
        portfolio: result.portfolio,
      }),
    });
    const planningInput = input as AiDecisionInputWithDeckCapabilities;
    const hasTurnPlanningContracts =
      planningInput.planningRulesContext !== undefined &&
      planningInput.planningStateIdentity !== undefined;
    if (
      options.corpTurnPlannerMode !== "legacy_compare" &&
      !hasTurnPlanningContracts
    ) {
      throw new PlanResolutionFailure("missing_plan_module_coverage", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((action) => action.type),
        unresolvedActionIds: input.legalActions.map(
          (action) => action.actionId,
        ),
        owner: "rules_contract",
        removalCondition:
          "The productive Corp TurnPlanner requires current planning rules and state identity contracts.",
      });
    }
    if (options.corpTurnPlannerMode === "legacy_compare") {
      if (hasTurnPlanningContracts) {
        const planner = buildCorpTurnPlannerShadow({
          input,
          context,
          registry,
          runtimeResult: result,
          selectedChoicesForDecision: dependencies.selectedChoicesForDecision,
          authorityMode: "shadow",
        });
        turnPlanningDebug = planner?.debug;
      }
    } else {
      if (options.corpStrategyRequest?.followUpOffers)
        options.corpStrategyRequest.plan!.inspect(
          context,
          options.corpStrategyRequest.observation,
          options.corpAgendaProbe?.strategy?.resources?.campaigns,
        );
      const prepared = prepareCorpTurnPlanner({
        input,
        strategicFrames: (fortsOnly) => {
          const sites = options.corpAgendaProbe?.strategy?.sites;
          const contexts: Array<{
            base: PlanSchedulerContext;
            strategy: import("../plans/corp-strategy-probe").CorpStrategyProbe;
            fresh?: string;
          }> = [
            { base: context, strategy: options.corpAgendaProbe!.strategy! },
          ];
          const request = options.corpStrategyRequest;
          // Use a separate owner portfolio for each alternative. Do not edit
          // the incumbent's project, defenses or reservation in place.
          const compareForts = !!(
            request?.independentActions &&
            request.earlyFort &&
            request.compete &&
            input.playerView.own.clicks >= 2 &&
            !domain.scoreProjects.some(
              (p) => p.sameTurnCloseout || p.deadlinePressure,
            )
          );
          if (compareForts) {
            for (const agenda of newScoreFortCandidates(input, domain)) {
              const strategy = {};
              const base = corpContext(
                input,
                candidates,
                previous,
                dependencies.discardKeepScore,
                strategy,
                undefined,
                undefined,
                true,
                { newScoreFortFor: agenda },
              );
              contexts.push({ base, strategy, fresh: agenda });
            }
          }
          if (
            !fortsOnly &&
            sites?.gate === "opening" &&
            request?.earlyFort &&
            request.compete &&
            input.legalActions.some(
              (a) =>
                a.type === "install_card" && a.payload?.placement === "ice",
            )
          ) {
            // Keep the normal economic/defensive decision as incumbent.
            // Only the ordinary prebuild owner can propose an unused site.
            const strategy = {};
            const alternate = corpContext(
              input,
              candidates,
              previous,
              dependencies.discardKeepScore,
              strategy,
              undefined,
              undefined,
              true,
              { earlyFort: true },
            );
            if (
              (alternate.domain as CorpPlanDomain).remoteProjects.some(
                (p) =>
                  !p.scoreLeaseId &&
                  p.cadence.open &&
                  p.need?.capability === "improve_remote_protection_path",
              )
            )
              contexts.push({ base: alternate, strategy });
          }
          if (
            !fortsOnly &&
            sites?.gate === "open" &&
            sites.cadenceOpen &&
            !sites.lease &&
            input.legalActions.some(
              (a) =>
                a.type === "install_card" && a.payload?.placement === "ice",
            )
          ) {
            for (const { server, placement } of sites.sites) {
              if (
                server === sites.target ||
                !(placement === "reusable" || placement === "new")
              )
                continue;
              const strategy = {};
              const alternate = corpContext(
                input,
                candidates,
                previous,
                dependencies.discardKeepScore,
                strategy,
                undefined,
                undefined,
                true,
                { alternativeSite: server },
              );
              if (
                (alternate.domain as CorpPlanDomain).remoteProjects.some(
                  (p) =>
                    p.serverId === server &&
                    p.need?.capability === "improve_remote_protection_path",
                )
              )
                contexts.push({ base: alternate, strategy });
            }
          }
          const review = options.corpStrategyRequest?.plan?.installation;
          const frames: Array<{
            variant: PlanSchedulerContext;
            strategy: import("../plans/corp-strategy-probe").CorpStrategyProbe;
            actionId: string;
            alternativeSite: boolean;
            scoreVariant: boolean;
            ownerModuleId?:
              | "corp.defend_servers"
              | "corp.economy"
              | "corp.hand_and_agenda_management"
              | "corp.execute_punish_sequence"
              | "corp.maestro_action";
          }> = contexts.flatMap(({ base, strategy, fresh }) =>
            strategicDefenseInvestments(
              base,
              base !== context && !fresh,
              review,
              options.corpStrategyRequest?.defenseVariants
                ? "expanded"
                : options.corpStrategyRequest?.earlyDefense
                  ? "opening"
                  : undefined,
              !!options.corpStrategyRequest?.centralDefense,
              fresh
                ? { newScoreFortFor: fresh }
                : compareForts
                  ? "project"
                  : request?.earlyFort &&
                      input.playerView.own.clicks >= 2 &&
                      canTransferAgenda(input)
                    ? singleAgendaOpening(input)
                      ? "opening"
                      : "reuse"
                    : undefined,
            )
              .filter((investment) => {
                if (!fortsOnly) return true;
                return (base.domain as CorpPlanDomain).defenseNeeds.some(
                  (d) =>
                    d.kind === "score_protection_install" &&
                    d.defenseId === investment.defenseId &&
                    d.actionId === investment.actionId &&
                    d.effect === "satisfied",
                );
              })
              .map((investment) => ({
                ...withStrategicDefense(base, strategy, investment),
                actionId: investment.actionId,
                alternativeSite: base !== context && !fresh,
                scoreVariant: false,
              })),
          );
          // Keep the incumbent portfolio intact. Each extra action has to
          // qualify again with its own owner, scheduler and native binding.
          if (!fortsOnly && request?.contestedInstall && request.compete) {
            for (const binding of contestedScoreCandidates(
              input,
              domain.scoreProjects,
              request.independentActions
                ? "development"
                : request.contestedInstall === "earlier",
            )) {
              const frame = contestedScoreFrame(
                input,
                candidates,
                previous,
                dependencies.discardKeepScore,
                binding,
              );
              if (frame)
                frames.push({
                  variant: frame.variant,
                  actionId: binding.actionId,
                  strategy: frame.strategy,
                  alternativeSite: false,
                  scoreVariant: true,
                });
            }
          }
          if (
            !fortsOnly &&
            request?.independentActions &&
            request.compete &&
            result.lane === "plan"
          )
            frames.push(
              ...independentCorpActionFrames(
                context,
                options.corpAgendaProbe!.strategy!,
                new Set([
                  result.route.head.actionId,
                  ...frames.map((f) => f.actionId),
                ]),
              ),
            );
          const schedule = ({
            variant,
            strategy,
            actionId,
            alternativeSite,
            scoreVariant,
            ownerModuleId,
          }: (typeof frames)[number]) => {
            const scheduled = runPlanScheduler({
              context: variant,
              registry,
              ...(previous ? { previousPortfolio: previous } : {}),
              resolveEngineWindow: resolveCurrentEngineWindow,
            });
            if (scheduled.lane !== "plan")
              throw Error("corp_strategy:alternate_window");
            scheduled.portfolio.campaigns = reconcileCorpCampaignContinuity({
              input,
              previous: previous?.campaigns ?? [],
              descriptors: corpCampaignDescriptors({
                domain: variant.domain as CorpPlanDomain,
                portfolio: scheduled.portfolio,
              }),
            });
            return {
              context: variant,
              runtimeResult: scheduled,
              actionId,
              strategy,
              alternativeSite,
              ...(scoreVariant ? { scoreVariant: true as const } : {}),
              ...(ownerModuleId ? { ownerModuleId } : {}),
            };
          };
          const suggestions = frames.map(schedule);
          if (fortsOnly || !request?.independentActions || !request.compete)
            return { suggestions };
          return {
            suggestions,
            // A proposed route may still fail to yield a current start.
            // Cover the remainder of the Engine list after that search.
            independentActions(admitted: ReadonlySet<string>) {
              // Other priorities may lose a comparison. An immediate
              // opponent win is already settled by the campaign owner.
              const losing = new Set(
                (context.actionDispositions ?? [])
                  .filter(
                    (d) =>
                      d.ownerModuleId === "corp.punish_campaign" &&
                      d.evidenceCode ===
                        "removing_runner_agenda_lock_would_immediately_lose",
                  )
                  .map((d) => d.actionId),
              );
              const ids = input.legalActions
                .filter(
                  (a) =>
                    !corpWindowExit(a) &&
                    !admitted.has(a.actionId) &&
                    !losing.has(a.actionId),
                )
                .map((a) => a.actionId);
              if (!ids.length) return [];
              // The direct executor materializes one step for all eligible
              // semantic types. Canonicalize its private frame before that
              // step (and its candidate fingerprints) is constructed.
              const ordered =
                request.searchMethod === "uniform" ||
                request.searchMethod === "guided";
              if (ordered) ids.sort();
              const maestroActionIds = new Set(ids);
              return [
                schedule({
                  variant: {
                    ...context,
                    ...(ordered
                      ? {
                          actionCandidates: [...context.actionCandidates].sort(
                            (a, b) =>
                              a.actionId < b.actionId
                                ? -1
                                : a.actionId > b.actionId
                                  ? 1
                                  : 0,
                          ),
                        }
                      : {}),
                    domain: { ...domain, maestroActionIds },
                    actionDispositions: (
                      context.actionDispositions ?? []
                    ).filter((d) => !maestroActionIds.has(d.actionId)),
                  },
                  strategy: { ...options.corpAgendaProbe!.strategy },
                  actionId: ids[0]!,
                  alternativeSite: false,
                  scoreVariant: false,
                  ownerModuleId: "corp.maestro_action",
                }),
              ];
            },
          };
        },
        ...(options.corpStrategyRequest
          ? { strategyRequest: options.corpStrategyRequest }
          : {}),
        ...(options.corpProjectTrial
          ? { projectTrial: options.corpProjectTrial }
          : {}),
        ...(options.corpScoreReview
          ? { scoreReview: options.corpScoreReview }
          : {}),
        ...(options.corpAgendaProbe
          ? { agendaProbe: options.corpAgendaProbe }
          : {}),
        ...(actionSet ? { actionSet } : {}),
        context,
        registry,
        runtimeResult: result,
        selectedChoicesForDecision: dependencies.selectedChoicesForDecision,
        authorityMode: "cutover",
      });
      if (!prepared) {
        throw new Error("corp_turn_planner_cutover_result_missing");
      }
      turnPlannerCutover = resolvePreparedTurnPlannerCutover({
        input,
        prepared,
        portfolio: result.portfolio,
        candidates,
        rulesContext: planningInput.planningRulesContext!,
        stateIdentity: planningInput.planningStateIdentity!,
        runtimeInstanceId: "corp-turn-planner-runtime-v1",
      });
      const planner = turnPlannerCutover.planner;
      if ("strategyFrame" in planner && planner.strategyFrame) {
        context = planner.strategyFrame.context;
        result = planner.strategyFrame.runtimeResult;
      }
      turnPlanningDebug = turnPlannerCutover.debug;
      result = applyTurnPlannerCutoverSelection(
        input,
        candidates,
        context,
        result,
        turnPlannerCutover,
      );
    }
  }
  if (input.side === "runner" && result.lane === "plan" && context.domain) {
    const planningInput = input as AiDecisionInputWithDeckCapabilities;
    const hasTurnPlanningContracts =
      planningInput.planningRulesContext !== undefined &&
      planningInput.planningStateIdentity !== undefined;
    if (
      options.runnerTurnPlannerMode !== "legacy_compare" &&
      !hasTurnPlanningContracts
    ) {
      throw new PlanResolutionFailure("missing_plan_module_coverage", {
        side: input.side,
        stateVersion: input.playerView.stateVersion,
        timingPoint: input.playerView.timingPoint,
        legalActionTypes: input.legalActions.map((action) => action.type),
        unresolvedActionIds: input.legalActions.map(
          (action) => action.actionId,
        ),
        owner: "rules_contract",
        removalCondition:
          "The productive Runner TurnPlanner requires current planning rules and state identity contracts.",
      });
    }
    const prepared = hasTurnPlanningContracts
      ? prepareRunnerTurnPlanner({
          input,
          ...(actionSet ? { actionSet } : {}),
          context,
          registry,
          runtimeResult: result,
          selectedChoicesForDecision: dependencies.selectedChoicesForDecision,
          authorityMode:
            options.runnerTurnPlannerMode === "legacy_compare"
              ? "shadow"
              : "cutover",
        })
      : undefined;
    if (options.runnerTurnPlannerMode === "legacy_compare") {
      turnPlanningDebug = prepared?.finish().debug;
    } else {
      if (!prepared) {
        throw new Error("runner_turn_planner_cutover_result_missing");
      }
      turnPlannerCutover = resolvePreparedTurnPlannerCutover({
        input,
        prepared,
        portfolio: result.portfolio,
        candidates,
        rulesContext: planningInput.planningRulesContext!,
        stateIdentity: planningInput.planningStateIdentity!,
        runtimeInstanceId: "runner-turn-planner-runtime-v1",
      });
      turnPlanningDebug = turnPlannerCutover.debug;
      result = applyTurnPlannerCutoverSelection(
        input,
        candidates,
        context,
        result,
        turnPlannerCutover,
      );
    }
  }
  bindSelectedCorpPunishRoute(input, result);
  if (!bindSelectedCorpInvestmentGain(input, result, candidates))
    bindSelectedCorpLiquidGain(input, result, candidates);
  bindSelectedCoverageSearchAction(input, result);
  bindSelectedRunnerProgramSearchAction(input, result, candidates);
  bindSelectedRunnerRunProgramSearch(input, result);
  bindSelectedRunnerRecoverySearchAction(input, result, candidates);
  bindSelectedRunnerProgramInstallTrashChoiceContinuation(
    input,
    result,
    dependencies.runnerProgramInstallTrashAssessmentForAction,
  );
  bindSelectedRunnerEventInstallChoiceContinuation(input, result);
  bindSelectedRunnerTargetedPreparationChoiceContinuation(
    input,
    result,
    candidates,
  );
  bindSelectedCorpScoreChoiceContinuation(
    input,
    result,
    dependencies.discardKeepScore,
  );
  bindSelectedCorpDeferredAdvanceWindow(input, result);
  bindSelectedCorpDefenseDrawAttempt(input, result);
  bindSelectedCorpHqOverflowConversion(input, result);
  bindSelectedCorpArchivesToHqChoiceContinuation(
    input,
    result,
    candidates,
    dependencies.discardKeepScore,
  );
  bindSelectedCorpDefenseHqHold(input, result);
  bindSelectedPlanActionOrigin(
    input,
    result,
    candidates,
    input.side === "runner"
      ? (context.domain as RunnerPlanDomain | undefined)?.runTargetEvaluations
      : undefined,
  );
  bindSelectedRunnerExposeInformationMemory(input, result);
  bindSelectedEngineWindowRunnerVacuumLinkOrigin(input, result, previous);
  reconcileSelectedRunnerCostPenaltySupportOrigin(input, result, previous);
  bindRunnerOptionalRunChoice(
    input,
    result,
    previous,
    candidates,
    dependencies.discardKeepScore,
  );
  bindSelectedRunnerCoverageMultiSearchChoice(input, result);
  bindSelectedRunnerDelayedProgramSearchChoice(
    input,
    result,
    dependencies.runnerProgramInstallTrashAssessmentForCard,
  );
  const runnerAccessVariation =
    options.runnerCentralAccessVariation === true &&
    input.side === "runner" &&
    turnPlannerCutover
      ? certifyRunnerCentralAccessVariation({
          input,
          cutover: turnPlannerCutover,
          previous,
          runTargets: (context.domain as RunnerPlanDomain).runTargetEvaluations,
        })
      : undefined;
  const decision = decisionFromScheduler(
    input,
    candidates,
    context,
    result,
    registry,
    dependencies,
    options,
    turnPlanningDebug,
    runnerAccessVariation,
    input.side === "corp" &&
      result.lane === "plan" &&
      turnPlannerCutover &&
      turnPlannerCutover.head.currentBinding.actionId ===
        result.route.head.actionId &&
      previous?.turnPlanCommitment?.status !== "active"
      ? scoreBluffVariation(
          input,
          turnPlannerCutover,
          (context.domain as CorpPlanDomain).scoreProjects,
          options,
        )
      : undefined,
  );
  const probe = options.corpAgendaProbe;
  if (probe && input.side === "corp") {
    if (probe.resolution) throw Error("corp_study:duplicate_resolution");
    if (result.lane === "engine_window") {
      probe.resolution = { kind: "engine_window" };
    } else if (turnPlannerCutover) {
      const { head, lease, continued, replanReason, selectedPlanInstanceId } =
        turnPlannerCutover;
      if (probe.strategy) {
        const { commitment } = turnPlannerCutover;
        if (
          lease.commitmentId !== commitment.commitmentId ||
          commitment.side !== "corp"
        )
          throw Error("corp_strategy:commitment_binding");
        const deadline = "bindingDeadline" in turnPlannerCutover.planner
          ? turnPlannerCutover.planner.bindingDeadline : undefined;
        probe.strategy.binding = {
          ...(deadline?.kind === "second_central" &&
          replanReason === "urgent_interrupt" &&
          turnPlannerCutover.continuationDiagnostic?.evidenceCodes.includes(
            "funded_second_central_deadline",
          )
            ? { interruption: {
                candidate: deadline.candidateId,
                service: deadline.defenseId,
                fort: deadline.targetServerId,
                credits: deadline.requiredCredits,
                clicks: deadline.requiredClicks,
              } }
            : {}),
          previous: previous?.turnPlanCommitment?.commitmentId ?? null,
          current: commitment.commitmentId,
          predecessor: commitment.predecessorCommitmentId ?? null,
          node: lease.nodeId,
        };
      }
      probe.resolution = {
        kind: "plan",
        continuation: continued === true,
        ...(replanReason ? { replan: replanReason } : {}),
        planId: selectedPlanInstanceId,
        candidateId: head.candidateId,
        stepId: result.route.head.stepId,
        routeKey: lease.routeKey,
        actionId: result.route.head.actionId,
        stateVersion: lease.stateIdentity.stateVersion,
      };
    }
  }
  if (result.lane === "plan" && decision.engineCommand) {
    const lease = result.portfolio.turnPlanExecutionLease;
    if (lease?.stateIdentity.stateVersion === input.playerView.stateVersion) {
      lease.engineSelectionKey = turnPlanEngineSelectionKey(
        decision.engineCommand,
      );
      if (
        runnerAccessVariation &&
        decision.selectionKind === "engine_randomized_turn_plan_selection"
      ) {
        result.portfolio.pendingRunnerCentralAccessVariation = {
          engineSelectionKey: lease.engineSelectionKey,
          origins: runnerAccessVariation.origins,
        };
      }
    }
  }
  bindSelectedRunnerCoverageSearchChoiceContinuation(
    input,
    result,
    decision,
    dependencies.runnerProgramInstallTrashAssessmentForCard,
  );
  advanceSelectedRunnerRunStartOrderOrigin(input, result, previous);
  advanceRunnerDevelopmentSearchChoice(input, result, decision, previous);
  if (
    options.persistTacticalPlanMemory !== false &&
    result.portfolio &&
    result.portfolio.stateVersion === input.playerView.stateVersion
  ) {
    rememberResidentPlanPortfolio(input, result.portfolio);
  }
  return decision;
}

export function reconcileSelectedTurnPlannerActionDispositions(params: {
  dispositions: readonly PlanActionDisposition[] | undefined;
  selectedActionId: string;
  stateVersion: number;
  lease: TurnPlannerCutoverResult["lease"];
}): readonly PlanActionDisposition[] {
  if (
    params.lease.currentBinding.actionId !== params.selectedActionId ||
    params.lease.currentBinding.stateVersion !== params.stateVersion ||
    params.lease.stateIdentity.stateVersion !== params.stateVersion
  ) {
    throw new Error("turn_planner_selected_action_binding_mismatch");
  }
  return (params.dispositions ?? []).filter(
    (disposition) => disposition.actionId !== params.selectedActionId,
  );
}

export function reconcileSelectedEngineWindowActionDispositions(params: {
  dispositions: readonly PlanActionDisposition[] | undefined;
  selectedActionId: string;
  stateVersion: number;
  origin: EngineWindowResolution["origin"];
  legalActions: readonly LegalAction[];
}): readonly PlanActionDisposition[] {
  const selectedAction = params.legalActions.find(
    (action) => action.actionId === params.selectedActionId,
  );
  if (
    !selectedAction ||
    selectedAction.expiresAtStateVersion !== params.stateVersion ||
    params.origin.stateVersion !== params.stateVersion
  ) {
    throw new Error("engine_window_selected_action_binding_mismatch");
  }
  return (params.dispositions ?? []).filter(
    (disposition) => disposition.actionId !== params.selectedActionId,
  );
}

function applyTurnPlannerCutoverSelection(
  input: AiDecisionInput,
  candidates: readonly ActionSemanticCandidate[],
  context: PlanSchedulerContext,
  result: Extract<PlanSchedulerResult, { lane: "plan" }>,
  cutover: TurnPlannerCutoverResult,
): Extract<PlanSchedulerResult, { lane: "plan" }> {
  const binding = cutover.planner.headBindings.find(
    (entry) => entry.candidateId === cutover.head.candidateId,
  );
  const candidate = candidates.find(
    (entry) => entry.actionId === cutover.head.currentBinding.actionId,
  );
  const legalAction = input.legalActions.find(
    (action) => action.actionId === cutover.head.currentBinding.actionId,
  );
  if (
    !binding ||
    binding.planInstanceId !== cutover.selectedPlanInstanceId ||
    !candidate ||
    !legalAction ||
    candidate.stateVersion !== input.playerView.stateVersion ||
    legalAction.expiresAtStateVersion !== input.playerView.stateVersion
  ) {
    throw new PlanResolutionFailure("missing_plan_module_coverage", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      unresolvedActionIds: [cutover.head.currentBinding.actionId],
      owner: "plan_registry",
      removalCondition: `Bind the ${input.side} TurnPlanner winner to its exact current plan instance, semantic candidate and LegalAction witness.`,
    });
  }
  context.actionDispositions = reconcileSelectedTurnPlannerActionDispositions({
    dispositions: context.actionDispositions,
    selectedActionId: legalAction.actionId,
    stateVersion: input.playerView.stateVersion,
    lease: cutover.lease,
  });
  const portfolio = selectResidentPlanPortfolioExecutor({
    portfolio: result.portfolio,
    selectedExecutorInstanceId: cutover.selectedPlanInstanceId,
    timingPoint: input.playerView.timingPoint,
    reason:
      result.portfolio.executorInstanceId === cutover.selectedPlanInstanceId
        ? "executor_selected"
        : "preempted_by_validated_value",
  });
  portfolio.turnPlanCommitment = structuredClone(cutover.commitment);
  portfolio.turnPlanExecutionLease = structuredClone(cutover.lease);
  return {
    lane: "plan",
    route: {
      planInstanceId: cutover.selectedPlanInstanceId,
      step: structuredClone(binding.step),
      head: {
        planInstanceId: cutover.selectedPlanInstanceId,
        stepId: binding.step.stepId,
        actionId: legalAction.actionId,
        actionType: legalAction.type,
        semanticActionType: candidate.semanticActionType,
        stateVersion: input.playerView.stateVersion,
        ...(binding.step.target
          ? { target: structuredClone(binding.step.target) }
          : {}),
      },
      ...(binding.continuation
        ? { continuation: structuredClone(binding.continuation) }
        : {}),
    },
    selectedAssessment: structuredClone(binding.assessment),
    portfolio,
    ...(result.engineRandomizedIceInstallNearTie?.candidates.some(
      (entry) => entry.actionId === legalAction.actionId,
    )
      ? {
          engineRandomizedIceInstallNearTie: structuredClone(
            result.engineRandomizedIceInstallNearTie,
          ),
        }
      : {}),
    diagnostics: [
      ...result.diagnostics,
      {
        stage: "select",
        code: `${input.side}_turn_planner_cutover_winner`,
        instanceId: cutover.selectedPlanInstanceId,
        moduleId: cutover.head.moduleId,
        priorityClass: cutover.head.priorityClass,
      },
      ...(cutover.replanReason
        ? [
            {
              stage: "reconcile" as const,
              code: `${input.side}_turn_plan_replanned:${cutover.replanReason}`,
              instanceId: cutover.selectedPlanInstanceId,
              moduleId: cutover.head.moduleId,
            },
          ]
        : []),
    ],
  };
}

function currentCorpPlanModules() {
  return [
    ...createCorpCorePlanModules(),
    ...createCorpTacticalPlanModules(),
    createTurnCompletionPlanModule("corp"),
    createMaestroActionModule(),
  ];
}

function currentRunnerPlanModules(
  probe: AiDecisionRuntimeOptions["runnerHandLimitProbe"],
) {
  return [
    ...createRunnerCorePlanModules(),
    ...createRunnerTacticalPlanModules(probe),
    createTurnCompletionPlanModule("runner"),
  ];
}

function rememberCurrentStrategicIntent(
  input: AiDecisionInput,
  options: AiDecisionRuntimeOptions,
): void {
  if (options.persistTacticalPlanMemory === false) return;
  const strategicIntent = (input as AiDecisionInputWithDeckCapabilities)
    .ownStrategicIntentState;
  if (strategicIntent) rememberStrategicIntentState(input, strategicIntent);
}

function recentServerAccessCount(
  input: AiDecisionInput,
  serverId: string,
): number {
  const normalizedServer = serverId === "rd" ? "r&d" : serverId;
  return input.eventTail.slice(-30).filter((event) => {
    if (event.type !== "access_card") return false;
    const payload = event.publicPayload as Record<string, unknown>;
    const eventServer = String(
      payload.serverId ??
        payload.serverLabel ??
        (payload.targets as Record<string, unknown> | undefined)?.serverLabel ??
        "",
    ).toLowerCase();
    return (
      eventServer === serverId.toLowerCase() || eventServer === normalizedServer
    );
  }).length;
}
