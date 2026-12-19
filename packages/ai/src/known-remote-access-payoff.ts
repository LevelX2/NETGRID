import { isRemoteServerId } from "@netgrid/shared";
import type { MatchEventId } from "@netgrid/shared";
import { currentRunPathContext } from "./run-analysis/current-run-path-context";
import type { RunnerAccessFacts } from "./access/runner-access-facts";
import { projectSuccessfulRunTagTolls } from "./run-analysis/successful-run-tag-toll";
import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import { type AiDecisionInput, type VisibleCard } from "@netgrid/shared";
import { RUNTIME_CARDS } from "./ai-hints";
import {
  reconstructBeliefState,
  type BeliefState,
  type KnownPositionMemory,
} from "./belief-state";
import {
  knownRemoteAgendaAccessCommitment,
  knownRemoteLowValueAccessCommitment,
  projectKnownRemoteTrashCommitment,
} from "./decision/known-remote-access-commitment";
import { projectAccessDecision } from "./decision/access-decision-projection";
import { createProjectedAccessOutcome } from "./access/access-outcome-projection";
import { assessKnownRezzedIcePath } from "./visible-run-analysis";
import { assessVisibleRunnerServerPath } from "./run-analysis/visible-run-server-path";
import {
  runnerGeneralCreditsAfterCompletedPath,
  runnerRunPathCreditBudgetWithVisiblePools,
  visibleRunnerRunOnlyCredits,
} from "./run-analysis/visible-run-credit-budget";
import { serverBlocksStealthBitPayments } from "./runtime/server-target";
import { currentRunOutstandingIce } from "./runtime/current-encounter";
import { runnerAgendaStealCreditRequirement } from "./run-analysis/runner-agenda-steal-cost";
import type { AccessReserveEconomyPosture } from "./access/access-reserve-adapter";
import { mergedPublicHistory, serverIdFromEvent } from "./public-event-history";
import {
  projectKnownCorpCardAccessEffect,
  projectKnownCorpCardProspectiveAccessEffect,
  type KnownCorpCardAccessEffectProjection,
} from "./runtime/known-corp-card-access-effect-projection";

export type KnownRemoteAccessPayoffKind =
  | "agenda"
  | "trash_affordable"
  | "trash_unaffordable"
  | "known_low_value"
  | "unknown"
  | "changed";

export type KnownRemoteAccessDecision =
  | "steal"
  | "trash"
  | "decline"
  | "defer_until_funded"
  | "defer_until_safe"
  | "unknown";

export type KnownRemoteAccessDeclineReason =
  | "insufficient_credits"
  | "reserve_would_break"
  | "unsafe_access_damage"
  | "unsafe_access_coverage"
  | "low_value_target"
  | "no_current_payoff"
  | "unknown";

export type KnownRemoteAccessPayoff = {
  payoff: KnownRemoteAccessPayoffKind;
  accessFacts: RunnerAccessFacts;
  accessDecision: KnownRemoteAccessDecision;
  declineReason?: KnownRemoteAccessDeclineReason;
  contestable: boolean;
  knownNoCurrentPayoff: boolean;
  score: number;
  penalty: number;
  reasons: string[];
  evidence: string[];
  observedAccessDamage?: ObservedRemoteAccessDamage;
  knownAccessThreatProjection?: KnownCorpCardAccessEffectProjection;
};

type KnownRemoteRoot = {
  definitionId: number;
  positionKey: string;
  source: "player_view" | "position_memory";
  sourceEventId?: MatchEventId;
  visibleCard?: VisibleCard;
};

export type ObservedRemoteAccessDamage = {
  amount: number;
  damageType: "net" | "meat" | "core";
  sourceDefinitionId: number;
  preventionRemaining: number;
  survivalCapacity: number;
  survivable: boolean;
};

