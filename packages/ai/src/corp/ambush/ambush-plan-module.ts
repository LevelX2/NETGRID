import { projectKnownCorpCardAccessEffect } from "../../runtime/known-corp-card-access-effect-projection";
import { deckTactic } from "../../deck-tactics";
import { publicRunnerTurnObservations } from "../../runtime/corp-fixed-tag-damage-operation-facts";
import {
  corpTacticalAssessment as assessment,
  corpSpecialDevelopmentAdmission,
  domain,
  corpTacticalProposal as proposal,
  state,
} from "../../plans/corp-tactical-module-support";
import { CorpAmbushSignal } from "../../plans/corp-tactical-plan-contracts";
import type { ResourceGap } from "../../plans/plan-assessment";
import { planInstanceIdForProposal } from "../../plans/plan-instance";
import type {
  PlanMaterialization,
  PlanModule,
  PlanSchedulerContext,
} from "../../plans/plan-scheduler";
type AmbushState =
  | { kind: "ambush"; signal: CorpAmbushSignal }
  | { kind: "ambush_setup"; signal: CorpAmbushSignal };

export function ambushModule(): PlanModule {
  return {
    moduleId: "corp.ambush_and_bluff",
    side: "corp",
    discover: (context) =>
      domain(context).ambushes.flatMap((signal) => {
        const admission = corpSpecialDevelopmentAdmission({
          assignedDomainPlanIds: signal.assignedDomainPlanIds,
          ...(signal.purposeCode
            ? { concretePurposeCode: signal.purposeCode }
            : {}),
          duplicateAlreadyInstalled: signal.duplicateAlreadyInstalled,
          affordableOrSupportable: signal.affordableOrSupportable,
        });
        if (!admission.admitted) return [];
        const priorityClass = ambushPriority(signal, context);
        const rootInstanceId = planInstanceIdForProposal({
          moduleId: "corp.ambush_and_bluff",
          dedupeKey: signal.ambushId,
        });
        const rootNeed = ambushRootResourceGaps(signal)[0];
        const rootProposal = proposal(
          "corp.ambush_and_bluff",
          signal.ambushId,
          { kind: "ambush", signal } satisfies AmbushState,
          priorityClass,
          signal.phase === "install" ? [] : ambushCandidates(context, signal),
          `${signal.evidenceCode}:${admission.reasonCode}`,
          { kind: "server", id: signal.serverId },
          "sticky_goal",
          signal.normalAdvanceChoice?.parentInstanceId,
          signal.normalAdvanceChoice?.parentNeedId,
          signal.phase === "install" && !rootNeed
            ? "corp_ambush_install_route_quote_unknown"
            : "ambush_support_step_required",
          rootNeed !== undefined,
        );
        rootProposal.retentionPolicy = {
          ...rootProposal.retentionPolicy,
          abandonWhenTargetMissing: true,
          protectedWhileNeedOpen: false,
          protectedWhileCommitted: true,
        };
        if (
          signal.phase !== "install" ||
          !signal.installRoute ||
          signal.installRoute.fundingGap > 0 ||
          (signal.defenseNeed?.fundingGap ?? 0) > 0
        ) {
          return [rootProposal];
        }
        const setupNeedId = ambushSetupNeedId(signal);
        const setupPriority = ambushSetupPriority(signal, context);
        const setupProposal = proposal(
          "corp.ambush_and_bluff",
          `${signal.ambushId}:setup:${signal.serverId}`,
          { kind: "ambush_setup", signal } satisfies AmbushState,
          setupPriority,
          ambushCandidates(context, signal),
          `${signal.evidenceCode}:${admission.reasonCode}`,
          { kind: "server", id: signal.serverId },
          "flexible_support",
          rootInstanceId,
          setupNeedId,
        );
        setupProposal.retentionPolicy = {
          ...setupProposal.retentionPolicy,
          abandonWhenTargetMissing: true,
          protectedWhileCommitted: false,
        };
        return [rootProposal, setupProposal];
      }),
    assess: (instance, context, portfolio) => {
      const current = state<AmbushState>(instance);
      if (current.kind === "ambush_setup") {
        return assessment(
          instance,
          ambushSetupPriority(current.signal, context),
          ambushCandidates(context, current.signal).length > 0,
          current.signal.value,
          portfolio.executorInstanceId,
          currentEmptyRdRecovery(current.signal, context)
            ? "rules_proven"
            : "belief_supported",
        );
      }
      const resourceGaps = ambushRootResourceGaps(current.signal);
      const exactCurrentTrigger =
        (current.signal.phase === "trigger" ||
          current.signal.phase === "trigger_support" ||
          current.signal.phase === "rez_support") &&
        ambushCandidates(context, current.signal).length > 0;
      return assessment(
        instance,
        ambushPriority(current.signal, context),
        current.signal.phase !== "install" &&
          ambushCandidates(context, current.signal).length > 0,
        current.signal.value,
        portfolio.executorInstanceId,
        exactCurrentTrigger || currentEmptyRdRecovery(current.signal, context)
          ? "rules_proven"
          : "belief_supported",
        false,
        resourceGaps,
      );
    },
    materialize: (instance, _assessment, context) => {
      const current = state<AmbushState>(instance);
      const isSetup = current.kind === "ambush_setup";
      return {
        step: {
          stepId: `${instance.instanceId}:${
            isSetup ? "setup" : current.signal.phase
          }`,
          capability: {
            capabilityId: isSetup
              ? current.signal.patternKind === "score_decoy"
                ? "decoy_setup"
                : "ambush_setup"
              : `ambush_${current.signal.phase}`,
            semanticActionTypes: ambushSemanticTypes(
              current.signal.phase,
              current.signal,
            ),
            ...(current.signal.accessProgramBounceChoiceBinding ||
            current.signal.accessInstalledTrashChoiceBinding ||
            current.signal.normalAdvanceChoice ||
            current.signal.accessPaymentChoiceBinding ||
            current.signal.maintenanceAccessBinding
              ? {}
              : {
                  requiredSourceDefinitionIds: current.signal
                    .advancementSupportRoute
                    ? [
                        current.signal.advancementSupportRoute
                          .supportSourceDefinitionId,
                      ]
                    : current.signal.phase === "recycle" &&
                        current.signal.recycleRoute
                      ? [current.signal.recycleRoute.recyclerSourceDefinitionId]
                      : [current.signal.sourceDefinitionId],
                }),
          },
          ...(current.signal.accessProgramBounceChoiceBinding ||
          current.signal.accessInstalledTrashChoiceBinding ||
          current.signal.normalAdvanceChoice ||
          current.signal.accessPaymentChoiceBinding ||
          current.signal.maintenanceAccessBinding
            ? {}
            : {
                target:
                  current.signal.phase === "install" ||
                  current.signal.phase === "install_support"
                    ? { kind: "server" as const, id: current.signal.serverId }
                    : (current.signal.phase === "rez_support" ||
                          current.signal.phase === "trigger_support") &&
                        current.signal.advancementSupportRoute
                      ? {
                          kind: "card" as const,
                          id: current.signal.advancementSupportRoute
                            .supportSourceInstanceId,
                        }
                      : {
                          kind: "card" as const,
                          id: current.signal.sourceInstanceId,
                        },
              }),
          purpose: `Execute admitted ambush purpose ${current.signal.purposeCode ?? "domain assigned"}.`,
        },
        candidates: ambushCandidates(context, current.signal),
      };
    },
  };
}

