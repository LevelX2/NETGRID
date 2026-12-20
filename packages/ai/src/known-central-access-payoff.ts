import { activeCentralReducers } from "./access/central-reduction";
import { knownRemoteTrashCreditSupport } from "./decision/known-remote-access-commitment";
import { visibleInstalledServerCards } from "./runtime/visible-server-cards";
import { assessVisibleRunnerServerPath } from "./run-analysis/visible-run-server-path";
import { scoreForPayoff } from "./run-analysis/access-payoff-value";
import type { RunnerAccessFacts } from "./access/runner-access-facts";
import type { RunnerHqAccessAssessment } from "./run-analysis/runner-run-target-types";
import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import {
  assessRunnerAccessTrashImpactFromPlanningCard,
  type RunnerAccessTrashImpactAssessment,
} from "./access/runner-access-trash-impact";
import { buildRunnerEconomyPosture } from "./runner-economy-posture";
import { type AiDecisionInput } from "@netgrid/shared";
import { RUNTIME_CARDS, createAiHintsByCard } from "./ai-hints";
import { reconstructBeliefState, type BeliefState } from "./belief-state";
import { runnerHintProvidesMultiaccess } from "./runner-canonical-hint-semantics";
import { archivesIsKnownWithoutAgenda } from "./runtime/visible-server-agenda-facts";
import {
  eventVersion,
  findLastHistoryIndex,
  mergedPublicHistory,
  runStartServerIdFromEvent,
} from "./public-event-history";

export type KnownCentralAccessPayoffKind =
  | "agenda"
  | "trash_affordable"
  | "trash_unaffordable"
  | "known_low_value"
  | "unknown"
  | "fresh"
  | "access_bonus";

export type KnownCentralAccessPayoff = {
  payoff: KnownCentralAccessPayoffKind;
  accessFacts: RunnerAccessFacts;
  knownNoCurrentPayoff: boolean;
  accessNoveltyRatio: number;
  hqAccess?: RunnerHqAccessAssessment;
  score: number;
  penalty: number;
  bonus?: number;
  reasons: string[];
  evidence: string[];
};

/** Current public access value for an alternative to ordinary central access.
 * This owner supplies payoff facts; the run owner chooses the offered effect. */
export function knownCentralAccessCreditAlternativeFacts(
  input: AiDecisionInput,
  serverId: "hq" | "rd",
): { hasKnownAccessPayoff: boolean; netAccessValue: number } {
  const payoff = evaluateKnownCentralAccessPayoff(input, serverId);
  const root =
    input.playerView.servers.find((s) => s.id === serverId)?.root ?? [];
  return {
    hasKnownAccessPayoff:
      payoff.payoff === "agenda" ||
      payoff.payoff === "trash_affordable" ||
      root.some(
        (card) =>
          card.known &&
          (card.type === "agenda" ||
            (typeof card.trashCost === "number" &&
              card.trashCost <= input.playerView.own.credits)),
      ),
    netAccessValue: Math.max(
      0,
      scoreForPayoff(payoff.payoff) + (payoff.bonus ?? 0) - payoff.penalty,
    ),
  };
}

export type HqAccessBudget = {
  creditsAfterPath: number;
  visibleBreakCost: number;
  economyReserve: number;
  minimumCreditFloor: number;
  baseAccessDepth?: number;
};

export type HqKnownnessAssessment = {
  candidateGroupCount: number;
  quotedDepth?: number;
  informationChanceEstimate: number;
  informationShareEstimate: number;
  trashImpacts: Array<{
    definitionId: number;
    impact: RunnerAccessTrashImpactAssessment;
  }>;
  handCount: number;
  safeKnownCount: number;
  candidateKnownCount: number;
  unknownRestCount: number;
  knownFraction: number;
  unknownFraction: number;
  knownAgendaCount: number;
  knownTrashPayoffCount: number;
  knownLowValueCount: number;
  candidatePossibleAgendaCount: number;
  candidatePossibleTrashPayoffCount: number;
  candidateLowValueCount: number;
  accessDepthEstimate: number;
  unknownAccessChanceEstimate: number;
  knownnessPenalty: number;
  knownnessPayoff:
    | "known_agenda"
    | "known_trash_affordable"
    | "mostly_known_low_value"
    | "partially_known_low_value"
    | "candidate_possible_payoff"
    | "meaningful_unknown_rest"
    | "unknown";
};

const AI_HINTS_BY_CARD = createAiHintsByCard();
const HQ_DRAW_DEPARTURE_INVALIDATION_REASONS = [
  "corp_draw_added_unknown_hq_card",
  "corp_installed_hidden_hq_card",
  "corp_played_unknown_hq_card",
] as const;
const HQ_REORDER_INVALIDATION_REASONS = [
  "shuffle_changed_hq_hand",
  "arrange_changed_hq_hand",
  "swap_changed_hq_hand",
] as const;
const RND_KNOWN_TOP_TRASH_RESERVE_FLOOR = 2;

