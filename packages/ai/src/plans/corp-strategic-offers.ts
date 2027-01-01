import type {
  corpOfferDeck,
  CorpOfferGoal,
} from "../simulation/corp-offer-deck";
import type { CorpPositionFeatures } from "../simulation/corp-position-features";
import { isRemoteServerId, type AiDecisionInput } from "@netgrid/shared";
import {
  directPlacementAccess,
  offeredAccess,
  preparesAmbush,
} from "../corp/ambush/ambush-outlook";
import { remoteCapacity } from "../corp/scoring-remote/scoring-remote-sites";
import { virusForAction } from "../corp/virus-pressure/virus-outlook";
import { punishForAction } from "../corp/punish/punish-outlook";
import { punishExecutionForAction } from "../corp/punish/punish-route-facts";
import { currentLegalActionsById } from "../actions/current-legal-action";
import { hasCorpActionRiskProjection, readCorpActionRiskProjection } from "../corp/defense/corp-action-risk-projection";
import { currentIceSaleConsequences } from "../corp/defense/corp-ice-liquidation";
import { isCorpOpeningTurnSerial } from "../runtime/corp-opening-rush";
import { scoreObjective } from "../corp/score/score-alternatives";
import { economyAlternative } from "../corp/economy/economy-alternatives";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import type { CorpFundingOrder } from "./corp-funding-orders";
import type { CorpPlanDomain } from "./corp-tactical-plan-contracts";
import type {
  TurnRemainderSearchLine,
  TurnRemainderSearchOffer,
} from "./turn-remainder-search";
import type { TurnPlanningHeadCandidate } from "./turn-planning-contracts";
import { readCorpProtectionHorizon } from "./corp-protection-horizon";
import { readScoreInstallTiming } from "./corp-score-install-timing";

// A task and its provider are independent axes. A money click can advance a
// score, a defence or liquidity. Execution-only modules cannot start a goal.
export const corpStrategicRoles = {
  "corp.score_agenda": "score",
  "corp.establish_scoring_remote": "remote",
  "corp.defend_servers": "defense",
  "corp.economy": "economy",
  "corp.respond_to_virus_pressure": "purge",
  "corp.punish_campaign": "punish",
  "corp.execute_punish_sequence": "execution",
  "corp.ambush_and_bluff": "ambush",
  "corp.hand_and_agenda_management": "hand",
  "corp.complete_turn": "completion",
  "corp.maestro_action": "action",
} as const;
export type Frozen<T> = T extends object
  ? { readonly [K in keyof T]: Frozen<T[K]> }
  : T;
export type CorpStrategicContext = {
  deck: ReturnType<typeof corpOfferDeck>;
  position: CorpPositionFeatures;
  pointsToWin: number;
  tools: {
    goal: CorpOfferGoal;
    groups: { name: string; inDeck: number; inHand: number }[];
  }[];
  intent: {
    active: string;
    phase: string;
    decisions: number;
    reserve: {
      kind: string;
      required: number;
      available: number | null;
      satisfied: boolean;
    };
  };
};

export type CorpStrategicRole =
  (typeof corpStrategicRoles)[keyof typeof corpStrategicRoles];

export function strategicRole(module: string | undefined) {
  if (!module || !Object.hasOwn(corpStrategicRoles, module))
    throw Error("corp_strategy:unknown_owner");
  return corpStrategicRoles[module as keyof typeof corpStrategicRoles];
}

// Count materialised offers at the producer boundary, including the ones
// that lose their owner or collapse before the bounded search.
export function strategicOrigins(s: {
  instances: readonly { moduleId: string; viability: string }[];
  routes: readonly { instance: { moduleId: string } }[];
  raw: readonly { head: TurnPlanningHeadCandidate }[];
  deduplicated: readonly { head: TurnPlanningHeadCandidate }[];
  heads: readonly TurnPlanningHeadCandidate[];
}) {
  return Object.entries(corpStrategicRoles).map(([id, role]) => {
    const instances = s.instances.filter((i) => i.moduleId === id);
    return {
      role,
      instances: instances.length,
      ready: instances.filter((i) => i.viability === "ready").length,
      routes: s.routes.filter((r) => r.instance.moduleId === id).length,
      materialized: s.raw.filter((r) => r.head.moduleId === id).length,
      distinct: s.deduplicated.filter((r) => r.head.moduleId === id).length,
      submitted: s.heads.filter((h) => h.moduleId === id).length,
      beneficiary: s.heads.filter((h) => h.rootPlanModuleId === id).length,
    };
  });
}

