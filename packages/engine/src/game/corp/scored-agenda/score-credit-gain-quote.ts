import type { CorpScoreCreditGainQuote, GameState } from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../../card-definitions";
import { cardImplementationForDefinitionId } from "../../../card-implementations/registry";
import { cloneGameStateForAction } from "../../apply-action-state";
import { directScoreCreditGain } from "./score-credit-gain";
import {
  applyCreditGain,
  type CreditGainRequest,
} from "../../economy/credit-gain";

/** Only pure unconditional general income is a fixed-route reserve certificate. */
export function deriveCorpScoreCreditGainQuotes(
  state: GameState,
  ids: readonly string[],
): CorpScoreCreditGainQuote[] {
  return ids.flatMap((id): CorpScoreCreditGainQuote[] => {
    const source = state.cardInstances[id]!;
    if (
      source.owner !== "corp" ||
      source.controller !== "corp" ||
      CARD_DEFINITIONS_BY_ID[source.definitionId]?.type !== "agenda"
    )
      return [];
    const implementation = cardImplementationForDefinitionId(
      source.definitionId,
    );
    const profile = implementation?.scoredAgenda;
    const lifecycle = implementation?.lifecycle?.on_score ?? [];
    const direct = directScoreCreditGain(state, id, profile);
    if (profile && direct === undefined) return [];
    if (
      direct === undefined &&
      !lifecycle.some((e) => e.kind === "gain_credits")
    )
      return [];
    const binding = {
      sourceCardInstanceId: id,
      sourceDefinitionId: source.definitionId,
      stateVersion: state.stateVersion,
      assumption:
        "score_source_without_other_score_or_credit_gain_changes" as const,
    };
    if (state.pendingChoice || state.pendingCorpCreditGainReplacement)
      return [{ ...binding, complete: false, reason: "engine_continuation" }];
    if (
      lifecycle.some(
        (e) =>
          e.kind !== "add_bad_publicity" &&
          (e.kind !== "gain_credits" ||
            (e.recipient !== "corp" && e.recipient !== "controller")),
      )
    )
      return [{ ...binding, complete: false, reason: "compound_score_effect" }];
    const requests: CreditGainRequest[] = [];
    if (direct !== undefined)
      requests.push({
        side: "corp",
        baseAmount: direct,
        source: { kind: "rule_effect", reason: "economy_mutation_credit_gain" },
      });
    let gainOrdinal = 0;
    for (const effect of lifecycle) {
      if (effect.kind !== "gain_credits") continue;
      requests.push({
        side: "corp",
        baseAmount: effect.amount,
        source: {
          kind: "card_effect",
          sourceCardId: id,
          sourceDefinitionId: source.definitionId,
          gainOrdinal: ++gainOrdinal,
          reason: "card_lifecycle",
        },
      });
    }
    const projected = cloneGameStateForAction(state);
    const before = projected.corp.credits;
    for (const request of requests) {
      applyCreditGain(projected, request);
      if (projected.pendingCorpCreditGainReplacement)
        return [
          { ...binding, complete: false, reason: "credit_gain_replacement" },
        ];
    }
    const amount = projected.corp.credits - before;
    if (!Number.isSafeInteger(amount) || amount < 0)
      throw Error("score_credit_gain_quote_invalid");
    return [{ ...binding, complete: true, amount }];
  });
}
