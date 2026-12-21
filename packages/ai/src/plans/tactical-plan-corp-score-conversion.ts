import { currentScoreWouldLoseOnBadPublicity } from "../actions/corp-score-bad-publicity-outcome";
import { decisionDerivedValue } from "../decision-derived-cache";
import { settleCorpCreditGainDebt } from "@netgrid/engine";
import {
  isRemoteServerId,
  corpAdvancementSacrificeQuote,
} from "@netgrid/shared";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import { requireVisibleCardDefinition } from "../runtime/visible-agenda-facts";
import { quoteAgendaDefinitionScorePoints } from "@netgrid/engine";
import { corpInstalledAdvancementPreparations } from "./corp-installed-advancement-preparation";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import { scoreNormalAdvanceCompletions } from "../corp/score/score-normal-advance-completion";
import type { ActionSemanticCandidate } from "../action-semantic-candidate-types";
import {
  type AiDecisionInput,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";
import { createAiHintsByCard } from "../ai-hints";
import { actionCapacityProjectionForLegalAction } from "../actions/action-capacity-projection";
import { PlanResolutionFailure } from "./plan-resolution-failure";
import { corpAgendaInstallRequirement } from "./corp-agenda-install-requirement";
import {
  searchActionCapacityRoutes,
  type ActionCapacityActionCandidate,
} from "./action-capacity-route";
import { createCorpActionDemand } from "./action-demand";
import { readCorpCounterBankPreparationQuote } from "./corp-counter-bank-preparation-quote";
import {
  corpScoreRecoveryPreparations,
  type CorpScoreRecoveryPreparation,
} from "./corp-score-recovery-quote";

import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
const SACRIFICE_SEMANTICS = buildActionCardSemanticProfilesByDefinitionId();
const AI_HINTS_BY_CARD = createAiHintsByCard();

import type { CorpScoreConversionStep } from "./corp-score-conversion-contracts";
export type {
  CorpScoreConversionStep,
  CorpScoreConversionStepKind,
} from "./corp-score-conversion-contracts";

export type CorpScoreConversionPath = {
  /** One exact current Economy step, before the projected score sequence. */
  fundingPrefix?: {
    actionId: string;
    clickCost: number;
    creditCost: number;
    grossCreditGain: number;
  };
  agendaCardId: string;
  agendaPoints: number;
  targetServerId: string;
  advancementRequirement: number;
  initialAdvancementCounters: number;
  desiredAdvancementCounters: number;
  clicksRequired: number;
  clicksGenerated: number;
  creditsRequired: number;
  reservedAdvancementCounters: Record<string, number>;
  overadvanceReason?: string;
  sameTurnGuaranteed: true;
  steps: CorpScoreConversionStep[];
  evidence: string[];
};

type ScoreTarget = {
  card: VisibleCard;
  serverId: string;
  installAction?: LegalAction;
};

type ConversionCapability = {
  kind: "place_advancement" | "move_advancement";
  action?: LegalAction;
  capabilityId: string;
  amount: number;
  offTargetAdvancementAmount?: number;
  sourceCardId?: string;
  sourceOpportunityCost?: number;
  clickCost: number;
  creditCost: number;
  projected: boolean;
  offTargetCardId?: string;
  repeatable?: true;
  recoveredFromArchives?: boolean;
  rezPreparation?: {
    action: LegalAction;
    credits: number;
    sourceCardId: string;
  };
};

type ActionCapacity = {
  action: LegalAction;
  gain: number;
  preExistingActionCost: number;
  sourceCardId?: string;
  sourceCounterType?: string;
  sourceCounterCost: number;
};

type CandidatePath = CorpScoreConversionPath & {
  overadvance: number;
  rewardedOveradvance: boolean;
};

/** Exact current payment only. The marker choice stays with the selected Score continuation. */
export function currentOverloadAdvancementPlacementCost(
  input: AiDecisionInput,
  action: LegalAction,
): number | undefined {
  if (
    input.side !== "corp" ||
    action.side !== "corp" ||
    action.type !== "activated_card_ability" ||
    action.expiresAtStateVersion !== input.playerView.stateVersion ||
    action.timingPoint !== "corp_action.main" ||
    input.playerView.run ||
    action.payload?.scoreConversionCapability !== "place_advancement" ||
    action.payload.scoreConversionTiming !== "immediate" ||
    action.payload.scoreConversionAdvancementMode !== "single_target" ||
    !input.legalActions.some((a) => a.actionId === action.actionId)
  )
    return undefined;
  const source = input.playerView.servers
    .flatMap((s) => s.root)
    .find((c) => c.instanceId === action.source);
  const maintenance = action.costs.filter(
    (c) => c.maintenanceSourceCardId !== undefined,
  );
  const targets = stringPayload(
    action,
    "advancementCounterEligibleTargetIds",
  )?.split(",");
  if (
    !source?.known ||
    !source.rezzed ||
    source.maintenance ||
    maintenance.length !== 1 ||
    maintenance[0]!.maintenanceSourceCardId !== source.instanceId ||
    !targets?.length ||
    !targets.every((id) =>
      input.playerView.servers.some((s) =>
        s.root.some((c) => c.instanceId === id && c.known),
      ),
    )
  )
    return undefined;
  return actionCost(action, "credits");
}

const scoreConversionPathsKey = Symbol("corp-score-conversion-paths");
const noFundingCandidates: readonly ActionSemanticCandidate[] = [];

export function corpSameTurnScoreConversionPaths(
  input: AiDecisionInput,
  fundingCandidates: readonly ActionSemanticCandidate[] = noFundingCandidates,
): readonly CorpScoreConversionPath[] {
  if (input.side !== "corp") return [];
  const pathsByFunding = decisionDerivedValue(
    input,
    scoreConversionPathsKey,
    () =>
      new WeakMap<
        readonly ActionSemanticCandidate[],
        readonly CorpScoreConversionPath[]
      >(),
  );
  const cached = pathsByFunding.get(fundingCandidates);
  if (cached) return cached;
  const paths = buildCorpSameTurnScoreConversionPaths(input, fundingCandidates);
  pathsByFunding.set(fundingCandidates, paths);
  return paths;
}

function buildCorpSameTurnScoreConversionPaths(
  input: AiDecisionInput,
  fundingCandidates: readonly ActionSemanticCandidate[],
): CorpScoreConversionPath[] {
  const recoveryPreparations = corpScoreRecoveryPreparations(input);
  const ordinaryPaths = scoreTargets(input)
    .flatMap((target) => {
      const direct = conversionPathForTarget(input, target, fundingCandidates);
      const recovered =
        input.playerView.own.agendaPoints +
          visibleAgendaPoints(input, target.card) >=
        input.playerView.agendaPointsToWin
          ? recoveryPreparations.flatMap(
              (preparation) =>
                conversionPathForTarget(input, target, [], preparation) ?? [],
            )
          : [];
      return [...(direct ? [direct] : []), ...recovered];
    })
    .sort((left, right) => comparePaths(input, left, right));
  const quotedPaths = input.legalActions.flatMap((action) => {
    const quote = corpAdvancementSacrificeQuote(action);
    if (!quote || quote.stateVersion !== input.playerView.stateVersion)
      return [];
    const source = visibleOwnCard(input, quote.sourceCardId);
    const semantics =
      source?.definitionId !== undefined
        ? SACRIFICE_SEMANTICS[source.definitionId]?.functionalEffects
        : undefined;
    const cost = semantics?.find(
      (e) => e.kind === "advance_burst" && e.installedCardSacrifice,
    )?.installedCardSacrifice;
    if (cost?.amount !== 1 || cost.scope !== "source_fort")
      throw Error("corp_sacrifice_cost_semantics_missing");
    return quote.routes.flatMap((route) => {
      const target = scoreTargets(input).find(
        (t) =>
          !t.installAction &&
          t.card.instanceId === route.targetCardId &&
          t.serverId === route.serverId,
      );
      if (!target) return [];
      const steps: CorpScoreConversionStep[] = route.steps.map(
        (step, index) => ({
          ...step,
          ...(index === 0 ? { actionId: action.actionId } : {}),
          targetCardId: route.targetCardId,
          targetServerId: route.serverId,
          sourceOpportunityCost: step.removedInstalledCardIds.reduce(
            (sum, id) => {
              const card = visibleOwnCard(input, id);
              if (!card) throw Error("corp_sacrifice_owned_card_missing");
              // Score values an active function and existing advancement above an
              // inactive spare. This does not claim future run safety or ICE strength.
              return (
                sum +
                (card.type === "agenda"
                  ? 10000 + (card.agendaPoints ?? 0) * 1000
                  : 100 +
                    (card.rezzed ? 400 : 0) +
                    (card.advancementCounters ?? 0) * 100)
              );
            },
            0,
          ),
          generatedClicks: 0,
          evidence: ["score_conversion:engine_quoted_paid_sacrifice_sequence"],
        }),
      );
      return [
        completedPath(
          input,
          target,
          route.advancementRequirement,
          route.finalAdvancementCounters,
          route.initialAdvancementCounters,
          [...steps, scoreStep(target)],
        ),
      ];
    });
  });
  const bestByTarget = new Map<string, CorpScoreConversionPath>();
  for (const path of [...ordinaryPaths, ...quotedPaths].sort((a, b) =>
    comparePaths(input, a, b),
  )) {
    const key = path.agendaCardId + ":" + path.targetServerId;
    if (!bestByTarget.has(key)) bestByTarget.set(key, path);
  }
  return [...bestByTarget.values()];
}

export function bestCorpSameTurnScoreConversionPath(
  input: AiDecisionInput,
): CorpScoreConversionPath | undefined {
  return corpSameTurnScoreConversionPaths(input)[0];
}

function conversionPathForTarget(
  input: AiDecisionInput,
  target: ScoreTarget,
  fundingCandidates: readonly ActionSemanticCandidate[],
  recoveryPreparation?: CorpScoreRecoveryPreparation,
): CandidatePath | undefined {
  const requirement = target.installAction
    ? corpAgendaInstallRequirement(
        input.playerView,
        target.installAction,
        target.card.instanceId,
        target.serverId,
      )
    : advancementRequirement(target.card);
  if (requirement === undefined) return undefined;
  const initialCounters = Math.max(0, target.card.advancementCounters ?? 0);
  const terminalBonusTarget =
    target.card.overadvanceReward === "agenda_points"
      ? projectedBonusAgendaScore(
          input,
          target.card,
          requirement,
          initialCounters,
        ).minimumAdvancementCountersForRequestedPoints
      : null;
  const desiredTargets = [
    ...new Set([
      requirement,
      ...(target.card.overadvanceThreshold && target.card.overadvanceReward
        ? [requirement + target.card.overadvanceThreshold]
        : []),
      ...(terminalBonusTarget !== null ? [terminalBonusTarget] : []),
    ]),
  ];
  return desiredTargets
    .map((desiredCounters) =>
      conversionPathForDesiredTarget(
        input,
        target,
        requirement,
        desiredCounters,
        initialCounters,
        fundingCandidates,
        recoveryPreparation,
      ),
    )
    .filter((path): path is CandidatePath => path !== undefined)
    .sort((left, right) => comparePaths(input, left, right))[0];
}

function conversionPathForDesiredTarget(
  input: AiDecisionInput,
  target: ScoreTarget,
  requirement: number,
  desiredCounters: number,
  initialCounters: number,
  fundingCandidates: readonly ActionSemanticCandidate[],
  recoveryPreparation?: CorpScoreRecoveryPreparation,
): CandidatePath | undefined {
  const deficit = Math.max(0, desiredCounters - initialCounters);
  if (deficit === 0 && !target.installAction) {
    if (recoveryPreparation) return undefined;
    const scoreAction = scoreActionForCard(input, target.card.instanceId);
    if (!scoreAction) return undefined;
    return completedPath(
      input,
      target,
      requirement,
      desiredCounters,
      initialCounters,
      [scoreStep(target, scoreAction)],
    );
  }

  const installStep = target.installAction
    ? installTargetStep(target, target.installAction)
    : undefined;
  const advancementCapabilities = conversionCapabilities(input, target);
  if (recoveryPreparation)
    advancementCapabilities.push({
      kind: "place_advancement",
      capabilityId: `recovered:${recoveryPreparation.option.cardId}`,
      sourceCardId: recoveryPreparation.option.cardId,
      amount: recoveryPreparation.option.advancementAmount,
      clickCost: recoveryPreparation.option.playClicks,
      creditCost: recoveryPreparation.option.playCredits,
      projected: true,
      recoveredFromArchives: true,
    });
  const actionCapacities = actionCapacityCapabilities(input);
  const actionCapacitySets = routedActionCapacitySets(input, actionCapacities);
  const sourceCounterBudget = visibleAdvancementCounterBudget(input);
  let best: CandidatePath | undefined;

  const fundingPrefixes: Array<CorpScoreConversionPath["fundingPrefix"]> = [
    undefined,
  ];
  for (const candidate of fundingCandidates) {
    const action = input.legalActions.find(
      (a) => a.actionId === candidate.actionId,
    );
    const projection = candidate.economyProjection;
    if (
      !action ||
      action.side !== "corp" ||
      action.expiresAtStateVersion !== input.playerView.stateVersion ||
      action.type !== "play_operation" ||
      action.payload?.effectKind !== "gain_credits" ||
      action.targetRequirements.length > 0 ||
      (action.choiceRequirements?.length ?? 0) > 0 ||
      action.costs.some((cost) =>
        Object.keys(cost).some((key) => key !== "clicks" && key !== "credits"),
      ) ||
      projection?.kind !== "immediate_liquid" ||
      projection.timing !== "immediate" ||
      projection.creditRestriction !== "general" ||
      projection.reliability !== "guaranteed" ||
      projection.source !== "legal_action_payload" ||
      projection.confidence !== "high" ||
      !Number.isSafeInteger(projection.grossLiquidCreditGain) ||
      !Number.isSafeInteger(projection.clickCost) ||
      !Number.isSafeInteger(projection.creditCost) ||
      projection.netLiquidCreditGain === undefined ||
      projection.netLiquidCreditGain <= 0 ||
      projection.netLiquidCreditGain !==
        projection.grossLiquidCreditGain! - projection.creditCost ||
      projection.clickCost !== actionCost(action, "clicks") ||
      projection.creditCost !== actionCost(action, "credits") ||
      projection.clickCost <= 0 ||
      projection.creditCost < 0 ||
      projection.cardsDrawn !== 0 ||
      projection.creditCost > input.playerView.own.credits
    )
      continue;
    const liquidGain = settleCorpCreditGainDebt(
      projection.grossLiquidCreditGain!,
      input.playerView.own.corpCreditGainDebt ?? 0,
    ).poolGain;
    if (liquidGain <= projection.creditCost) continue;
    fundingPrefixes.push({
      actionId: action.actionId,
      clickCost: projection.clickCost,
      creditCost: projection.creditCost,
      grossCreditGain: liquidGain,
    });
  }
  for (const fundingPrefix of fundingPrefixes)
    for (const capacitySet of actionCapacitySets) {
      if (recoveryPreparation && (fundingPrefix || capacitySet.length > 0))
        continue;
      // Current burst funding is a separate support prefix. Capacity effects
      // retain their own search; their source order is not silently rearranged.
      if (fundingPrefix && capacitySet.length > 0) continue;
      const capacityResult = applyActionCapacitySet(
        input,
        target,
        capacitySet,
        sourceCounterBudget,
      );
      if (!capacityResult) continue;
      let clicks = capacityResult.clicks;
      let credits = capacityResult.credits;
      if (fundingPrefix) {
        clicks -= fundingPrefix.clickCost;
        credits += fundingPrefix.grossCreditGain - fundingPrefix.creditCost;
        if (clicks < 0) continue;
      }
      const steps = [...capacityResult.steps];
      if (recoveryPreparation) {
        const action = recoveryPreparation.action;
        const clickCost = actionCost(action, "clicks"),
          creditCost = actionCost(action, "credits");
        if (clickCost <= 0 || clickCost > clicks || creditCost > credits)
          continue;
        clicks -= clickCost;
        credits -= creditCost;
        steps.push({
          kind: "recover_score_support",
          actionId: action.actionId,
          sourceCardId: action.source,
          recoveredCardId: recoveryPreparation.option.cardId,
          targetCardId: target.card.instanceId,
          targetServerId: target.serverId,
          advancementAmount: 0,
          clickCost,
          creditCost,
          generatedClicks: 0,
          evidence: ["corp_score_engine_quoted_archives_recovery_prefix"],
        });
      }
      const sourceCounters = { ...capacityResult.sourceCounters };
      if (installStep) {
        if (installStep.clickCost > clicks || installStep.creditCost > credits)
          continue;
        clicks -= installStep.clickCost;
        credits -= installStep.creditCost;
        steps.push(installStep);
      }

      visitCapabilityCombinations({
        capabilities: fundingPrefix
          ? advancementCapabilities.filter(
              (capability) =>
                capability.sourceCardId !==
                input.legalActions.find(
                  (a) => a.actionId === fundingPrefix.actionId,
                )?.source,
            )
          : advancementCapabilities,
        index: 0,
        remaining: deficit,
        clicks,
        credits,
        sourceCounters,
        usedActionIds: new Set(),
        steps,
        target,
        input,
        requirement,
        desiredCounters,
        initialCounters,
        onCandidate: (candidate) => {
          if (
            recoveryPreparation &&
            !candidate.steps.some(
              (step) =>
                step.kind === "place_advancement" &&
                step.sourceCardId === recoveryPreparation.option.cardId,
            )
          )
            return;
          if (replacementRouteDestroysPlanProgress(input, candidate)) return;
          if (fundingPrefix) {
            candidate = {
              ...candidate,
              fundingPrefix,
              clicksRequired:
                candidate.clicksRequired + fundingPrefix.clickCost,
              creditsRequired:
                candidate.creditsRequired + fundingPrefix.creditCost,
              evidence: [
                ...candidate.evidence,
                "corp_score_conversion_exact_burst_funding_prefix",
                `funding_action:${fundingPrefix.actionId}`,
              ],
            };
          }
          if (!best || comparePaths(input, candidate, best) < 0)
            best = candidate;
        },
      });
    }
  return best;
}

function replacementRouteDestroysPlanProgress(
  input: AiDecisionInput,
  path: CandidatePath,
): boolean {
  const installIndex = path.steps.findIndex(
    (step) => step.kind === "install_score_target",
  );
  const installStep = path.steps[installIndex];
  if (!installStep?.actionId) return false;
  const installAction = input.legalActions.find(
    (action) => action.actionId === installStep.actionId,
  );
  if (
    installAction?.side !== "corp" ||
    installAction.type !== "install_card" ||
    installAction.payload?.rootReplacement !== "asset_to_agenda"
  ) {
    return false;
  }
  const serverId = stringPayload(installAction, "serverId");
  if (!serverId) return false;
  const server = input.playerView.servers.find(
    (candidate) => candidate.id === serverId,
  );
  if (!server) return false;

  const laterSourceIds = new Set(
    path.steps
      .slice(installIndex + 1)
      .flatMap((step) => [step.sourceCardId, step.offTargetCardId])
      .filter((cardId): cardId is string => cardId !== undefined),
  );
  const replacedAssets = server.root.filter((card) => card.type === "asset");
  if (replacedAssets.some((card) => laterSourceIds.has(card.instanceId))) {
    return true;
  }

  const replacesProductiveCounterBank = replacedAssets.some((card) => {
    const quote = readCorpCounterBankPreparationQuote(
      input,
      card,
      "installed_root",
      serverId,
    );
    return quote !== undefined && quote.advancementCounters > 0;
  });
  return (
    replacesProductiveCounterBank &&
    !isTerminalMatchScoreReplacement(input, path, installIndex)
  );
}

function isTerminalMatchScoreReplacement(
  input: AiDecisionInput,
  path: CandidatePath,
  installIndex: number,
): boolean {
  return (
    installIndex === 0 &&
    path.steps.at(-1)?.kind === "score_ready" &&
    input.playerView.own.agendaPoints + path.agendaPoints >=
      input.playerView.agendaPointsToWin
  );
}

function visitCapabilityCombinations(params: {
  capabilities: readonly ConversionCapability[];
  index: number;
  remaining: number;
  clicks: number;
  credits: number;
  sourceCounters: Record<string, number>;
  usedActionIds: Set<string>;
  steps: CorpScoreConversionStep[];
  target: ScoreTarget;
  input: AiDecisionInput;
  requirement: number;
  desiredCounters: number;
  initialCounters: number;
  onCandidate: (candidate: CandidatePath) => void;
}): void {
  const quoted = scoreNormalAdvanceCompletions(
    params.input,
    params.target.card.instanceId,
    params.target.serverId,
    Math.max(0, params.remaining),
    params.steps,
  );
  const completions =
    quoted === undefined
      ? [
          Array.from({ length: Math.max(0, params.remaining) }, () =>
            basicAdvanceStep(params.target),
          ),
        ]
      : quoted;
  for (const basicSteps of completions) {
    if (
      basicSteps.reduce((sum, s) => sum + s.clickCost, 0) > params.clicks ||
      basicSteps.reduce((sum, s) => sum + s.creditCost, 0) > params.credits
    )
      continue;
    params.onCandidate(
      completedPath(
        params.input,
        params.target,
        params.requirement,
        params.desiredCounters,
        params.initialCounters,
        [...params.steps, ...basicSteps, scoreStep(params.target)],
      ),
    );
  }
  if (params.index >= params.capabilities.length) return;

  visitCapabilityCombinations({ ...params, index: params.index + 1 });

  const capability = params.capabilities[params.index]!;
  // Alternative targets of the same current offer share its execution.
  const executionKey = capability.action?.actionId ?? capability.capabilityId;
  const alreadyUsed = params.usedActionIds.has(executionKey);
  if (alreadyUsed && !capability.repeatable) return;
  const clickCost = capability.clickCost;
  const creditCost =
    capability.creditCost +
    (alreadyUsed ? 0 : (capability.rezPreparation?.credits ?? 0));
  if (clickCost > params.clicks || creditCost > params.credits) return;
  let availableAmount = capability.amount;
  const nextSourceCounters = { ...params.sourceCounters };
  if (capability.kind === "move_advancement" && capability.sourceCardId) {
    availableAmount = Math.min(
      availableAmount,
      nextSourceCounters[capability.sourceCardId] ?? 0,
    );
  }
  if (availableAmount <= 0) return;
  const appliedAmount =
    capability.kind === "move_advancement"
      ? Math.min(availableAmount, params.remaining)
      : availableAmount;
  if (appliedAmount <= 0) return;
  if (capability.kind === "move_advancement" && capability.sourceCardId) {
    nextSourceCounters[capability.sourceCardId] =
      (nextSourceCounters[capability.sourceCardId] ?? 0) - appliedAmount;
  }
  const usedActionIds = new Set(params.usedActionIds);
  usedActionIds.add(executionKey);
  const offTargetSourceIds =
    capability.kind === "place_advancement" &&
    (capability.offTargetAdvancementAmount ?? 0) > 0
      ? [
          ...new Set(
            params.capabilities
              .slice(params.index + 1)
              .filter(
                (later) =>
                  later.kind === "move_advancement" &&
                  later.sourceCardId !== undefined &&
                  later.sourceCardId !== params.target.card.instanceId,
              )
              .map((later) => later.sourceCardId!),
          ),
        ].sort()
      : [];
  const offTargetBranches: Array<string | undefined> =
    capability.offTargetCardId
      ? [capability.offTargetCardId]
      : offTargetSourceIds.length > 0
        ? offTargetSourceIds
        : [undefined];
  for (const offTargetCardId of offTargetBranches) {
    const branchSourceCounters = { ...nextSourceCounters };
    if (offTargetCardId) {
      branchSourceCounters[offTargetCardId] =
        (branchSourceCounters[offTargetCardId] ?? 0) +
        (capability.offTargetAdvancementAmount ?? 0);
    }
    const step = conversionStep(params.target, capability, appliedAmount);
    if (offTargetCardId) {
      step.offTargetCardId = offTargetCardId;
      step.evidence.push(`score_conversion_off_target_card:${offTargetCardId}`);
    }
    visitCapabilityCombinations({
      ...params,
      index:
        capability.repeatable && params.remaining > appliedAmount
          ? params.index
          : params.index + 1,
      remaining: Math.max(0, params.remaining - appliedAmount),
      clicks: params.clicks - clickCost,
      credits: params.credits - creditCost,
      sourceCounters: branchSourceCounters,
      usedActionIds,
      steps: [
        ...params.steps,
        ...(capability.rezPreparation && !alreadyUsed
          ? [
              {
                kind: "rez_score_support" as const,
                actionId: capability.rezPreparation.action.actionId,
                sourceCardId: capability.rezPreparation.sourceCardId,
                targetCardId: params.target.card.instanceId,
                targetServerId: params.target.serverId,
                advancementAmount: 0,
                clickCost: 0,
                creditCost: capability.rezPreparation.credits,
                generatedClicks: 0,
                evidence: ["score_conversion:exact_installed_support_rez"],
              },
            ]
          : []),
        step,
      ],
    });
  }
}

function scoreTargets(input: AiDecisionInput): ScoreTarget[] {
  const installed = input.playerView.servers
    .filter((server) => isRemoteServerId(server.id))
    .flatMap((server) =>
      server.root
        .filter(isVisibleAgenda)
        .filter(
          (card) =>
            !currentScoreWouldLoseOnBadPublicity(input, card.instanceId),
        )
        .filter(
          (card) =>
            card.scoreContinuationQuote?.complete !== true ||
            card.scoreContinuationQuote.scoreTimingBlockedThisTurn !== true,
        )
        .map((card) => ({ card, serverId: server.id })),
    );
  const hqById = new Map(
    input.playerView.own.gripOrHq
      .filter(isVisibleAgenda)
      .map((card) => [card.instanceId, card]),
  );
  const installTargets = input.legalActions
    .filter(
      (action) =>
        action.side === "corp" &&
        action.type === "install_card" &&
        action.payload
          ?.agendaInstallScoreHorizonQuoteScoreTimingBlockedThisTurn !== true &&
        action.payload?.placement !== "ice",
    )
    .map<ScoreTarget | undefined>((installAction) => {
      const cardId = actionCardId(installAction);
      const card = cardId ? hqById.get(cardId) : undefined;
      const serverId = stringPayload(installAction, "serverId");
      return card && serverId ? { card, serverId, installAction } : undefined;
    })
    .filter((target): target is ScoreTarget => target !== undefined);
  return [...installed, ...installTargets];
}

/** Bind mandatory secondary targets at the Score owner, from current Engine
 * advance offers. The choice resolver only consumes this exact allocation. */
function advancementAllocations(
  input: AiDecisionInput,
  target: ScoreTarget,
  amount: number,
  mode: string | undefined,
): Array<
  Pick<
    ConversionCapability,
    "amount" | "offTargetAdvancementAmount" | "offTargetCardId"
  >
> {
  if (mode !== "exactly_two_targets") {
    const targetAmount =
      mode === "up_to_distinct_targets_one_each" ? 1 : amount;
    return [
      {
        amount: targetAmount,
        ...(amount > targetAmount
          ? { offTargetAdvancementAmount: amount - targetAmount }
          : {}),
      },
    ];
  }
  const secondaryIds = [
    ...new Set(
      input.legalActions.flatMap((action) =>
        action.side === "corp" &&
        action.type === "advance_card" &&
        action.source &&
        action.source !== target.card.instanceId
          ? [action.source]
          : [],
      ),
    ),
  ].sort();
  return secondaryIds.flatMap((offTargetCardId) =>
    Array.from({ length: Math.max(0, amount - 1) }, (_, index) => ({
      amount: amount - index - 1,
      offTargetAdvancementAmount: index + 1,
      offTargetCardId,
    })),
  );
}

function conversionCapabilities(
  input: AiDecisionInput,
  target: ScoreTarget,
): ConversionCapability[] {
  const legalCapabilities = input.legalActions.flatMap<ConversionCapability>(
    (action) => {
      if (action.side !== "corp" || action.corpInstalledCardCostQuote)
        return [];
      const capability = stringPayload(action, "scoreConversionCapability");
      if (capability === "place_advancement") {
        const eligibleTargets = stringPayload(
          action,
          "advancementCounterEligibleTargetIds",
        );
        if (
          eligibleTargets !== undefined &&
          !eligibleTargets.split(",").includes(target.card.instanceId)
        )
          return [];
        const amount = numberPayload(
          action,
          "scoreConversionAdvancementAmount",
        );
        const mode = stringPayload(action, "scoreConversionAdvancementMode");
        if (!amount || amount <= 0) return [];
        return advancementAllocations(input, target, amount, mode).map(
          (allocation) => ({
            kind: "place_advancement" as const,
            action,
            capabilityId: action.actionId,
            ...allocation,
            clickCost: actionCost(action, "clicks"),
            creditCost: actionCost(action, "credits"),
            projected: false,
            ...(action.type === "activated_card_ability" &&
            action.payload?.scoreConversionRepeatable === true &&
            actionCost(action, "clicks") > 0
              ? { repeatable: true as const }
              : {}),
          }),
        );
      }
      if (capability !== "move_advancement") return [];
      const sourceMode = stringPayload(action, "scoreConversionSourceMode");
      const maximum = action.payload?.scoreConversionAdvancementMaximum;
      if (sourceMode === "source_card") {
        const sourceCardId = actionCardId(action);
        const source = sourceCardId
          ? visibleOwnCard(input, sourceCardId)
          : undefined;
        const maximumAmount =
          maximum === "all"
            ? Number.MAX_SAFE_INTEGER
            : (positiveInteger(maximum) ?? 0);
        return sourceCardId &&
          source &&
          sourceCardId !== target.card.instanceId &&
          maximumAmount > 0 &&
          (source.advancementCounters ?? 0) > 0
          ? [
              {
                kind: "move_advancement" as const,
                action,
                capabilityId: action.actionId,
                amount: maximumAmount,
                sourceCardId,
                sourceOpportunityCost: advancementSourceOpportunityCost(
                  source,
                  Math.min(maximumAmount, source.advancementCounters ?? 0),
                ),
                clickCost: actionCost(action, "clicks"),
                creditCost: actionCost(action, "credits"),
                projected: false,
              },
            ]
          : [];
      }
      if (sourceMode !== "chosen_card") return [];
      const cap =
        maximum === "all"
          ? Number.MAX_SAFE_INTEGER
          : (positiveInteger(maximum) ?? 0);
      return visibleInstalledCorpCards(input)
        .filter(
          (card) =>
            card.instanceId !== target.card.instanceId &&
            (card.advancementCounters ?? 0) > 0,
        )
        .map((source) => {
          return {
            kind: "move_advancement" as const,
            action,
            capabilityId: `${action.actionId}:${source.instanceId}`,
            amount: cap,
            sourceCardId: source.instanceId,
            sourceOpportunityCost: advancementSourceOpportunityCost(
              source,
              Math.min(cap, source.advancementCounters ?? 0),
            ),
            clickCost: actionCost(action, "clicks"),
            creditCost: actionCost(action, "credits"),
            projected: false,
          };
        });
    },
  );
  legalCapabilities.push(
    ...corpInstalledAdvancementPreparations(input)
      .filter(
        (preparation) =>
          (preparation.action !== undefined ||
            target.installAction !== undefined) &&
          !legalCapabilities.some(
            (capability) =>
              (capability.sourceCardId ?? capability.action?.source) ===
              preparation.sourceCardId,
          ),
      )
      .map((preparation) => ({
        kind: "place_advancement" as const,
        capabilityId:
          "installed:" +
          preparation.sourceCardId +
          ":" +
          preparation.capabilityId,
        sourceCardId: preparation.sourceCardId,
        amount: preparation.amount,
        clickCost: preparation.clickCost,
        creditCost: preparation.creditCost,
        projected: true,
        repeatable: preparation.repeatable,
        ...(preparation.action
          ? {
              rezPreparation: {
                action: preparation.action,
                credits: preparation.rezCredits,
                sourceCardId: preparation.sourceCardId,
              },
            }
          : {}),
      })),
  );
  if (!target.installAction)
    return legalCapabilities.sort(compareConversionCapabilities);

  const legalSourceIds = new Set(
    legalCapabilities
      .flatMap((capability) => [
        capability.sourceCardId,
        capability.action?.source,
      ])
      .filter((cardId): cardId is string => cardId !== undefined),
  );
  const projectedCapabilities = input.playerView.own.gripOrHq
    .filter(
      (card) =>
        card.known !== false &&
        card.type === "operation" &&
        card.instanceId !== target.card.instanceId &&
        !legalSourceIds.has(card.instanceId),
    )
    .flatMap<ConversionCapability>((card) => {
      const hint = card.definitionId
        ? AI_HINTS_BY_CARD.get(card.definitionId)
        : undefined;
      if (
        !hint ||
        hint.aiSupportStatus !== "ai_supported" ||
        hint.quality?.hintReviewed !== true
      )
        return [];
      const placement = (hint.effects ?? [])
        .filter(
          (effect) =>
            effect.timing === "action" &&
            effect.resource === "advancement_counters" &&
            (effect.kind === "advance_burst" ||
              effect.kind === "score_acceleration"),
        )
        .map((effect) => {
          const totalAmount = Math.max(0, effect.amount ?? 0);
          const targetAmount =
            effect.target === "advance.up_to_distinct_targets_one_each"
              ? Math.min(1, totalAmount)
              : totalAmount;
          return {
            targetAmount,
            offTargetAdvancementAmount:
              effect.target === "advance.up_to_distinct_targets_one_each"
                ? Math.max(0, totalAmount - targetAmount)
                : 0,
          };
        })
        .sort(
          (left, right) =>
            right.targetAmount - left.targetAmount ||
            right.offTargetAdvancementAmount - left.offTargetAdvancementAmount,
        )[0];
      const amount = placement?.targetAmount ?? 0;
      if (amount <= 0) return [];
      const creditCost = visibleCardCost(card);
      if (creditCost === undefined) return [];
      const exactTwo = (hint.effects ?? []).find(
        (effect) => effect.target === "advance.exactly_two_targets",
      );
      const allocations = exactTwo
        ? advancementAllocations(
            input,
            target,
            exactTwo.amount ?? 0,
            "exactly_two_targets",
          )
        : [
            {
              amount,
              ...(placement && placement.offTargetAdvancementAmount > 0
                ? {
                    offTargetAdvancementAmount:
                      placement.offTargetAdvancementAmount,
                  }
                : {}),
            },
          ];
      return allocations.map((allocation) => ({
        kind: "place_advancement",
        capabilityId: `projected:${card.instanceId}:place_advancement`,
        ...allocation,
        sourceCardId: card.instanceId,
        clickCost: 1,
        creditCost,
        projected: true,
      }));
    });
  return [...legalCapabilities, ...projectedCapabilities].sort(
    compareConversionCapabilities,
  );
}

function compareConversionCapabilities(
  left: ConversionCapability,
  right: ConversionCapability,
): number {
  const kindOrder = { place_advancement: 0, move_advancement: 1 } as const;
  return (
    kindOrder[left.kind] - kindOrder[right.kind] ||
    left.capabilityId.localeCompare(right.capabilityId)
  );
}

function actionCapacityCapabilities(input: AiDecisionInput): ActionCapacity[] {
  return input.legalActions.flatMap((action) => {
    if (action.side !== "corp") return [];
    const projection = actionCapacityProjectionForLegalAction(action);
    if (
      projection.kind !== "immediate_unrestricted_gain" ||
      projection.timing !== "immediate" ||
      projection.reliability !== "guaranteed" ||
      projection.grossActionsGained <= 0
    )
      return [];
    const sourceCardId = actionCardId(action);
    return [
      {
        action,
        gain: projection.grossActionsGained,
        preExistingActionCost: projection.preExistingActionCost,
        ...(sourceCardId ? { sourceCardId } : {}),
        ...(projection.sourceCounterType
          ? { sourceCounterType: projection.sourceCounterType }
          : {}),
        sourceCounterCost: projection.sourceCounterCost ?? 0,
      },
    ];
  });
}

function routedActionCapacitySets(
  input: AiDecisionInput,
  capacities: readonly ActionCapacity[],
): ActionCapacity[][] {
  if (capacities.length === 0) return [[]];
  const candidates: ActionCapacityActionCandidate[] = capacities.map(
    (capacity) => {
      const projection = actionCapacityProjectionForLegalAction(
        capacity.action,
      );
      return {
        actionId: capacity.action.actionId,
        actionType: capacity.action.type,
        ...(capacity.sourceCardId
          ? { sourceCardInstanceId: capacity.sourceCardId }
          : {}),
        costProfile: {
          clickCost: projection.listedActionCost,
          creditCost: actionCost(capacity.action, "credits"),
          costKnownStatus: "known",
          additionalCosts: [],
        },
        actionCapacityProjection: projection,
      };
    },
  );
  const capacityByActionId = new Map(
    capacities.map((capacity) => [capacity.action.actionId, capacity]),
  );
  const visibleSourceCounterAmounts: Record<string, number> = {};
  for (const capacity of capacities) {
    if (
      !capacity.sourceCardId ||
      !capacity.sourceCounterType ||
      capacity.sourceCounterCost <= 0
    )
      continue;
    const source = visibleOwnCard(input, capacity.sourceCardId);
    if (!source) continue;
    const amount =
      capacity.sourceCounterType === "advancement"
        ? (source.advancementCounters ?? 0)
        : ((source.counters as Record<string, number> | undefined)?.[
            capacity.sourceCounterType
          ] ?? 0);
    visibleSourceCounterAmounts[
      `${capacity.sourceCardId}:${capacity.sourceCounterType}`
    ] = Math.max(0, amount);
  }
  const sets = new Map<string, ActionCapacity[]>([["", []]]);
  const currentActions = Math.max(0, input.playerView.own.clicks);
  const maximumTarget = Math.min(12, currentActions + 8);
  for (
    let targetActions = currentActions + 1;
    targetActions <= maximumTarget;
    targetActions += 1
  ) {
    const demand = createCorpActionDemand({
      demandId: `score-conversion:${targetActions}`,
      purpose: "current_score_closeout",
      priority: "acute_hard_plan_blocker",
      hardness: "hard",
      deadline: "before_current_plan_action",
      currentActions,
      targetActions,
      acceptedRestrictions: ["unrestricted"],
      requiredActionTypes: ["install_card", "advance_card", "score_agenda"],
    });
    const search = searchActionCapacityRoutes({
      demand,
      candidates,
      remainingActions: currentActions,
      availableCredits: input.playerView.own.credits,
      visibleSourceCounterAmounts,
      maxSteps: 8,
      maxRoutes: 16,
    });
    for (const route of search.routes) {
      if (
        route.status !== "covered_guaranteed" ||
        route.horizon !== "same_turn"
      )
        continue;
      const routed = route.steps.flatMap((step) => {
        if (step.kind !== "legal_action" || !step.actionId) return [];
        const capacity = capacityByActionId.get(step.actionId);
        return capacity ? [capacity] : [];
      });
      const signature = JSON.stringify(
        routed.map((capacity) => capacity.action.actionId),
      );
      if (!sets.has(signature)) sets.set(signature, routed);
    }
  }
  return [...sets.values()];
}

function applyActionCapacitySet(
  input: AiDecisionInput,
  target: ScoreTarget,
  capacities: readonly ActionCapacity[],
  sourceCounterBudget: Record<string, number>,
):
  | {
      clicks: number;
      credits: number;
      steps: CorpScoreConversionStep[];
      sourceCounters: Record<string, number>;
    }
  | undefined {
  let clicks = input.playerView.own.clicks;
  let credits = input.playerView.own.credits;
  const sourceCounters = { ...sourceCounterBudget };
  const steps: CorpScoreConversionStep[] = [];
  for (const capacity of capacities) {
    const clickCost = actionCost(capacity.action, "clicks");
    const creditCost = actionCost(capacity.action, "credits");
    if (capacity.preExistingActionCost > clicks || creditCost > credits)
      return undefined;
    if (capacity.sourceCardId && capacity.sourceCounterCost > 0) {
      if (capacity.sourceCounterType === "advancement") {
        const available = sourceCounters[capacity.sourceCardId] ?? 0;
        if (available < capacity.sourceCounterCost) return undefined;
        sourceCounters[capacity.sourceCardId] =
          available - capacity.sourceCounterCost;
      }
    }
    clicks = clicks - clickCost + capacity.gain;
    credits -= creditCost;
    steps.push({
      kind: "gain_action_capacity",
      actionId: capacity.action.actionId,
      ...(capacity.sourceCardId ? { sourceCardId: capacity.sourceCardId } : {}),
      targetCardId: target.card.instanceId,
      targetServerId: target.serverId,
      advancementAmount: 0,
      clickCost,
      creditCost,
      generatedClicks: capacity.gain,
      evidence: [
        "score_conversion:gain_action_capacity",
        `score_conversion_action_gain:${capacity.gain}`,
      ],
    });
  }
  return { clicks, credits, steps, sourceCounters };
}

function completedPath(
  input: AiDecisionInput,
  target: ScoreTarget,
  requirement: number,
  desiredCounters: number,
  initialCounters: number,
  steps: CorpScoreConversionStep[],
): CandidatePath {
  const boundSteps = bindOffTargetAdvancementSteps(input, steps);
  const advancementAdded = boundSteps.reduce(
    (sum, step) => sum + step.advancementAmount,
    0,
  );
  const reservedAdvancementCounters: Record<string, number> = {};
  for (const step of boundSteps) {
    if (step.kind !== "move_advancement" || !step.sourceCardId) continue;
    reservedAdvancementCounters[step.sourceCardId] =
      (reservedAdvancementCounters[step.sourceCardId] ?? 0) +
      step.advancementAmount;
  }
  const clicksRequired = boundSteps.reduce(
    (sum, step) => sum + step.clickCost,
    0,
  );
  const clicksGenerated = boundSteps.reduce(
    (sum, step) => sum + step.generatedClicks,
    0,
  );
  const creditsRequired = boundSteps.reduce(
    (sum, step) => sum + step.creditCost,
    0,
  );
  const overadvance = Math.max(
    0,
    initialCounters + advancementAdded - requirement,
  );
  const rewardedOveradvance =
    desiredCounters > requirement &&
    overadvance >= desiredCounters - requirement;
  const overadvanceReason = rewardedOveradvance
    ? `visible_${target.card.overadvanceReward ?? "overadvance"}_threshold:${
        target.card.overadvanceThreshold ?? desiredCounters - requirement
      }`
    : undefined;
  const agendaPoints =
    target.card.overadvanceReward === "agenda_points"
      ? projectedBonusAgendaScore(
          input,
          target.card,
          requirement,
          initialCounters + advancementAdded,
        ).agendaPoints
      : visibleAgendaPoints(input, target.card);
  return {
    agendaCardId: target.card.instanceId,
    agendaPoints,
    targetServerId: target.serverId,
    advancementRequirement: requirement,
    initialAdvancementCounters: initialCounters,
    desiredAdvancementCounters: rewardedOveradvance
      ? desiredCounters
      : requirement,
    clicksRequired,
    clicksGenerated,
    creditsRequired,
    reservedAdvancementCounters,
    ...(overadvanceReason ? { overadvanceReason } : {}),
    sameTurnGuaranteed: true,
    steps: boundSteps,
    evidence: [
      "corp_score_conversion_path:true",
      "corp_score_conversion_same_turn_guaranteed:true",
      `corp_score_conversion_agenda:${target.card.instanceId}`,
      `corp_score_conversion_agenda_points:${agendaPoints}`,
      `corp_score_conversion_server:${target.serverId}`,
      `corp_score_conversion_requirement:${requirement}`,
      `corp_score_conversion_desired_counters:${
        rewardedOveradvance ? desiredCounters : requirement
      }`,
      `corp_score_conversion_initial_counters:${initialCounters}`,
      `corp_score_conversion_clicks_required:${clicksRequired}`,
      `corp_score_conversion_clicks_generated:${clicksGenerated}`,
      `corp_score_conversion_credits_required:${creditsRequired}`,
      `corp_score_conversion_overadvance:${overadvance}`,
      ...(overadvanceReason
        ? [`corp_score_conversion_overadvance_reason:${overadvanceReason}`]
        : []),
    ],
    overadvance,
    rewardedOveradvance,
  };
}

function bindOffTargetAdvancementSteps(
  input: AiDecisionInput,
  steps: readonly CorpScoreConversionStep[],
): CorpScoreConversionStep[] {
  const advanceableSourceIds = new Set(
    input.playerView.servers.flatMap((server) =>
      server.root.flatMap((card) => {
        const isAgenda = card.type === "agenda";
        const hasCounterBankQuote =
          readCorpCounterBankPreparationQuote(
            input,
            card,
            "installed_root",
            server.id,
          ) !== undefined;
        return isAgenda || hasCounterBankQuote ? [card.instanceId] : [];
      }),
    ),
  );
  const reservedSourceIds = steps
    .filter(
      (step) =>
        step.kind === "move_advancement" &&
        step.sourceCardId !== undefined &&
        advanceableSourceIds.has(step.sourceCardId),
    )
    .map((step) => step.sourceCardId!);

  return steps.map((step) => {
    if (step.kind !== "place_advancement" || !step.offTargetAdvancementAmount) {
      return step;
    }
    const offTargetCardId =
      step.offTargetCardId ??
      reservedSourceIds.find(
        (sourceCardId) => sourceCardId !== step.targetCardId,
      );
    if (offTargetCardId) {
      return {
        ...step,
        offTargetCardId,
        evidence: [
          ...step.evidence,
          `score_conversion_off_target_card:${offTargetCardId}`,
        ],
      };
    }
    const {
      offTargetAdvancementAmount: _unusedOffTargetAmount,
      ...withoutOffTarget
    } = step;
    return {
      ...withoutOffTarget,
      evidence: step.evidence.filter(
        (entry) =>
          !entry.startsWith("score_conversion_off_target_advancement_amount:"),
      ),
    };
  });
}

function projectedBonusAgendaScore(
  input: AiDecisionInput,
  card: VisibleCard,
  requirement: number,
  advancementCounters: number,
) {
  const quote = quoteAgendaDefinitionScorePoints(
    requireVisibleCardDefinition(input, card, "agenda").id,
    requirement,
    advancementCounters,
    Math.max(
      0,
      input.playerView.agendaPointsToWin - input.playerView.own.agendaPoints,
    ),
  );
  if (!quote.complete)
    throw new PlanResolutionFailure("missing_card_definition", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "rules_contract",
      removalCondition: `Provide a complete Engine score-point quote for ${card.definitionId ?? card.instanceId}: ${quote.reason}.`,
    });
  return quote;
}

