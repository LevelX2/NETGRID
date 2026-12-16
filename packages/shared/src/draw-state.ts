import type {
  CardInstanceId,
  CardDefinitionId,
  CanonicalCapabilityId,
} from "./identifiers";
import type { LegalActionPayload } from "./action-payload";
import type { EffectCommand } from "./card-effects";

export type CardEffectDrawContinuation =
  | {
      kind: "card_effect_on_play";
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      drawEffectIndex: number;
      nextEffectIndex: number;
      creditGainOrdinal: number;
      originalActionPayload: LegalActionPayload;
    }
  | {
      kind: "card_effect_activated";
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      sourceAbilityId: CanonicalCapabilityId;
      drawEffectIndex: number;
      nextEffectIndex: number;
      creditGainOrdinal: number;
      originalActionPayload: LegalActionPayload;
    };

export type CorpDrawContinuation =
  | CardEffectDrawContinuation
  | {
      kind: "public_draw_result";
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      effectId: string;
      transactionId: number;
      drawnCount: number;
    }
  | {
      kind: "corp_hand_archive";
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
    }
  | {
      kind: "corp_draw_then_order_hq_on_rd";
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
    }
  | {
      kind: "corporate_shuffle_hq_to_rd";
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
    }
  | {
      kind: "effect_commands";
      remainingCommands: EffectCommand[];
    }
  | {
      kind: "corp_mandatory_draw";
      mandatoryCardCount: 0 | 1;
      additionalCardCount: number;
      totalBaseDrawCount: number;
      mandatoryAgendaCardCount: number;
      optionalAgendaCardCount: number;
      skivvissCardCount: number;
      additionalSourceDefinitionIds: CardDefinitionId[];
    };

export type CorpDrawCompletionReceipt = {
  transactionId: number;
  drawnCount: number;
};

export type CorpDrawTransaction = {
  transactionId: number;
  baseDrawCount: number;
  replacementDrawCount: number;
  drawnCardIds: CardInstanceId[];
  replacementSourceCardInstanceId?: CardInstanceId;
  replacementSourceDefinitionId?: CardDefinitionId;
  continuation?: CorpDrawContinuation;
};
