import { type AiDecisionInput, type VisibleCard } from "@netgrid/shared";

import { assessCorpArchivesPaidAccess } from "../corp/defense/corp-defense-layer-certification";
import { corpHandDispositionScore } from "../corp/hand-management/hand-disposition-score";
import { prepareDiscardAgendaExposure } from "../corp/defense/discard-agenda-exposure";
import { corpHandDuplicateCount, knownCorpHand } from "./visible-hand-facts";
import type { CorpHandInventoryFacts } from "../corp/hand-management/hand-inventory-facts";
import { prepareCorpPunishHandRetention } from "../corp/punish/punish-hand-retention";
import { prepareMatchpointPlacement } from "../corp/score/score-matchpoint-support";
import { prepareCorpScoreHandRetention } from "../corp/score/score-hand-retention";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import type { ProjectedHandDisposition } from "../plans/turn-projection";
import { boundedSelectionCount } from "./choice-option";
import { discardOptionInstanceId } from "./discard-choice-option";
import type { DiscardKeepScorer } from "./discard-choice-selection";

type PendingChoice = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>;
type PendingChoiceOption = PendingChoice["options"][number];

export type CorpDiscardBatchSelection = {
  readonly selectedOptionIds: string[];
  readonly archivesReachable: boolean;
  readonly exposedAgendaPoints: number;
  readonly terminalAgendaExposure: boolean;
  readonly evidenceCodes: readonly string[];
};

type DiscardGroup = {
  picks: number[];
  agendaPoints: number;
  keepCost: number;
  agendaDiscount: number;
  rewardValue: number;
  protections: number[];
};

const fullComparisonLimit = 128;
const largeHandGroupsPerExposure = 8;

/**
 * Selects the exact discard payload for the already-owned Corp hand plan.
 *
 * This is deliberately a hand-plan policy rather than a generic choice
 * resolver. It rejects avoidable terminal Archives exposure before preserving
 * plan-bound cards and comparing the remaining cleanup candidates.
 */