function visibleAgendaPoints(
  input: AiDecisionInput,
  card: VisibleCard,
): number {
  const definition = card.definitionId
    ? planningCardFactsByDefinitionId(card.definitionId)
    : undefined;
  const agendaPoints = card.agendaPoints ?? definition?.agendaPoints;
  if (typeof agendaPoints !== "number" || !Number.isFinite(agendaPoints))
    throw new PlanResolutionFailure("missing_card_definition", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "rules_contract",
      removalCondition: `Provide finite agenda points for ${card.definitionId ?? card.instanceId}.`,
    });
  return Math.max(0, agendaPoints);
}

function installTargetStep(
  target: ScoreTarget,
  action: LegalAction,
): CorpScoreConversionStep {
  const sourceCardId = actionCardId(action);
  return {
    kind: "install_score_target",
    actionId: action.actionId,
    ...(sourceCardId ? { sourceCardId } : {}),
    targetCardId: target.card.instanceId,
    targetServerId: target.serverId,
    advancementAmount: 0,
    clickCost: actionCost(action, "clicks"),
    creditCost: actionCost(action, "credits"),
    generatedClicks: 0,
    evidence: ["score_conversion:install_score_target"],
  };
}

function conversionStep(
  target: ScoreTarget,
  capability: ConversionCapability,
  amount: number,
): CorpScoreConversionStep {
  const sourceCardId =
    capability.sourceCardId ??
    (capability.action ? actionCardId(capability.action) : undefined);
  return {
    kind: capability.kind,
    ...(capability.action ? { actionId: capability.action.actionId } : {}),
    ...(sourceCardId ? { sourceCardId } : {}),
    targetCardId: target.card.instanceId,
    targetServerId: target.serverId,
    advancementAmount: amount,
    ...(capability.offTargetAdvancementAmount !== undefined
      ? {
          offTargetAdvancementAmount: capability.offTargetAdvancementAmount,
        }
      : {}),
    ...(capability.sourceOpportunityCost !== undefined
      ? { sourceOpportunityCost: capability.sourceOpportunityCost }
      : {}),
    clickCost: capability.clickCost,
    creditCost: capability.creditCost,
    generatedClicks: 0,
    evidence: [
      `score_conversion:${capability.kind}`,
      `score_conversion_advancement_amount:${amount}`,
      ...(capability.offTargetAdvancementAmount !== undefined
        ? [
            `score_conversion_off_target_advancement_amount:${capability.offTargetAdvancementAmount}`,
          ]
        : []),
      ...(capability.projected
        ? [
            capability.rezPreparation
              ? "score_conversion:projected_from_canonical_installed_ability"
              : capability.recoveredFromArchives
                ? "score_conversion:engine_quoted_archives_recovery"
                : "score_conversion:projected_from_visible_hand",
          ]
        : []),
    ],
  };
}

