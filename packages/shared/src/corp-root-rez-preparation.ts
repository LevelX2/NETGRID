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
  condition:
    | "same_board_after_source_rez"
    | "same_board_after_source_install_and_rez";
  stage: "prepare_source_install" | "prepare_source_rez" | "select_rez_subtype";
  actionId: string;
  stateVersion: number;
  /** Current private installation option; absent for direct installation/rez. */
  choiceId?: string;
  optionId?: string;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceServerId: Exclude<ServerId, "new_remote">;
  sourceInstallCost?: { clicks: number; credits: number };
  rootOrder: CardInstanceId[];
  iceOrder: CardInstanceId[];
} & (
  | {
      kind: "successful_run_tag_toll";
      sourceRezCredits: number;
      capabilityKey: string;
      creditCost: number;
      tags: number;
    }
  | {
      kind: "unavailable";
      sourceRezCredits: null;
      reason:
        | "installation_choice_required"
        | "unsupported_install_costs"
        | "installation_not_payable";
    }
  | {
      kind: "local_ice_rez_discount";
      sourceRezCredits: number;
      subtypeOptions: CorpRezDiscountSubtypeOption[];
    }
  | {
      kind: "local_root_trash_tax";
      sourceRezCredits: number;
      receivers: CorpRootRezPreparationReceiver[];
    }
  | {
      kind: "run_start_ice_move";
      sourceRezCredits: number;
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
