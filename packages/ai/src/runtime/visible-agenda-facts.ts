import { type AiDecisionInput, type VisibleCard } from "@netgrid/shared";
import {
  planningCardFactsByDefinitionId,
  type CardPlanningFacts,
} from "@netgrid/cards/planning";
import { quoteAgendaDefinitionScorePoints } from "@netgrid/engine";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";
import {
  visibleCardIsAgenda,
  visibleKnownCardType,
} from "./visible-action-facts";
import { decisionDerivedValue } from "../decision-derived-cache";

// Keep identity, hand order and the native type check. A projected hand has
// its own decision input, even if its version happens to match another view.
export function visibleHqAgendas(
  input: AiDecisionInput,
): readonly VisibleCard[] {
  return decisionDerivedValue(input, visibleHqAgendas, () =>
    input.playerView.own.gripOrHq.filter((card) =>
      visibleCardIsAgenda(input, card),
    ),
  );
}

// A live offer identifies the exact agenda and any displaced asset. A legal
// placement for a future agenda is a different fact from an installation now.
export function visibleAgendaInstallations(input: AiDecisionInput): {
  hasAgenda: boolean;
  targets: ReadonlySet<string>;
  replacements: ReadonlySet<string>;
} {
  return decisionDerivedValue(input, visibleAgendaInstallations, () => {
    const targets = new Set<string>();
    const replacements = new Set<string>();
    const agendas = new Set<string>();
    for (const card of input.playerView.own.gripOrHq) {
      if (card.known && card.type === "agenda") agendas.add(card.instanceId);
    }
    if (agendas.size) {
      for (const action of input.legalActions) {
        if (
          action.side !== "corp" ||
          action.type !== "install_card" ||
          action.expiresAtStateVersion !== input.playerView.stateVersion ||
          !agendas.has(action.source) ||
          action.payload?.placement !== "root" ||
          typeof action.payload.serverId !== "string"
        )
          continue;
        targets.add(action.payload.serverId);
        if (action.payload.rootReplacement === "asset_to_agenda")
          replacements.add(action.payload.serverId);
      }
    }
    return { hasAgenda: agendas.size > 0, targets, replacements };
  });
}

export function requireVisibleAgendaPoints(
  input: AiDecisionInput,
  card: VisibleCard,
): number {
  const definition = requireVisibleCardDefinition(input, card, "agenda");
  if (
    card.agendaPoints !== undefined &&
    !Number.isSafeInteger(card.agendaPoints)
  )
    throw new PlanResolutionFailure("invalid_player_view_card_projection", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "rules_contract",
      removalCondition: `Project an integer agenda-point value for ${definition.id}.`,
    });
  const agendaPoints = card.agendaPoints ?? definition.agendaPoints;
  if (typeof agendaPoints !== "number" || !Number.isSafeInteger(agendaPoints))
    throw new PlanResolutionFailure("missing_card_definition", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "rules_contract",
      removalCondition: `Provide agenda points for ${definition.id}.`,
    });
  return agendaPoints;
}

/** Points the Corp gains by scoring this agenda. A stolen agenda is worth only
 * its printed points, see `requireVisibleAgendaPoints`. */
export function requireAgendaPointsWhenScored(
  input: AiDecisionInput,
  card: VisibleCard,
  // Without overadvancement only a fixed scoring bonus applies.
  requirement = 0,
  advancementCounters = requirement,
): number {
  const quote = requireAgendaScoreQuote(
    input,
    card,
    requirement,
    advancementCounters,
  );
  return requireVisibleAgendaPoints(input, card) + quote.bonusAgendaPoints;
}

export function agendaScoreWinsMatch(
  input: AiDecisionInput,
  card: VisibleCard,
): boolean {
  const { own, agendaPointsToWin } = input.playerView;
  return (
    own.agendaPoints + requireAgendaPointsWhenScored(input, card) >=
    agendaPointsToWin
  );
}

export function requireAgendaScoreQuote(
  input: AiDecisionInput,
  card: VisibleCard,
  requirement: number,
  advancementCounters: number,
) {
  const { own, agendaPointsToWin } = input.playerView;
  const quote = quoteAgendaDefinitionScorePoints(
    requireVisibleCardDefinition(input, card, "agenda").id,
    requirement,
    advancementCounters,
    Math.max(0, agendaPointsToWin - own.agendaPoints),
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

export function requireVisibleAgendaAdvancementRequirement(
  input: AiDecisionInput,
  card: VisibleCard,
): number {
  const definition = requireVisibleCardDefinition(input, card, "agenda");
  if (
    card.advancementRequirement !== undefined &&
    (!Number.isSafeInteger(card.advancementRequirement) ||
      card.advancementRequirement < 0)
  )
    throw new PlanResolutionFailure("invalid_player_view_card_projection", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "rules_contract",
      removalCondition: `Project a nonnegative integer advancement requirement for ${definition.id}.`,
    });
  const requirement =
    card.advancementRequirement ?? definition.advancementRequirement;
  if (
    typeof requirement !== "number" ||
    !Number.isSafeInteger(requirement) ||
    requirement < 0
  )
    throw new PlanResolutionFailure("missing_card_definition", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "rules_contract",
      removalCondition: `Provide an advancement requirement for ${definition.id}.`,
    });
  return requirement;
}

export function requireVisibleCardDefinition(
  input: AiDecisionInput,
  card: VisibleCard,
  expectedType: "agenda" | "ice",
): CardPlanningFacts {
  const actualType = visibleKnownCardType(input, card);
  if (actualType !== expectedType)
    throw new PlanResolutionFailure("step_capability_mismatch", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "plan_module",
      removalCondition: `Bind the ${expectedType} plan step to a visible ${expectedType} card.`,
    });
  const definition = planningCardFactsByDefinitionId(card.definitionId!);
  if (!definition)
    throw new PlanResolutionFailure("missing_card_definition", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "rules_contract",
      removalCondition: `Provide an authoritative definition for ${card.definitionId}.`,
    });
  return definition;
}
