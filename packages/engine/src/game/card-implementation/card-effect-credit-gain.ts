import type { CardImplementationRuntimeDependencies } from "../../ability-engine/card-implementation-runtime-dependency-types";
import {
  applyCreditGain,
  creditGainPublicPayload,
} from "../economy/credit-gain";

/** Shared attribution adapter for the live interpreter and its resource quotes. */
export const gainCreditsForCardImplementation: CardImplementationRuntimeDependencies["gainCredits"] =
  (state, input) => {
    const result = applyCreditGain(state, {
      side: input.side,
      baseAmount: input.amount,
      source:
        input.kind === "temporary_grant"
          ? {
              kind: "temporary_grant",
              sourceCardId: input.sourceCardId,
              sourceDefinitionId: input.sourceDefinitionId,
              reason: input.reason,
            }
          : input.reason === "start_of_turn"
            ? {
                kind: "turn_effect",
                sourceCardId: input.sourceCardId,
                sourceDefinitionId: input.sourceDefinitionId,
                reason: "start_of_corp_turn",
              }
            : {
                kind: "card_effect",
                sourceCardId: input.sourceCardId,
                sourceDefinitionId: input.sourceDefinitionId,
                gainOrdinal: input.gainOrdinal,
                reason: input.reason,
              },
      ...(input.destination ? { destination: input.destination } : {}),
    });
    return {
      creditedAmount: result.creditedAmount,
      creditsAfter: result.creditsAfter,
      publicPayload: creditGainPublicPayload(result),
    };
  };