export type CorpStrategySources = {
  input: AiDecisionInput;
  domain: CorpPlanDomain;
  offers: readonly TurnRemainderSearchOffer[];
  funding: ReadonlyMap<string, CorpFundingOrder>;
};

// A competing plan must preserve the identity of each obligation, not
// merely the number covered. The legacy task-free probe ignores deferrals.
export function samePlanObligations(
  a: TurnRemainderSearchLine,
  b: TurnRemainderSearchLine,
  compareDeferrals: boolean,
) {
  const left = a.priorityCoverage,
    right = b.priorityCoverage;
  const same = (x: readonly string[], y: readonly string[]) =>
    x.length === y.length && x.every((id) => y.includes(id));
  return (
    !left.violatedObligationIds.length &&
    !right.violatedObligationIds.length &&
    same(left.requiredObligationIds, right.requiredObligationIds) &&
    same(left.satisfiedObligationIds, right.satisfiedObligationIds) &&
    (!compareDeferrals ||
      same(left.deferredObligationIds, right.deferredObligationIds))
  );
}

function currentStep(
  source: CorpStrategySources,
  h: TurnPlanningHeadCandidate,
) {
  const { input } = source;
  const binding = h.currentBinding;
  const a = currentLegalActionsById(input).get(binding.actionId);
  if (
    !a ||
    h.side !== "corp" ||
    binding.stateVersion !== input.playerView.stateVersion ||
    h.executableWitness.stateVersion !== binding.stateVersion ||
    h.executableWitness.invocationKey !== binding.invocationKey ||
    h.invocation.invocationKey !== binding.invocationKey ||
    !h.executableWitness.allRouteDefiningChoicesBound
  )
    throw Error("corp_strategy:stale_entry");
  return a;
}

