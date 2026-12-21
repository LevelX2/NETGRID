import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../../card-implementations/registry";
import { BAD_PUBLICITY_LOSS_THRESHOLD } from "../../win-conditions";

/** The current score offer may lose at the Bad Publicity checkpoint even at match point. */
export function corpScoreBadPublicityOutcomePayload(
  state: GameState,
  cardId: CardInstanceId,
): NonNullable<LegalAction["payload"]> {
  const id = state.cardInstances[cardId]?.definitionId;
  if (id === undefined) throw Error("score_bad_publicity_source_missing");
  const effects =
    cardImplementationForDefinitionId(id)?.lifecycle?.on_score ?? [];
  const delta = effects.reduce(
    (total, effect) =>
      effect.kind === "add_bad_publicity" ? total + effect.amount : total,
    0,
  );
  if (delta === 0) return {};
  const after = state.corp.badPublicity + delta;
  return {
    badPublicityDelta: delta,
    badPublicityBefore: state.corp.badPublicity,
    badPublicityAfter: after,
    corpScoreLosesOnBadPublicity: after >= BAD_PUBLICITY_LOSS_THRESHOLD,
  };
}