function basicAdvanceStep(target: ScoreTarget): CorpScoreConversionStep {
  return {
    kind: "basic_advance",
    targetCardId: target.card.instanceId,
    targetServerId: target.serverId,
    advancementAmount: 1,
    clickCost: 1,
    creditCost: 1,
    generatedClicks: 0,
    evidence: ["score_conversion:basic_advance"],
  };
}

function scoreStep(
  target: ScoreTarget,
  action?: LegalAction,
): CorpScoreConversionStep {
  return {
    kind: "score_ready",
    ...(action ? { actionId: action.actionId } : {}),
    targetCardId: target.card.instanceId,
    targetServerId: target.serverId,
    advancementAmount: 0,
    clickCost: 0,
    creditCost: 0,
    generatedClicks: 0,
    evidence: ["score_conversion:score_ready"],
  };
}

function scoreActionForCard(
  input: AiDecisionInput,
  cardId: string,
): LegalAction | undefined {
  return input.legalActions.find(
    (action) =>
      action.side === "corp" &&
      action.type === "score_agenda" &&
      actionCardId(action) === cardId,
  );
}

function visibleAdvancementCounterBudget(
  input: AiDecisionInput,
): Record<string, number> {
  return Object.fromEntries(
    visibleInstalledCorpCards(input).map((card) => [
      card.instanceId,
      Math.max(0, card.advancementCounters ?? 0),
    ]),
  );
}