function details(
  source: CorpStrategySources,
  h: TurnPlanningHeadCandidate,
  candidate: TurnRemainderSearchOffer["candidate"],
  order: CorpFundingOrder | undefined,
  independent: boolean,
) {
  const { domain: d, input } = source;
  const root = strategicRole(h.rootPlanModuleId);
  const key = h.rootPlanDedupeKey;
  const id = h.currentBinding.actionId;
  const score =
    root === "score"
      ? d.scoreProjects.find((p) => p.projectId === key)
      : undefined;
  const site =
    root === "remote"
      ? d.remoteProjects.find((p) => p.projectId === key)
      : undefined;
  const trap =
    root === "ambush" ? d.ambushes.find((p) => p.ambushId === key) : undefined;
  const campaign =
    root === "punish" || root === "execution"
      ? d.punishCampaigns.find((p) => p.campaignId === key)
      : undefined;
  const virusPressure = independent
    ? virusForAction(input, d.virusPressure, d.scoreProjects, id)
    : undefined;
  const virus =
    !independent && root === "purge"
      ? d.virusPressure.find((p) => p.pressureId === key && p.actionId === id)
      : undefined;
  const hand =
    root === "hand"
      ? d.handManagement.find((p) => p.handPlanId === key)
      : undefined;
  const economy =
    root === "economy"
      ? d.economyNeeds.find((p) => p.needId === key)
      : undefined;
  const defense = d.defenseNeeds.find((n) =>
    n.kind === "generic"
      ? order?.kind === "defense"
        ? n.defenseId === order.need
        : ((root === "defense" && !n.parentProjectId) ||
            (root === "remote" &&
              n.parentProjectId === key &&
              n.parentNeedId === h.executorParentNeedId)) &&
          n.actionIds?.includes(id) &&
          h.moduleId === "corp.defend_servers"
      : n.parentProjectId === key &&
        n.parentNeedId === h.executorParentNeedId &&
        n.actionId === id,
  );
  const projection =
    defense?.kind === "generic"
      ? defense.installRoute?.projection
      : defense?.kind === "score_protection_install"
        ? defense.projection
        : undefined;
  const assessment = defense
    ? projection?.after
    : score?.protectionNeed?.agendaInstallProtection?.assessment;
  const known =
    assessment?.knowledge === "known" && !assessment.rezSearchIncomplete
      ? assessment
      : null;
  const target =
    score?.serverId ?? site?.serverId ?? trap?.serverId ?? defense?.serverId;
  const deadline =
    score?.fundingMilestone?.deadline ??
    (order?.kind === "score" ? order.deadline : null);
  // Phase and guarantee describe the campaign even without an execution
  // quote. Only the exact command may contribute a provider's route facts.
  const provider = h.moduleId === "corp.execute_punish_sequence";
  const execution =
    campaign && provider
      ? punishExecutionForAction(campaign, id, input.playerView.stateVersion)
      : undefined;
  const punish = execution ?? campaign;
  const punishment = independent
    ? punishForAction(
        input,
        id,
        punish ??
          d.punishCampaigns.find(
            (p) =>
              p.developmentDrawNeed?.actionId === id ||
              p.routeContract?.fundingActionIds.includes(id) ||
              p.actionIds?.includes(id),
          ),
        candidate,
      )
    : undefined;
  const route = provider ? execution?.routeContract : campaign?.routeContract;
  const freeExecution =
    !!execution &&
    route?.horizon === "execute" &&
    route.executionNeedId === h.executorParentNeedId &&
    h.executorParentPlanInstanceId === h.rootPlanInstanceId &&
    !execution.visibleTerminalProjection;
  const timing = score && readScoreInstallTiming(input, score);
  const direct =
    !!timing && timing.install === id && h.moduleId === "corp.score_agenda";
  const protectedEntry =
    defense?.kind === "score_protection_install" &&
    projection?.funded &&
    projection.preservesReserves &&
    projection.effect === "satisfied" &&
    known?.fundedProtection &&
    known.protection.protectsScore &&
    known.protection.runnerAccessSuccessProbability.numerator === 0;
  // Only an exact, matched installation earns a projection beyond this click.
  // Staging, payment and draw must wait for another actual observation.
  const response =
    score && (direct || protectedEntry)
      ? readCorpProtectionHorizon(input, score, !direct)
      : null;
  return {
    target,
    // Preserve the beneficiary across support steps. Kept outside the
    // evaluator DTO and outside serialized action bindings.
    remoteSlots: site
      ? site.cadence.maximumActions - site.cadence.actionsUsed
      : undefined,
    recipient: score?.agendaInstanceId
      ? {
          agenda: score.agendaInstanceId,
          site: score.serverId,
          ...(score.routeAssessment === "corp_contested_install_trial"
            ? { contested: true as const }
            : {}),
          ...(score.routeAssessment === "corp_contested_advance_trial"
            ? { advanceTrial: true as const }
            : {}),
          ...(score.installDevelopment
            ? { development: score.installDevelopment }
            : {}),
        }
      : undefined,
    facts: {
      score: score
        ? {
            phase: score.phase,
            ...(independent ? { objective: scoreObjective(score) } : {}),
            points: score.agendaPoints,
            closeout: score.sameTurnCloseout,
            advances: score.conversion?.remainingAdvancementClicks ?? null,
            credits: score.conversion?.remainingScoreCredits ?? null,
            timing: timing?.timing ?? null,
            response,
            direct,
            afterDefense:
              protectedEntry && projection
                ? {
                    clicks: projection.clicksAfterDefense,
                    credits: projection.creditsAfterDefense,
                  }
                : null,
            deadline,
            pressure: score.deadlinePressure ?? null,
            runnerMatchPoint: score.conversion?.runnerStealIsMatchpoint ?? null,
            fundingGap:
              score.fundingMilestone?.remainingGap ?? score.fundingGap ?? null,
          }
        : null,
      remote: site
        ? {
            phase: site.phase,
            available: site.cadence.open,
            recoveryTurns: site.targetRecoveryTurns,
            need: site.need?.minimum ?? null,
          }
        : null,
      defense: defense
        ? {
            phase: defense.phase,
            kind: defense.kind,
            ...(defense.kind === "generic" && defense.centralPair
              ? {
                  centralPair: {
                    reserved: defense.centralPair.credits,
                    target: defense.centralPair.target,
                    gap: defense.centralPair.gap,
                  },
                }
              : {}),
            pressure:
              defense.kind === "generic"
                ? (defense.centralPressure ?? null)
                : null,
          }
        : null,
      protection: known
        ? {
            funded: known.fundedProtection,
            protectsScore: known.protection.protectsScore,
            rez: known.totalSelectedRezCost,
            requiredCredits: known.totalScoreReserveCredits,
            requiredClicks: known.hardClickReserve,
            access: known.protection.runnerAccessSuccessProbability,
          }
        : null,
      economy: economy?.kind ?? null,
      ...(economy?.kind === "develop_campaign"
        ? {
            campaign: {
              cadence: economy.cadence.kind,
              horizonTurns: economy.payback.horizonTurns,
              projectedNetCredits: economy.payback.projectedNetCredits,
              setupCost: economy.payback.setupCreditCost,
              ...(economy.comparisonInstall
                ? {
                    comparisonInstall: {
                      installCredits: economy.comparisonInstall.installCredits,
                      futureRezCredits:
                        economy.comparisonInstall.futureRezCredits,
                      futureRezPriceStatus:
                        economy.comparisonInstall.futureRezPriceStatus,
                      income: economy.comparisonInstall.income,
                      funding: economy.comparisonInstall.funding,
                      ...(economy.comparisonInstall.campaign
                        ? { campaign: economy.comparisonInstall.campaign }
                        : {}),
                      ...(economy.comparisonInstall.investment
                        ? { investment: economy.comparisonInstall.investment }
                        : {}),
                      ...(economy.comparisonInstall.trashEffort
                        ? { trashEffort: economy.comparisonInstall.trashEffort }
                        : {}),
                      ...(economy.comparisonInstall
                        .conditionalMaximumCredits !== undefined
                        ? {
                            conditionalMaximumCredits:
                              economy.comparisonInstall
                                .conditionalMaximumCredits,
                          }
                        : {}),
                    },
                  }
                : {}),
              ...(economy.deferredInvestment
                ? { deferredInvestment: economy.deferredInvestment }
                : {}),
              ...(economy.investmentAllocation
                ? {
                    investmentAllocation: {
                      divertedCredits:
                        economy.investmentAllocation.divertedCredits,
                      hostedCredits: economy.investmentAllocation.hostedCredits,
                      payoutPerTurn: economy.investmentAllocation.payoutPerTurn,
                      storedBefore: economy.investmentAllocation.storedBefore,
                      requiredPayoutTurns:
                        economy.investmentAllocation.requiredPayoutTurns,
                      incrementalConditionalCredits:
                        economy.investmentAllocation
                          .incrementalConditionalCredits,
                    },
                  }
                : {}),
              ...(economy.deferredStart
                ? { deferredStart: economy.deferredStart }
                : {}),
            },
          }
        : {}),
      ...(economy?.kind === "develop_campaign" && economy.liquidation
        ? { liquidation: economy.liquidation }
        : {}),
      funding: order
        ? {
            kind: order.kind,
            gain: order.gain,
            balance: order.balance,
            target: "target" in order ? order.target : null,
            remaining: "remaining" in order ? order.remaining : null,
          }
        : null,
      hand: hand
        ? {
            phase: hand.phase,
            ...(hand.phase === "search_agenda" && { search: hand.searchDraw }),
            ...(hand.phase === "independent_draw"
              ? {
                  drawOpportunity: {
                    stockKnown: hand.independentDraw.stockKnown,
                    remaining: hand.independentDraw.remaining,
                    extraDiscards: hand.independentDraw.extraDiscards,
                    remainingClicksAfter:
                      hand.independentDraw.remainingClicksAfter,
                    incomeCopies: hand.independentDraw.incomeCopies,
                    agendaCopies: hand.independentDraw.agendaCopies,
                    minimumPrintedNet: hand.independentDraw.minimumPrintedNet,
                    maximumPrintedCost: hand.independentDraw.maximumPrintedCost,
                    requiredLiquidReserve:
                      hand.independentDraw.requiredLiquidReserve,
                    mixedEstimate: hand.independentDraw.mixedEstimate,
                  },
                }
              : {}),
            size: hand.handSize,
            agendas: hand.agendaCount,
            limit: hand.maximumHandSize,
          }
        : null,
      ambush: trap
        ? {
            phase: trap.phase,
            plannedAdvances: trap.plannedAdvancementTarget,
            known: trap.runnerKnowledgeState ?? null,
            compromised: trap.bluffCompromised ?? null,
            ...(trap.patternKind ? { purpose: trap.patternKind } : {}),
            ...(trap.installRoute
              ? {
                  preparation: {
                    install: trap.installRoute.creditCost,
                    gap: trap.installRoute.fundingGap,
                    reservedForScore:
                      trap.installRoute.accessPreparation?.reservedScoreCredits ?? 0,
                    ...(trap.installRoute.centralReserve !== undefined
                      ? { reservedForCentrals: trap.installRoute.centralReserve }
                      : {}),
                  },
                }
              : {}),
            ...(trap.installExposure && {
              access: offeredAccess(trap.installExposure),
            }),
          }
        : null,
      virus: virus
        ? {
            counters: virus.virusCounters,
            critical: virus.critical,
            drawRescue: !!(virus.removesMandatoryDrawShortfall || virus.drawRoute),
          }
        : null,
      ...(virusPressure ? { virusPressure } : {}),
      ...(punishment ? { punishment } : {}),
      punish: punish
        ? {
            phase: punish.phase,
            guarantee: punish.guarantee,
            terminal: punish.visibleTerminalProjection,
            route:
              route?.quoteStatus === "complete" &&
              route.quoteStateVersion === input.playerView.stateVersion
                ? {
                    clicks: route.totalClicks,
                    credits: route.totalActionCredits,
                    response: route.corpResponseCredits,
                    ...(freeExecution && { outcome: route.outcome }),
                  }
                : null,
          }
        : null,
    },
  };
}

