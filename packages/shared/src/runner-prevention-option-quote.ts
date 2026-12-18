import type { DamageType } from "./game-types";
import type { VisibleCard } from "./visible-card";
import type { OwnPlayerView } from "./player-board";
import type { VisibleServers } from "./server-view";

/** Conditional on this exact source payment. Packet discards, drawn identities,
 * later prevention and new Corp responses remain unchosen. */
export type RunnerPreventionOptionQuote = {
  schemaVersion: 1;
  context: "after_source_payment_before_packet_or_responses";
  assumption: "current_board_sources_only";
  choiceId: string;
  choiceSource: string;
  optionId: string;
  stateVersion: number;
  eventType: "damage" | "add_tag";
  damageType?: DamageType;
  packetAmount: number;
  preventedAmount: number;
  sourceCardInstanceId: string | null;
  sourceDefinitionId: number | null;
  sourceIndex: number | null;
  sourceBeforePayment: VisibleCard | null;
} & (
  | { complete: false; reason: "source_payment_response_required" }
  | {
      complete: true;
      creditCost: number;
      poolCreditCost: number;
      creditsAfterSourcePayment: number;
      handCountAfterSourcePayment: number;
      maximumHandSizeAfterSourcePayment: number;
      /** The paid choice queues the normal run end after its tag packet. */
      endsRunOnUse?: true;
      baseDrawCount: number;
      grossDrawCount: number;
      netDrawHandDelta: number;
      visibleDrawTaxSourceCount: number;
      runnerRig: VisibleCard[];
      runnerTraceSupportQuote: NonNullable<
        OwnPlayerView["runnerTraceSupportQuote"]
      >;
      servers: VisibleServers;
      currentEncounterIce?: VisibleCard;
    }
);
