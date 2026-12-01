import type { CardDefinitionId, CardInstanceId, ServerId } from "./index";

/** Actor-private conditional facts for one current root rez. Later actions
 * must be obtained again from the Engine in their actual windows.
 */
export type CorpRootRezPreparationQuote = {
  schemaVersion: "corp-root-rez-preparation-v1";
  condition: "same_board_after_source_rez";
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
      receivers: Array<{
        cardInstanceId: CardInstanceId;
        definitionId: CardDefinitionId;
        beforeCredits: number;
        afterCredits: number;
      }>;
    }
  | {
      kind: "local_root_trash_tax";
      receivers: Array<{
        cardInstanceId: CardInstanceId;
        definitionId: CardDefinitionId;
        beforeCredits: number;
        afterCredits: number;
      }>;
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