export function evaluateKnownRemoteAccessPayoff(
  input: AiDecisionInput,
  serverId: string | undefined,
  beliefState: BeliefState = reconstructBeliefState(input),
  economyPosture?: AccessReserveEconomyPosture,
): KnownRemoteAccessPayoff {
  if (!isRemoteServerId(serverId)) return unknownRemotePayoff("none");
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) return unknownRemotePayoff(serverId, ["remote_server:missing"]);
  if (server.root.length === 0) return emptyRemotePayoff(serverId);

  const knownRoots = knownRemoteRoots(input, serverId, beliefState);
  const remoteInvalidations = beliefState.invalidationLog
    .filter((entry) => invalidationEntryReferencesServer(entry, serverId))
    .slice(0, 3);
  if (knownRoots.length === 0) {
    const unknownRootCount = server.root.filter((card) => !card.known).length;
    if (unknownRootCount > 0) {
      const typeDeduction =
        beliefState.runnerOpponentModel?.remoteRootTypeDeductions?.find(
          (deduction) =>
            deduction.serverId === serverId &&
            deduction.unknownRootCount >= unknownRootCount &&
            !deduction.candidateTypes.includes("agenda"),
        );
      if (typeDeduction) {
        return {
          payoff: "unknown",
          accessFacts: { knownTargetDefinitionIds: [], trashBudget: "unknown" },
          accessDecision: "unknown",
          contestable: false,
          knownNoCurrentPayoff: false,
          score: 0,
          penalty: 0,
          reasons: ["remote_root_type_excludes_agenda"],
          evidence: [
            `remote_target:${serverId}`,
            "remote_memory_payoff:unknown",
            `known_remote_root_unknown_count:${unknownRootCount}`,
            "remote_root_type_candidates:upgrade",
            "remote_root_agenda_candidate:false",
            ...typeDeduction.basis,
          ],
        };
      }
      return {
        payoff: "unknown",
        accessFacts: { knownTargetDefinitionIds: [], trashBudget: "unknown" },
        accessDecision: "unknown",
        contestable: true,
        knownNoCurrentPayoff: false,
        score: 0,
        penalty: 0,
        reasons: ["known_remote_root_affordability_deferred_for_unknown_root"],
        evidence: [
          `remote_target:${serverId}`,
          "remote_memory_payoff:unknown",
          `known_remote_root_unknown_count:${unknownRootCount}`,
        ],
      };
    }
    return remoteInvalidations.length > 0
      ? changedRemotePayoff(serverId, remoteInvalidations)
      : unknownRemotePayoff(serverId);
  }

  const rootCount = server.root.length;
  const allRootsKnown = knownRoots.length === rootCount;
  if (!allRootsKnown) {
    return unknownRemotePayoff(serverId, [
      `known_remote_cards:${knownRoots.length}`,
      `remote_memory_known_root_positions:${knownRoots.length}`,
      `remote_memory_root_count:${rootCount}`,
      "remote_memory_payoff:partial_unknown",
    ]);
  }

  const path = knownRemotePathCost(input, serverId);
  if (path.tollFundingGap > 0) {
    return {
      ...unknownRemotePayoff(serverId, [
        `remote_memory_successful_run_toll_funding_gap:${path.tollFundingGap}`,
      ]),
      accessDecision: "defer_until_funded",
      declineReason: "insufficient_credits",
      contestable: false,
      reasons: ["known_remote_blocked_before_lethal_tag_toll"],
    };
  }
  const creditsAfterPath = path.creditsAfterPath;
  const evidenceBase = [
    `known_remote_cards:${knownRoots.length}`,
    `remote_memory_payoff:known`,
    `remote_memory_root_count:${rootCount}`,
    `remote_memory_path_cost:${path.visibleBreakCost}`,
    `remote_memory_credits_after_path:${creditsAfterPath}`,
    ...knownRoots.map(
      (root) => `remote_memory_root_source:${root.positionKey}:${root.source}`,
    ),
    ...visibleNoProgressRunContext(server.ice),
    ...remoteInvalidations.map((entry) => `remote_memory_invalidated:${entry}`),
  ];
  const futureRezWindow =
    input.legalActions.some(
      (action) =>
        action.side === "runner" &&
        action.type === "start_run" &&
        action.payload?.serverId === serverId,
    ) ||
    (input.playerView.timingPoint === "run.jack_out_window" &&
      input.playerView.run?.attackedServerId === serverId &&
      input.playerView.run.position?.kind === "server");
  const projectAccessEffect = futureRezWindow
    ? projectKnownCorpCardProspectiveAccessEffect
    : projectKnownCorpCardAccessEffect;
  const accessThreatProjections = knownRoots.map((root) =>
    projectAccessEffect({
      input,
      sourceDefinitionId: root.definitionId,
      ...(root.visibleCard ? { sourceCard: root.visibleCard } : {}),
    }),
  );
  const knownAccessThreatProjection = accessThreatProjections
    .filter((projection) => projection.status !== "not_applicable")
    .sort(
      (left, right) =>
        right.threatValue - left.threatValue ||
        left.sourceDefinitionId - right.sourceDefinitionId,
    )[0];
  const accessThreatUnknown = accessThreatProjections.some(
    (projection) => projection.status === "unknown",
  );
  const unsafeKnownAccessThreat = accessThreatProjections.some(
    (projection) =>
      projection.status === "complete" &&
      (projection.damage?.runnerSurvivable === false ||
        projection.damage?.runnerHandBufferPreserved === false),
  );
  const accessThreatEvidence = accessThreatProjections.flatMap((projection) => [
    `known_access_effect_source:${projection.sourceDefinitionId}`,
    `known_access_effect_status:${projection.status}`,
    `known_access_effect_threat_value:${projection.threatValue}`,
    ...projection.evidenceCodes,
  ]);

  const agendaRoots = knownRoots.filter(
    (root) => cardDefinitionType(root.definitionId) === "agenda",
  );
  if (agendaRoots.length > 0) {
    const observedStealCost = runnerAgendaStealCreditRequirement(
      input,
      serverId,
      agendaRoots.map((root) => root.definitionId),
    );
    const stealAffordable =
      observedStealCost !== undefined && creditsAfterPath >= observedStealCost;
    const observedAccessDamage = observedRemoteAccessDamage(
      input,
      serverId,
      agendaRoots,
    );
    const accessSurvivable =
      observedAccessDamage?.survivable !== false &&
      !unsafeKnownAccessThreat &&
      !accessThreatUnknown;
    const contestable = stealAffordable && accessSurvivable;
    const commitment = knownRemoteAgendaAccessCommitment(
      serverId,
      agendaRoots.map((root) => `known_remote_agenda_root:${root.positionKey}`),
    );
    const accessProjection = projectAccessDecision({
      source: "pre_run",
      serverId,
      ...(agendaRoots[0]?.definitionId
        ? { knownRootDefinitionId: agendaRoots[0].definitionId }
        : {}),
      target: "agenda",
      intendedAccessAction: "steal",
    });
    return {
      payoff: "agenda",
      accessFacts: {
        knownTargetDefinitionIds: [agendaRoots[0]!.definitionId],
        trashBudget: "not_applicable",
      },
      accessDecision: !accessSurvivable
        ? "defer_until_safe"
        : observedStealCost === undefined
          ? "unknown"
          : stealAffordable
            ? "steal"
            : "defer_until_funded",
      ...(!accessSurvivable
        ? { declineReason: "unsafe_access_damage" as const }
        : observedStealCost === undefined
          ? { declineReason: "unknown" as const }
          : stealAffordable
            ? {}
            : { declineReason: "insufficient_credits" as const }),
      contestable,
      knownNoCurrentPayoff: false,
      score: contestable ? 420 : 0,
      penalty: contestable ? 0 : accessSurvivable ? 420 : 840,
      reasons: [
        accessThreatUnknown
          ? "known_remote_access_effect_unknown"
          : unsafeKnownAccessThreat
            ? "known_remote_access_effect_breaks_runner_safety_buffer"
            : !accessSurvivable
              ? "known_remote_access_damage_would_flatline"
              : observedStealCost === undefined
                ? "known_remote_agenda_steal_cost_quote_missing"
                : stealAffordable
                  ? "known_remote_agenda_pressure"
                  : "known_remote_agenda_steal_unaffordable_after_ice",
      ],
      ...(observedAccessDamage ? { observedAccessDamage } : {}),
      ...(knownAccessThreatProjection ? { knownAccessThreatProjection } : {}),
      evidence: [
        ...evidenceBase,
        ...accessThreatEvidence,
        "remote_memory_payoff:agenda",
        ...(observedStealCost !== undefined
          ? [
              `known_remote_agenda_steal_cost:${observedStealCost}`,
              `known_remote_agenda_credits_after_steal:${creditsAfterPath - observedStealCost}`,
              `known_remote_agenda_steal_affordable:${stealAffordable}`,
            ]
          : ["known_remote_agenda_steal_cost:unknown"]),
        ...(observedAccessDamage
          ? [
              `known_remote_access_damage_amount:${observedAccessDamage.amount}`,
              `known_remote_access_damage_type:${observedAccessDamage.damageType}`,
              `known_remote_access_damage_prevention_remaining:${observedAccessDamage.preventionRemaining}`,
              `known_remote_access_damage_survival_capacity:${observedAccessDamage.survivalCapacity}`,
              `known_remote_access_damage_survivable:${observedAccessDamage.survivable}`,
            ]
          : ["known_remote_access_damage_amount:unknown"]),
        accessThreatUnknown
          ? "remote_run_deferred_for_unknown_known_card_access_effect:true"
          : !accessSurvivable
            ? "remote_run_deferred_for_known_access_damage:true"
            : stealAffordable
              ? "remote_run_boosted_by_known_remote_agenda:true"
              : "remote_run_deferred_for_known_agenda_steal_cost:true",
        ...commitment.evidence,
        ...accessProjection.evidence,
      ],
    };
  }

  const sourceOnly = knownRoots.filter(
    (r) =>
      r.visibleCard?.rezzed &&
      !r.visibleCard.maintenance &&
      planningCardByDefinitionId(
        r.definitionId,
      )?.engine.successfulRunFollowups?.some(
        (rule) =>
          rule.kind === "corp_stored_access_limit" &&
          rule.upgradeAccess === "source_only",
      ),
  );
  const trashableRoots = knownRoots
    .filter(
      (r) =>
        !sourceOnly.length ||
        cardDefinitionType(r.definitionId) !== "upgrade" ||
        sourceOnly.includes(r),
    )
    .map((root) => ({
      ...root,
      trashCost: cardDefinitionTrashCost(root.definitionId),
      type: cardDefinitionType(root.definitionId),
    }))
    .filter(
      (root): root is KnownRemoteRoot & { trashCost: number; type: string } =>
        (root.type === "asset" || root.type === "upgrade") &&
        root.trashCost !== undefined,
    );
  if (trashableRoots.length > 0) {
    // Compare each accessible target against the same remaining cash.
    // The cheapest upgrade can be worth declining while an asset is not.
    const options = trashableRoots.map((root) => ({
      root,
      projection: projectKnownRemoteTrashCommitment(input, {
        serverId,
        definitionId: root.definitionId,
        rootType: root.type,
        trashCost: root.trashCost,
        creditsAfterPath,
        ...(economyPosture ? { economyPosture } : {}),
        ...(root.visibleCard ? { visibleCard: root.visibleCard } : {}),
      }),
    }));
    const { root: trashRoot, projection: trashProjection } = options.sort(
      (a, b) =>
        Number(b.projection.contestable) - Number(a.projection.contestable) ||
        b.projection.score - a.projection.score ||
        a.projection.generalTrashCost - b.projection.generalTrashCost ||
        a.root.positionKey.localeCompare(b.root.positionKey),
    )[0]!;
    const unsafeCoverageAccessThreat = accessThreatProjections.some(
      (projection) =>
        projection.status === "complete" &&
        (projection.runnerCoverageAtRisk?.length ?? 0) > 0,
    );
    const unsafeTrashAccessThreat =
      unsafeKnownAccessThreat || unsafeCoverageAccessThreat;
    const projectedAccessOutcome = trashProjection.knownNoCurrentPayoff
      ? createProjectedAccessOutcome({
          serverId,
          knownRootDefinitionId: trashRoot.definitionId,
          projectedIntent: "decline",
          reason: trashProjection.commitment.reason,
          stateVersion: input.playerView.stateVersion,
        })
      : undefined;
    const intendedAccessAction =
      trashProjection.accessDecision === "trash" ? "trash" : "decline";
    const accessProjection = projectAccessDecision({
      source: "pre_run",
      serverId,
      knownRootDefinitionId: trashRoot.definitionId,
      target:
        trashRoot.type === "asset" || trashRoot.type === "upgrade"
          ? trashRoot.type
          : "unknown",
      intendedAccessAction,
      ...(intendedAccessAction === "trash"
        ? {
            trashCost: trashRoot.trashCost,
            generalTrashCost: trashProjection.generalTrashCost,
            dedicatedTrashCredits: Math.max(
              0,
              trashRoot.trashCost - trashProjection.generalTrashCost,
            ),
          }
        : {}),
      reserveWouldBreak:
        trashProjection.declineReason === "reserve_would_break",
      finitePoolValueRemaining: trashProjection.finitePoolValueRemaining,
    });
    return {
      payoff: trashProjection.payoff,
      accessFacts: {
        knownTargetDefinitionIds: [trashRoot.definitionId],
        trashBudget: trashProjection.generalTrashCost,
      },
      accessDecision: trashProjection.accessDecision,
      ...(trashProjection.declineReason
        ? { declineReason: trashProjection.declineReason }
        : {}),
      contestable:
        trashProjection.contestable &&
        !unsafeTrashAccessThreat &&
        !accessThreatUnknown,
      knownNoCurrentPayoff:
        trashProjection.knownNoCurrentPayoff &&
        !unsafeTrashAccessThreat &&
        !accessThreatUnknown,
      score: unsafeTrashAccessThreat
        ? 0
        : Math.max(
            0,
            trashProjection.score -
              Math.min(240, knownAccessThreatProjection?.threatValue ?? 0),
          ),
      penalty:
        trashProjection.penalty +
        (unsafeTrashAccessThreat
          ? 840
          : accessThreatUnknown
            ? 300
            : Math.min(240, knownAccessThreatProjection?.threatValue ?? 0)),
      reasons: [
        ...(unsafeTrashAccessThreat
          ? [
              unsafeCoverageAccessThreat
                ? "known_remote_access_effect_breaks_installed_coverage"
                : "known_remote_access_effect_breaks_runner_safety_buffer",
            ]
          : accessThreatUnknown
            ? ["known_remote_access_effect_unknown"]
            : knownAccessThreatProjection?.threatValue
              ? ["known_remote_access_effect_reduces_payoff"]
              : []),
        ...trashProjection.reasons,
      ],
      ...(unsafeTrashAccessThreat
        ? {
            accessDecision: "defer_until_safe" as const,
            declineReason: unsafeCoverageAccessThreat
              ? ("unsafe_access_coverage" as const)
              : ("unsafe_access_damage" as const),
          }
        : {}),
      ...(knownAccessThreatProjection ? { knownAccessThreatProjection } : {}),
      evidence: [
        ...evidenceBase,
        ...accessThreatEvidence,
        `known_remote_root_trash_cost:${trashRoot.trashCost}`,
        `known_remote_root_type:${trashRoot.type}`,
        `known_remote_root_trash_target_value:${trashProjection.targetValue}`,
        `known_remote_root_general_trash_cost:${trashProjection.generalTrashCost}`,
        `known_remote_root_visible_break_cost:${path.visibleBreakCost}`,
        `known_remote_root_credits_after_ice:${creditsAfterPath}`,
        `known_remote_root_credits_after_trash:${trashProjection.creditsAfterTrash}`,
        `known_remote_root_desired_credit_reserve:${trashProjection.desiredCreditReserve}`,
        `known_remote_root_trash_affordable:${trashProjection.technicallyAffordable}`,
        `known_remote_root_trash_preserves_reserve:${trashProjection.preservesReserve}`,
        `known_remote_root_trash_reserve_break_allowed:${trashProjection.reserveBreakAllowed}`,
        `pre_run_access_decision:${trashProjection.accessDecision}`,
        ...(trashProjection.declineReason
          ? [`trash_decline_reason:${trashProjection.declineReason}`]
          : []),
        ...trashProjection.commitment.evidence,
        ...accessProjection.evidence,
        ...(projectedAccessOutcome ? projectedAccessOutcome.evidence : []),
        ...trashProjection.evidence,
        unsafeTrashAccessThreat
          ? unsafeCoverageAccessThreat
            ? "remote_run_deferred_for_known_access_coverage:true"
            : "remote_run_deferred_for_known_access_damage:true"
          : accessThreatUnknown
            ? "remote_run_deferred_for_unknown_known_card_access_effect:true"
            : trashProjection.contestable
              ? "remote_trash_boosted_by_known_remote_trashable:true"
              : "remote_run_suppressed_by_known_low_value_remote:true",
        `remote_memory_payoff:${trashProjection.payoff}`,
      ],
    };
  }

  const lowValueCommitment = knownRemoteLowValueAccessCommitment(serverId);
  return {
    payoff: "known_low_value",
    accessFacts: {
      knownTargetDefinitionIds: [],
      trashBudget: "not_applicable",
    },
    accessDecision: "decline",
    declineReason: "low_value_target",
    contestable: false,
    knownNoCurrentPayoff: true,
    score: 0,
    penalty: 420,
    reasons: ["known_remote_low_value", "remote_known_no_current_payoff"],
    evidence: [
      ...evidenceBase,
      "pre_run_access_decision:decline",
      "trash_decline_reason:low_value_target",
      ...lowValueCommitment.evidence,
      "remote_run_suppressed_by_known_low_value_remote:true",
      "remote_memory_payoff:known_low_value",
    ],
  };
}

