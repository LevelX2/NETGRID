import type {
  AiDecisionInput,
  CorpPunishRouteQuote,
  PlayerView,
} from "@netgrid/shared";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { candidateTargetIds } from "../../actions/action-candidate-facts";
import { currentLegalActionsById } from "../../actions/current-legal-action";
import { currentCorpSourceResourceTrash } from "../../actions/corp-source-resource-trash-facts";
import {
  corpInstalledPunishPreparationEffects,
  corpTraceSupportTargetHasVisibleTraceSource,
} from "./punish-preparation";
import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import { punishRouteProjection } from "./punish-route-facts";
import { structuredPunishComponentAdapter } from "./punish-capability-adapters";
import type { CorpPunishCampaignSignal } from "./punish-types";

type Board = Omit<PlayerView, "legalActions" | "publicEvents">;

// Keep the order and the physical sources with the private parent and child.
// A projected step can never authorize a future action or target choice.
export function punishOrder(
  route: CorpPunishRouteQuote,
  headTargets: string[] | undefined,
) {
  return route.steps.map(
    ({ currentLegalAction: _head, hardwareTrashProjection, ...step }) => ({
      ...step,
      ...(hardwareTrashProjection
        ? {
            hardware: {
              count: hardwareTrashProjection.selectedX,
              eligible: [...hardwareTrashProjection.eligibleTargetInstanceIds],
              ...(headTargets && step.stepId === route.steps[0]!.stepId
                ? { selected: headTargets }
                : {}),
            },
          }
        : {}),
    }),
  );
}

export function requiredPunishCredits(route: CorpPunishRouteQuote) {
  return (
    route.creditFlow?.requiredStartingCredits ??
    route.responsePaymentEnvelope.totalCorpCredits.maximum
  );
}

// One record per Engine quote, including alternatives sharing their first
// command. No action, card, route identifiers or scheduler values enter H.
function terms(input: AiDecisionInput, route: CorpPunishRouteQuote) {
  const {
    tagTrigger: trigger,
    tagOutcomeEnvelope: tags,
    damageEnvelope: damage,
    responsePaymentEnvelope: payment,
  } = route;
  const outcome = punishRouteProjection(input, route)?.outcome;
  const clicks = input.playerView.own.clicks;
  const required = requiredPunishCredits(route);
  const shortfall = Math.max(0, required - payment.corpCreditsAvailable);
  const missingClicks = Math.max(0, route.totalClicks - clicks);
  const head = !!route.steps[0]!.currentLegalAction;
  const possible = damage.effectiveDamage.maximum > damage.runnerHandCount;
  const exceedsGrip = damage.effectiveDamage.minimum > damage.runnerHandCount;
  const uncertain =
    route.guarantee === "unknown" || route.guarantee === "not_guaranteed";
  return {
    steps: route.steps.map((s) => ({
      kind: s.kind,
      clicks: s.clicks,
      credits: s.credits,
      ...(s.operationSurcharge !== undefined
        ? { surcharge: s.operationSurcharge }
        : {}),
      ...(s.agendaPointCost !== undefined
        ? { agendaPoints: s.agendaPointCost }
        : {}),
      ...(s.hardwareTrashProjection
        ? {
            targets: s.hardwareTrashProjection.selectedX,
            eligible: s.hardwareTrashProjection.eligibleTargetCount,
          }
        : {}),
      ...(route.creditFlow?.sourceStepId === s.stepId
        ? { gainBeforeBid: route.creditFlow.creditGain }
        : {}),
      ...(route.traceBid?.sourceStepId === s.stepId
        ? { bid: route.traceBid.amount }
        : {}),
    })),
    trigger: {
      kind: trigger.kind,
      status: trigger.status,
      current: trigger.currentRunnerTags,
      required: trigger.requiredRunnerTags,
      ...(trigger.kind === "trace_tag_step"
        ? { limit: trigger.traceLimit }
        : {}),
    },
    tags: tags?.projectedRunnerTags ?? null,
    deadline: "current_turn" as const,
    clicks: route.totalClicks,
    missingClicks,
    general: payment.corpCreditsAvailable,
    required,
    shortfall,
    cost: payment.totalCorpCredits,
    response: {
      kind: payment.responseKind,
      knowledge: payment.paymentKnowledge,
      corp: payment.corpResponseCredits,
      runner: payment.runnerResponseCredits,
    },
    damage,
    outcome: outcome ?? null,
    guarantee: route.guarantee,
    knowledge: route.responseKnowledge,
    // These are public damage bounds, not a prediction of a private answer.
    damageAgainstGrip: !possible
      ? ("survives" as const)
      : uncertain
        ? ("unknown" as const)
        : exceedsGrip
          ? ("exceeds" as const)
          : ("response" as const),
    status: missingClicks
      ? ("late" as const)
      : shortfall
        ? ("short" as const)
        : !head
          ? ("no_head" as const)
          : ("present" as const),
  };
}

function quotes(input: AiDecisionInput) {
  const set = input.playerView.corpPunishRouteQuoteSet;
  return set?.side === "corp" &&
    set.stateVersion === input.playerView.stateVersion &&
    set.timingPoint === input.playerView.timingPoint
    ? set
    : undefined;
}