export function evaluateKnownCentralAccessPayoff(
  input: AiDecisionInput,
  serverId: string | undefined,
  beliefState: BeliefState = reconstructBeliefState(input),
  hqBudget?: HqAccessBudget,
): KnownCentralAccessPayoff {
  if (serverId === "archives") {
    const agendas = input.playerView.servers
      .find((server) => server.id === "archives")
      ?.root.filter(
        (card) => card.known && card.type === "agenda" && card.definitionId,
      );
    if (!agendas?.length) {
      if (!archivesIsKnownWithoutAgenda(input)) {
        return unknownCentralPayoff("archives");
      }
      return {
        payoff: "known_low_value",
        accessFacts: {
          knownTargetDefinitionIds: [],
          trashBudget: "not_applicable",
        },
        knownNoCurrentPayoff: true,
        accessNoveltyRatio: 0,
        score: 0,
        penalty: 0,
        reasons: [
          "archives_visible_state_has_no_agenda_payoff",
          "central_known_no_current_payoff",
        ],
        evidence: [
          "central_target:archives",
          "central_memory_payoff:known_low_value",
          "archives_visible_state_has_no_agenda_payoff:true",
        ],
      };
    }
    return {
      payoff: "agenda",
      accessFacts: {
        knownTargetDefinitionIds: [
          ...new Set(agendas.map((card) => card.definitionId!)),
        ],
        trashBudget: "not_applicable",
      },
      knownNoCurrentPayoff: false,
      accessNoveltyRatio: 1,
      score: 520,
      penalty: 0,
      reasons: ["known_archives_agenda_pressure"],
      evidence: ["central_target:archives", "central_memory_payoff:agenda"],
    };
  }
  if (serverId !== "hq" && serverId !== "rd")
    return unknownCentralPayoff(serverId ?? "none");
  const reducers = activeCentralReducers(input.playerView, serverId);
  const skipped = reducers.reduce((sum, source) => sum + source.amount, 0);
  const base = hqBudget?.baseAccessDepth ?? 1;
  const stock =
    serverId === "hq"
      ? input.playerView.opponent.handCount
      : input.playerView.opponent.deckCount;
  const bonus =
    serverId === "hq"
      ? input.playerView.own.runnerHqAccessBonus
      : input.playerView.own.runnerRdAccessBonus;
  if (skipped && bonus === undefined)
    return unknownCentralPayoff(serverId, ["central_access_bonus_unknown"]);
  const remaining =
    bonus === undefined
      ? undefined
      : Math.max(0, Math.min(stock, base + bonus) - skipped);
  if (skipped && remaining === 0) {
    const budget = hqBudget ?? defaultCentralAccessBudget(input, serverId);
    return centralRootOnlyPayoff(input, serverId, budget, skipped);
  }
  if (serverId === "hq")
    return evaluateKnownHqAccessPayoff(
      input,
      beliefState,
      skipped && remaining !== undefined
        ? {
            ...(hqBudget ?? defaultCentralAccessBudget(input)),
            remainingHqDepth: remaining,
          }
        : hqBudget,
    );
  let freshness = beliefState.runnerOpponentModel?.rndTopFreshness;
  // R&D removes the first pending slots, not the tail of the known sequence.
  if (skipped) {
    const sequence = freshness?.knownSequenceDefinitionIds?.slice(skipped);
    if (!freshness || !sequence?.length)
      return unknownCentralPayoff("rd", ["rd_known_top_skipped"]);
    const top = sequence[0]!;
    freshness = {
      ...freshness,
      knownSequenceDefinitionIds: sequence,
      knownTopDefinitionId: top,
      knownTopIsAgenda: cardDefinitionType(top) === "agenda",
    };
  }
  const rdDepth =
    skipped && remaining !== undefined
      ? remaining
      : installedRdAccessDepthEstimate(input);
  if (!freshness || freshness.freshness === "invalidated")
    return applyRdAgendaDistributionPressure(
      input,
      beliefState,
      unknownCentralPayoff("rd", [
        "central_memory_payoff:invalidated",
        ...(freshness?.invalidationReasons ?? []),
      ]),
    );
  if (freshness.freshness === "fresh_after_top_removed") {
    return {
      payoff: "fresh",
      accessFacts: { knownTargetDefinitionIds: [], trashBudget: "unknown" },
      knownNoCurrentPayoff: false,
      accessNoveltyRatio: 1,
      score: 160,
      penalty: 0,
      reasons: ["rnd_top_fresh_after_access_removed"],
      evidence: [
        "central_target:rd",
        "central_memory_payoff:fresh",
        `rnd_freshness:${freshness.freshness}`,
      ],
    };
  }
  const definitionId = freshness.knownTopDefinitionId;
  if (freshness.freshness !== "stale_known_same_top") {
    return applyRdAgendaDistributionPressure(
      input,
      beliefState,
      unknownCentralPayoff("rd", [
        `rnd_freshness:${freshness.freshness}`,
        `rnd_known_top_definition:${definitionId ?? "unknown"}`,
      ]),
    );
  }

  const type = definitionId ? cardDefinitionType(definitionId) : undefined;
  const path =
    skipped && hqBudget ? hqBudget : knownCentralPathCost(input, "rd");
  const evidenceBase = [
    "central_target:rd",
    "central_memory_payoff:known",
    `rnd_freshness:${freshness.freshness}`,
    `rnd_known_top_definition:${definitionId ?? "unknown"}`,
    `rnd_known_top_type:${type ?? "unknown"}`,
    `rnd_known_top_visible_break_cost:${path.visibleBreakCost}`,
    `rnd_known_top_credits_after_path:${path.creditsAfterPath}`,
    `rnd_freshened_by_runner_access:${freshness.freshenedByRunnerAccess === true}`,
    `rnd_known_sequence_count:${freshness.knownSequenceDefinitionIds?.length ?? 0}`,
  ];

  const sequencePayoff = evaluateKnownRdAccessSequencePayoff(
    input,
    freshness.knownSequenceDefinitionIds,
    path,
    evidenceBase,
    rdDepth,
  );
  if (sequencePayoff) return sequencePayoff;

  if (type === "agenda" || freshness.knownTopIsAgenda === true) {
    return {
      payoff: "agenda",
      accessFacts: {
        knownTargetDefinitionIds: definitionId ? [definitionId] : [],
        trashBudget: "not_applicable",
      },
      knownNoCurrentPayoff: false,
      accessNoveltyRatio: 1,
      score: 520,
      penalty: 0,
      reasons: ["known_rnd_top_agenda_pressure"],
      evidence: [
        ...evidenceBase,
        "central_memory_payoff:agenda",
        "rd_run_boosted_by_known_top_agenda:true",
      ],
    };
  }

  if (rdDepth > 1) {
    return {
      payoff: "access_bonus",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownNoCurrentPayoff: false,
      accessNoveltyRatio: knownRdAccessNoveltyRatio(rdDepth, freshness),
      score: 120,
      penalty: 0,
      reasons: ["known_rnd_top_repeat_has_access_bonus"],
      evidence: [...evidenceBase, "central_memory_payoff:access_bonus"],
    };
  }

  if (!definitionId) {
    return {
      payoff: "known_low_value",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownNoCurrentPayoff: true,
      accessNoveltyRatio: 0,
      score: 0,
      penalty: 700,
      reasons: [
        "known_rnd_top_label_only_stale",
        "central_known_no_current_payoff",
      ],
      evidence: [
        ...evidenceBase,
        "rd_run_suppressed_by_known_low_value_top:true",
        "central_memory_payoff:known_low_value",
      ],
    };
  }

  if (type === "asset" || type === "upgrade") {
    const trashCost = cardDefinitionTrashCost(definitionId);
    if (trashCost !== undefined) {
      const affordable = path.creditsAfterPath >= trashCost;
      const creditsAfterTrash = path.creditsAfterPath - trashCost;
      const reserveSafe =
        creditsAfterTrash >= RND_KNOWN_TOP_TRASH_RESERVE_FLOOR;
      if (affordable && !reserveSafe) {
        return {
          payoff: "trash_unaffordable",
          accessFacts: {
            knownTargetDefinitionIds: [definitionId],
            trashBudget: trashCost,
          },
          knownNoCurrentPayoff: true,
          accessNoveltyRatio: 0,
          score: 0,
          penalty: 700,
          reasons: [
            "known_rnd_top_trash_reserve_unsafe",
            "central_known_no_current_payoff",
          ],
          evidence: [
            ...evidenceBase,
            `rnd_known_top_trash_cost:${trashCost}`,
            "rnd_known_top_trash_affordable:true",
            `rnd_known_top_credits_after_trash:${creditsAfterTrash}`,
            `rnd_known_top_trash_reserve_floor:${RND_KNOWN_TOP_TRASH_RESERVE_FLOOR}`,
            "rd_run_suppressed_by_known_trash_reserve:true",
            "central_memory_payoff:trash_unaffordable",
          ],
        };
      }
      if (
        affordable &&
        recentRunnerDeclinedKnownRdTopTrash(input, definitionId)
      ) {
        return {
          payoff: "known_low_value",
          accessFacts: {
            knownTargetDefinitionIds: [definitionId],
            trashBudget: trashCost,
          },
          knownNoCurrentPayoff: true,
          accessNoveltyRatio: 0,
          score: 0,
          penalty: 700,
          reasons: [
            "known_rnd_top_declined_trash_same_top",
            "central_known_no_current_payoff",
          ],
          evidence: [
            ...evidenceBase,
            `rnd_known_top_trash_cost:${trashCost}`,
            "rnd_known_top_trash_affordable:true",
            "rd_run_suppressed_by_recent_declined_trash:true",
            "central_memory_payoff:known_low_value",
          ],
        };
      }
      return {
        payoff: affordable ? "trash_affordable" : "trash_unaffordable",
        accessFacts: {
          knownTargetDefinitionIds: [definitionId],
          trashBudget: trashCost,
        },
        knownNoCurrentPayoff: !affordable,
        accessNoveltyRatio: affordable ? 1 : 0,
        score: affordable ? 150 : 0,
        penalty: affordable ? 0 : 700,
        reasons: [
          affordable
            ? "known_rnd_top_trash_affordable_after_ice"
            : "known_rnd_top_trash_unaffordable_after_ice",
          ...(affordable
            ? ["known_rnd_top_trash_target"]
            : [
                "known_rnd_top_low_value_stale",
                "central_known_no_current_payoff",
              ]),
        ],
        evidence: [
          ...evidenceBase,
          `rnd_known_top_trash_cost:${trashCost}`,
          `rnd_known_top_trash_affordable:${affordable}`,
          affordable
            ? "rd_run_boosted_by_known_top_trashable:true"
            : "rd_run_suppressed_by_known_low_value_top:true",
          `central_memory_payoff:${affordable ? "trash_affordable" : "trash_unaffordable"}`,
        ],
      };
    }
  }

  return {
    payoff: "known_low_value",
    accessFacts: {
      knownTargetDefinitionIds: [],
      trashBudget: "not_applicable",
    },
    knownNoCurrentPayoff: true,
    accessNoveltyRatio: 0,
    score: 0,
    penalty: 640,
    reasons: [
      "known_rnd_top_low_value_stale",
      "central_known_no_current_payoff",
    ],
    evidence: [
      ...evidenceBase,
      "rd_run_suppressed_by_known_low_value_top:true",
      "central_memory_payoff:known_low_value",
    ],
  };
}