function observedRemoteAccessDamage(
  input: AiDecisionInput,
  serverId: string,
  agendaRoots: readonly KnownRemoteRoot[],
): ObservedRemoteAccessDamage | undefined {
  const rootsBySourceEventId = new Map(
    agendaRoots
      .filter((root) => root.sourceEventId)
      .map((root) => [root.sourceEventId!, root] as const),
  );
  if (rootsBySourceEventId.size === 0) return undefined;
  const history = mergedPublicHistory(input);
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const event = history[index]!;
    const root = rootsBySourceEventId.get(event.eventId);
    if (!root) continue;
    if (
      publicActionType(event) !== "access_card" ||
      publicActor(event) !== "runner" ||
      remoteEventServerId(event) !== serverId ||
      event.publicPayload.cardDefinitionId !== root.definitionId ||
      stringPayloadValue(event, "accessedCardPositionKey") !==
        root.positionKey ||
      event.publicPayload.damageResolved !== true
    ) {
      continue;
    }
    const amount = numberPayloadValue(event, "damageAmount");
    const damageType = stringPayloadValue(event, "damageType");
    if (
      amount === undefined ||
      amount <= 0 ||
      (damageType !== "net" && damageType !== "meat" && damageType !== "core")
    ) {
      continue;
    }
    const preventionRemaining =
      damageType === "meat"
        ? 0
        : Math.max(
            0,
            input.playerView.own.freeNetOrCoreDamagePreventionRemaining ?? 0,
          );
    const survivalCapacity =
      input.playerView.own.gripOrHq.length + preventionRemaining;
    return {
      amount,
      damageType,
      sourceDefinitionId: root.definitionId,
      preventionRemaining,
      survivalCapacity,
      survivable: amount <= survivalCapacity,
    };
  }
  return undefined;
}