// A defensive placement or an overflow disposal can install the same
// root card. Only the exact native projection can tell us whether this
// installation already activated it. A future rez quote is not activation.
function rootActivation(
  input: AiDecisionInput,
  action: ReturnType<typeof currentStep>,
): "included" | "unpriced" | undefined {
  if (
    action.type !== "install_card" ||
    action.payload?.placement !== "root" ||
    !input.playerView.own.gripOrHq.some(
      (c) =>
        c.instanceId === action.source &&
        c.known &&
        (c.type === "asset" || c.type === "upgrade"),
    )
  )
    return;
  // Risk quotes are optional outside agenda windows. Missing evidence
  // leaves the slot explicitly unpriced. A supplied quote must validate.
  if (!hasCorpActionRiskProjection(input, action))
    return "unpriced";
  const target = action.payload.serverId;
  const projection = readCorpActionRiskProjection(input, action);
  const active =
    projection.complete &&
    projection.projectedView.servers.some(
      (site) =>
        (target === "new_remote"
          ? isRemoteServerId(site.id) &&
            !input.playerView.servers.some((s) => s.id === site.id)
          : site.id === target) &&
        site.root.some(
          (card) => card.instanceId === action.source && card.known && card.rezzed,
        ),
    );
  return active ? "included" : "unpriced";
}