function applyRdAgendaDistributionPressure(
  input: AiDecisionInput,
  beliefState: BeliefState,
  payoff: KnownCentralAccessPayoff,
): KnownCentralAccessPayoff {
  const memory = beliefState.runnerOpponentModel?.hqHandMemory;
  if (!memory || input.playerView.opponent.handCount <= 0) return payoff;
  const assessment = assessHqKnownness(
    input,
    memory,
    defaultCentralAccessBudget(input),
  );
  // Speculative HQ upside remains relevant to HQ. It does not undo the
  // distribution evidence from known low-value copies for the R&D route.
  const halfOfHqIsKnownLowValue =
    assessment.knownLowValueCount * 2 >= assessment.handCount;
  const lowValueKnownness =
    assessment.knownnessPayoff === "mostly_known_low_value" ||
    assessment.knownnessPayoff === "partially_known_low_value" ||
    (assessment.knownnessPayoff === "candidate_possible_payoff" &&
      halfOfHqIsKnownLowValue);
  const knownPayoffRemains =
    assessment.knownAgendaCount > 0 || assessment.knownTrashPayoffCount > 0;
  if (!lowValueKnownness || knownPayoffRemains) return payoff;

  const fastAdvanceSupportVisible = corpVisibleFastAdvanceSupport(input);
  const knownnessBonus =
    assessment.knownnessPayoff === "mostly_known_low_value" ? 260 : 160;
  const fastAdvanceBonus = fastAdvanceSupportVisible ? 100 : 0;
  const bonus = knownnessBonus + fastAdvanceBonus;
  return {
    ...payoff,
    bonus: (payoff.bonus ?? 0) + bonus,
    reasons: [
      ...payoff.reasons,
      "agenda_distribution_shift_from_known_low_value_hq_to_rd",
      ...(fastAdvanceSupportVisible
        ? ["visible_fast_advance_support_compresses_remote_score_window"]
        : []),
    ],
    evidence: [
      ...payoff.evidence,
      "central_distribution_shift:hq_known_low_value_to_rd",
      `rd_pressure_hq_known_fraction:${assessment.knownFraction}`,
      `rd_pressure_hq_unknown_rest:${assessment.unknownRestCount}`,
      `corp_visible_fast_advance_support:${fastAdvanceSupportVisible}`,
      `rd_distribution_pressure_bonus:${bonus}`,
      "rd_run_boosted_by_hq_knownness_distribution:true",
    ],
  };
}

function corpVisibleFastAdvanceSupport(input: AiDecisionInput): boolean {
  return input.playerView.servers.some((server) =>
    visibleInstalledServerCards(server).some((card) => {
      if (card.known !== true || !card.definitionId) return false;
      const hint = AI_HINTS_BY_CARD.get(card.definitionId);
      return (
        hint?.functionSignals?.includes("score.fast_advance_support") ===
          true || hint?.lineSupport?.includes("corp.fast_advance") === true
      );
    }),
  );
}