function visibleOwnCard(
  input: AiDecisionInput,
  cardId: string,
): VisibleCard | undefined {
  return [
    input.playerView.own.identity,
    ...input.playerView.own.gripOrHq,
    ...input.playerView.own.heapOrArchives,
    ...input.playerView.own.scoreArea,
    ...visibleInstalledCorpCards(input),
  ].find((card) => card.instanceId === cardId);
}

function visibleInstalledCorpCards(input: AiDecisionInput): VisibleCard[] {
  return input.playerView.servers.flatMap((server) => [
    ...server.ice,
    // Archives ICE is installed; its virtual root contains discarded cards.
    ...(server.id === "archives" ? [] : server.root),
  ]);
}

function advancementRequirement(card: VisibleCard): number | undefined {
  if (card.advancementRequirement !== undefined) {
    return nonNegativeInteger(card.advancementRequirement);
  }
  return card.definitionId
    ? positiveInteger(
        planningCardFactsByDefinitionId(card.definitionId)
          ?.advancementRequirement,
      )
    : undefined;
}

function isVisibleAgenda(card: VisibleCard): boolean {
  return (
    card.known !== false &&
    (card.type === "agenda" ||
      (card.definitionId
        ? planningCardFactsByDefinitionId(card.definitionId)?.type === "agenda"
        : false))
  );
}

