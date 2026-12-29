import type { ChronicleFlowCursor } from "./chronicle-sequence";
import type {
  CardInstanceId,
  CardDefinitionId,
  CanonicalCapabilityId,
  RunId,
} from "./identifiers";
import type { ImminentEvent } from "./event-windows";
import type { LegalActionPayload } from "./action-payload";
import type { CounterType, Side } from "./game-types";
import type { ServerId } from "./server-ids";

export type RunnerDrawSequence = {
  sequenceId: number;
  originActionId: string;
  /** Only basic draws and ordinary public effects publish their own resumed movements. */
  publicDrawSource?: "basic_action" | CardDefinitionId;
  remainingDrawCount: number;
  drawnCardIds: CardInstanceId[];
  currentDrawTaxSourceIds: CardInstanceId[];
  currentDrawTaxSourceIndex: number;
  preDrawRezWindowPassed: boolean;
  drawTaxSourceCount: number;
  drawTaxCreditsPaid: number;
  drawTaxTagsAdded: number;
  crashEverettSourceCardId?: CardInstanceId;
  resourceControlSources?: CardInstanceId[];
  resourceControlAwaitingCreditReplacement?: true;
  resourceControlDiscard?: {
    sourceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    drawOrdinal: number;
  };
};

/** A tag avoidance's paid follow-up draw may itself suspend for normal draw rules. */
export type TagAvoidanceDrawFrame = {
  event: ImminentEvent;
  preventedTags: number;
  decisionPayload: Record<string, string | number | boolean>;
  drawing: { drawnCount: number; drawSequenceId?: number };
  parentDrawSequence?: RunnerDrawSequence;
  parentTagContinuation?: PendingAddTagContinuation;
};

export type CardCreditGainContinuation =
  | {
      kind: "card_effect_on_play";
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      nextEffectIndex: number;
      creditGainOrdinal: number;
    }
  | {
      kind: "card_effect_activated";
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      sourceAbilityId: CanonicalCapabilityId;
      nextEffectIndex: number;
      creditGainOrdinal: number;
      originalActionPayload: LegalActionPayload;
    }
  | {
      kind: "card_effect_immediate_lifecycle";
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      lifecycle: "on_rez" | "on_install" | "on_score" | "on_leave_play";
      nextEffectIndex: number;
      creditGainOrdinal: number;
    }
  | {
      kind: "corp_discard_gain_draw";
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      sourceAbilityId: CanonicalCapabilityId;
      turnSerial: number;
    }
  | {
      kind: "corp_root_rez_obligation";
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      gainedCredits: number;
    };

export type PendingAddTagContinuation =
  | {
      kind:"runner_connection_upkeep";
      sourceCardId:CardInstanceId;
      sourceDefinitionId:CardDefinitionId;
      turnSerial:number;
    }
  | { kind: "successful_run_archive_service"; runId: import("./identifiers").RunId; sourceDefinitionId: CardDefinitionId }
  | {
      kind: "trace_lose_credits";
      sourceDefinitionId: CardDefinitionId;
      amount: number;
    }
  | {
      kind: "terminal";
      sourceDefinitionId: CardDefinitionId;
    }
  | {
      kind: "access_effect";
      sourceCardId: CardInstanceId;
      effectIndex: number;
      tagStepIndex: number;
      nextStepIndex: number;
      accessZone: "installed" | "hq" | "rd" | "archives";
      sourceDefinitionId: CardDefinitionId;
      receivedTags?: number;
    }
  | {
      kind: "card_effect_on_play";
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      tagEffectIndex: number;
      nextEffectIndex: number;
      creditGainOrdinal: number;
      runnerTagsBefore: number;
      receivedTags?: number;
    }
  | {
      kind: "runner_draw_tax";
      receiptPublished?: {
        remainingDrawCount: number;
        drawnCardIds: CardInstanceId[];
        taxSources: CardInstanceId[];
        tagsAdded: number;
      };
      sequenceId: number;
      sourceCardId: CardInstanceId;
      sourceIndex: number;
      runnerTagsBefore: number;
    }
  | {
      kind: "corp_start_turn_satellite_choice";
      /** Presentation-only cursor of the actual optional offer. */
      turnStartTagRollChronicle?: ChronicleFlowCursor;
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      nextRootCardIndex: number;
      runAttemptsLastTurn: number;
    }
  | {
      kind: "corp_start_turn";
      /** Retains the optional offer provenance through prevention. */
      turnStartTagRollChronicle?: ChronicleFlowCursor;
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      nextRootCardIndex: number;
      runAttemptsLastTurn: number;
      dieRolls: number[];
      tagAmount: number;
      runnerTagsBefore: number;
      receivedTags?: number;
    }
  | {
      kind: "runner_start_turn";
      sourceDefinitionId: CardDefinitionId;
      counterType: CounterType;
      nextCounterEffectIndex: number;
      tagAmount: number;
      runnerTagsBefore: number;
      receivedTags?: number;
    }
  | {
      kind: "trace_add_counter";
      sourceDefinitionId: CardDefinitionId;
      counterType: CounterType;
      counterAmount: number;
    }
  | {
      kind: "successful_run_tag_credit";
      tagSource: string;
      runId: RunId;
      turnSerial: number;
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      tagAmount: number;
      creditAmount: number;
      /** Written by the tag mutation owner, never inferred from total tags. */
      receivedTags?: number;
    }
  | {
      kind: "successful_run_access_replacement";
      runId: RunId;
      runnerTagsBefore: number;
      receivedTags?: number;
    }
  | {
      kind: "successful_run_tag_toll";
      runId: RunId;
      sourceCardId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      serverId: Exclude<ServerId, "new_remote">;
      tags: number;
      runnerTagsBefore: number;
      receivedTags?: number;
    }
  | {
      kind: "run_end_cleanup";
      runId: RunId;
      successful: boolean;
      runnerTagsBefore: number;
      receivedTags?: number;
    }
  | {
      kind: "end_turn_tag";
      side: Side;
      sourceCardIds: CardInstanceId[];
      nextSourceIndex: number;
      runnerTagsBefore: number;
      receivedTags?: number;
      accumulatedTagsAddedBeforeCurrentSource: number;
    };

export type HqInstallRezSequenceState = {
  sourceAgendaId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  serverId: Exclude<ServerId, "new_remote">;
  selectedCardIds: CardInstanceId[];
  nextCardIndex: number;
  temporaryCreditsProvided: number;
  temporaryCreditsRemaining: number;
  optionalRezContinuationProjection?: {
    cardId: CardInstanceId;
    sequencePosition: number;
    stateVersion: number;
    complete: boolean;
    executable: boolean;
  };
};

export type PreparedIceEncounter = {
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  targetIceId: CardInstanceId;
  amount: number;
  createdAtStateVersion: number;
  runId: RunId | null;
};

export type RunnerDelayedEffectInstance = {
  effectInstanceId: string;
  kind: "next_agenda_access_credit_gain" | "next_agenda_access_agenda_point";
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceTitle: string;
  sourceCapabilityKey: string;
  amount: number;
  trigger: "next_agenda_access";
  expires: "runner_turn_end";
  createdAtTurnSerial: number;
  consumed: boolean;
  consumedByCardId?: CardInstanceId;
};