function evaluateKnownRdAccessSequencePayoff(
  input: AiDecisionInput,
  knownSequenceDefinitionIds: readonly number[] | undefined,
  path: { visibleBreakCost: number; creditsAfterPath: number },
  evidenceBase: string[],
  accessDepth: number,
): KnownCentralAccessPayoff | undefined {
  if (accessDepth <= 1) return undefined;
  if (
    !knownSequenceDefinitionIds ||
    knownSequenceDefinitionIds.length < accessDepth
  ) {
    return undefined;
  }

  const accessedDefinitions = knownSequenceDefinitionIds.slice(0, accessDepth);
  const sequenceEvidence = [
    ...evidenceBase,
    `rnd_known_access_depth_estimate:${accessDepth}`,
    `rnd_known_sequence_evaluated_count:${accessedDefinitions.length}`,
  ];
  const agendaDefinitionId = accessedDefinitions.find(
    (candidate) => cardDefinitionType(candidate) === "agenda",
  );
  if (agendaDefinitionId) {
    return {
      payoff: "agenda",
      accessFacts: {
        knownTargetDefinitionIds: [agendaDefinitionId],
        trashBudget: "not_applicable",
      },
      knownNoCurrentPayoff: false,
      accessNoveltyRatio: 1,
      score: 520,
      penalty: 0,
      reasons: ["known_rnd_access_sequence_agenda_pressure"],
      evidence: [
        ...sequenceEvidence,
        `rnd_known_sequence_agenda_definition:${agendaDefinitionId}`,
        "central_memory_payoff:agenda",
        "rd_run_boosted_by_known_sequence_agenda:true",
      ],
    };
  }

  const trashCandidate = accessedDefinitions
    .map((definitionId) => {
      const type = cardDefinitionType(definitionId);
      if (type !== "asset" && type !== "upgrade") return undefined;
      const trashCost = cardDefinitionTrashCost(definitionId);
      if (trashCost === undefined) return undefined;
      const creditsAfterTrash = path.creditsAfterPath - trashCost;
      return {
        definitionId,
        trashCost,
        affordable: path.creditsAfterPath >= trashCost,
        reserveSafe: creditsAfterTrash >= RND_KNOWN_TOP_TRASH_RESERVE_FLOOR,
        creditsAfterTrash,
      };
    })
    .find((candidate) => candidate?.affordable && candidate.reserveSafe);

  if (trashCandidate) {
    return {
      payoff: "trash_affordable",
      accessFacts: {
        knownTargetDefinitionIds: [trashCandidate.definitionId],
        trashBudget: trashCandidate.trashCost,
      },
      knownNoCurrentPayoff: false,
      accessNoveltyRatio: 1,
      score: 150,
      penalty: 0,
      reasons: [
        "known_rnd_access_sequence_trash_affordable_after_ice",
        "known_rnd_access_sequence_trash_target",
      ],
      evidence: [
        ...sequenceEvidence,
        `rnd_known_sequence_trash_definition:${trashCandidate.definitionId}`,
        `rnd_known_sequence_trash_cost:${trashCandidate.trashCost}`,
        `rnd_known_sequence_credits_after_trash:${trashCandidate.creditsAfterTrash}`,
        "central_memory_payoff:trash_affordable",
        "rd_run_boosted_by_known_sequence_trashable:true",
      ],
    };
  }

  return {
    payoff: "known_low_value",
    accessFacts: {
      knownTargetDefinitionIds: [],
      trashBudget: "not_applicable",
    },
    knownNoCurrentPayoff: true,
    accessNoveltyRatio: 0,
    score: 0,
    penalty: 760,
    reasons: [
      "known_rnd_access_sequence_low_value_stale",
      "central_known_no_current_payoff",
    ],
    evidence: [
      ...sequenceEvidence,
      "central_memory_payoff:known_low_value",
      "rd_run_suppressed_by_known_sequence_no_payoff:true",
    ],
  };
}

function evaluateKnownHqAccessPayoff(
  input: AiDecisionInput,
  beliefState: BeliefState,
  routeBudget?: HqAccessBudget & { remainingHqDepth?: number },
): KnownCentralAccessPayoff {
  const memory = beliefState.runnerOpponentModel?.hqHandMemory;
  if (!memory) return unknownCentralPayoff("hq", ["hq_hand_memory:none"]);
  const safeKnownDefinitions = expandHqSafeDefinitionIds(memory);
  const economy = routeBudget ?? defaultCentralAccessBudget(input);
  const assessment = assessHqKnownness(input, memory, economy);
  const informationChance = assessment.informationChanceEstimate;
  const hqAccess = {
    accessDepth: assessment.accessDepthEstimate,
    ...(assessment.quotedDepth !== undefined
      ? { quotedDepth: assessment.quotedDepth }
      : {}),
    informationChance,
  };
  const evidence = [
    "central_target:hq",
    memory.allCardsKnown
      ? "central_memory_payoff:known"
      : assessment.safeKnownCount > 0 || assessment.candidateKnownCount > 0
        ? "central_memory_payoff:partial_known"
        : "central_memory_payoff:unknown",
    `hq_hand_known_count:${assessment.safeKnownCount}`,
    `hq_hand_count:${assessment.handCount}`,
    `hq_all_cards_known:${memory.allCardsKnown}`,
    `hq_unknown_cards:${assessment.handCount - assessment.safeKnownCount}`,
    `hq_safe_definition_count:${assessment.safeKnownCount}`,
    `hq_candidate_group_count:${assessment.candidateGroupCount}`,
    `hq_unknown_rest_count:${assessment.unknownRestCount}`,
    `hq_minimum_unknown_count:${memory.ledger.minimumUnknownCount}`,
    `hq_known_fraction:${assessment.knownFraction}`,
    `hq_unknown_fraction:${assessment.unknownFraction}`,
    `hq_known_agenda_count:${assessment.knownAgendaCount}`,
    `hq_known_trash_payoff_count:${assessment.knownTrashPayoffCount}`,
    `hq_known_low_value_count:${assessment.knownLowValueCount}`,
    `hq_candidate_known_count:${assessment.candidateKnownCount}`,
    `hq_candidate_payoff_summary:agenda:${assessment.candidatePossibleAgendaCount}:trash:${assessment.candidatePossibleTrashPayoffCount}:low:${assessment.candidateLowValueCount}`,
    `hq_access_depth_estimate:${assessment.accessDepthEstimate}`,
    `hq_access_depth_quoted:${assessment.quotedDepth ?? "unknown"}`,
    `hq_unknown_access_chance_estimate:${assessment.unknownAccessChanceEstimate}`,
    `hq_information_chance_upper_estimate:${informationChance}`,
    `hq_knownness_payoff:${assessment.knownnessPayoff}`,
    `hq_knownness_penalty:${assessment.knownnessPenalty}`,
    `hq_memory_retained_after_draw_departure:${hqMemoryRetainedAfterDrawDeparture(memory, assessment)}`,
    `hq_memory_invalidated_reason:${hqMemoryInvalidatedReason(memory)}`,
    `hq_visible_break_cost:${economy.visibleBreakCost}`,
    `hq_credits_after_path:${economy.creditsAfterPath}`,
  ];
  if (assessment.handCount === 0) {
    return hqNoCardPayoff(evidence, hqAccess, "hq_empty_no_access_payoff", 900);
  }
  if (assessment.knownAgendaCount > 0) {
    const [chance, upperChance] = hqPayoffChanceBounds(
      memory,
      hqDefinitionIsAgenda,
      hqAccess.accessDepth,
    );
    return {
      payoff: "agenda",
      accessFacts: {
        knownTargetDefinitionIds: [
          ...new Set(safeKnownDefinitions.filter(hqDefinitionIsAgenda)),
        ],
        trashBudget: "not_applicable",
      },
      hqAccess,
      knownNoCurrentPayoff: false,
      accessNoveltyRatio: Math.max(informationChance, chance),
      score: 520,
      penalty: sampledHqPayoffPenalty("agenda", chance),
      reasons: ["known_hq_agenda_pressure"],
      evidence: [
        ...evidence,
        `hq_agenda_hit_chance_lower_estimate:${chance}`,
        `hq_agenda_hit_chance_upper_estimate:${upperChance}`,
        "central_memory_payoff:agenda",
      ],
    };
  }
  const profitable = assessment.trashImpacts.filter(
    ({ impact }) => impact.recommendation === "trash",
  );
  const profitableKnown = profitable.filter(({ definitionId }) =>
    safeKnownDefinitions.includes(definitionId),
  );
  if (profitableKnown.length > 0) {
    const targets = profitableKnown.map((target) => {
      const [chance, upperChance] = hqPayoffChanceBounds(
        memory,
        (id) => id === target.definitionId,
        hqAccess.accessDepth,
      );
      return {
        ...target,
        chance,
        upperChance,
        expectedMargin: target.impact.margin * chance,
      };
    });
    const target = targets.reduce((best, candidate) =>
      candidate.expectedMargin > best.expectedMargin ? candidate : best,
    );
    const { chance, upperChance } = target;
    return {
      payoff: "trash_affordable",
      accessFacts: {
        knownTargetDefinitionIds: [target.definitionId],
        trashBudget: target.impact.generalCreditCost,
      },
      hqAccess,
      knownNoCurrentPayoff: false,
      accessNoveltyRatio: Math.max(informationChance, chance),
      score: 120,
      penalty: sampledHqPayoffPenalty("trash_affordable", chance),
      reasons: ["known_hq_trash_affordable_after_ice"],
      evidence: [
        ...evidence,
        ...target.impact.evidenceCodes,
        `hq_trash_hit_chance_lower_estimate:${chance}`,
        `hq_trash_hit_chance_upper_estimate:${upperChance}`,
        `hq_known_trash_definition:${target.definitionId}`,
        `hq_known_trash_cost:${target.impact.trashCost}`,
        "central_memory_payoff:trash_affordable",
      ],
    };
  }
  const declined = assessment.trashImpacts.filter(
    ({ definitionId }) =>
      safeKnownDefinitions.includes(definitionId) &&
      recentRunnerDeclinedKnownHqTrash(input, definitionId),
  );
  for (const { impact } of assessment.trashImpacts)
    evidence.push(...impact.evidenceCodes);
  if (declined.length > 0)
    evidence.push(`hq_known_trash_declined_count:${declined.length}`);
  if (memory.allCardsKnown) {
    const shortfall = assessment.trashImpacts.some(
      ({ impact }) => impact.creditsAfterTrash < 0,
    );
    if (shortfall) {
      return {
        ...hqNoCardPayoff(
          evidence,
          hqAccess,
          "known_hq_trash_unaffordable_after_ice",
          700,
        ),
        payoff: "trash_unaffordable",
      };
    }
    const reason =
      declined.length > 0
        ? "known_hq_trash_payoff_already_declined"
        : assessment.trashImpacts.length > 0
          ? "known_hq_trash_impact_below_cost"
          : "known_hq_hand_low_value";
    return hqNoCardPayoff(evidence, hqAccess, reason, 640);
  }

  const possiblePayoff =
    assessment.knownnessPayoff === "candidate_possible_payoff";
  const informationPenalty =
    possiblePayoff || assessment.knownnessPenalty === 0
      ? 0
      : Math.round(
          (scoreForPayoff("fresh") - scoreForPayoff("unknown")) *
            (1 - assessment.informationShareEstimate),
        );
  const reason =
    assessment.knownnessPayoff === "mostly_known_low_value"
      ? "hq_mostly_known_low_value"
      : assessment.knownnessPayoff === "partially_known_low_value"
        ? "hq_partially_known_low_value"
        : "hq_remaining_access_information";
  return {
    ...unknownCentralPayoff("hq", evidence),
    hqAccess,
    accessNoveltyRatio: assessment.informationShareEstimate,
    penalty: assessment.knownnessPenalty + informationPenalty,
    reasons: [reason],
  };
}

