import type {
  CardToGripSearchFilter,
  StackInspectionAuthority,
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
  ServerId,
} from "@netgrid/shared";
import type {
  CardEffectHiddenInfoResult,
  CardEffectPrivateLookResult,
  StackInspectionStartResult,
} from "./effect-execution-types";

import type { ChronicleOutputContext } from "../mechanics/chronicle-output-context";

export type CardImplementationRuntimeHiddenDependencies = {
  shuffleRunnerPile: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    pile: "stack" | "heap",
  ) => CardEffectHiddenInfoResult;
  startPrivateLook: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    zone: Extract<ServerId, "rd" | "hq"> | "runner_stack",
    count: number | "all",
    insteadOfAccess?: true,
  ) => CardEffectPrivateLookResult;
  exposeInstalledCorpCardTargets: (
    state: GameState,
    scope: "inside_data_fort" | "any_installed",
  ) => CardInstanceId[];
  exposeInstalledCorpCard: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    targetCardId: CardInstanceId,
    scope: "inside_data_fort" | "any_installed",
  ) => CardEffectHiddenInfoResult;
  startExposeInstalledCorpCardsChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    min: number,
    max: number,
    scope?:
      | "any_installed"
      | "inside_data_fort"
      | "single_data_fort"
      | "all_ice_single_fort"
      | "one_card_each_of_distinct_forts",
  ) => CardEffectHiddenInfoResult;
  exposeOutermostIceEachDataFort: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
  ) => CardEffectHiddenInfoResult;
  outermostIceEachDataFortExposeCount: (state: GameState) => number;
  rezCostForCard: (state: GameState, cardId: CardInstanceId) => number;
  startShowHqAgendasForCreditsChoice: (
    state: GameState,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    creditPerAgenda: number,
  ) => CardEffectHiddenInfoResult;
  searchTrashToGripTargetCount: (
    state: GameState,
    filter: CardToGripSearchFilter,
  ) => number;
  searchStackToGripTargetCount: (
    state: GameState,
    filter: CardToGripSearchFilter,
  ) => number;
  topTrashToGripTargetCount: (state: GameState) => number;
  topTrashToGripTargetId: (state: GameState) => CardInstanceId | undefined;
  topHostedProgramToGripTargetId: (
    state: GameState,
    sourceCardId: CardInstanceId,
  ) => CardInstanceId | undefined;
  searchStackInstallTargetCount: (
    state: GameState,
    filter: "program",
    installCost: "normal" | "free",
  ) => number;
  stackOrTrashProgramInstallTargetCount: (
    state: GameState,
    installCost: "free",
  ) => number;
  lookTopStackShowToCorpThenInstallMatchingTargetCount: (
    state: GameState,
    count: 5,
    allowedTypes: readonly "program"[],
    installCost: "free",
  ) => number;
  lookTopStackTakeMatchingTargetCount: (
    state: GameState,
    count: number,
    allowedTypes: readonly ("program" | "event" | "hardware" | "resource")[],
  ) => number;
  startSearchTrashToGripChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    filter: CardToGripSearchFilter,
  ) => CardEffectHiddenInfoResult;
  startSearchStackToGripChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    filter: CardToGripSearchFilter,
    revealToCorp: boolean,
    shuffleAfterwards: true,
    optional?: true,
    installFoundCard?: true,
    selectionCount?: number,
    distinctTitleLimit?: number,
  ) => CardEffectHiddenInfoResult;
  moveTopTrashToGrip: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
  ) => CardEffectHiddenInfoResult;
  moveTopHostedProgramToGrip: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
  ) => CardEffectHiddenInfoResult;
  startSearchStackInstallChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    filter: "program",
    installCost: "normal" | "free",
    shuffleAfterwards: true,
  ) => CardEffectHiddenInfoResult;
  startStackOrTrashProgramInstallChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    installCost: "free",
    shuffleStackAfterwards: true,
    returnInstalledCardToGripAtEndOfTurn: true,
  ) => CardEffectHiddenInfoResult;
  startLookTopStackShowToCorpThenInstallMatchingChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    count: 5,
    allowedTypes: readonly "program"[],
    installCost: "free",
    trashSourceIfInstalled: true,
    shuffleAfterwards: true,
    output?: ChronicleOutputContext,
  ) => CardEffectHiddenInfoResult;
  startLookTopStackTakeMatchingChoice: (
    state: GameState,
    legalAction: LegalAction | undefined,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    count: number,
    allowedTypes: readonly ("program" | "event" | "hardware" | "resource")[],
    costPerTaken: number,
    revealTakenToCorp: true,
    shuffleRemainder: boolean,
    maxTaken: number | undefined,
    authority: StackInspectionAuthority,
    output?: ChronicleOutputContext,
  ) => StackInspectionStartResult;
  startLookTopStackTakeOneArrangeRestChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    count: 5,
  ) => CardEffectHiddenInfoResult;
  trashOwnInstalledCardTargetCount: (state: GameState) => number;
  trashGripCardTargetCount: (state: GameState) => number;
  startTrashOwnInstalledCardsForCreditsChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    min: 0 | 1,
    max: "any",
    gainPerTrashed: number,
  ) => CardEffectHiddenInfoResult;
  startTrashCardsFromGripForCreditsChoice: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    max: number,
    gainPerTrashed: number,
  ) => CardEffectHiddenInfoResult;
  shuffleGripTrashAndStackThenDraw: (
    state: GameState,
    legalAction: LegalAction,
    sourceCardId: CardInstanceId,
    sourceDefinitionId: CardDefinition["id"],
    drawCount: number,
    removePlayedCardFromGame: true,
  ) => CardEffectHiddenInfoResult;
};