function actionCardId(action: LegalAction): string | undefined {
  const payloadCardId = action.payload?.cardId;
  if (typeof payloadCardId === "string" && payloadCardId.length > 0)
    return payloadCardId;
  return typeof action.source === "string" && action.source !== "game_rule"
    ? action.source
    : undefined;
}

function actionCost(action: LegalAction, key: "clicks" | "credits"): number {
  return key === "clicks" ? actionClickCost(action) : actionCreditCost(action);
}

function visibleCardCost(card: VisibleCard): number | undefined {
  if (card.type === "event" || card.type === "operation") {
    const playCost = card.playCost;
    if (playCost === undefined) return undefined;
    if (playCost.kind === "fixed") {
      return Number.isInteger(playCost.credits) && playCost.credits >= 0
        ? playCost.credits
        : undefined;
    }
    if (
      playCost.kind !== "variable_x" ||
      !Number.isInteger(playCost.minimumX) ||
      playCost.minimumX < 0 ||
      !Number.isInteger(playCost.creditsPerX) ||
      playCost.creditsPerX < 1 ||
      playCost.maximumX?.kind !== "context"
    ) {
      return undefined;
    }
    return playCost.minimumX * playCost.creditsPerX;
  }
  return Number.isInteger(card.installCost) && (card.installCost ?? -1) >= 0
    ? card.installCost
    : undefined;
}