function centralRootOnlyPayoff(
  input: AiDecisionInput,
  server: "hq" | "rd",
  budget: HqAccessBudget,
  skipped: number,
): KnownCentralAccessPayoff {
  const root = input.playerView.servers.find((s) => s.id === server)!.root;
  const support = knownRemoteTrashCreditSupport(input, "upgrade");
  const options = root
    .flatMap((card) => {
      if (!card.known || !card.definitionId || card.type !== "upgrade")
        return [];
      const planningCard = planningCardByDefinitionId(card.definitionId);
      const trashCost = cardDefinitionTrashCost(card.definitionId);
      if (!planningCard || trashCost === undefined) return [];
      const impact = assessRunnerAccessTrashImpactFromPlanningCard({
        accessed: card,
        planningCard,
        trashCost,
        dedicatedTrashCredits: support.dedicatedCredits,
        decisionContext: input,
        runnerCredits: budget.creditsAfterPath,
        economyReserve: budget.economyReserve,
        minimumCreditFloor: budget.minimumCreditFloor,
      });
      return impact ? [impact] : [];
    })
    .sort(
      (a, b) =>
        Number(b.recommendation === "trash") -
          Number(a.recommendation === "trash") || b.margin - a.margin,
    );
  const best = options[0];
  const trash = best?.recommendation === "trash";
  const evidence = [
    `central_target:${server}`,
    `central_stored_reduction:${skipped}`,
    "central_stored_remaining:0",
    `central_root_credits_after_path:${budget.creditsAfterPath}`,
    ...(best?.evidenceCodes ?? []),
  ];
  const unknownRoot = !trash && root.some((card) => !card.known);
  return {
    payoff: trash
      ? "trash_affordable"
      : unknownRoot
        ? "unknown"
        : "known_low_value",
    accessFacts: {
      knownTargetDefinitionIds: best ? [best.targetDefinitionId] : [],
      trashBudget: best?.generalCreditCost ?? "not_applicable",
    },
    ...(server === "hq"
      ? { hqAccess: { accessDepth: 0, quotedDepth: 0, informationChance: 0 } }
      : {}),
    knownNoCurrentPayoff: !trash && !unknownRoot,
    accessNoveltyRatio: 0,
    score: 0,
    penalty: trash || unknownRoot ? 0 : 700,
    reasons: [
      trash
        ? "central_root_trash"
        : unknownRoot
          ? "central_root_unknown"
          : "central_known_no_current_payoff",
    ],
    evidence,
  };
}

function hqNoCardPayoff(
  evidence: string[],
  hqAccess: NonNullable<KnownCentralAccessPayoff["hqAccess"]>,
  reason: string,
  penalty: number,
): KnownCentralAccessPayoff {
  return {
    payoff: "known_low_value",
    accessFacts: {
      knownTargetDefinitionIds: [],
      trashBudget: "not_applicable",
    },
    hqAccess,
    knownNoCurrentPayoff: true,
    accessNoveltyRatio: 0,
    score: 0,
    penalty,
    reasons: [reason, "central_known_no_current_payoff"],
    evidence: [
      ...evidence,
      reason,
      "central_memory_payoff:known_low_value",
      ...(reason === "hq_empty_no_access_payoff"
        ? [
            "hq_empty_no_access_payoff:true",
            "hq_run_suppressed_by_empty_hq:true",
          ]
        : ["hq_run_suppressed_by_fully_known_low_value_hand:true"]),
    ],
  };
}