import { exposedAgendaInstall } from "../corp/score/score-install-at-risk";

export function describeStrategyLine(
  s: CorpStrategySources,
  line: TurnRemainderSearchLine,
  independent = false,
) {
  const steps = line.steps.map((step) => {
    const o = s.offers.find((x) => x.head.candidateId === step.candidateId);
    if (
      !o ||
      o.head.rootPlanInstanceId !== step.rootPlanInstanceId ||
      o.head.invocation.invocationKey !== step.invocation.invocationKey
    )
      throw Error("corp_strategy:line_binding");
    return o;
  });
  const entry = steps[0];
  if (!entry || entry.head.rootPlanInstanceId !== line.rootPlanInstanceId)
    throw Error("corp_strategy:empty_line");
  const h = entry.head;
  const a = currentStep(s, h);
  const iceSale = currentIceSaleConsequences(s.input, a);
  const order = s.funding.get(h.candidateId);
  const { target, facts, recipient, remoteSlots } = details(
    s,
    h,
    entry.candidate,
    order,
    independent,
  );
  const server =
    target ??
    (typeof a.payload?.serverId === "string" ? a.payload.serverId : null);
  const kind =
    server === null
      ? null
      : server === "new_remote"
        ? "new"
        : server === "hq" || server === "rd" || server === "archives"
          ? server
          : "remote";
  const service =
    independent && h.moduleId === "corp.economy" && h.executorParentNeedId
      ? s.domain.economyNeeds.find(
          (n) =>
            n.kind === "parent_funding" &&
            n.parentPlanInstanceId === h.executorParentPlanInstanceId &&
            n.parentNeedId === h.executorParentNeedId &&
            n.actionIds.includes(a.actionId),
        )
      : undefined;
  const frame = line.projectedFrame;
  const placementAccess =
    independent && !facts.ambush
      ? directPlacementAccess(s.input, a)
      : undefined;
  const quote = a.payload?.postInstallRezQuoteFinalCredits;
  const installation =
    a.type === "install_card" &&
    a.payload?.placement === "ice" &&
    typeof quote === "number" &&
    Number.isSafeInteger(quote) &&
    quote >= 0
      ? {
          rez: quote,
          ...(typeof a.payload?.postInstallRezQuoteMandatoryAgendaPointCost ===
            "number" &&
          a.payload.postInstallRezQuoteMandatoryAgendaPointCost > 0
            ? {
                rezPoints:
                  a.payload.postInstallRezQuoteMandatoryAgendaPointCost,
                pointShortfall: Math.max(
                  0,
                  a.payload.postInstallRezQuoteMandatoryAgendaPointCost -
                    s.input.playerView.own.agendaPoints,
                ),
              }
            : {}),
          shortfall: Math.max(
            0,
            quote + actionCreditCost(a) - s.input.playerView.own.credits,
          ),
        }
      : null;
  const role = strategicRole(h.rootPlanModuleId),
    provider = strategicRole(h.moduleId);
  const exposure =
    independent && provider === "action"
      ? exposedAgendaInstall(s.input, s.domain.scoreProjects, a)
      : undefined;
  const activation =
    (provider === "defense" &&
      facts.defense?.kind === "generic" &&
      facts.defense.phase === "install_defense_support") ||
    (provider === "hand" && facts.hand?.phase === "resolve_hq_overflow")
      ? rootActivation(s.input, a)
      : undefined;
  return {
    recipient,
    operation:
      order?.kind === "prepare_operation" ? order.operation : undefined,
    remoteSlots,
    binding: {
      candidate: h.candidateId,
      line: line.lineId,
      root: h.rootPlanInstanceId,
      plan: h.executorPlanInstanceId,
      action: a.actionId,
      need: h.executorParentNeedId ?? null,
      site: server,
      step: h.stepFingerprint,
      invocation: h.invocation.invocationKey,
      projected: steps.map((o) => o.head.candidateId),
    },
    option: {
      role,
      provider,
      site: kind,
      investment: order?.kind ?? a.type,
      ...(placementAccess ? { placementAccess } : {}),
      ...(independent
        ? {
            economyEffect: economyAlternative(
              s.input.playerView,
              entry.candidate,
              a,
              s.domain.economyNeeds,
              facts.campaign?.investmentAllocation,
            ),
          }
        : {}),
      ...(service?.kind === "parent_funding"
        ? {
            fundingService: {
              beneficiary: role,
              gap: service.gap,
              deadline: service.scoreFundingMilestone?.deadline ?? null,
              restricted: !!service.restrictedCreditFunding,
            },
          }
        : {}),
      // The board model does not value losing a previously installed asset.
      // Keep that loss explicit rather than rewarding a free overwrite.
      ...(a.payload?.rootReplacement === "asset_to_asset" ||
      (exposure && a.payload?.rootReplacement === "asset_to_agenda")
        ? { replacesAsset: true as const }
        : {}),
      ...(exposure ? { exposedInstall: exposure } : {}),
      ...(provider === "action" &&
      !exposure &&
      (a.type === "advance_card" ||
        (a.type === "install_card" &&
          s.input.playerView.own.gripOrHq.some(
            (c) => c.instanceId === a.source && c.type === "agenda",
          )))
        ? { requiresProjectQuote: true as const }
        : {}),
      installation,
      ...(activation ? { rootActivation: activation } : {}),
      immediate: {
        clicks: actionClickCost(a),
        credits: actionCreditCost(a),
        agendaPoints: entry.candidate.costProfile.agendaPointCost ?? 0,
      },
      ...facts,
      ...(iceSale && { iceSale }),
      horizon: h.instanceHorizon,
      forecast: {
        steps: steps.map((o) => ({
          role: strategicRole(o.head.rootPlanModuleId),
          provider: strategicRole(o.head.moduleId),
          use: o.candidate.actionType,
          clicks: actionClickCost(currentStep(s, o.head)),
          credits: actionCreditCost(currentStep(s, o.head)),
        })),
        remainingCredits: { ...frame.ownCredits },
        remainingClicks: { ...frame.actionCapacityLedger.unrestricted },
        reserve: entry.reserveAfterAction
          ? {
              requiredClicks: entry.reserveAfterAction.requiredClicks,
              requiredCredits: entry.reserveAfterAction.requiredCredits,
            }
          : null,
        boundary: line.stopReason,
        benefits: line.valueClaims.map((c) => ({
          kind: c.contributionKind,
          amount: c.amount,
          dimension: c.evaluationDimensionId,
        })),
        values: { ...line.evaluationValues },
      },
    },
  };
}
export type CorpStrategicOffer = ReturnType<
  typeof describeStrategyLine