function stringPayload(action: LegalAction, key: string): string | undefined {
  const value = action.payload?.[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function numberPayload(action: LegalAction, key: string): number | undefined {
  return positiveInteger(action.payload?.[key]);
}

function positiveInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value > 0
    ? value
    : undefined;
}

function nonNegativeInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : undefined;
}

function comparePaths(
  input: AiDecisionInput,
  left: CorpScoreConversionPath | CandidatePath,
  right: CorpScoreConversionPath | CandidatePath,
): number {
  const leftNetClicks = left.clicksRequired - left.clicksGenerated;
  const rightNetClicks = right.clicksRequired - right.clicksGenerated;
  const leftOveradvance = "overadvance" in left ? left.overadvance : 0;
  const rightOveradvance = "overadvance" in right ? right.overadvance : 0;
  const leftRewarded =
    "rewardedOveradvance" in left && left.rewardedOveradvance ? 1 : 0;
  const rightRewarded =
    "rewardedOveradvance" in right && right.rewardedOveradvance ? 1 : 0;
  const leftSourceOpportunityCost = left.steps.reduce(
    (sum, step) => sum + (step.sourceOpportunityCost ?? 0),
    0,
  );
  const rightSourceOpportunityCost = right.steps.reduce(
    (sum, step) => sum + (step.sourceOpportunityCost ?? 0),
    0,
  );
  const leftOffTargetAdvancement = left.steps.reduce(
    (sum, step) =>
      sum + (step.offTargetCardId ? (step.offTargetAdvancementAmount ?? 0) : 0),
    0,
  );
  const rightOffTargetAdvancement = right.steps.reduce(
    (sum, step) =>
      sum + (step.offTargetCardId ? (step.offTargetAdvancementAmount ?? 0) : 0),
    0,
  );
  const pointsNeeded =
    input.playerView.agendaPointsToWin - input.playerView.own.agendaPoints;
  const leftTerminal = left.agendaPoints >= pointsNeeded;
  const rightTerminal = right.agendaPoints >= pointsNeeded;
  const comparePointValue =
    left.agendaCardId === right.agendaCardId || (leftTerminal && rightTerminal)
      ? 0
      : right.agendaPoints - left.agendaPoints;
  return (
    Number(rightTerminal) - Number(leftTerminal) ||
    comparePointValue ||
    // Every candidate already completes its score in the current turn.
    // A shorter sequence must not discard a funded, cheaper score route.
    left.creditsRequired - right.creditsRequired ||
    left.steps.length - right.steps.length ||
    leftNetClicks - rightNetClicks ||
    leftSourceOpportunityCost - rightSourceOpportunityCost ||
    rightOffTargetAdvancement - leftOffTargetAdvancement ||
    (leftTerminal && rightTerminal
      ? 0
      : right.agendaPoints - left.agendaPoints) ||
    rightRewarded - leftRewarded ||
    leftOveradvance - rightOveradvance ||
    left.agendaCardId.localeCompare(right.agendaCardId) ||
    left.targetServerId.localeCompare(right.targetServerId)
  );
}

function advancementSourceOpportunityCost(
  source: VisibleCard,
  amount: number,
): number {
  const countersBefore = Math.max(0, source.advancementCounters ?? 0);
  const countersAfter = Math.max(0, countersBefore - amount);
  if (!isVisibleAgenda(source)) return amount * 10;
  const requirement = advancementRequirement(source) ?? Number.MAX_SAFE_INTEGER;
  const losesScoreReadiness =
    countersBefore >= requirement && countersAfter < requirement;
  return (
    500 +
    amount * 100 +
    Math.max(0, source.agendaPoints ?? 0) * 200 +
    (losesScoreReadiness ? 10_000 : 0)
  );
}