function publicActionType(event: AiDecisionInput["eventTail"][number]): string {
  return stringPayloadValue(event, "actionType") ?? event.type;
}

function publicActor(
  event: AiDecisionInput["eventTail"][number],
): string | undefined {
  return stringPayloadValue(event, "actor");
}

function remoteEventServerId(
  event: AiDecisionInput["eventTail"][number],
): string | undefined {
  const direct = serverIdFromEvent(event);
  if (direct) return direct;
  const label = stringPayloadValue(event, "serverLabel")?.trim().toLowerCase();
  const match = /^remote[\s_-]+(\d+)$/.exec(label ?? "");
  return match?.[1] ? `r${Number.parseInt(match[1], 10)}` : undefined;
}

function stringPayloadValue(
  event: AiDecisionInput["eventTail"][number],
  key: string,
): string | undefined {
  const value = event.publicPayload[key];
  return typeof value === "string" ? value : undefined;
}

function numberPayloadValue(
  event: AiDecisionInput["eventTail"][number],
  key: string,
): number | undefined {
  const value = event.publicPayload[key];
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, value)
    : undefined;
}

function knownRemoteRoots(
  input: AiDecisionInput,
  serverId: string,
  beliefState: BeliefState,
): KnownRemoteRoot[] {
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === serverId,
  );
  const memoryByPosition = new Map(
    knownRemoteRootMemory(beliefState, serverId).map((entry) => [
      entry.positionKey,
      entry,
    ]),
  );
  return (server?.root ?? [])
    .flatMap((card, index): KnownRemoteRoot[] => {
      const positionKey = `root:${index}`;
      const memory = memoryByPosition.get(positionKey);
      if (card.known && card.definitionId) {
        return [
          {
            definitionId: card.definitionId,
            positionKey,
            source: "player_view",
            ...(memory?.definitionId === card.definitionId
              ? { sourceEventId: memory.sourceEventId }
              : {}),
            visibleCard: card,
          },
        ];
      }
      return memory
        ? [
            {
              definitionId: memory.definitionId,
              positionKey,
              source: "position_memory",
              sourceEventId: memory.sourceEventId,
              visibleCard: card,
            },
          ]
        : [];
    })
    .sort((left, right) => left.positionKey.localeCompare(right.positionKey));
}