>["option"];

// A recipient does not make an immediate, independently measured
// receipt conditional. Recheck the whole path, including later moves.
export function ambushPriceBoundary(
  offer: Pick<
    Frozen<CorpStrategicOffer>,
    "role" | "provider" | "economyEffect"
  > & {
    outlook?: {
      after: Parameters<typeof preparesAmbush>[0];
      steps?: readonly { ambushSetup?: true }[];
      stop: string;
    };
  },
  independent: boolean,
) {
  if (independent && offer.outlook?.steps?.some((step) => step.ambushSetup))
    return preparesAmbush(offer.outlook.after)
      ? "conditional_access"
      : "unpriced_asset_loss";
  if (offer.provider === "ambush") return "conditional_access";
  if (offer.role !== "ambush") return;
  if (
    independent &&
    offer.provider === "economy" &&
    offer.economyEffect?.kind === "receipt" &&
    offer.economyEffect.timing === "immediate" &&
    offer.outlook?.steps?.length &&
    offer.outlook.stop === "turn_complete"
  )
    return;
  return "conditional_access";
}

export function isMaterialCentralInstall(
  o: Pick<
    CorpStrategicOffer,
    "role" | "provider" | "site" | "investment" | "defense" | "protection"
  >,
) {
  return (
    o.role === "defense" &&
    o.provider === "defense" &&
    (o.site === "hq" || o.site === "rd") &&
    o.investment === "install_card" &&
    o.defense?.kind === "generic" &&
    o.defense.phase === "install_ice" &&
    o.defense.pressure === "material" &&
    o.protection?.funded &&
    o.protection.access.numerator === 0
  );
}

