import type { CardDefinitionId, CardInstanceId, ServerId } from "./index";

export type CorpRootRezPreparationReceiver = {
  cardInstanceId: CardInstanceId;
  definitionId: CardDefinitionId;
  beforeCredits: number;
  afterCredits: number;
};

export type CorpRezDiscountSubtypeOption = {
  subtype: "wall" | "sentry" | "code_gate";
  receivers: CorpRootRezPreparationReceiver[];
};

/** Actor-private conditional facts for the current root rez or its actual
 * mandatory subtype choice. Later ICE actions need fresh Engine offers.
 */
export type CorpRootRezPreparationQuote = {
  schemaVersion: "corp-root-rez-preparation-v1";
  condition: "same_board_after_source_rez";
  stage: "prepare_source_rez" | "select_rez_subtype";
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceServerId: Exclude<ServerId, "new_remote">;
  sourceRezCredits: number;
  rootOrder: CardInstanceId[];
  iceOrder: CardInstanceId[];
} & (
  | {
      kind: "local_ice_rez_discount";
      subtypeOptions: CorpRezDiscountSubtypeOption[];
    }
  | {
      kind: "local_root_trash_tax";
      receivers: CorpRootRezPreparationReceiver[];
    }
  | {
      kind: "run_start_ice_move";
      capabilityKey: string;
      activationCredits: number;
      donors: Array<{
        cardInstanceId: CardInstanceId;
        definitionId: CardDefinitionId;
        serverId: Exclude<ServerId, "new_remote">;
        icePosition: number;
      }>;
    }
);