export function selectedCorpDiscardChoiceOptionIds(
  input: AiDecisionInput,
  choice: PendingChoice,
  selectableOptions: readonly PendingChoiceOption[],
  scoreDiscardCandidate: DiscardKeepScorer,
  handOptions?: Readonly<{
    requiredCardIds?: ReadonlySet<string>;
    acuteDefenseCardIds?: ReadonlySet<string>;
    inventory?: CorpHandInventoryFacts;
    /** Owner-assessed, nonadditive reward for the exact current discard batch. */
    discardRewardValues?: ReadonlyMap<string, number>;
  }>,
): CorpDiscardBatchSelection | undefined {
  const count = boundedSelectionCount(
    choice.minSelections,
    choice.maxSelections,
    selectableOptions.length,
  );
  const archives = input.playerView.servers.find(
    (server) => server.id === "archives",
  );
  const archivesReachable =
    archives !== undefined &&
    assessCorpArchivesPaidAccess(input, archives, "next_runner_turn") ===
      "reachable";
  const openArchives = archivesReachable && archives.ice.length === 0;
  if (count <= 0) {
    return {
      selectedOptionIds: [],
      archivesReachable,
      exposedAgendaPoints: 0,
      terminalAgendaExposure: false,
      evidenceCodes: [],
    };
  }

  const archivesAgendaPoints = zonePoints(input.playerView.own.heapOrArchives);
  if (archivesReachable && archivesAgendaPoints === undefined) return undefined;

  const handByInstanceId = knownCorpHand(input).byInstance;
  const candidates = selectableOptions
    .flatMap((option) => {
      const instanceId = discardOptionInstanceId(option);
      const card = instanceId ? handByInstanceId.get(instanceId) : undefined;
      if (!card?.definitionId) return [];
      const agendaPoints = visibleAgendaPoints(card);
      if (agendaPoints === undefined) return [];
      return [{ option, card, agendaPoints }];
    })
    .sort(
      (left, right) =>
        left.option.label.localeCompare(right.option.label, "de") ||
        left.option.id.localeCompare(right.option.id),
    );
  if (
    candidates.length !== selectableOptions.length ||
    new Set(candidates.map(({ card }) => card.instanceId)).size !==
      candidates.length ||
    new Set(candidates.map(({ option }) => option.id)).size !==
      candidates.length
  )
    return undefined;

  const pointsToLose =
    archivesReachable && archivesAgendaPoints !== undefined
      ? Math.max(
          0,
          input.playerView.agendaPointsToWin -
            input.playerView.opponent.agendaPoints -
            archivesAgendaPoints,
        )
      : undefined;
  const terminal = (group: DiscardGroup) =>
    pointsToLose !== undefined && group.agendaPoints >= pointsToLose;
  const planProtected = new Map(
    handOptions?.inventory?.records
      .filter(
        (record) =>
          record.planningDisposition === "current_plan_route" ||
          record.planningDisposition === "support_for_need",
      )
      .map((record) => [record.sourceInstanceId, record.planningDisposition]),
  );
  const score = candidates.map(({ card, agendaPoints }) => {
    const keep = corpHandDispositionScore({
      input,
      card,
      destination: "archives",
      baseKeepScore: scoreDiscardCandidate(input, card, "corp_discard_group"),
    });
    return {
      rank: handOptions?.requiredCardIds?.has(card.instanceId)
        ? 5
        : discardProtectionRank(
            planProtected.get(card.instanceId) ?? keep.planDisposition,
          ),
      cost: keep.total + (openArchives ? agendaPoints * 180 : 0),
      duplicateDiscount: keep.duplicateDiscountPerExtraCopy ?? 0,
      agendaPeers:
        agendaPoints && keep.duplicateDiscountPerExtraCopy
          ? corpHandDuplicateCount(input, card.definitionId!) - 1
          : 0,
    };
  });
  const risk = score.some((s) => s.agendaPeers > 0)
    ? prepareDiscardAgendaExposure(
        input,
        count,
        zonePoints(input.playerView.own.gripOrHq),
        archivesAgendaPoints,
      )
    : undefined;
  const placement = prepareMatchpointPlacement(input);
  const fullComparison = combinationCountWithinLimit(candidates.length, count);
  const width = fullComparison
    ? fullComparisonLimit
    : largeHandGroupsPerExposure;
  // Protect one viable prefix for each distinct funded combination. The
  // cheapest individual cards can include its sole tool. A single shared
  // "still viable" bucket could later lose the last *other* combination.
  const holds =
    !fullComparison && placement
      ? placement.combinations.map((ids) =>
          candidates.flatMap(({ card }, i) =>
            ids.includes(card.instanceId) ? [i] : [],
          ),
        )
      : [];
  const groups = Array.from(
    { length: count + 1 },
    () => new Map<number, DiscardGroup[]>(),
  );
  groups[0]!.set(0, [
    {
      picks: [],
      agendaPoints: 0,
      keepCost: 0,
      agendaDiscount: 0,
      rewardValue: 0,
      protections: [0, 0, 0, 0, 0, 0],
    },
  ]);

  // Separate the exact reachable-exposure classes at every depth. Capping the
  // frontier within a class cannot eliminate the only nonterminal batch.
  for (const [index, candidate] of candidates.entries()) {
    const { rank, cost, duplicateDiscount, agendaPeers } = score[index]!;
    for (let size = Math.min(count, index + 1); size >= 1; size -= 1) {
      if (candidates.length - index - 1 < count - size) continue;
      const byExposure = groups[size]!;
      for (const prefix of groups[size - 1]!.values()) {
        for (const prior of prefix) {
          const agendaPoints = prior.agendaPoints + candidate.agendaPoints;
          const exposure = risk
            ? agendaPoints
            : pointsToLose !== undefined
              ? Math.min(pointsToLose, agendaPoints)
              : 0;
          const protections = [...prior.protections];
          protections[rank]! += 1;
          // A pair of discarded copies already lowered each other's base
          // keep score. Charge that pair's discount once, regardless of order.
          const sameDefinitionDiscarded =
            duplicateDiscount === 0
              ? 0
              : prior.picks.filter(
                  (pick) =>
                    candidates[pick]!.card.definitionId ===
                    candidate.card.definitionId,
                ).length;
          const cardReward =
            handOptions?.discardRewardValues?.get(candidate.card.instanceId) ??
            0;
          if (!Number.isFinite(cardReward) || cardReward < 0)
            throw Error("corp_discard_reward_value_invalid");
          const rewardValue = Math.max(prior.rewardValue, cardReward);
          const group = {
            picks: [...prior.picks, index],
            agendaPoints,
            agendaDiscount:
              prior.agendaDiscount +
              Math.max(0, agendaPeers - sameDefinitionDiscarded) *
                duplicateDiscount,
            keepCost:
              prior.keepCost +
              cost +
              sameDefinitionDiscarded * duplicateDiscount -
              (rewardValue - prior.rewardValue),
            rewardValue,
            protections,
          };
          const bucket = byExposure.get(exposure);
          if (!bucket) byExposure.set(exposure, [group]);
          else {
            bucket.push(group);
            if (bucket.length > width) {
              bucket.sort(compareDiscardGroups);
              const extra = new Set<DiscardGroup>();
              for (const hold of holds) {
                const best = bucket.findIndex((g) =>
                  hold.every((pick) => !g.picks.includes(pick)),
                );
                if (best >= width) extra.add(bucket[best]!);
              }
              bucket.length = width;
              bucket.push(...extra);
            }
          }
        }
      }
    }
  }

  const punishRetention = prepareCorpPunishHandRetention(input);
  const scoreRetention = prepareCorpScoreHandRetention(input);
  const complete = [...groups[count]!.values()].flat();
  const hasNonterminalBatch = complete.some((group) => !terminal(group));
  const eligible = complete.filter(
    (group) => !hasNonterminalBatch || !terminal(group),
  );
  // Under a concealed rig the relative HQ run forecast is unavailable.
  // With open Archives an extra discarded agenda is accessible in the same
  // run as every earlier discard. Compare that known exposure only within
  // equally protected cleanup batches, never against a required route.
  const avoidOpenArchiveLoss =
    choice.source === "discard_phase" &&
    openArchives &&
    input.playerView.opponent.rig?.some((card) => !card.known) === true &&
    input.playerView.own.gripOrHq.length > input.playerView.own.maxHandSize;
  const protectedGroup = eligible.sort(compareProtections)[0];
  if (!protectedGroup) return undefined;
  const equallyProtected = eligible.filter(
    (g) => compareProtections(g, protectedGroup) === 0,
  );
  const minimumExposure = equallyProtected.reduce(
    (points, g) => Math.min(points, g.agendaPoints),
    protectedGroup.agendaPoints,
  );
  const comparable = avoidOpenArchiveLoss
    ? equallyProtected.filter((g) => g.agendaPoints === minimumExposure)
    : equallyProtected;
  // Compare only equally protected hands. A second attack can break a tie
  // on the first, but can only remove an actual duplicate-agenda discount.
  const exposures =
    risk &&
    comparable.map((group) => {
      const forecast = risk(group.agendaPoints);
      return {
        ...forecast,
        first: Math.max(forecast.hq, forecast.archives),
        // Both directions access the same two stocks at most once.
        combined: forecast.archivesThenHq ?? forecast.hqThenArchives,
      };
    });
  const safest = exposures?.reduce((left, right) =>
    right.first < left.first ||
    (right.first === left.first &&
      right.combined !== undefined &&
      left.combined !== undefined &&
      right.combined < left.combined)
      ? right
      : left,
  );
  let comparedSequence = false;
  const best = comparable
    .map((group, index) => {
      const exposure = exposures?.[index];
      const losesTie =
        group.agendaDiscount > 0 &&
        exposure !== undefined &&
        safest !== undefined &&
        exposure.archives === safest.first &&
        exposure.first === safest.first &&
        exposure.combined !== undefined &&
        safest.combined !== undefined &&
        exposure.combined > safest.combined;
      if (losesTie) comparedSequence = true;
      const discarded = new Set(
        group.picks.map((index) => candidates[index]!.card.instanceId),
      );
      const remaining = input.playerView.own.gripOrHq.filter(
        (card) => !discarded.has(card.instanceId),
      );
      const punish = punishRetention(remaining);
      const acuteDefense = remaining.some((card) =>
        handOptions?.acuteDefenseCardIds?.has(card.instanceId),
      );
      const score = scoreRetention(remaining);
      const totalCost =
        group.keepCost +
        (exposure && safest && (exposure.archives > safest.first || losesTie)
          ? group.agendaDiscount
          : 0) -
        punish.value -
        score -
        (acuteDefense ? 580 : 0);
      const matchpoint = placement?.survives(discarded) === true;
      return { group, punish, score, acuteDefense, matchpoint, totalCost };
    })
    .sort(
      (left, right) =>
        // Terminal exposure and plan protections were settled above. Compare
        // a complete surviving closeout before the finite duplicate discount.
        Number(right.matchpoint) - Number(left.matchpoint) ||
        left.totalCost - right.totalCost ||
        comparePickOrder(left.group, right.group),
    )[0];
  if (!best) return undefined;
  return {
    selectedOptionIds: best.group.picks.map(
      (index) => candidates[index]!.option.id,
    ),
    archivesReachable,
    exposedAgendaPoints: best.group.agendaPoints,
    terminalAgendaExposure: terminal(best.group),
    evidenceCodes: [
      fullComparison
        ? "corp_discard_group_search:complete"
        : "corp_discard_group_search:bounded",
      `corp_discard_retained_punish_damage:${best.punish.damage}`,
      `corp_discard_retained_punish_draw_options:${best.punish.drawOptions}`,
      `corp_discard_retained_score_support:${best.score}`,
      `corp_discard_reward_value:${best.group.rewardValue}`,
      ...(comparable.length < equallyProtected.length
        ? ["corp_discard_limited_open_archives_exposure"]
        : []),
      ...(risk ? ["corp_discard_compared_central_exposure"] : []),
      ...(comparedSequence && safest?.archivesThenHq !== undefined
        ? ["corp_discard_compared_archives_then_hq"]
        : []),
      ...(comparedSequence && safest?.hqThenArchives !== undefined
        ? ["corp_discard_compared_hq_then_archives"]
        : []),
      ...(best.matchpoint ? ["corp_discard_kept_matchpoint_route"] : []),
      ...(best.acuteDefense ? ["corp_discard_retained_acute_defense"] : []),
    ],
  };
}