function invalidationEntryReferencesServer(
  entry: string,
  serverId: string,
): boolean {
  return entry
    .toLowerCase()
    .split(/[.:-]+/)
    .some((segment) => segment === serverId);
}

function knownRemoteRootMemory(
  beliefState: BeliefState,
  serverId: string,
): KnownPositionMemory[] {
  return (
    beliefState.runnerOpponentModel?.knownPositionMemory.filter(
      (entry) =>
        entry.zone === serverId &&
        entry.positionKey.startsWith("root:") &&
        entry.definitionId,
    ) ?? []
  );
}

function knownRemotePathCost(
  input: AiDecisionInput,
  serverId: string,
): { visibleBreakCost: number; creditsAfterPath: number; tollFundingGap: number } {
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) {
    return {
      visibleBreakCost: 0,
      creditsAfterPath: input.playerView.own.credits,
      tollFundingGap: 0,
    };
  }
  const activeRun = input.playerView.run?.attackedServerId === serverId;
  const rig = input.playerView.own.rig ?? [];
  const liquidCredits = input.playerView.own.credits;
  const icePath = activeRun
    ? assessKnownRezzedIcePath(
        currentRunOutstandingIce(input),
        rig,
        runnerRunPathCreditBudgetWithVisiblePools(
          liquidCredits + visibleRunnerRunOnlyCredits(input.playerView.run),
          rig,
          {
            liquidCredits,
            excludeStealthCredits: serverBlocksStealthBitPayments(server),
          },
        ),
        server.root,
        input.playerView.opponent.credits,
        currentRunPathContext(input),
      )
    : assessVisibleRunnerServerPath(input, server);
  // Requote only outstanding pre-access tolls. A completed payment in an
  // access window is already reflected in the live balance.
  const tolls =
    (!activeRun ||
      input.playerView.timingPoint === "run.encounter_ice" ||
      input.playerView.timingPoint === "run.jack_out_window") &&
    icePath.successfulRunTollCredits === undefined
      ? projectSuccessfulRunTagTolls(
          input,
          serverId,
          icePath,
          input.playerView.own.gripOrHq.length,
          0,
        )
      : undefined;
  const assessment = tolls?.path ?? icePath;
  const visibleBreakCost = assessment.visibleBreakCost ?? 0;
  return {
    visibleBreakCost,
    tollFundingGap: tolls?.fundingGap ?? 0,
    // Access prices require general cash after the exact path payment split.
    // Unused Run-only credits expire and cannot pay for stealing or trashing.
    creditsAfterPath: assessment.canReachAccess
      ? runnerGeneralCreditsAfterCompletedPath(assessment.creditBudgetAfterPath)
      : assessment.creditsAfterPath,
  };
}