function hqPayoffChanceBounds(
  memory: NonNullable<BeliefState["runnerOpponentModel"]>["hqHandMemory"],
  matches: (id: number) => boolean,
  depth: number,
): readonly [number, number] {
  const count = (definitions: typeof memory.ledger.possibleDefinitions) =>
    definitions.reduce(
      (sum, { definitionId, count }) =>
        matches(definitionId) ? sum + count : sum,
      0,
    );
  const guaranteed = count(memory.ledger.safeDefinitions);
  const maximum = Math.min(
    memory.handCount - memory.knownCount + guaranteed,
    count(memory.ledger.possibleDefinitions) + memory.ledger.unknownRestCount,
  );
  return [
    estimateAccessChance(memory.handCount, guaranteed, depth),
    estimateAccessChance(memory.handCount, maximum, depth),
  ];
}

function sampledHqPayoffPenalty(
  payoff: "agenda" | "trash_affordable",
  chance: number,
): number {
  return Math.round(
    (scoreForPayoff(payoff) - scoreForPayoff("unknown")) * (1 - chance),
  );
}

function hqDefinitionIsAgenda(definitionId: number): boolean {
  return cardDefinitionType(definitionId) === "agenda";
}

function defaultCentralAccessBudget(
  input: AiDecisionInput,
  server: "hq" | "rd" = "hq",
): HqAccessBudget {
  const posture = buildRunnerEconomyPosture({ input });
  return {
    ...(input.playerView.run?.successful === true
      ? { visibleBreakCost: 0, creditsAfterPath: input.playerView.own.credits }
      : knownCentralPathCost(input, server)),
    economyReserve: posture.desiredCreditReserve,
    minimumCreditFloor: posture.minimumCreditFloor,
  };
}

function assessHqKnownness(
  input: AiDecisionInput,
  memory: NonNullable<BeliefState["runnerOpponentModel"]>["hqHandMemory"],
  budget: HqAccessBudget & { remainingHqDepth?: number },
): HqKnownnessAssessment {
  const baseAccessDepth = Math.max(1, budget.baseAccessDepth ?? 1);
  const currentBonus = input.playerView.own.runnerHqAccessBonus;
  const quotedDepth =
    budget.remainingHqDepth ??
    (currentBonus === undefined ? undefined : baseAccessDepth + currentBonus);
  const accessDepthEstimate =
    quotedDepth ?? installedHqAccessDepthEstimate(input, baseAccessDepth);
  const safeKnownDefinitions = expandHqSafeDefinitionIds(memory);
  const safeKnownCount = safeKnownDefinitions.length;
  const safeCounts = new Map(
    memory.ledger.safeDefinitions.map(({ definitionId, count }) => [
      definitionId,
      count,
    ]),
  );
  const possible = memory.ledger.possibleDefinitions;
  const candidateDefinitions = possible.flatMap(({ definitionId, count }) =>
    Array<number>(
      Math.max(0, count - (safeCounts.get(definitionId) ?? 0)),
    ).fill(definitionId),
  );
  const trashImpacts = possible.flatMap(({ definitionId }) => {
    const definition = planningCardByDefinitionId(definitionId);
    const trashCost = cardDefinitionTrashCost(definitionId);
    if (
      !definition ||
      trashCost === undefined ||
      (definition.cardType !== "asset" && definition.cardType !== "upgrade")
    )
      return [];
    const impact = assessRunnerAccessTrashImpactFromPlanningCard({
      planningCard: definition,
      accessed: { known: true, definitionId, rezzed: false },
      centralZone: "hq",
      trashCost,
      runnerCredits: budget.creditsAfterPath,
      economyReserve: budget.economyReserve,
      minimumCreditFloor: budget.minimumCreditFloor,
      decisionContext: input,
    });
    return impact ? [{ definitionId, impact }] : [];
  });
  const productive = new Set(
    trashImpacts
      .filter(({ impact }) => impact.recommendation === "trash")
      .map(({ definitionId }) => definitionId),
  );
  const isLowValue = (definitionId: number) =>
    !!cardDefinitionType(definitionId) &&
    !hqDefinitionIsAgenda(definitionId) &&
    !productive.has(definitionId);
  const handCount = memory.handCount;
  const unknownCount = memory.ledger.unknownRestCount;
  const constrainedKnownCount = Math.max(0, handCount - unknownCount);
  const candidateKnownCount = Math.max(
    0,
    constrainedKnownCount - safeKnownCount,
  );
  const knownAgendaCount =
    safeKnownDefinitions.filter(hqDefinitionIsAgenda).length;
  const knownTrashPayoffCount = safeKnownDefinitions.filter((id) =>
    productive.has(id),
  ).length;
  const knownLowValueCount = safeKnownDefinitions.filter(isLowValue).length;
  const candidatePossibleAgendaCount =
    candidateDefinitions.filter(hqDefinitionIsAgenda).length;
  const candidatePossibleTrashPayoffCount = candidateDefinitions.filter((id) =>
    productive.has(id),
  ).length;
  const candidateLowValueCount = candidateDefinitions.filter(isLowValue).length;
  const knownFraction =
    handCount > 0 ? round(constrainedKnownCount / handCount) : 0;
  const unknownFraction = handCount > 0 ? round(unknownCount / handCount) : 0;
  const unknownAccessChanceEstimate = estimateAccessChance(
    handCount,
    unknownCount,
    accessDepthEstimate,
  );
  const distinguishable = candidateDefinitions.filter(
    (id) => (safeCounts.get(id) ?? 0) < accessDepthEstimate,
  ).length;
  const potentiallyInformativeSlots = Math.min(
    handCount - safeKnownCount,
    unknownCount + distinguishable,
  );
  const informationChanceEstimate = estimateAccessChance(
    handCount,
    potentiallyInformativeSlots,
    accessDepthEstimate,
  );
  // A probability of at least one novel card is useful for follow-up
  // admission. The value of each additional access uses its marginal share.
  const informationShareEstimate =
    handCount > 0 ? round(potentiallyInformativeSlots / handCount) : 0;
  const candidateGroupCount = memory.ledger.candidateGroups.length;
  const knownnessPayoff = hqKnownnessPayoff({
    handCount,
    knownFraction,
    unknownFraction,
    unknownAccessChanceEstimate,
    informationShareEstimate,
    minimumUnknownCount: memory.ledger.minimumUnknownCount,
    knownAgendaCount,
    knownTrashPayoffCount,
    knownLowValueCount,
    candidatePossibleAgendaCount,
    candidatePossibleTrashPayoffCount,
    candidateLowValueCount,
    candidateGroupCount,
  });
  return {
    handCount,
    safeKnownCount,
    candidateKnownCount,
    candidateGroupCount,
    unknownRestCount: unknownCount,
    knownFraction,
    unknownFraction,
    knownAgendaCount,
    knownTrashPayoffCount,
    knownLowValueCount,
    candidatePossibleAgendaCount,
    candidatePossibleTrashPayoffCount,
    candidateLowValueCount,
    accessDepthEstimate,
    unknownAccessChanceEstimate,
    informationChanceEstimate,
    informationShareEstimate,
    trashImpacts,
    ...(quotedDepth !== undefined ? { quotedDepth } : {}),
    knownnessPenalty: hqKnownnessPenalty(knownnessPayoff, knownFraction),
    knownnessPayoff,
  };
}
function hqKnownnessPayoff(params: {
  handCount: number;
  knownFraction: number;
  unknownFraction: number;
  unknownAccessChanceEstimate: number;
  informationShareEstimate: number;
  minimumUnknownCount: number;
  knownAgendaCount: number;
  knownTrashPayoffCount: number;
  knownLowValueCount: number;
  candidatePossibleAgendaCount: number;
  candidatePossibleTrashPayoffCount: number;
  candidateLowValueCount: number;
  candidateGroupCount: number;
}): HqKnownnessAssessment["knownnessPayoff"] {
  if (params.knownAgendaCount > 0) return "known_agenda";
  if (params.knownTrashPayoffCount > 0) return "known_trash_affordable";
  if (
    params.candidatePossibleAgendaCount > 0 ||
    params.candidatePossibleTrashPayoffCount > 0
  ) {
    return "candidate_possible_payoff";
  }
  if (params.handCount <= 0 || params.knownFraction === 0) return "unknown";
  // With an unidentified card in every possible hand, accessible candidate
  // distinctions can make the majority of the hand worth investigating.
  if (params.minimumUnknownCount > 0 && params.informationShareEstimate > 0.5)
    return "meaningful_unknown_rest";
  const lowValueCount =
    params.knownLowValueCount + params.candidateLowValueCount;
  const lowValueFraction =
    params.handCount > 0 ? lowValueCount / params.handCount : 0;
  if (
    params.knownFraction >= 0.75 &&
    lowValueFraction >= 0.6 &&
    params.unknownAccessChanceEstimate < 0.5
  ) {
    return "mostly_known_low_value";
  }
  if (params.knownFraction >= 0.5 && lowValueFraction >= 0.4) {
    return "partially_known_low_value";
  }
  if (
    params.unknownFraction >= 0.45 ||
    params.unknownAccessChanceEstimate >= 0.45
  ) {
    return "meaningful_unknown_rest";
  }
  if (params.candidateGroupCount > 0) return "partially_known_low_value";
  return "unknown";
}