function combinationCountWithinLimit(n: number, k: number): boolean {
  const factors = Math.min(k, n - k);
  let combinations = 1;
  for (let index = 1; index <= factors; index += 1) {
    combinations = (combinations * (n - index + 1)) / index;
    if (combinations > fullComparisonLimit) return false;
  }
  return true;
}

function compareDiscardGroups(left: DiscardGroup, right: DiscardGroup): number {
  return (
    compareProtections(left, right) ||
    left.keepCost - right.keepCost ||
    comparePickOrder(left, right)
  );
}

function compareProtections(left: DiscardGroup, right: DiscardGroup): number {
  for (let rank = left.protections.length - 1; rank > 0; rank -= 1) {
    const difference = left.protections[rank]! - right.protections[rank]!;
    if (difference !== 0) return difference;
  }
  return 0;
}

function comparePickOrder(left: DiscardGroup, right: DiscardGroup): number {
  for (const [index, pick] of left.picks.entries()) {
    const difference = pick - right.picks[index]!;
    if (difference !== 0) return difference;
  }
  return 0;
}

function zonePoints(cards: readonly VisibleCard[]) {
  let total = 0;
  for (const card of cards) {
    const points = card.known ? visibleAgendaPoints(card) : undefined;
    if (points === undefined) return undefined;
    total += points;
  }
  return total;
}

function visibleAgendaPoints(card: VisibleCard): number | undefined {
  const definition = card.definitionId
    ? planningCardFactsByDefinitionId(card.definitionId)
    : undefined;
  const type = card.type ?? definition?.type;
  if (type !== "agenda") return 0;
  const points = card.agendaPoints ?? definition?.agendaPoints;
  return typeof points === "number" &&
    Number.isSafeInteger(points) &&
    points >= 0
    ? points
    : undefined;
}

function discardProtectionRank(
  disposition: ProjectedHandDisposition | undefined,
): number {
  switch (disposition) {
    case "current_plan_route":
      return 5;
    case "support_for_need":
    case "campaign_hold":
      return 4;
    case "blocked_but_developable":
      return 2;
    case "assessment_unknown":
      return 1;
    case "redundant":
    case "currently_dead":
    case "discard_candidate":
    case undefined:
      return 0;
  }
}