function visibleNoProgressRunContext(
  ice: AiDecisionInput["playerView"]["servers"][number]["ice"],
): string[] {
  const visibleRandomIceCount = ice.filter(
    (card) =>
      card.known &&
      card.rezzed === true &&
      card.subtypes?.some((subtype) => subtype.toLowerCase() === "random"),
  ).length;
  if (visibleRandomIceCount === 0) return [];
  return [
    "known_remote_run_no_progress_context:visible_random_ice",
    `known_remote_visible_random_ice_count:${visibleRandomIceCount}`,
  ];
}

function unknownRemotePayoff(
  serverId: string,
  extraEvidence: string[] = [],
): KnownRemoteAccessPayoff {
  return {
    payoff: "unknown",
    accessFacts: { knownTargetDefinitionIds: [], trashBudget: "unknown" },
    accessDecision: "unknown",
    contestable: true,
    knownNoCurrentPayoff: false,
    score: 0,
    penalty: 0,
    reasons: [],
    evidence: [
      `remote_target:${serverId}`,
      "remote_memory_payoff:unknown",
      ...extraEvidence,
    ],
  };
}

function emptyRemotePayoff(serverId: string): KnownRemoteAccessPayoff {
  return {
    payoff: "known_low_value",
    accessFacts: {
      knownTargetDefinitionIds: [],
      trashBudget: "not_applicable",
    },
    accessDecision: "decline",
    declineReason: "no_current_payoff",
    contestable: false,
    knownNoCurrentPayoff: true,
    score: 0,
    penalty: 420,
    reasons: ["remote_root_empty", "remote_known_no_current_payoff"],
    evidence: [
      `remote_target:${serverId}`,
      "remote_root_count:0",
      "remote_memory_payoff:known_low_value",
      "remote_run_suppressed_by_empty_remote:true",
    ],
  };
}

function changedRemotePayoff(
  serverId: string,
  invalidations: string[],
): KnownRemoteAccessPayoff {
  return {
    payoff: "changed",
    accessFacts: { knownTargetDefinitionIds: [], trashBudget: "unknown" },
    accessDecision: "unknown",
    contestable: true,
    knownNoCurrentPayoff: false,
    score: 0,
    penalty: 0,
    reasons: ["remote_memory_invalidated"],
    evidence: [
      `remote_target:${serverId}`,
      "remote_memory_payoff:changed",
      ...invalidations.map((entry) => `remote_memory_invalidated:${entry}`),
    ],
  };
}

function cardDefinitionTrashCost(definitionId: number): number | undefined {
  return (
    RUNTIME_CARDS[definitionId]?.numeric.trashCost ??
    planningCardFactsByDefinitionId(definitionId)?.trashCost
  );
}

function cardDefinitionType(definitionId: number): string | undefined {
  return (
    RUNTIME_CARDS[definitionId]?.type ??
    planningCardFactsByDefinitionId(definitionId)?.type
  );
}