function currentEmptyRdRecovery(
  signal: CorpAmbushSignal,
  context: PlanSchedulerContext,
): boolean {
  return (
    signal.patternKind === "rd_recycle" &&
    signal.emptyRdRecovery?.observedAtStateVersion ===
      context.input.playerView.stateVersion &&
    context.input.playerView.own.stackOrRdCount === 0 &&
    signal.actionIds.some((id) =>
      context.input.legalActions.some(
        (action) =>
          action.actionId === id &&
          action.payload?.cardId === signal.sourceInstanceId &&
          action.expiresAtStateVersion ===
            context.input.playerView.stateVersion,
      ),
    )
  );
}

function visibleTrapTarget(
  context: PlanSchedulerContext,
  signal: CorpAmbushSignal,
) {
  const card = context.input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === signal.sourceInstanceId,
  );
  if (!card?.known || !card.definitionId) return false;
  const effect = projectKnownCorpCardAccessEffect({
    input: context.input,
    sourceDefinitionId: card.definitionId,
    sourceCard: card,
  });
  return effect.status === "complete" && effect.threatValue > 0;
}

function fundedAccessTrap(
  signal: CorpAmbushSignal,
  context: PlanSchedulerContext,
) {
  const turn = context.input.playerView.turnSerial;
  return (
    signal.phase === "install" &&
    !!signal.installRoute?.accessPreparation &&
    signal.installRoute.fundingGap === 0 &&
    !signal.defenseNeed?.fundingGap &&
    turn !== undefined &&
    deckTactic(context.input) === "access_traps" &&
    publicRunnerTurnObservations(context.input, turn - 1).runs > 0 &&
    visibleTrapTarget(context, signal)
  );
}

