import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
  ResolvedGameEffect,
} from "@netgrid/shared";
import type { CardScoredAgendaImplementation } from "../../../ability-engine/definition-types";
import { agendaPointsForScoredCard } from "../../win-conditions";
import type { CreditGainRequest } from "../../economy/credit-gain";

// An open allocation has no pool result yet. A settled gain can be zero.
export type ScoredAgendaCreditGain = (
  sourceCardId: CardInstanceId,
  amount: number,
) => number | undefined;

export function scoredAgendaCreditRequest(
  state: Pick<GameState, "cardInstances">,
  sourceCardId: CardInstanceId,
  baseAmount: number,
): CreditGainRequest {
  return {
    side: "corp",
    baseAmount,
    source: {
      kind: "rule_effect",
      reason: "scored_agenda",
      sourceCardId,
      sourceDefinitionId: state.cardInstances[sourceCardId]!.definitionId,
    },
  };
}

/** Shared with execution before/after moving the source into the score area. */
export function directScoreCreditGain(
  state: Pick<GameState, "corp" | "cardInstances">,
  sourceId: CardInstanceId,
  profile: CardScoredAgendaImplementation | undefined,
): number | undefined {
  let amount: number;
  if (profile?.kind === "gain_credits_on_score") amount = profile.amount;
  else if (profile?.kind === "gain_credits_per_scored_agenda_point_on_score") {
    if (
      !Number.isSafeInteger(profile.creditPerPoint) ||
      profile.creditPerPoint < 0
    )
      throw Error("score_credit_per_point_invalid");
    const scoredIds = new Set([...state.corp.scoreArea, sourceId]);
    amount =
      profile.creditPerPoint *
      [...scoredIds].reduce(
        (sum, id) => sum + agendaPointsForScoredCard(state, id),
        0,
      );
  } else return undefined;
  if (!Number.isSafeInteger(amount) || amount < 0)
    throw Error("score_credit_gain_invalid");
  return amount;
}

export function appendScoreCreditEffect(
  legalAction: LegalAction,
  effect: {
    effectId: string;
    kind: Extract<ResolvedGameEffect["kind"], "gain_credits" | "lose_credits">;
    amount: number;
    definition: CardDefinition;
  },
): void {
  const resolvedEffect: ResolvedGameEffect = {
    effectId: effect.effectId,
    kind: effect.kind,
    visibility: "public",
    side: "corp",
    amount: effect.amount,
    reason: "card_resolver",
    sourceDefinitionId: effect.definition.id,
    sourceTitle: effect.definition.title,
  };
  legalAction.resolvedEffects = [
    ...(legalAction.resolvedEffects ?? []),
    resolvedEffect,
  ];
}
