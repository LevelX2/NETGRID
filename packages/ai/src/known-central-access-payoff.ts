import { assessVisibleRunnerServerPath } from "./run-analysis/visible-run-server-path";
import { scoreForPayoff } from "./run-analysis/access-payoff-value";
import type { RunnerAccessFacts } from "./access/runner-access-facts";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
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
  const root = input.playerView.servers.find((s) => s.id === serverId)?.root ?? [];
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
    netAccessValue: Math.max(0, scoreForPayoff(payoff.payoff) + (payoff.bonus ?? 0) - payoff.penalty),
  };
}

export type HqKnownnessAssessment = {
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
  if (serverId === "hq") return evaluateKnownHqAccessPayoff(input, beliefState);
  if (serverId !== "rd") return unknownCentralPayoff(serverId ?? "none");
  const freshness = beliefState.runnerOpponentModel?.rndTopFreshness;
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
  const path = knownCentralPathCost(input, "rd");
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

  if (hasInstalledRdAccessBonus(input)) {
    return {
      payoff: "access_bonus",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownNoCurrentPayoff: false,
      accessNoveltyRatio: knownRdAccessNoveltyRatio(input, freshness),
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
  const hqPath = knownCentralPathCost(input, "hq");
  const assessment = assessHqKnownness(input, memory, hqPath.creditsAfterPath);
  const lowValueKnownness =
    assessment.knownnessPayoff === "mostly_known_low_value" ||
    assessment.knownnessPayoff === "partially_known_low_value";
  const knownPayoffRemains =
    assessment.knownAgendaCount > 0 ||
    assessment.knownTrashPayoffCount > 0 ||
    assessment.candidatePossibleAgendaCount > 0 ||
    assessment.candidatePossibleTrashPayoffCount > 0;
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
    [...server.ice, ...server.root].some((card) => {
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
): KnownCentralAccessPayoff | undefined {
  const accessDepth = installedRdAccessDepthEstimate(input);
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
): KnownCentralAccessPayoff {
  if (input.playerView.opponent.handCount <= 0) {
    return {
      payoff: "known_low_value",
      accessFacts: {
        knownTargetDefinitionIds: [],
        trashBudget: "not_applicable",
      },
      knownNoCurrentPayoff: true,
      accessNoveltyRatio: 0,
      score: 0,
      penalty: 900,
      reasons: ["hq_empty_no_access_payoff", "central_known_no_current_payoff"],
      evidence: [
        "central_target:hq",
        "central_memory_payoff:known_low_value",
        "hq_hand_count:0",
        "hq_empty_no_access_payoff:true",
        "hq_run_suppressed_by_empty_hq:true",
      ],
    };
  }

  const memory = beliefState.runnerOpponentModel?.hqHandMemory;
  if (!memory) {
    return unknownCentralPayoff("hq", ["hq_hand_memory:none"]);
  }

  const path = knownCentralPathCost(input, "hq");
  const assessment = assessHqKnownness(input, memory, path.creditsAfterPath);
  const safeKnownDefinitions = expandHqSafeDefinitionIds(memory);
  const candidateGroupCount = memory.ledger.candidateGroups.length;
  const evidenceBase = [
    "central_target:hq",
    memory.allCardsKnown
      ? "central_memory_payoff:known"
      : assessment.safeKnownCount > 0 || candidateGroupCount > 0
        ? "central_memory_payoff:partial_known"
        : "central_memory_payoff:unknown",
    `hq_hand_known_count:${assessment.safeKnownCount}`,
    `hq_hand_count:${assessment.handCount}`,
    `hq_all_cards_known:${memory.allCardsKnown}`,
    `hq_unknown_cards:${Math.max(0, assessment.handCount - assessment.safeKnownCount)}`,
    `hq_safe_definition_count:${assessment.safeKnownCount}`,
    `hq_candidate_group_count:${candidateGroupCount}`,
    `hq_unknown_rest_count:${assessment.unknownRestCount}`,
    `hq_known_fraction:${assessment.knownFraction}`,
    `hq_unknown_fraction:${assessment.unknownFraction}`,
    `hq_known_agenda_count:${assessment.knownAgendaCount}`,
    `hq_known_trash_payoff_count:${assessment.knownTrashPayoffCount}`,
    `hq_known_low_value_count:${assessment.knownLowValueCount}`,
    `hq_candidate_known_count:${assessment.candidateKnownCount}`,
    `hq_candidate_payoff_summary:agenda:${assessment.candidatePossibleAgendaCount}:trash:${assessment.candidatePossibleTrashPayoffCount}:low:${assessment.candidateLowValueCount}`,
    `hq_access_depth_estimate:${assessment.accessDepthEstimate}`,
    `hq_unknown_access_chance_estimate:${assessment.unknownAccessChanceEstimate}`,
    `hq_knownness_payoff:${assessment.knownnessPayoff}`,
    `hq_knownness_penalty:${assessment.knownnessPenalty}`,
    `hq_memory_retained_after_draw_departure:${hqMemoryRetainedAfterDrawDeparture(memory, assessment)}`,
    `hq_memory_invalidated_reason:${hqMemoryInvalidatedReason(memory)}`,
    `hq_visible_break_cost:${path.visibleBreakCost}`,
    `hq_credits_after_path:${path.creditsAfterPath}`,
  ];

  if (
    assessment.safeKnownCount === 0 &&
    assessment.candidateKnownCount === 0 &&
    candidateGroupCount === 0
  ) {
    return unknownCentralPayoff("hq", ["hq_hand_memory:none", ...evidenceBase]);
  }

  if (assessment.knownAgendaCount > 0) {
    return {
      payoff: "agenda",
      accessFacts: {
        knownTargetDefinitionIds: safeKnownDefinitions.filter(
          (id) => cardDefinitionType(id) === "agenda",
        ),
        trashBudget: "not_applicable",
      },
      knownNoCurrentPayoff: false,
      accessNoveltyRatio: 1,
      score: 520,
      penalty: 0,
      reasons: ["known_hq_agenda_pressure"],
      evidence: [
        ...evidenceBase,
        "central_memory_payoff:agenda",
        "hq_run_boosted_because_known_agenda:true",
      ],
    };
  }

  const trashableKnownCards = safeKnownDefinitions
    .map((definitionId) => {
      const type = cardDefinitionType(definitionId);
      if (type !== "asset" && type !== "upgrade") return undefined;
      const trashCost = cardDefinitionTrashCost(definitionId);
      return trashCost !== undefined ? { definitionId, trashCost } : undefined;
    })
    .filter(
      (
        card,
      ): card is {
        definitionId: number;
        trashCost: number;
      } => card !== undefined,
    );
  const affordableTrashCards = trashableKnownCards.filter(
    (card) => path.creditsAfterPath >= card.trashCost,
  );
  const currentlyProductiveTrashCards = affordableTrashCards.filter(
    (card) => !recentRunnerDeclinedKnownHqTrash(input, card.definitionId),
  );
  if (currentlyProductiveTrashCards.length > 0) {
    const cheapestTrashCard = [...currentlyProductiveTrashCards].sort(
      (left, right) =>
        left.trashCost - right.trashCost ||
        (left.definitionId - right.definitionId),
    )[0]!;
    return {
      payoff: "trash_affordable",
      accessFacts: {
        knownTargetDefinitionIds: [cheapestTrashCard.definitionId],
        trashBudget: cheapestTrashCard.trashCost,
      },
      knownNoCurrentPayoff: false,
      accessNoveltyRatio: 1,
      score: 120,
      penalty: 0,
      reasons: ["known_hq_trash_affordable_after_ice"],
      evidence: [
        ...evidenceBase,
        `hq_known_trash_affordable_count:${currentlyProductiveTrashCards.length}`,
        `hq_known_trash_declined_count:${affordableTrashCards.length - currentlyProductiveTrashCards.length}`,
        `hq_known_trash_definition:${cheapestTrashCard.definitionId}`,
        `hq_known_trash_cost:${cheapestTrashCard.trashCost}`,
        "central_memory_payoff:trash_affordable",
        "hq_run_boosted_by_known_trashable:true",
      ],
    };
  }

  if (memory.allCardsKnown && affordableTrashCards.length > 0) {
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
        "known_hq_trash_payoff_already_declined",
        "central_known_no_current_payoff",
      ],
      evidence: [
        ...evidenceBase,
        `hq_known_trash_declined_count:${affordableTrashCards.length}`,
        ...affordableTrashCards.map(
          (card) => `hq_known_trash_declined_definition:${card.definitionId}`,
        ),
        "central_memory_payoff:known_low_value",
        "hq_run_suppressed_by_recent_declined_trash:true",
      ],
    };
  }

  if (memory.allCardsKnown && trashableKnownCards.length > 0) {
    return {
      payoff: "trash_unaffordable",
      accessFacts: {
        knownTargetDefinitionIds: trashableKnownCards.map(
          (card) => card.definitionId,
        ),
        trashBudget: "unknown",
      },
      knownNoCurrentPayoff: true,
      accessNoveltyRatio: 0,
      score: 0,
      penalty: 700,
      reasons: [
        "known_hq_trash_unaffordable_after_ice",
        "central_known_no_current_payoff",
      ],
      evidence: [
        ...evidenceBase,
        `hq_known_trash_unaffordable_count:${trashableKnownCards.length}`,
        "central_memory_payoff:trash_unaffordable",
        "hq_run_suppressed_by_known_unaffordable_trash:true",
      ],
    };
  }

  if (
    memory.allCardsKnown &&
    assessment.safeKnownCount > 0 &&
    assessment.knownLowValueCount >= assessment.safeKnownCount
  ) {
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
      reasons: ["known_hq_hand_low_value", "central_known_no_current_payoff"],
      evidence: [
        ...evidenceBase,
        "central_memory_payoff:known_low_value",
        "hq_run_suppressed_by_fully_known_low_value_hand:true",
      ],
    };
  }

  if (
    assessment.knownnessPayoff === "mostly_known_low_value" ||
    assessment.knownnessPayoff === "partially_known_low_value"
  ) {
    return {
      payoff: "unknown",
      accessFacts: { knownTargetDefinitionIds: [], trashBudget: "unknown" },
      knownNoCurrentPayoff: false,
      accessNoveltyRatio: assessment.unknownFraction,
      score: 0,
      penalty: assessment.knownnessPenalty,
      reasons: [
        assessment.knownnessPayoff === "mostly_known_low_value"
          ? "hq_mostly_known_low_value"
          : "hq_partially_known_low_value",
      ],
      evidence: [
        ...evidenceBase,
        "central_memory_payoff:unknown",
        "hq_run_suppressed_by_knownness_low_value:true",
      ],
    };
  }

  return unknownCentralPayoff("hq", [
    ...evidenceBase,
    assessment.knownnessPayoff === "candidate_possible_payoff"
      ? "hq_candidate_possible_payoff_remains:true"
      : "hq_unknown_or_ambiguous_cards_remain:true",
  ]);
}

function assessHqKnownness(
  input: AiDecisionInput,
  memory: NonNullable<BeliefState["runnerOpponentModel"]>["hqHandMemory"],
  creditsAfterPath: number,
): HqKnownnessAssessment {
  const support = installedHqAccessSupport(input);
  const safeKnownDefinitions = expandHqSafeDefinitionIds(memory);
  const safeKnownCount = safeKnownDefinitions.length;
  const candidateKnownCount = memory.ledger.candidateGroups.reduce(
    (sum, group) =>
      sum + Math.max(0, group.candidateCount - group.departureCount),
    0,
  );
  const candidateDefinitions = memory.ledger.candidateGroups.flatMap((group) =>
    group.candidateDefinitions.flatMap((definition) =>
      Array.from({ length: definition.count }, () => definition.definitionId),
    ),
  );
  const handCount = Math.max(
    memory.handCount,
    safeKnownCount + candidateKnownCount + memory.ledger.unknownRestCount,
  );
  const constrainedKnownCount = Math.min(
    handCount,
    safeKnownCount + candidateKnownCount,
  );
  const unknownCount = Math.max(0, handCount - constrainedKnownCount);
  const knownAgendaCount = safeKnownDefinitions.filter(
    (definitionId) => cardDefinitionType(definitionId) === "agenda",
  ).length;
  const knownTrashPayoffCount = safeKnownDefinitions.filter((definitionId) =>
    hqDefinitionHasAffordableTrashPayoff(definitionId, creditsAfterPath),
  ).length;
  const knownLowValueCount = safeKnownDefinitions.filter((definitionId) =>
    hqDefinitionIsLowValueForAccess(definitionId, creditsAfterPath),
  ).length;
  const candidatePossibleAgendaCount = candidateDefinitions.filter(
    (definitionId) => cardDefinitionType(definitionId) === "agenda",
  ).length;
  const candidatePossibleTrashPayoffCount = candidateDefinitions.filter(
    (definitionId) =>
      hqDefinitionHasAffordableTrashPayoff(definitionId, creditsAfterPath),
  ).length;
  const candidateLowValueCount = candidateDefinitions.filter((definitionId) =>
    hqDefinitionIsLowValueForAccess(definitionId, creditsAfterPath),
  ).length;
  const knownFraction =
    handCount > 0 ? round(constrainedKnownCount / handCount) : 0;
  const unknownFraction = handCount > 0 ? round(unknownCount / handCount) : 0;
  const unknownAccessChanceEstimate = estimateAccessChance(
    handCount,
    unknownCount,
    support.accessDepthEstimate,
  );
  const knownnessPayoff = hqKnownnessPayoff({
    handCount,
    knownFraction,
    unknownFraction,
    unknownAccessChanceEstimate,
    knownAgendaCount,
    knownTrashPayoffCount,
    knownLowValueCount,
    candidatePossibleAgendaCount,
    candidatePossibleTrashPayoffCount,
    candidateLowValueCount,
    candidateGroupCount: memory.ledger.candidateGroups.length,
  });
  return {
    handCount,
    safeKnownCount,
    candidateKnownCount,
    unknownRestCount: memory.ledger.unknownRestCount,
    knownFraction,
    unknownFraction,
    knownAgendaCount,
    knownTrashPayoffCount,
    knownLowValueCount,
    candidatePossibleAgendaCount,
    candidatePossibleTrashPayoffCount,
    candidateLowValueCount,
    accessDepthEstimate: support.accessDepthEstimate,
    unknownAccessChanceEstimate,
    knownnessPenalty: hqKnownnessPenalty(knownnessPayoff, knownFraction),
    knownnessPayoff,
  };
}

function hqKnownnessPayoff(params: {
  handCount: number;
  knownFraction: number;
  unknownFraction: number;
  unknownAccessChanceEstimate: number;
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
  const fromLedger = memory.ledger.safeDefinitions.flatMap((definition) =>
    Array.from({ length: definition.count }, () => definition.definitionId),
  );
  return fromLedger.length > 0 || memory.knownDefinitions.length === 0
    ? fromLedger
    : memory.knownDefinitions.slice();
}

function hqDefinitionHasAffordableTrashPayoff(
  definitionId: number,
  creditsAfterPath: number,
): boolean {
  const type = cardDefinitionType(definitionId);
  if (type !== "asset" && type !== "upgrade") return false;
  const trashCost = cardDefinitionTrashCost(definitionId);
  return trashCost !== undefined && creditsAfterPath >= trashCost;
}

function hqDefinitionIsLowValueForAccess(
  definitionId: number,
  creditsAfterPath: number,
): boolean {
  const type = cardDefinitionType(definitionId);
  if (!type || type === "agenda") return false;
  if (
    (type === "asset" || type === "upgrade") &&
    hqDefinitionHasAffordableTrashPayoff(definitionId, creditsAfterPath)
  ) {
    return false;
  }
  return true;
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

function installedHqAccessSupport(input: AiDecisionInput): {
  accessDepthEstimate: number;
  hasInstalledHqPayoffSupport: boolean;
} {
  let extraAccess = 0;
  let hasInstalledHqPayoffSupport = false;
  for (const card of input.playerView.own.rig ?? []) {
    if (card.known === false || !card.definitionId) continue;
    const hint = AI_HINTS_BY_CARD.get(card.definitionId);
    for (const effect of hint?.effects ?? []) {
      const effectRecord = effect as Record<string, unknown>;
      if (!effectScopeMatchesHq(effectRecord.scope)) continue;
      const kind = effectRecord.kind;
      if (kind === "multiaccess") {
        const amount =
          typeof effectRecord.amount === "number" &&
          Number.isFinite(effectRecord.amount)
            ? effectRecord.amount
            : 1;
        extraAccess += Math.max(1, Math.floor(amount));
        hasInstalledHqPayoffSupport = true;
        continue;
      }
      if (
        kind === "hq_info" ||
        kind === "access_replacement" ||
        kind === "persistent_counter_effect"
      ) {
        hasInstalledHqPayoffSupport = true;
      }
    }
  }
  return {
    accessDepthEstimate: 1 + extraAccess,
    hasInstalledHqPayoffSupport,
  };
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

function hasInstalledRdAccessBonus(input: AiDecisionInput): boolean {
  return installedRdAccessDepthEstimate(input) > 1;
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
  for (const event of history.slice(accessIndex + 1)) {
    const actionType = publicActionType(event);
    const actor = publicActor(event);
    if (actor === "runner" && !declined) {
      if (actionType === "access_card" || runStartServerIdFromEvent(event)) return false;
      if (actionType === "decline_trash") {
        const declineServerId = eventServerId(event);
        if (declineServerId !== undefined && declineServerId !== "rd") return false;
        declined = true;
        continue;
      }
    }
    if (eventRefreshesRdTop(event)) return false;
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
      event.publicPayload.cardDefinitionId === definitionId,
  );
  if (accessIndex < 0) return false;
  const accessEvent = history[accessIndex];
  if (!accessEvent) return false;
  let declineIndex = -1;
  for (let index = accessIndex + 1; index < history.length; index += 1) {
    const event = history[index]!;
    if (publicActor(event) !== "runner") continue;
    const actionType = publicActionType(event);
    if (actionType === "access_card" || runStartServerIdFromEvent(event)) return false;
    if (actionType === "trash_accessed_card" || actionType === "steal_agenda")
      return false;
    if (actionType === "decline_trash") {
      declineIndex = index;
      break;
    }
  }
  if (declineIndex < 0) return false;
  for (const event of history.slice(declineIndex + 1)) {
    if (
      publicActor(event) === "runner" &&
      runnerActionReopensDeclinedTrashPayoff.has(publicActionType(event))
    ) {
      return false;
    }
  }
  return true;
}

const runnerActionReopensDeclinedTrashPayoff = new Set([
  "gain_credit",
  "draw_card",
  "install_card",
  "activated_card_ability",
  "play_event",
]);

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
  input: AiDecisionInput,
  freshness: NonNullable<BeliefState["runnerOpponentModel"]>["rndTopFreshness"],
): number {
  const accessDepth = installedRdAccessDepthEstimate(input);
  const knownDepth = Math.min(
    accessDepth,
    Math.max(1, freshness.knownSequenceDefinitionIds?.length ?? 0),
  );
  return round(Math.max(0, accessDepth - knownDepth) / accessDepth);
}