function ambushPriority(
  signal: CorpAmbushSignal,
  context: PlanSchedulerContext,
): "P2" | "P3" | "P4" | "P5" {
  if (currentEmptyRdRecovery(signal, context)) return "P2";
  if (signal.phase === "trigger" || signal.phase === "trigger_support")
    return "P3";
  if (signal.phase === "rez_support") return "P3";
  if (signal.phase === "install_support") return "P4";
  if (signal.phase === "recycle" || signal.phase === "recycle_rd") return "P4";
  if (signal.phase === "advance" || fundedAccessTrap(signal, context))
    return "P4";
  return "P5";
}

function ambushSetupPriority(
  signal: CorpAmbushSignal,
  context: PlanSchedulerContext,
): "P2" | "P4" | "P5" {
  if (currentEmptyRdRecovery(signal, context)) return "P2";
  return signal.patternKind === "score_decoy" ||
    fundedAccessTrap(signal, context)
    ? "P4"
    : "P5";
}

function ambushRootResourceGaps(signal: CorpAmbushSignal): ResourceGap[] {
  if (signal.defenseNeed && signal.defenseNeed.fundingGap > 0) {
    return [
      {
        needId: `ambush-defense-funding:${signal.sourceInstanceId}`,
        capability: "credits",
        minimum: signal.defenseNeed.fundingGap,
        available: 0,
        deadline: "current_turn",
      },
    ];
  }
  if (signal.phase !== "install" || !signal.installRoute) return [];
  if (signal.installRoute.fundingGap > 0) {
    return [
      {
        needId: `ambush-funding:${signal.sourceInstanceId}`,
        capability: "credits",
        minimum: signal.installRoute.fundingGap,
        available: 0,
        deadline: "multi_turn",
      },
    ];
  }
  return [
    {
      needId: ambushSetupNeedId(signal),
      capability: "install_ambush_setup",
      minimum: 1,
      available: 0,
      deadline: signal.emptyRdRecovery ? "current_turn" : "multi_turn",
    },
  ];
}

function ambushSetupNeedId(signal: CorpAmbushSignal): string {
  return `ambush-setup:${signal.sourceInstanceId}:${signal.serverId}`;
}

function ambushSemanticTypes(
  phase: CorpAmbushSignal["phase"],
  signal?: CorpAmbushSignal,
): string[] {
  if (signal?.maintenanceAccessBinding)
    return ["card_state.enter_maintenance", "card_state.decline_maintenance"];
  if (phase === "install" || phase === "install_support")
    return ["install.card"];
  if (phase === "advance") return ["score.advance_card"];
  if (phase === "recycle_rd") return ["corp_window.rez"];
  if (phase === "recycle") return ["corp_board.return_installed_card_to_hq"];
  if (phase === "rez_support") return ["corp_window.rez"];
  return ["corp_window.rez", "card_ability.trigger", "choice.resolve"];
}

function ambushCandidates(
  context: PlanSchedulerContext,
  signal: CorpAmbushSignal,
): PlanMaterialization["candidates"] {
  if (
    signal.phase === "install" &&
    ((signal.installRoute?.fundingGap ?? 0) > 0 ||
      (signal.defenseNeed?.fundingGap ?? 0) > 0)
  )
    return [];
  return context.actionCandidates
    .filter((candidate) => signal.actionIds.includes(candidate.actionId))
    .map((candidate) => ({ candidate, stepValue: signal.value }));
}