// Installation, activated pressure and payments on a Runner resource can
// also enter through a different owner. Use the actual candidate and target.
function directFacts(
  input: AiDecisionInput,
  candidate: ActionSemanticCandidate,
  campaign?: CorpPunishCampaignSignal,
) {
  const action = currentLegalActionsById(input).get(candidate.actionId)!;
  const { opponent, servers } = input.playerView;
  const p = action.payload;
  if (p?.randomTagThresholdDamage === true) {
    return {
      kind: "roll" as const,
      tags: opponent.tags,
      hits: p.tagDamageHitFaces,
      faces: p.tagDamageDieFaces,
      possible: p.potentialDamageAmount,
      grip: opponent.handCount,
    };
  }
  if (
    candidate.semanticActionType === "tag.trash_runner_resource" ||
    candidate.semanticActionType === "tag.return_runner_resource"
  ) {
    const source = currentCorpSourceResourceTrash(input, action);
    const id =
      source?.target.instanceId ??
      candidateTargetIds(candidate)[0] ??
      p?.cardId;
    const target = opponent.rig?.find((c) => c.instanceId === id);
    return {
      kind: "resource" as const,
      effect:
        candidate.semanticActionType === "tag.return_runner_resource"
          ? ("return" as const)
          : ("trash" as const),
      requiresTag: !source,
      tags: opponent.tags,
      cannotPrevent: source?.rule.trashCannotBePrevented ?? false,
      counters: target?.known
        ? Object.values(target.counters ?? {}).reduce((a, b) => a + b, 0)
        : null,
    };
  }
  if (campaign?.resourceTrashChoiceBinding?.sourceActionId === action.actionId)
    return {
      kind: "resource_choice" as const,
      targets: campaign.resourceTrashChoiceBinding.targetSlotIds.length,
      tags: opponent.tags,
    };
  if (
    candidate.semanticActionType !== "install.card" &&
    candidate.semanticActionType !== "corp_window.rez"
  )
    return;
  const setup = corpInstalledPunishPreparationEffects(
    candidate.sourceDefinitionId,
  );
  if (!setup || !(setup.tagSource || setup.taggedPayoff || setup.traceSupport))
    return;
  const same =
    p?.rootReplacement === "asset_to_asset" &&
    servers
      .find((s) => s.id === p.serverId)
      ?.root.some(
        (c) =>
          c.known &&
          c.type === "asset" &&
          c.definitionId === candidate.sourceDefinitionId,
      ) === true;
  return {
    kind: "prepare" as const,
    ...setup,
    tags: opponent.tags,
    replacesSame: same,
    ...(setup.traceSupport
      ? {
          traceAtTarget: corpTraceSupportTargetHasVisibleTraceSource(
            input,
            candidate,
          ),
        }
      : {}),
    ...(action.type === "install_card"
      ? {
          rez:
            typeof p?.postInstallRezQuoteFinalCredits === "number"
              ? p.postInstallRezQuoteFinalCredits
              : null,
        }
      : {}),
  };
}

export function punishForAction(
  input: AiDecisionInput,
  actionId: string,
  campaign?: CorpPunishCampaignSignal,
  candidate?: ActionSemanticCandidate,
) {
  const route = campaign?.routeContract;
  const orders = quotes(input)?.routes.flatMap((q) => {
    if (!q.complete) return [];
    const own = q.steps[0]?.currentLegalAction?.actionId === actionId;
    const funding =
      route?.horizon === "fund" &&
      route.routeId === q.routeId &&
      route.fundingActionIds.includes(actionId);
    return own || funding
      ? [
          {
            use: own ? ("command" as const) : ("funding" as const),
            ...terms(input, q),
          },
        ]
      : [];
  });
  const draw = campaign?.developmentDrawNeed;
  const sample =
    draw?.actionId === actionId &&
    draw.stateVersion === input.playerView.stateVersion
      ? {
          hits: draw.hits,
          population: draw.population,
          attempts: draw.remainingAttempts,
          missing: draw.missingRoles,
          costs: draw.lineCosts.map(({ clicks, credits }) => ({
            clicks,
            credits,
          })),
          nextMandatory: draw.nextMandatoryDrawCount,
        }
      : undefined;
  const direct = candidate && directFacts(input, candidate, campaign);
  if (!orders?.length && !direct && !sample) return;
  return {
    orders: orders ?? [],
    ...(direct ? { direct } : {}),
    ...(sample ? { draw: sample } : {}),
    affectsRunner:
      !!orders?.some((o) => o.use === "command") ||
      (!!direct && direct.kind !== "prepare"),
  };
}

// Avoid a native position read for boards which cannot produce a route.
// A newly scored agenda or newly activated asset can open a fresh window.
export function hasPunishSource(view: Board) {
  const supports = (card: Board["own"]["gripOrHq"][number]) => {
    if (
      !card.known ||
      card.definitionId === undefined ||
      card.controller !== "corp"
    )
      return false;
    const component = structuredPunishComponentAdapter(card.definitionId);
    return (
      !!component &&
      (view.opponent.tags > 0 ||
        component.kind === "tag" ||
        component.kind === "trace_tag")
    );
  };
  return (
    view.own.gripOrHq.some((c) => c.type === "operation" && supports(c)) ||
    view.own.scoreArea.some(supports) ||
    view.servers.some(
      (s) => s.id !== "archives" && s.root.some((c) => c.rezzed && supports(c)),
    )
  );
}

export function punishWindow(input: AiDecisionInput) {
  const set = quotes(input);
  return {
    general: corpGeneralCredits(input.playerView.own),
    clicks: input.playerView.own.clicks,
    tags: input.playerView.opponent.tags,
    routes:
      set?.routes.flatMap((r) => (r.complete ? [terms(input, r)] : [])) ?? [],
    incomplete: set?.complete
      ? set.routes.flatMap((r) => r.incompleteReasons)
      : (set?.incompleteReasons ?? []),
  };
}
