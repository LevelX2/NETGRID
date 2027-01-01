import {
  type AiPlayerView,
  CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION,
  type AiDecisionInput,
  type CorpPunishRouteIncompleteReason,
  type CorpPunishRouteQuote,
  type CorpPunishRouteQuoteRequest,
  type CorpPunishRouteQuoteResult,
  type CorpPunishRouteQuoteSet,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { visibleCorpOperationSurcharge } from "@netgrid/engine";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { sanitizeCorpPunishRouteQuoteSet } from "../../input-dto";
import { corpGeneralCredits } from "../../plans/corp-credit-obligation";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";
import { corpPunishFixedCapabilityCost } from "../../runtime/corp-canonical-card-facts";
import { currentLegalActionResourceCost } from "../../runtime/visible-action-facts";
import {
  structuredPunishComponentAdapter,
  type PunishComponentAdapter,
} from "./punish-capability-adapters";
import { PUNISH_PAYOFF_CAMPAIGN_ID } from "./punish-types";

const MAX_PUNISH_ROUTES = 8;
const MAX_PUNISH_ROUTE_STEPS = 6;

/**
 * A semantic adapter only states which visible Engine capability may be
 * probed. Printed costs and damage guide the request shortlist. Only the
 * Engine quote can certify the route's actual costs and outcomes.
 */
type VisiblePunishComponent = {
  card: VisibleCard;
  adapter: PunishComponentAdapter;
  fixedCost?: { clicks: number; credits: number };
  headAction?: LegalAction;
  potentialTagReceiptDamage?: number;
};

export type QuoteCorpPunishRoute = (
  request: CorpPunishRouteQuoteRequest,
) => CorpPunishRouteQuoteResult;

export function withDecisionLocalCorpPunishRouteQuotes(
  input: AiDecisionInput,
  quoteCorpPunishRoute: QuoteCorpPunishRoute | undefined,
): AiDecisionInput {
  if (
    input.side !== "corp" ||
    input.playerView.side !== "corp" ||
    input.playerView.corpPunishRouteQuoteSet !== undefined ||
    !quoteCorpPunishRoute
  ) {
    return input;
  }
  const requests = buildBoundedCorpPunishRouteRequests(input);
  if (requests.length === 0) return input;

  const validQuotes: CorpPunishRouteQuote[] = [];
  for (const request of requests) {
    let result: CorpPunishRouteQuoteResult;
    try {
      result = quoteCorpPunishRoute(structuredClone(request));
    } catch {
      throw punishQuoteFailure(input, request, "provider_threw");
    }
    if (result?.ok !== true) {
      throw punishQuoteFailure(
        input,
        request,
        result?.ok === false ? "request_rejected" : "invalid_response_schema",
      );
    }
    if (!quoteMatchesRequest(result.quote, request)) {
      throw punishQuoteFailure(input, request, "response_binding_mismatch");
    }
    const sanitized = sanitizeSingleQuote(input.playerView, result.quote);
    if (!sanitized) {
      throw punishQuoteFailure(input, request, "invalid_response_schema");
    }
    validQuotes.push(sanitized);
  }
  const quoteSet = sanitizedDecisionQuoteSet(input.playerView, validQuotes);
  if (!quoteSet) {
    throw punishQuoteFailure(input, requests[0]!, "invalid_response_schema");
  }
  return {
    ...input,
    playerView: {
      ...input.playerView,
      corpPunishRouteQuoteSet: quoteSet,
    },
  };
}

export function buildBoundedCorpPunishRouteRequests(
  input: AiDecisionInput,
): CorpPunishRouteQuoteRequest[] {
  if (
    input.side !== "corp" ||
    input.playerView.side !== "corp" ||
    input.playerView.activeSide !== "corp" ||
    input.playerView.timingPoint !== "corp_action.main" ||
    (input.playerView.pendingChoice !== undefined &&
      input.legalActions.every((action) => action.type === "resolve_choice")) ||
    typeof input.matchId !== "string" ||
    input.matchId.trim().length === 0
  ) {
    return [];
  }
  const surcharge = visibleCorpOperationSurcharge(input.playerView);
  const components = [
    ...input.playerView.own.gripOrHq.map((card) =>
      visiblePunishComponent(input, card, "hq", surcharge),
    ),
    ...input.playerView.own.scoreArea.map((card) =>
      visiblePunishComponent(input, card, "scoreArea"),
    ),
    ...input.playerView.servers
      .filter((server) => server.id !== "archives")
      .flatMap((server) => server.root)
      .map((card) => visiblePunishComponent(input, card, "installed")),
  ]
    .filter(
      (component): component is VisiblePunishComponent =>
        component !== undefined,
    )
    .sort(
      (left, right) =>
        left.adapter.routeOrder - right.adapter.routeOrder ||
        left.card.instanceId.localeCompare(right.card.instanceId),
    );
  const tags = components.filter(
    (component) =>
      component.adapter.kind === "tag" ||
      component.adapter.kind === "trace_tag",
  );
  const damage = components.filter(
    (component) =>
      component.adapter.kind === "meat_damage" &&
      component.adapter.agendaPointCost === undefined,
  );
  const agendaFundedHeads = new Map<string, string>();
  const agendaFundedDamageRoutes = components.flatMap((component) => {
    const agendaPointCost = component.adapter.agendaPointCost;
    if (agendaPointCost === undefined) return [];
    const action = input.legalActions.find(
      (candidate) =>
        candidate.side === "corp" &&
        candidate.type === "gain_credit" &&
        candidate.source === component.card.instanceId &&
        candidate.payload?.cardId === component.card.instanceId &&
        candidate.payload?.v1920AssetAbility === "tagged_meat_damage" &&
        candidate.payload.agendaPointCost === agendaPointCost &&
        candidate.timingPoint === input.playerView.timingPoint &&
        candidate.expiresAtStateVersion === input.playerView.stateVersion,
    );
    if (!action) return [];
    agendaFundedHeads.set(component.card.instanceId, action.actionId);
    return [[{ ...component, headAction: action }]];
  });
  const otherPunish = components.filter(
    (component) =>
      component.adapter.kind === "other_punish" ||
      component.adapter.kind === "hardware_trash",
  );
  const standaloneTagRoutes = tags.map((component) => [component]);
  const tagHeads =
    input.playerView.opponent.tags > 0
      ? [undefined]
      : tags.length > 0
        ? tags
        : [];
  if (tagHeads.length === 0) return [];

  const damageRouteComponents = tagHeads.flatMap((tag) => {
    const maximumDamageSteps = MAX_PUNISH_ROUTE_STEPS - (tag ? 1 : 0);
    return boundedDamageCombinations(
      input.playerView,
      damage,
      maximumDamageSteps,
      tag,
    );
  });
  // A pre-existing tag satisfies the payoff condition; it says nothing about
  // a new receipt this turn. Printed reaction amounts only guide probes.
  const potentialTagReceiptDamage =
    input.playerView.opponent.tags > 0 && tags.length > 0 && damage.length > 0
      ? scoredTagReceiptDamage(input.playerView)
      : 0;
  const tagReceiptDamageRoutes =
    potentialTagReceiptDamage > 0
      ? tags.flatMap((tag) =>
          boundedDamageCombinations(
            input.playerView,
            damage,
            MAX_PUNISH_ROUTE_STEPS - 1,
            { ...tag, potentialTagReceiptDamage },
          ).filter(
            (route) =>
              printedRouteDamage(route) + potentialTagReceiptDamage >
              input.playerView.opponent.handCount,
          ),
        )
      : [];
  const otherPunishRouteComponents = tagHeads.flatMap((tag) =>
    otherPunish.flatMap((payoff) => {
      if (tag) return [[tag, payoff]];
      if (payoff.adapter.kind !== "hardware_trash") return [[payoff]];
      const variants = currentHardwareTrashActions(
        input,
        payoff.card.instanceId,
      );
      return variants.length > 0
        ? variants.map((headAction) => [{ ...payoff, headAction }])
        : [[payoff]];
    }),
  );
  const hardwareTrashRoutes = otherPunishRouteComponents.filter(
    (route) => route.at(-1)?.adapter.kind === "hardware_trash",
  );
  const largestHardwareTrashRoute = hardwareTrashRoutes.reduce<
    VisiblePunishComponent[] | undefined
  >(
    (best, route) =>
      offeredHardwareTrashCount(route[0]?.headAction) >
      offeredHardwareTrashCount(best?.[0]?.headAction)
        ? route
        : best,
    undefined,
  );
  const routeComponents = [
    ...agendaFundedDamageRoutes,
    ...standaloneTagRoutes,
    ...damageRouteComponents,
    ...tagReceiptDamageRoutes,
    ...otherPunishRouteComponents,
  ];
  const selectedRoutes = selectBoundedRoutes(
    input.playerView,
    routeComponents,
    [
      agendaFundedDamageRoutes,
      standaloneTagRoutes.filter(([tag]) => tag?.headAction !== undefined),
      tagReceiptDamageRoutes,
      otherPunishRouteComponents.filter(
        (route) => route.at(-1)?.adapter.kind === "other_punish",
      ),
      hardwareTrashRoutes,
      ...(largestHardwareTrashRoute ? [[largestHardwareTrashRoute]] : []),
    ],
  );
  return selectedRoutes.map((route, routeIndex) => {
    const routeId = `engine-certified-payoff:${routeIndex}:${route
      .map((component) => component.card.instanceId)
      .join("+")}`;
    return {
      schemaVersion: CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION,
      matchId: input.matchId!,
      side: "corp",
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      campaignId: PUNISH_PAYOFF_CAMPAIGN_ID,
      routeId,
      steps: route.map((component, order) => {
        const currentLegalActionId =
          order === 0 &&
          (component.adapter.kind === "hardware_trash" ||
            (component.adapter.kind === "trace_tag" &&
              component.headAction?.type === "activated_card_ability"))
            ? component.headAction?.actionId
            : order === 0 && component.adapter.kind === "tag"
              ? currentDirectTagActionId(input, component)
              : agendaFundedHeads.get(component.card.instanceId);
        return {
          stepId: `${routeId}:step:${order}`,
          order,
          kind: component.adapter.kind,
          sourceCardInstanceId: component.card.instanceId,
          sourceCapabilityBindingKind:
            component.adapter.sourceCapabilityBindingKind,
          sourceCapabilityId: component.adapter.sourceCapabilityId,
          ...(currentLegalActionId ? { currentLegalActionId } : {}),
        };
      }),
    };
  });
}

// Match a mode by the canonical binding carried by the AI input. An income
// action on the same physical card cannot make a damage step current.
function matchesPunishOperation(
  action: LegalAction,
  card: VisibleCard,
  adapter: PunishComponentAdapter,
) {
  if (
    action.abilityRef ||
    action.payload?.cardImplementationAbilityId !== undefined
  )
    return (
      action.abilityRef?.sourceAbilityId === adapter.sourceCapabilityId &&
      action.abilityRef.sourceCardInstanceId === card.instanceId &&
      action.payload?.cardImplementationAbilityId === adapter.sourceCapabilityId
    );
  // A fixed operation can have a single unqualified play offer.
  if (card.definitionId === undefined) return false;
  const source = planningCardByDefinitionId(card.definitionId);
  return (
    !!source &&
    !source.engine.abilities?.some(
      (ability) =>
        ability.kind === "on_play" && ability.playSelection === "choose_one",
    )
  );
}

function currentDirectTagActionId(
  input: AiDecisionInput,
  { card, adapter }: VisiblePunishComponent,
): string | undefined {
  const sourceCardInstanceId = card.instanceId;
  return input.legalActions
    .filter(
      (action) =>
        action.side === "corp" &&
        action.type === "play_operation" &&
        action.source === sourceCardInstanceId &&
        action.payload?.cardId === sourceCardInstanceId &&
        action.timingPoint === input.playerView.timingPoint &&
        action.expiresAtStateVersion === input.playerView.stateVersion &&
        action.targetRequirements.length === 0 &&
        (action.choiceRequirements?.length ?? 0) === 0 &&
        matchesPunishOperation(action, card, adapter),
    )
    .sort(
      (left, right) =>
        legalActionCreditCost(left) - legalActionCreditCost(right) ||
        left.actionId.localeCompare(right.actionId),
    )[0]?.actionId;
}

function currentHardwareTrashActions(
  input: AiDecisionInput,
  sourceCardInstanceId: string,
): LegalAction[] {
  return input.legalActions
    .filter((action) => {
      const trashCount = action.payload?.hardwareTrashByCounterTrashCount;
      return (
        action.side === "corp" &&
        action.type === "play_operation" &&
        action.source === sourceCardInstanceId &&
        action.payload?.cardId === sourceCardInstanceId &&
        action.timingPoint === input.playerView.timingPoint &&
        action.expiresAtStateVersion === input.playerView.stateVersion &&
        action.targetRequirements.length === 0 &&
        (action.choiceRequirements?.length ?? 0) === 0 &&
        typeof trashCount === "number" &&
        Number.isSafeInteger(trashCount) &&
        trashCount > 0
      );
    })
    .sort(
      (left, right) =>
        legalActionCreditCost(left) - legalActionCreditCost(right) ||
        left.actionId.localeCompare(right.actionId),
    );
}

function offeredHardwareTrashCount(action: LegalAction | undefined): number {
  return Number(action?.payload?.hardwareTrashByCounterTrashCount ?? 0);
}

function legalActionCreditCost(
  action: AiDecisionInput["legalActions"][number],
): number {
  return currentLegalActionResourceCost(action, "credits");
}

function visiblePunishComponent(
  input: AiDecisionInput,
  card: VisibleCard,
  sourceZone: "hq" | "scoreArea" | "installed",
  surcharge = 0,
): VisiblePunishComponent | undefined {
  if (
    card.known !== true ||
    card.owner !== "corp" ||
    card.controller !== "corp" ||
    (sourceZone === "installed"
      ? card.rezzed !== true ||
        (card.type !== "asset" && card.type !== "upgrade")
      : card.type !== (sourceZone === "scoreArea" ? "agenda" : "operation")) ||
    typeof card.definitionId !== "number"
  ) {
    return undefined;
  }
  const adapter = structuredPunishComponentAdapter(card.definitionId);
  if (!adapter) return undefined;
  const headAction = input.legalActions.find(
    (action) =>
      action.side === "corp" &&
      action.source === card.instanceId &&
      action.payload?.cardId === card.instanceId &&
      action.timingPoint === input.playerView.timingPoint &&
      action.expiresAtStateVersion === input.playerView.stateVersion &&
      action.targetRequirements.length === 0 &&
      (action.choiceRequirements?.length ?? 0) === 0 &&
      (sourceZone === "hq"
        ? action.type === "play_operation" &&
          matchesPunishOperation(action, card, adapter)
        : action.type === "activated_card_ability" &&
          action.payload.cardImplementationAbilityId ===
            adapter.sourceCapabilityId),
  );
  const fixedCost =
    adapter.agendaPointCost === undefined
      ? corpPunishFixedCapabilityCost(
          card.definitionId,
          adapter.sourceCapabilityId,
        )
      : undefined;
  return {
    card,
    adapter,
    ...(headAction && adapter.kind !== "hardware_trash" ? { headAction } : {}),
    ...(fixedCost
      ? { fixedCost: { ...fixedCost, credits: fixedCost.credits + surcharge } }
      : {}),
  };
}

function boundedDamageCombinations(
  view: AiPlayerView,
  damage: readonly VisiblePunishComponent[],
  maximumSteps: number,
  tag: VisiblePunishComponent | undefined,
): VisiblePunishComponent[][] {
  const prefix = tag ? [tag] : [];
  const byLength: VisiblePunishComponent[][][] = [[prefix]];
  const orderedDamage = damage
    .slice()
    .sort(
      (left, right) =>
        Number(right.headAction !== undefined) -
          Number(left.headAction !== undefined) ||
        (right.adapter.damageAmount ?? 0) - (left.adapter.damageAmount ?? 0) ||
        left.card.instanceId.localeCompare(right.card.instanceId),
    );
  // Retain a bounded shortlist at each length. Visiting each card once
  // preserves the number of available copies without enumerating permutations.
  for (const component of orderedDamage) {
    for (let length = maximumSteps; length > 0; length -= 1) {
      const shorter = byLength[length - 1];
      if (!shorter) continue;
      byLength[length] = bestRouteProbes(view, [
        ...(byLength[length] ?? []),
        ...shorter.map((route) => [...route, component]),
      ]).slice(0, MAX_PUNISH_ROUTES);
    }
  }
  return byLength.slice(1).flat();
}

function selectBoundedRoutes(
  view: AiPlayerView,
  routes: readonly VisiblePunishComponent[][],
  protectedGroups: readonly VisiblePunishComponent[][][],
): VisiblePunishComponent[][] {
  const unique = uniqueRouteProbes(routes);
  if (unique.length <= MAX_PUNISH_ROUTES) return unique;
  const protectedRoutes = protectedGroups.flatMap((group) =>
    bestRouteProbes(view, group).slice(0, 1),
  );
  return uniqueRouteProbes([
    ...protectedRoutes,
    ...bestRouteProbes(view, unique),
  ]).slice(0, MAX_PUNISH_ROUTES);
}

function bestRouteProbes(
  view: AiPlayerView,
  routes: readonly VisiblePunishComponent[][],
): VisiblePunishComponent[][] {
  return uniqueRouteProbes(routes)
    .map((route) => ({ route, ...routeProbeOrder(view, route) }))
    .sort(
      (left, right) =>
        left.horizon - right.horizon ||
        Number(right.lethal) - Number(left.lethal) ||
        (left.lethal && right.lethal
          ? left.clicks - right.clicks || left.credits - right.credits
          : right.damage - left.damage) ||
        left.clicks - right.clicks ||
        left.credits - right.credits ||
        routeComponentKey(left.route).localeCompare(
          routeComponentKey(right.route),
        ),
    )
    .map(({ route }) => route);
}

function scoredTagReceiptDamage(view: AiPlayerView): number {
  return view.own.scoreArea.reduce((sum, card) => {
    if (!card.known || card.definitionId === undefined) return sum;
    const hint = AI_HINTS_BY_CARD.get(card.definitionId);
    return (hint?.effects ?? []).reduce(
      (total, effect) =>
        effect.firstTagReceiptDamage ? total + (effect.amount ?? 0) : total,
      sum,
    );
  }, 0);
}

function printedRouteDamage(route: readonly VisiblePunishComponent[]): number {
  return route.reduce(
    (sum, component) => sum + (component.adapter.damageAmount ?? 0),
    0,
  );
}

function routeProbeOrder(view: AiPlayerView, route: VisiblePunishComponent[]) {
  const head = route[0]!;
  const damage =
    printedRouteDamage(route) + (head.potentialTagReceiptDamage ?? 0);
  let clicks = 0;
  let credits = 0;
  let costUnknown = false;
  for (const [index, component] of route.entries()) {
    const action = index === 0 ? component.headAction : undefined;
    if (action) {
      clicks += currentLegalActionResourceCost(action, "clicks");
      credits += currentLegalActionResourceCost(action, "credits");
    } else if (component.fixedCost) {
      clicks += component.fixedCost.clicks;
      credits += component.fixedCost.credits;
    } else {
      costUnknown = true;
    }
  }
  const current = head.headAction !== undefined;
  const spendable = corpGeneralCredits(view.own);
  const headNeedsFunding =
    head.fixedCost !== undefined && head.fixedCost.credits > spendable;
  let horizon = 3;
  if (
    clicks <= view.own.clicks &&
    (current || headNeedsFunding || !head.fixedCost)
  ) {
    horizon = costUnknown
      ? 2
      : current && credits <= spendable
        ? 0
        : clicks < view.own.clicks
          ? 1
          : 3;
  }
  return {
    horizon,
    lethal: damage > view.opponent.handCount,
    damage,
    clicks,
    credits,
  };
}

function uniqueRouteProbes(
  routes: readonly VisiblePunishComponent[][],
): VisiblePunishComponent[][] {
  const byKey = new Map<string, VisiblePunishComponent[]>();
  for (const route of routes) {
    const key = route
      .map((component, index) =>
        component.card.type === "operation" && component.fixedCost
          ? JSON.stringify([
              component.adapter.sourceCapabilityId,
              index === 0 && component.headAction
                ? component.headAction.costs
                : undefined,
            ])
          : component.adapter.kind === "hardware_trash" && component.headAction
            ? JSON.stringify([
                component.card.instanceId,
                component.headAction.actionId,
              ])
            : component.card.instanceId,
      )
      .join("\u0000");
    if (!byKey.has(key)) byKey.set(key, route);
  }
  return [...byKey.values()];
}

function routeComponentKey(route: readonly VisiblePunishComponent[]): string {
  return route.map((component) => component.card.instanceId).join("\u0000");
}

const PUNISH_QUOTE_FAILURE_REMEDIATIONS = {
  provider_threw:
    "Return a structured result for the bound Corp Punish Engine quote request.",
  request_rejected:
    "Bind the Corp Punish Engine quote request to the current match, state and action window.",
  response_binding_mismatch:
    "Echo the exact Corp Punish Engine quote request and step bindings.",
  invalid_response_schema:
    "Return a side-safe Corp Punish Engine quote conforming to the quote schema.",
} as const;

function punishQuoteFailure(
  input: AiDecisionInput,
  request: CorpPunishRouteQuoteRequest,
  reason: keyof typeof PUNISH_QUOTE_FAILURE_REMEDIATIONS,
): PlanResolutionFailure {
  const stepId = request.steps[0]?.stepId;
  return new PlanResolutionFailure("engine_quote_contract_failed", {
    side: input.side,
    stateVersion: request.stateVersion,
    timingPoint: request.timingPoint,
    legalActionTypes: input.legalActions.map((action) => action.type),
    unresolvedActionIds: request.steps.flatMap((step) =>
      step.currentLegalActionId ? [step.currentLegalActionId] : [],
    ),
    owner: "rules_contract",
    removalCondition: `corp_punish_quote:${reason}. ${PUNISH_QUOTE_FAILURE_REMEDIATIONS[reason]}`,
    ...(stepId ? { stepId } : {}),
  });
}

function quoteMatchesRequest(
  quote: CorpPunishRouteQuote,
  request: CorpPunishRouteQuoteRequest,
): boolean {
  return (
    quote != null &&
    quote.requestEcho != null &&
    Array.isArray(quote.requestEcho.steps) &&
    quote.matchId === request.matchId &&
    quote.side === request.side &&
    quote.stateVersion === request.stateVersion &&
    quote.timingPoint === request.timingPoint &&
    quote.campaignId === request.campaignId &&
    quote.routeId === request.routeId &&
    quote.requestEcho.matchId === request.matchId &&
    quote.requestEcho.side === request.side &&
    quote.requestEcho.stateVersion === request.stateVersion &&
    quote.requestEcho.timingPoint === request.timingPoint &&
    quote.requestEcho.campaignId === request.campaignId &&
    quote.requestEcho.routeId === request.routeId &&
    quote.requestEcho.steps.length === request.steps.length &&
    quote.requestEcho.steps.every((echoed, index) => {
      const requested = request.steps[index];
      return (
        requested !== undefined &&
        echoed != null &&
        echoed.stepId === requested.stepId &&
        echoed.order === requested.order &&
        echoed.kind === requested.kind &&
        echoed.sourceCardInstanceId === requested.sourceCardInstanceId &&
        echoed.sourceCapabilityBindingKind ===
          requested.sourceCapabilityBindingKind &&
        echoed.sourceCapabilityId === requested.sourceCapabilityId &&
        echoed.currentLegalActionId === requested.currentLegalActionId
      );
    })
  );
}

function sanitizeSingleQuote(
  view: AiPlayerView,
  quote: CorpPunishRouteQuote,
): CorpPunishRouteQuote | undefined {
  const quoteSet = quoteSetForRoutes(view, true, [], [quote]);
  return sanitizeQuoteSet(view, quoteSet)?.routes[0];
}

function sanitizedDecisionQuoteSet(
  view: AiPlayerView,
  quotes: readonly CorpPunishRouteQuote[],
): CorpPunishRouteQuoteSet | undefined {
  const completeRoutes = quotes.filter((quote) => quote.complete);
  if (completeRoutes.length > 0) {
    return sanitizeQuoteSet(
      view,
      quoteSetForRoutes(view, true, [], quotes.slice()),
    );
  }
  const incompleteReasons = uniqueIncompleteReasons(
    quotes.flatMap((quote) => quote.incompleteReasons),
  );
  if (incompleteReasons.length === 0) return undefined;
  return sanitizeQuoteSet(
    view,
    quoteSetForRoutes(view, false, incompleteReasons, []),
  );
}

function quoteSetForRoutes(
  view: AiPlayerView,
  complete: boolean,
  incompleteReasons: CorpPunishRouteIncompleteReason[],
  routes: CorpPunishRouteQuote[],
): CorpPunishRouteQuoteSet {
  return {
    schemaVersion: CORP_PUNISH_ROUTE_QUOTE_SCHEMA_VERSION,
    visibility: "private_to_actor",
    side: "corp",
    stateVersion: view.stateVersion,
    timingPoint: view.timingPoint,
    complete,
    incompleteReasons,
    runnerHandCount: view.opponent.handCount,
    runnerTags: view.opponent.tags,
    runnerCreditsVisible: view.opponent.credits,
    routes,
  };
}

function sanitizeQuoteSet(
  view: AiPlayerView,
  quoteSet: CorpPunishRouteQuoteSet,
): CorpPunishRouteQuoteSet | undefined {
  return sanitizeCorpPunishRouteQuoteSet({
    ...view,
    corpPunishRouteQuoteSet: quoteSet,
  });
}

function uniqueIncompleteReasons(
  reasons: readonly CorpPunishRouteIncompleteReason[],
): CorpPunishRouteIncompleteReason[] {
  return [...new Set(reasons)].sort();
}