export function singleAgendaOpening(input: AiDecisionInput) {
  const view = input.playerView;
  return (
    isCorpOpeningTurnSerial(view.turnSerial) &&
    view.own.clicks >= 2 &&
    view.own.gripOrHq.filter((c) => c.known && c.type === "agenda").length === 1
  );
}

function vacantFort(
  input: AiDecisionInput,
  site: AiDecisionInput["playerView"]["servers"][number],
) {
  return (
    isRemoteServerId(site.id) &&
    site.ice.length > 0 &&
    remoteCapacity(input.playerView, site) === "vacant"
  );
}

export function reusableAgendaSite(input: AiDecisionInput, server: string) {
  return input.playerView.servers.some(
    (site) => site.id === server && vacantFort(input, site),
  );
}

export function canTransferAgenda(input: AiDecisionInput) {
  const view = input.playerView;
  return (
    singleAgendaOpening(input) ||
    (view.servers.some((site) => vacantFort(input, site)) &&
      view.own.gripOrHq.filter((c) => c.known && c.type === "agenda").length ===
        1)
  );
}

export function isFortReuse(
  o: Pick<
    CorpStrategicOffer,
    "role" | "provider" | "investment" | "score" | "site" | "protection"
  >,
) {
  return (
    o.role === "score" &&
    o.provider === "score" &&
    o.site === "remote" &&
    o.investment === "install_card" &&
    o.score?.phase === "install_agenda" &&
    o.score.direct &&
    o.protection?.funded === true &&
    o.protection.protectsScore &&
    o.protection.access.numerator === 0
  );
}

