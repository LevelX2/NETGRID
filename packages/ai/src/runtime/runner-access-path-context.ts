import { visibleInstalledRoot } from "./visible-server-cards";
import { decisionDerivedValue } from "../decision-derived-cache";
import { breakerIdForEncounterAction } from "./encounter-action";
import {
  runnerGeneralCreditsAfterCompletedPath,
  runnerRunPathCreditBudgetAfterEncounter,
} from "../run-analysis/visible-run-credit-budget";

import { currentRunPathContext } from "../run-analysis/current-run-path-context";
import { fixedFullBreakWear } from "../run-analysis/breaker-wear";
import { requiresBreakerSourceQuote } from "../actions/runner-run-action-quote";
import { currentMaintenanceBreakFacts } from "../actions/maintenance-break-facts";
import { completeEncounterBreakerPayment } from "../runner/run-window/run-window-encounter-payment";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";

import type { assessKnownRezzedIcePath } from "../visible-run-analysis";
import {
  assessRandomBreakOrDamageRiskForVisibleRunPath,
  randomBreakOrDamageRiskCanCarryRunPath,
} from "../actions/risk-action-projection";
import { projectKnownRemoteTrashCommitment } from "../decision/known-remote-access-commitment";
import {
  isVisiblePayEndRunSubroutine,
  isVisibleDirectDamageSubroutine,
  isVisibleRunnerCreditLossSubroutine,
  visibleRunnerCreditLossAmount,
} from "../run-analysis/visible-subroutine-semantics";
import {
  currentEncounterUnbrokenSubroutineIndexes,
  currentRunRemainingIce,
} from "./current-encounter";
import { currentEncounterRequiresDamagePreservingBreak } from "./current-encounter-damage";
import {
  knownPathAfterDamageBudget,
  runnerConfirmedDamageRequiredHandFloor,
  runnerVisibleLethalIceDamageAssessment,
} from "../runner-damage-threat-assessment";
import {
  currentEncounterMitigationForAction,
  encounterMitigationEvidence,
} from "./runner-encounter-mitigation";
import { runnerRigAfterEncounter } from "./runner-rig-after-encounter";
import { encounterRunRemainderEffectAssessment } from "./runner-run-remainder-effect-assessment";
import {
  isEndRunSubroutine,
  isUnacceptableImmediateSafetyThreatSubroutine,
  type VisibleEncounterSubroutine,
} from "./encounter-subroutine";
import {
  runnerEncounterPaymentForAction,
  type RunnerEncounterPaymentProjection,
  spendRunnerEncounterActionCost,
  spendRunnerEncounterGeneralCost,
  loseRunnerEncounterCredits,
} from "./runner-encounter-credit-budget";
import type {
  RunnerEncounterActionConstraint,
  RunnerEncounterBreakAccessAssessment,
} from "./runner-encounter-action-exclusion";

type KnownIcePathAssessment = ReturnType<typeof assessKnownRezzedIcePath>;
type VisibleServer = AiDecisionInput["playerView"]["servers"][number];

export type RunnerAccessPathContextDependencies = {
  breakSubroutineIndexesForAction: (action: LegalAction) => Set<number>;
  currentEncounteredIceCard: (
    input: AiDecisionInput,
  ) => VisibleCard | undefined;
  actionCreditCost: (action: LegalAction) => number;
  assessKnownRezzedIcePath: typeof assessKnownRezzedIcePath;
  knownIcePathReason: (
    assessment: KnownIcePathAssessment,
    serverId: string,
  ) => string;
  isRemoteServerTarget: (serverId: string | undefined) => boolean;
  definitionType: (definitionId: number) => string | undefined;
  remoteRootTrashCost: (
    card: VisibleServer["root"][number],
  ) => number | undefined;
};