function hqKnownnessPenalty(
  payoff: HqKnownnessAssessment["knownnessPayoff"],
  knownFraction: number,
): number {
  if (
    payoff !== "mostly_known_low_value" &&
    payoff !== "partially_known_low_value"
  ) {
    return 0;
  }
  const base =
    payoff === "mostly_known_low_value"
      ? 500 * knownFraction
      : 360 * knownFraction;
  return Math.max(40, Math.round(base));
}

function expandHqSafeDefinitionIds(
  memory: NonNullable<BeliefState["runnerOpponentModel"]>["hqHandMemory"],
): number[] {
  return memory.ledger.safeDefinitions.flatMap(({ definitionId, count }) =>
    Array<number>(count).fill(definitionId),
  );
}

function estimateAccessChance(
  handCount: number,
  interestingCount: number,
  accessDepth: number,
): number {
  if (handCount <= 0 || interestingCount <= 0) return 0;
  const depth = Math.max(1, Math.min(handCount, accessDepth));
  let missChance = 1;
  for (let index = 0; index < depth; index += 1) {
    const remainingCards = handCount - index;
    const remainingMisses = Math.max(0, handCount - interestingCount - index);
    missChance *= remainingMisses / remainingCards;
  }
  return round(1 - missChance);
}

function installedHqAccessDepthEstimate(
  input: AiDecisionInput,
  base: number,
): number {
  let extraAccess = 0;
  for (const card of input.playerView.own.rig ?? []) {
    if (!card.known || !card.definitionId) continue;
    const hint = AI_HINTS_BY_CARD.get(card.definitionId);
    for (const effect of hint?.effects ?? []) {
      if (effect.kind !== "multiaccess" || !effectScopeMatchesHq(effect.scope))
        continue;
      const amount = effect.amount;
      if (
        typeof amount === "number" &&
        Number.isSafeInteger(amount) &&
        amount > 0
      )
        extraAccess += amount;
    }
  }
  return base + extraAccess;
}

function effectScopeMatchesHq(scope: unknown): boolean {
  return scope === "hq" || scope === "server";
}

function hqMemoryRetainedAfterDrawDeparture(
  memory: NonNullable<BeliefState["runnerOpponentModel"]>["hqHandMemory"],
  assessment: HqKnownnessAssessment,
): boolean {
  return (
    assessment.safeKnownCount > 0 &&
    memory.invalidationReasons.some((reason) =>
      hqMemoryInvalidationReasonMatches(
        reason,
        HQ_DRAW_DEPARTURE_INVALIDATION_REASONS,
      ),
    )
  );
}

function hqMemoryInvalidatedReason(
  memory: NonNullable<BeliefState["runnerOpponentModel"]>["hqHandMemory"],
): string {
  const reason = memory.invalidationReasons.find((candidate) =>
    hqMemoryInvalidationReasonMatches(
      candidate,
      HQ_REORDER_INVALIDATION_REASONS,
    ),
  );
  return reason?.split(":")[0] ?? "none";
}

export function hqMemoryInvalidationReasonMatches(
  reason: string,
  reasonCodes: readonly string[],
): boolean {
  const reasonCodeSet = new Set(reasonCodes);
  return reasonCodeSet.has(reason.split(":")[0] ?? reason);
}

function knownCentralPathCost(
  input: AiDecisionInput,
  serverId: "hq" | "rd",
): { visibleBreakCost: number; creditsAfterPath: number } {
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) {
    return {
      visibleBreakCost: 0,
      creditsAfterPath: input.playerView.own.credits,
    };
  }
  const assessment = assessVisibleRunnerServerPath(input, server);
  return {
    visibleBreakCost: assessment.visibleBreakCost ?? 0,
    creditsAfterPath:
      assessment.creditBudgetAfterPath?.traceEligibleCredits ??
      Math.min(input.playerView.own.credits, assessment.creditsAfterPath),
  };
}

function installedRdAccessDepthEstimate(input: AiDecisionInput): number {
  const hasInstalledRdMultiaccess = (input.playerView.own.rig ?? []).some(
    (card) =>
      card.known !== false &&
      runnerCardProvidesInstalledRdMultiaccess(card.definitionId),
  );
  return hasInstalledRdMultiaccess ? 2 : 1;
}