export function isScoreFortLayer(
  o: Pick<
    CorpStrategicOffer,
    "role" | "provider" | "site" | "investment" | "defense" | "protection"
  >,
) {
  return (
    o.role === "score" &&
    o.provider === "defense" &&
    (o.site === "new" || o.site === "remote") &&
    o.investment === "install_card" &&
    o.defense?.kind === "score_protection_install" &&
    o.defense.phase === "install_ice" &&
    o.protection?.funded === true &&
    o.protection.protectsScore &&
    o.protection.access.numerator === 0
  );
}

// An executable independent prebuild remains a Defense/Remote proposal;
// the comparison may discharge HQ only with an actual agenda transfer.
export function isOpeningAgendaFort(
  o: Pick<
    CorpStrategicOffer,
    | "role"
    | "provider"
    | "site"
    | "investment"
    | "defense"
    | "remote"
    | "installation"
  >,
) {
  return (
    o.provider === "defense" &&
    o.site === "new" &&
    o.investment === "install_card" &&
    o.defense?.kind === "generic" &&
    o.installation !== null &&
    ((o.role === "remote" &&
      o.defense.phase === "install_ice" &&
      o.remote?.available === true) ||
      (o.role === "defense" && o.defense.phase === "install_defense_support"))
  );
}

export function isAgendaTransferLayer(
  o: Pick<
    CorpStrategicOffer,
    | "role"
    | "provider"
    | "site"
    | "investment"
    | "defense"
    | "remote"
    | "installation"
    | "protection"
  >,
) {
  return isScoreFortLayer(o) || isOpeningAgendaFort(o);
}

// Funding a named HQ defense service is still ordinary HQ protection,
// provided its binding and the sole generic obligation are checked by caller.
export function isMaterialHqFunding(
  o: Pick<
    CorpStrategicOffer,
    "role" | "provider" | "site" | "defense" | "funding"
  >,
) {
  return (
    o.role === "defense" &&
    o.provider === "economy" &&
    o.site === "hq" &&
    o.defense?.kind === "generic" &&
    o.defense.phase === "install_ice" &&
    o.defense.pressure === "material" &&
    o.funding?.kind === "defense"
  );
}