export function createRunnerAccessPathContext(
  dependencies: RunnerAccessPathContextDependencies,
): {
  breakAccessPathAssessment: (
    input: AiDecisionInput,
    action: LegalAction,
    requiredHandFloor?: number,
  ) => RunnerEncounterBreakAccessAssessment;
  encounterRemotePayoffAfterBreakAssessment: (
    input: AiDecisionInput,
    server: VisibleServer,
    targetSubroutines: VisibleEncounterSubroutine[],
    creditsAfterAccessPath: number,
    remainingCurrentEndRunAfterBreak: number,
  ) => {
    blocksBreak: boolean;
    evidence: string[];
    constraint?: RunnerEncounterActionConstraint;
  };
} {
  const encounterRemotePayoffAfterBreakAssessment = (
    input: AiDecisionInput,
    server: VisibleServer,
    targetSubroutines: VisibleEncounterSubroutine[],
    creditsAfterAccessPath: number,
    remainingCurrentEndRunAfterBreak: number,
  ): {
    blocksBreak: boolean;
    evidence: string[];
    constraint?: RunnerEncounterActionConstraint;
  } => {
    if (!dependencies.isRemoteServerTarget(server.id))
      return { blocksBreak: false, evidence: [] };
    if (targetSubroutines.length <= 0)
      return { blocksBreak: false, evidence: [] };
    if (remainingCurrentEndRunAfterBreak > 0)
      return { blocksBreak: false, evidence: [] };
    if (
      targetSubroutines.some((subroutine) =>
        isUnacceptableImmediateSafetyThreatSubroutine(input, subroutine),
      ) ||
      (currentEncounterRequiresDamagePreservingBreak(input) &&
        targetSubroutines.some(
          (subroutine) =>
            isVisibleDirectDamageSubroutine(subroutine) &&
            (subroutine.amount ?? 0) > 0,
        ))
    )
      return { blocksBreak: false, evidence: [] };
    if (!targetSubroutines.every(isEndRunSubroutine))
      return { blocksBreak: false, evidence: [] };

    const fortTrash = input.playerView.run?.successfulRunFortIceTrashQuote;
    if (fortTrash?.serverId === server.id && fortTrash.rezzedIceCount > 0)
      return {
        blocksBreak: false,
        evidence: ["encounter_remote_payoff:fort_ice_trash_replacement"],
      };

    const evidenceBase = [
      "encounter_remote_payoff_check:true",
      "encounter_remote_payoff_blocked:true",
      `encounter_remote_target:${server.id}`,
      `encounter_credits_after_access_path:${creditsAfterAccessPath}`,
    ];
    if (server.root.length === 0)
      return {
        blocksBreak: true,
        evidence: [...evidenceBase, "encounter_remote_payoff:no_root"],
      };

    const unknownRootCount = server.root.filter(
      (card) => !card.known || typeof card.definitionId !== "number",
    ).length;
    if (unknownRootCount > 0) return { blocksBreak: false, evidence: [] };

    const hasKnownAgenda = server.root.some((card) => {
      const definitionId = card.definitionId;
      return (
        card.known &&
        (card.type === "agenda" ||
          (definitionId !== undefined &&
            dependencies.definitionType(definitionId) === "agenda"))
      );
    });
    if (hasKnownAgenda) return { blocksBreak: false, evidence: [] };

    const hasAdvancedKnownRoot = server.root.some(
      (card) => card.known && (card.advancementCounters ?? 0) > 0,
    );
    if (hasAdvancedKnownRoot) return { blocksBreak: false, evidence: [] };

    const trashableRoots = server.root
      .flatMap((card) => {
        const type = card.definitionId
          ? dependencies.definitionType(card.definitionId)
          : card.type;
        const trashCost = dependencies.remoteRootTrashCost(card);
        return (type === "asset" || type === "upgrade") &&
          trashCost !== undefined &&
          card.definitionId
          ? [{ card, definitionId: card.definitionId, type, trashCost }]
          : [];
      })
      .sort(
        (left, right) =>
          left.trashCost - right.trashCost ||
          left.card.instanceId.localeCompare(right.card.instanceId),
      );
    const cheapestTrashRoot = trashableRoots[0];
    if (!cheapestTrashRoot)
      return {
        blocksBreak: true,
        evidence: [...evidenceBase, "encounter_remote_payoff:known_low_value"],
      };

    const projectTrash = (root: (typeof trashableRoots)[number]) =>
      projectKnownRemoteTrashCommitment(input, {
        serverId: server.id,
        definitionId: root.definitionId,
        rootType: root.type,
        trashCost: root.trashCost,
        creditsAfterPath: creditsAfterAccessPath,
        visibleCard: root.card,
      });
    const trashProjection = projectTrash(cheapestTrashRoot);
    if (
      !trashProjection.knownNoCurrentPayoff ||
      trashableRoots
        .slice(1)
        .some((root) => !projectTrash(root).knownNoCurrentPayoff)
    )
      return { blocksBreak: false, evidence: [] };

    return {
      blocksBreak: true,
      evidence: [
        ...evidenceBase,
        "encounter_remote_payoff:known_no_current_payoff",
        `encounter_remote_root_trash_cost:${cheapestTrashRoot.trashCost}`,
        `encounter_remote_trash_decision:${trashProjection.accessDecision}`,
        ...(trashProjection.declineReason
          ? [
              `encounter_remote_trash_decline_reason:${trashProjection.declineReason}`,
            ]
          : []),
      ],
      ...(trashProjection.declineReason === "reserve_would_break"
        ? { constraint: "remote_payoff_reserve" as const }
        : trashProjection.declineReason === "low_value_target"
          ? { constraint: "remote_single_target_value" as const }
          : {}),
    };
  };

  const continuationOfferCache = Symbol("runner encounter continuation offers");
  function continuationOffers(input: AiDecisionInput) {
    return decisionDerivedValue(input, continuationOfferCache, () => {
      type Offer = {
        action: LegalAction;
        ordinal: number;
        paymentBreaker: string | undefined;
      } & (
        | { parsed: true; indexes: readonly number[] }
        | { parsed: false; error: unknown }
      );
      const byIndex = new Map<number, Offer[]>();
      const requiringValidation: Offer[] = [];
      const maintenanceByOffer = new Map<
        LegalAction,
        ReturnType<typeof currentMaintenanceBreakFacts>
      >();
      for (const [ordinal, action] of input.legalActions.entries()) {
        if (
          action.type !== "break_subroutine" ||
          action.choiceRequirements?.length ||
          requiresBreakerSourceQuote(input, action)
        )
          continue;
        const binding = {
          action,
          ordinal,
          paymentBreaker: breakerIdForEncounterAction(action),
        };
        let indexes: number[];
        try {
          indexes = [...dependencies.breakSubroutineIndexesForAction(action)];
        } catch (error) {
          // Keep the original error at the point where this node examines
          // its offer, not an earlier node where the source is consumed.
          requiringValidation.push({ ...binding, parsed: false, error });
          continue;
        }
        const offer: Offer = { ...binding, parsed: true, indexes };
        if (
          action.costs.some(
            (cost) => cost.maintenanceSourceCardId !== undefined,
          )
        )
          requiringValidation.push(offer);
        for (const index of indexes) {
          const offers = byIndex.get(index);
          if (offers) offers.push(offer);
          else byIndex.set(index, [offer]);
        }
      }
      return {
        candidatesFor(indexes: Iterable<number>) {
          const offers = new Set(requiringValidation);
          for (const index of indexes) {
            for (const offer of byIndex.get(index) ?? []) offers.add(offer);
          }
          // Preserve original Engine order and therefore the DFS's tie order.
          return [...offers].sort((a, b) => a.ordinal - b.ordinal);
        },
        maintenanceFor(action: LegalAction) {
          if (!maintenanceByOffer.has(action)) {
            maintenanceByOffer.set(
              action,
              currentMaintenanceBreakFacts(input, action),
            );
          }
          return maintenanceByOffer.get(action);
        },
      };
    });
  }

  const breakAccessPathAssessment = (
    input: AiDecisionInput,
    action: LegalAction,
    requiredHandFloor?: number,
  ): RunnerEncounterBreakAccessAssessment => {
    // Payment windows resume an already selected break. They expose no ordinary
    // encounter continuation; the cost-continuation owner validates the exact
    // original action, window and plan binding before it can execute.
    if (action.payload?.runnerCostPenaltySupportContinuation === true) {
      return {
        canPreserveAccessPath: true,
        evidence: ["break_access_path_owned_by_bound_payment_continuation"],
      };
    }
    const run = input.playerView.run;
    if (run?.position?.kind !== "ice")
      return { canPreserveAccessPath: true, evidence: [] };
    const server = input.playerView.servers.find(
      (candidate) => candidate.id === run.position?.serverId,
    );
    if (!server) return { canPreserveAccessPath: true, evidence: [] };

    const breakIndexes = dependencies.breakSubroutineIndexesForAction(action);
    const quote =
      dependencies.currentEncounteredIceCard(input)?.effectiveRunQuote;
    const targetSubroutines = [...breakIndexes]
      .map((index) => quote?.subroutines[index])
      .filter((subroutine): subroutine is NonNullable<typeof subroutine> =>
        Boolean(subroutine),
      );
    const mitigation = currentEncounterMitigationForAction(
      input,
      action,
      requiredHandFloor,
    );
    if (mitigation) {
      return {
        canPreserveAccessPath: mitigation.supportsCurrentAction,
        evidence: [
          ...encounterMitigationEvidence(mitigation),
          `break_matches_mitigation_targets:${mitigation.supportsCurrentAction}`,
        ],
      };
    }
    if (
      targetSubroutines.some((subroutine) =>
        isUnacceptableImmediateSafetyThreatSubroutine(
          input,
          subroutine,
          requiredHandFloor,
        ),
      ) ||
      (currentEncounterRequiresDamagePreservingBreak(
        input,
        requiredHandFloor,
      ) &&
        targetSubroutines.some(
          (subroutine) =>
            isVisibleDirectDamageSubroutine(subroutine) &&
            (subroutine.amount ?? 0) > 0,
        ))
    )
      return {
        canPreserveAccessPath: true,
        evidence: ["break_preserves_immediate_safety:true"],
      };

    if (requiresBreakerSourceQuote(input, action)) {
      const payment = completeEncounterBreakerPayment(input, action);
      const after = payment?.continuationInput;
      if (!payment || !after)
        return {
          canPreserveAccessPath: false,
          evidence: ["break_current_source_state_fact_unavailable"],
        };
      const nextServer = after.playerView.servers.find(
        (s) => s.id === server.id,
      );
      if (!nextServer)
        return {
          canPreserveAccessPath: false,
          evidence: ["break_current_source_server_fact_unavailable"],
        };
      const path = dependencies.assessKnownRezzedIcePath(
        currentRunRemainingIce(after),
        payment.rig,
        payment.budget,
        visibleInstalledRoot(nextServer),
        after.playerView.opponent.credits,
        currentRunPathContext(after),
      );
      if (!path.canReachAccess)
        return {
          canPreserveAccessPath: false,
          evidence: [dependencies.knownIcePathReason(path, server.id)],
        };
      const remotePayoff = encounterRemotePayoffAfterBreakAssessment(
        after,
        nextServer,
        targetSubroutines,
        runnerGeneralCreditsAfterCompletedPath(path.creditBudgetAfterPath),
        0,
      );
      return {
        canPreserveAccessPath: !remotePayoff.blocksBreak,
        evidence: [
          "break_after_native_source_costs",
          ...remotePayoff.evidence,
          dependencies.knownIcePathReason(path, server.id),
        ],
        ...(remotePayoff.constraint
          ? { constraint: remotePayoff.constraint }
          : {}),
      };
    }
    const breakPayment = runnerEncounterPaymentForAction(input, action);
    const maintenance = currentMaintenanceBreakFacts(input, action);
    if (
      action.costs.some((cost) => cost.maintenanceSourceCardId !== undefined) &&
      !maintenance
    )
      return {
        canPreserveAccessPath: false,
        evidence: ["break_current_source_state_fact_unavailable"],
      };
    const consumedSourceIds = new Set(
      maintenance
        ? [maintenance.sourceCardInstanceId]
        : action.payload?.breakerReturnsToGripOnBreak === true
          ? [action.source]
          : [],
    );
    const unbrokenIndexes = currentEncounterUnbrokenSubroutineIndexes(input);
    const remainingSubroutinesAfterBreak =
      quote && breakIndexes.size > 0
        ? quote.subroutines.filter(
            (_, index) =>
              unbrokenIndexes.has(index) && !breakIndexes.has(index),
          )
        : [];
    const remainingHardEndRunAfterBreak = remainingSubroutinesAfterBreak.filter(
      (subroutine) =>
        isEndRunSubroutine(subroutine) &&
        !isVisiblePayEndRunSubroutine(subroutine),
    ).length;
    const remainingPayEndRunSubroutines = remainingSubroutinesAfterBreak.filter(
      isVisiblePayEndRunSubroutine,
    );
    const resolveRemainingPayments = (
      initialBudget: RunnerEncounterPaymentProjection["budget"],
      unbroken: ReadonlySet<number>,
    ) => {
      let budget = initialBudget;
      for (const [index, subroutine] of (quote?.subroutines ?? []).entries()) {
        if (!unbroken.has(index)) continue;
        if (isVisibleRunnerCreditLossSubroutine(subroutine))
          budget = loseRunnerEncounterCredits(
            budget,
            visibleRunnerCreditLossAmount(subroutine),
          );
        if (isVisiblePayEndRunSubroutine(subroutine)) {
          const payment = spendRunnerEncounterGeneralCost(
            budget,
            subroutine.amount ?? 0,
          );
          if (!payment.affordable) return { affordable: false, budget };
          budget = payment.budget;
        }
      }
      return { affordable: true, budget };
    };
    const conditionalEndRunPayment = resolveRemainingPayments(
      breakPayment.budget,
      new Set([...unbrokenIndexes].filter((index) => !breakIndexes.has(index))),
    );
    const budgetAfterBreak = conditionalEndRunPayment.affordable
      ? conditionalEndRunPayment.budget
      : breakPayment.budget;
    const creditsAfterBreak = budgetAfterBreak.credits;
    const remainingCurrentEndRunAfterBreak =
      remainingHardEndRunAfterBreak +
      (conditionalEndRunPayment.affordable
        ? 0
        : remainingPayEndRunSubroutines.length);
    const futureIce = currentRunRemainingIce(input);
    const futureRig = runnerRigAfterEncounter(
      input.playerView.own.rig ?? [],
      {},
      [...consumedSourceIds],
    );
    const currentIce = dependencies.currentEncounteredIceCard(input);
    const damageIce =
      currentIce && quote
        ? [
            ...futureIce,
            {
              ...currentIce,
              effectiveRunQuote: {
                ...quote,
                subroutines: remainingSubroutinesAfterBreak,
              },
            },
          ]
        : futureIce;
    const pathAfterDamageBudget = (
      path: KnownIcePathAssessment,
      rig = futureRig,
    ) => {
      if (!path.knownPathBlockedOnlyByDamage) return path;
      return knownPathAfterDamageBudget(
        path,
        !runnerVisibleLethalIceDamageAssessment(
          {
            ...input,
            playerView: {
              ...input.playerView,
              own: { ...input.playerView.own, rig },
            },
          },
          damageIce,
          {
            generalCredits: runnerGeneralCreditsAfterCompletedPath(
              path.creditBudgetAfterPath,
            ),
            ...(path.paidSubroutineBreaks
              ? { paidSubroutineBreaks: path.paidSubroutineBreaks }
              : {}),
            deferredNextEncounterDamage: path.deferredNextEncounterDamage,
            requiredHandFloor:
              requiredHandFloor ??
              runnerConfirmedDamageRequiredHandFloor(input),
            ...(path.fullyBrokenIceInstanceIds
              ? { fullyBrokenIceInstanceIds: path.fullyBrokenIceInstanceIds }
              : {}),
          },
        ),
      );
    };
    const conditionalEndRunIndexes = new Set(
      quote?.subroutines.flatMap((subroutine, index) =>
        unbrokenIndexes.has(index) &&
        !breakIndexes.has(index) &&
        isVisiblePayEndRunSubroutine(subroutine)
          ? [index]
          : [],
      ) ?? [],
    );
    const remainingForcedIndexes = new Set(
      quote?.subroutines.flatMap((subroutine, index) => {
        if (!unbrokenIndexes.has(index) || breakIndexes.has(index)) return [];
        if (
          isEndRunSubroutine(subroutine) &&
          !isVisiblePayEndRunSubroutine(subroutine)
        )
          return [index];
        if (
          !subroutine.unbrokenRunEffect ||
          isVisibleDirectDamageSubroutine(subroutine)
        )
          return [];
        const boundBreak = input.legalActions.find(
          (candidate) =>
            candidate.type === "break_subroutine" &&
            dependencies.breakSubroutineIndexesForAction(candidate).has(index),
        );
        return boundBreak &&
          encounterRunRemainderEffectAssessment(input, boundBreak).mustBreak
          ? [index]
          : [];
      }) ?? [],
    );
    const assessFuturePath = (
      budget: RunnerEncounterPaymentProjection["budget"],
      consumed: ReadonlySet<string> = consumedSourceIds,
      fullBreakSource: string | null = remainingSubroutinesAfterBreak.length
        ? null
        : (action.source ?? null),
    ) => {
      const rig = runnerRigAfterEncounter(
        input.playerView.own.rig ?? [],
        {},
        [...consumed],
        fixedFullBreakWear(input, currentIce, unbrokenIndexes, fullBreakSource),
      );
      return pathAfterDamageBudget(
        dependencies.assessKnownRezzedIcePath(
          futureIce,
          rig,
          runnerRunPathCreditBudgetAfterEncounter(budget),
          visibleInstalledRoot(server),
          input.playerView.opponent.credits,
          {
            ...currentRunPathContext(input),
            quoteNextEncounterDamageForHandBudget: true,
          },
        ),
        rig,
      );
    };
    let forcedContinuationPath: KnownIcePathAssessment | undefined;
    if (
      remainingForcedIndexes.size > 0 ||
      !conditionalEndRunPayment.affordable
    ) {
      // All current forced breaks consume the same pools, including on the
      // innermost ICE. Optional prevention must leave the whole set payable.
      // Any inner path consumes the remaining budget afterwards.
      // This is a cost projection over current Engine actions, not an executor.
      const pending: Array<{
        remaining: Set<number>;
        unbroken: Set<number>;
        budget: RunnerEncounterPaymentProjection["budget"];
        consumedSourceIds: ReadonlySet<string>;
        commonSource: string | null;
      }> = [
        {
          remaining: remainingForcedIndexes,
          unbroken: new Set(
            [...unbrokenIndexes].filter((index) => !breakIndexes.has(index)),
          ),
          budget: breakPayment.budget,
          consumedSourceIds,
          // A later break by another program invalidates single-source wear.
          commonSource: action.source ?? null,
        },
      ];
      const visited = new Set<string>();
      const continuation = continuationOffers(input);
      const compareRemotePayoff = dependencies.isRemoteServerTarget(server.id);
      while (
        pending.length > 0 &&
        (!forcedContinuationPath || compareRemotePayoff)
      ) {
        const state = pending.pop()!;
        const key = JSON.stringify([
          [...state.remaining].sort((a, b) => a - b),
          [...state.unbroken].sort((a, b) => a - b),
          state.budget,
          [...state.consumedSourceIds].sort(),
          state.commonSource,
        ]);
        if (visited.has(key)) continue;
        visited.add(key);
        const remainingPayment = resolveRemainingPayments(
          state.budget,
          state.unbroken,
        );
        if (state.remaining.size === 0 && remainingPayment.affordable) {
          const path = assessFuturePath(
            remainingPayment.budget,
            state.consumedSourceIds,
            state.unbroken.size === 0 ? state.commonSource : null,
          );
          if (
            path.canReachAccess &&
            (!forcedContinuationPath ||
              runnerGeneralCreditsAfterCompletedPath(
                path.creditBudgetAfterPath,
              ) >
                runnerGeneralCreditsAfterCompletedPath(
                  forcedContinuationPath.creditBudgetAfterPath,
                ))
          ) {
            forcedContinuationPath = path;
          }
          continue;
        }
        const paymentsByBreaker = new Map<
          string | undefined,
          Map<number, RunnerEncounterPaymentProjection>
        >();
        const needed = remainingPayment.affordable
          ? state.remaining
          : new Set([...state.remaining, ...conditionalEndRunIndexes]);
        for (const entry of continuation.candidatesFor(needed)) {
          const { action: candidate, paymentBreaker } = entry;
          if (state.consumedSourceIds.has(candidate.source)) continue;
          const sourceState = continuation.maintenanceFor(candidate);
          if (
            candidate.costs.some(
              (cost) => cost.maintenanceSourceCardId !== undefined,
            ) &&
            !sourceState
          )
            continue;
          if (!entry.parsed) throw entry.error;
          const { indexes } = entry;
          if (
            !indexes.some((index) => needed.has(index)) ||
            indexes.some((index) => !state.unbroken.has(index))
          )
            continue;
          const cost = dependencies.actionCreditCost(candidate);
          let payments = paymentsByBreaker.get(paymentBreaker);
          if (!payments) {
            payments = new Map();
            paymentsByBreaker.set(paymentBreaker, payments);
          }
          let payment = payments.get(cost);
          if (!payment) {
            // The quote consumes the exact same ledger for this whole node.
            // Its other inputs are the paying breaker, action type and cost.
            payment = spendRunnerEncounterActionCost({
              input,
              action: candidate,
              budget: state.budget,
              cost,
            });
            payments.set(cost, payment);
          }
          if (!payment.affordable) continue;
          const broken = new Set(indexes);
          pending.push({
            remaining: new Set(
              [...state.remaining].filter((index) => !broken.has(index)),
            ),
            unbroken: new Set(
              [...state.unbroken].filter((index) => !broken.has(index)),
            ),
            budget: payment.budget,
            commonSource:
              candidate.source === state.commonSource
                ? state.commonSource
                : null,
            consumedSourceIds: new Set([
              ...state.consumedSourceIds,
              ...(sourceState ? [sourceState.sourceCardInstanceId] : []),
              ...(candidate.payload?.breakerReturnsToGripOnBreak === true
                ? [candidate.source]
                : []),
            ]),
          });
        }
      }
      if (!forcedContinuationPath)
        return {
          canPreserveAccessPath: false,
          evidence: [
            "break_current_and_future_path_exceed_shared_budget:true",
            `break_remaining_forced_indexes:${[...remainingForcedIndexes].join(",")}`,
          ],
        };
    }
    if (futureIce.length <= 0) {
      const remainingGeneralCredits = forcedContinuationPath
        ? runnerGeneralCreditsAfterCompletedPath(
            forcedContinuationPath.creditBudgetAfterPath,
          )
        : creditsAfterBreak;
      const remotePayoff = encounterRemotePayoffAfterBreakAssessment(
        input,
        server,
        targetSubroutines,
        remainingGeneralCredits,
        forcedContinuationPath ? 0 : remainingCurrentEndRunAfterBreak,
      );
      if (remotePayoff.blocksBreak)
        return {
          canPreserveAccessPath: false,
          evidence: remotePayoff.evidence,
          ...(remotePayoff.constraint
            ? { constraint: remotePayoff.constraint }
            : {}),
        };
      return {
        canPreserveAccessPath: true,
        evidence: [`break_credits_after:${remainingGeneralCredits}`],
      };
    }

    const pathAssessment =
      forcedContinuationPath ?? assessFuturePath(budgetAfterBreak);
    if (pathAssessment.canReachAccess) {
      const remotePayoff = encounterRemotePayoffAfterBreakAssessment(
        input,
        server,
        targetSubroutines,
        runnerGeneralCreditsAfterCompletedPath(
          pathAssessment.creditBudgetAfterPath,
        ),
        forcedContinuationPath ? 0 : remainingCurrentEndRunAfterBreak,
      );
      if (remotePayoff.blocksBreak)
        return {
          canPreserveAccessPath: false,
          evidence: [
            ...remotePayoff.evidence,
            dependencies.knownIcePathReason(pathAssessment, server.id),
          ],
          ...(remotePayoff.constraint
            ? { constraint: remotePayoff.constraint }
            : {}),
        };
      return {
        canPreserveAccessPath: true,
        evidence: [
          `break_credits_after:${creditsAfterBreak}`,
          dependencies.knownIcePathReason(pathAssessment, server.id),
        ],
      };
    }
    const conditionalFuturePath =
      assessRandomBreakOrDamageRiskForVisibleRunPath(input, {
        targetServerId: server.id,
        visibleIce: futureIce,
      });
    if (randomBreakOrDamageRiskCanCarryRunPath(conditionalFuturePath)) {
      const remotePayoff = encounterRemotePayoffAfterBreakAssessment(
        input,
        server,
        targetSubroutines,
        creditsAfterBreak,
        remainingCurrentEndRunAfterBreak,
      );
      if (remotePayoff.blocksBreak) {
        return {
          canPreserveAccessPath: false,
          evidence: remotePayoff.evidence,
          ...(remotePayoff.constraint
            ? { constraint: remotePayoff.constraint }
            : {}),
        };
      }
      return {
        canPreserveAccessPath: true,
        evidence: [
          "break_preserves_conditional_random_break_path:true",
          `break_credits_after:${creditsAfterBreak}`,
          dependencies.knownIcePathReason(pathAssessment, server.id),
        ],
      };
    }
    return {
      canPreserveAccessPath: false,
      evidence: [
        "break_future_path_blocked_after_cost:true",
        `break_credits_after:${creditsAfterBreak}`,
        dependencies.knownIcePathReason(pathAssessment, server.id),
      ],
    };
  };

  return {
    breakAccessPathAssessment,
    encounterRemotePayoffAfterBreakAssessment,
  };
}
