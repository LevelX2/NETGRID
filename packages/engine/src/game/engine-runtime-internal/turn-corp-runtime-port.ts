import type { DistributeAdvancementCountersEffectImplementation } from "../../ability-engine/definition-types";
/** Declarative typed port for advancement-focused Corp turn operations. */
import type {
  CardDefinition,
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";

export type MoveAdvancementSourceMode = "chosen_card" | "source_card";

export type TurnCorpRuntimePort = {
  advanceableInstalledCardTargets: (state: GameState) => CardInstanceId[];
  isInstalledCorpCardAdvanceable: (
    state: GameState,
    cardId: CardInstanceId,
    definition?: CardDefinition,
  ) => boolean;
  advancementDistributionOptions: (
    state: GameState,
    effect: DistributeAdvancementCountersEffectImplementation,
  ) => Array<{ id: string; label: string; publicLabel: string; value: string }>;
  startCardImplementationAdvancementDistributionChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinitionId,
    effect: DistributeAdvancementCountersEffectImplementation,
    sourceAbilityId: number,
    effectIndex: number,
    sourceServerId?: Exclude<import("@netgrid/shared").ServerId, "new_remote">,
  ) => { publicPayload?: Record<string, string | number | boolean> };
  parseAdvancementDistributionValue: (
    value: string,
  ) => Array<[CardInstanceId, number]>;
  resolveCardImplementationAdvancementDistributionChoice: (
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ) => void;
  movableAdvancementSourceIds: (state: GameState) => CardInstanceId[];
  moveAdvancementOptions: (
    state: GameState,
    sourceCardId: CardInstanceId,
    sourceMode: MoveAdvancementSourceMode,
    maxAmount: number | "all",
    minimumAmount?: 0 | 1,
  ) => Array<{ id: string; label: string; publicLabel: string; value: string }>;
  startCardImplementationMoveAdvancementChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinitionId,
    sourceMode: MoveAdvancementSourceMode,
    maxAmount: number | "all",
    minimumAmount?: 0 | 1,
  ) => { publicPayload?: Record<string, string | number | boolean> };
  resolveCardImplementationMoveAdvancementChoice: (
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
  ) => void;
  resolveCorpOperationAddAdvancementCounters: (
    state: GameState,
    legalAction: LegalAction,
  ) => void;
  awardRunnerEventAgendaPoint: (
    state: GameState,
    legalAction: LegalAction,
    sourceDefinitionId: CardDefinitionId,
    sequenceCardId?: CardInstanceId,
  ) => void;
};