function runnerCardProvidesInstalledRdMultiaccess(
  definitionId: number | undefined,
): boolean {
  if (!definitionId) return false;
  return runnerHintProvidesMultiaccess(
    AI_HINTS_BY_CARD.get(definitionId),
    "rd",
  );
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

function recentRunnerDeclinedKnownRdTopTrash(
  input: AiDecisionInput,
  definitionId: number,
): boolean {
  const history = mergedPublicHistory(input);
  const accessIndex = findLastHistoryIndex(
    history,
    (event) =>
      publicActor(event) === "runner" &&
      publicActionType(event) === "access_card" &&
      eventServerId(event) === "rd" &&
      event.publicPayload.cardDefinitionId === definitionId,
  );
  if (accessIndex < 0) return false;
  const accessEvent = history[accessIndex];
  if (!accessEvent) return false;
  if ((input.playerView.stateVersion ?? 0) - eventVersion(accessEvent) > 12)
    return false;
  let declined = false;
  let sameRun = true;
  for (const event of history.slice(accessIndex + 1)) {
    const actionType = publicActionType(event);
    const actor = publicActor(event);
    if (actor === "runner" && !declined) {
      if (actionType === "access_card" || runStartServerIdFromEvent(event))
        return false;
      if (actionType === "decline_trash") {
        const declineServerId = eventServerId(event);
        if (declineServerId !== undefined && declineServerId !== "rd")
          return false;
        declined = true;
        continue;
      }
    }
    // A multiaccess can remove a deeper card while the declined top
    // remains in place. The caller has already checked top freshness.
    if (runStartServerIdFromEvent(event)) sameRun = false;
    const deeperRemoval =
      sameRun &&
      declined &&
      actor === "runner" &&
      accessEvent.publicPayload.accessIndex === 0 &&
      eventServerId(event) === "rd" &&
      (actionType === "steal_agenda" || actionType === "trash_accessed_card") &&
      typeof event.publicPayload.accessIndex === "number" &&
      event.publicPayload.accessIndex > 0;
    if (eventRefreshesRdTop(event) && !deeperRemoval) return false;
    if (
      actor === "runner" &&
      (actionType === "gain_credit" ||
        actionType === "draw_card" ||
        actionType === "install_card" ||
        actionType === "activated_card_ability" ||
        actionType === "play_event")
    ) {
      return false;
    }
  }
  return declined;
}

function recentRunnerDeclinedKnownHqTrash(
  input: AiDecisionInput,
  definitionId: number,
): boolean {
  const history = mergedPublicHistory(input);
  const accessIndex = findLastHistoryIndex(
    history,
    (event) =>
      publicActor(event) === "runner" &&
      publicActionType(event) === "access_card" &&
      eventServerId(event) === "hq" &&
      event.publicPayload.accessedArea !== "root" &&
      !stringValue(event.publicPayload.accessedCardPositionKey)?.startsWith(
        "root:",
      ) &&
      event.publicPayload.cardDefinitionId === definitionId,
  );
  if (accessIndex < 0) return false;
  for (const event of history.slice(accessIndex + 1)) {
    if (publicActor(event) !== "runner") continue;
    const type = publicActionType(event);
    if (
      type === "access_card" ||
      runStartServerIdFromEvent(event) ||
      type === "trash_accessed_card" ||
      type === "steal_agenda"
    )
      return false;
    if (type === "decline_trash") return eventServerId(event) === "hq";
  }
  return false;
}

function eventRefreshesRdTop(
  event: AiDecisionInput["eventTail"][number],
): boolean {
  const actionType = publicActionType(event);
  if (actionType === "trash_accessed_card" || actionType === "steal_agenda")
    return true;
  if (publicActor(event) === "corp") {
    return (
      actionType === "draw_card" ||
      actionType === "mandatory_draw" ||
      actionType === "shuffle_stack" ||
      actionType === "reorder_cards"
    );
  }
  return false;
}

function eventServerId(
  event: AiDecisionInput["eventTail"][number],
): string | undefined {
  const payload = event.publicPayload;
  const structured =
    stringValue(payload.serverId) ??
    stringValue(payload.attackedServerId) ??
    stringValue(payload.targetServerId) ??
    stringValue(payload.server);
  if (structured) return canonicalServerId(structured);
  return (
    visibleServerLabelId(stringValue(payload.serverLabel)) ??
    visibleServerLabelId(stringValue(payload.serverName)) ??
    visibleServerLabelId(
      nestedStringPayload(payload, "targets", "serverLabel"),
    ) ??
    visibleServerLabelId(nestedStringPayload(payload, "targets", "serverName"))
  );
}

function canonicalServerId(value: string): string {
  const normalized = value.trim().toLowerCase();
  if (normalized === "r&d" || normalized === "rd" || normalized === "rnd")
    return "rd";
  if (normalized === "hq") return "hq";
  if (normalized === "archives") return "archives";
  return value;
}

function visibleServerLabelId(label: string | undefined): string | undefined {
  const normalized = label?.trim().toLowerCase();
  if (!normalized) return undefined;
  if (normalized === "r&d" || normalized === "rd") return "rd";
  if (normalized === "hq") return "hq";
  if (normalized === "archives") return "archives";
  return undefined;
}

function publicActionType(event: AiDecisionInput["eventTail"][number]): string {
  return stringValue(event.publicPayload.actionType) ?? event.type;
}

function publicActor(
  event: AiDecisionInput["eventTail"][number],
): string | undefined {
  return stringValue(event.publicPayload.actor);
}

function stringPayloadValue(
  event: AiDecisionInput["eventTail"][number],
  key: string,
): string | undefined {
  return stringValue(event.publicPayload[key]);
}

function nestedStringPayload(
  payload: Record<string, unknown>,
  objectKey: string,
  valueKey: string,
): string | undefined {
  const nested = payload[objectKey];
  if (!nested || typeof nested !== "object") return undefined;
  return stringValue((nested as Record<string, unknown>)[valueKey]);
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function unknownCentralPayoff(
  serverId: string,
  extraEvidence: string[] = [],
): KnownCentralAccessPayoff {
  return {
    payoff: "unknown",
    accessFacts: { knownTargetDefinitionIds: [], trashBudget: "unknown" },
    knownNoCurrentPayoff: false,
    accessNoveltyRatio: 1,
    score: 0,
    penalty: 0,
    reasons: [],
    evidence: [
      `central_target:${serverId}`,
      "central_memory_payoff:unknown",
      ...extraEvidence,
    ],
  };
}

function knownRdAccessNoveltyRatio(
  accessDepth: number,
  freshness: NonNullable<BeliefState["runnerOpponentModel"]>["rndTopFreshness"],
): number {
  const knownDepth = Math.min(
    accessDepth,
    Math.max(1, freshness.knownSequenceDefinitionIds?.length ?? 0),
  );
  return round(Math.max(0, accessDepth - knownDepth) / accessDepth);
}
