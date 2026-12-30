import type { ChronicleOutputContext } from "../../mechanics/chronicle-output-context";
import type { InstallSelection } from "../install/runner-program-install-targets";
import type { RandomPurpose } from "@netgrid/shared";
/** Declarative typed port implemented by hidden-zone-search-runtime.ts. */
import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  HiddenZoneSearchActivationHandlerHost,
  HiddenZoneSearchChoiceHandlerHost,
  LegalAction,
  PlayerAction,
} from "./runtime-shared";

export type HiddenZoneSearchRuntimePort = {
  canInstallRunnerProgramFromZone: (
    state: GameState,
    cardId: CardInstanceId,
    zone: "heap" | "stack",
    installCost: "normal" | "free" | "two_reserved_credits",
  ) => boolean;
  hiddenZoneSearchActivationHandlerHost: (
    state: GameState,
    legalAction: LegalAction,
    output?: ChronicleOutputContext,
  ) => HiddenZoneSearchActivationHandlerHost;
  hiddenZoneSearchActivationTargetHost: (state: GameState) => {
    state: GameState;
    cards: {
      definitionFor: (cardId: CardInstanceId) => CardDefinition;
      isUniqueRunnerDefinitionInstalled: (
        definition: CardDefinition,
      ) => boolean;
    };
    install: {
      canInstallRunnerProgramFromZone: (
        cardId: CardInstanceId,
        sourceZone: "heap" | "stack",
        installCost: "normal" | "free" | "two_reserved_credits",
      ) => boolean;
    };
    runnerMemoryLimit: () => number;
    shuffleRunnerStack: (purpose: RandomPurpose) => void;
  };
  hiddenZoneSearchChoiceHandlerHost: (
    state: GameState,
    legalAction: LegalAction,
    playerAction: PlayerAction,
    output?: ChronicleOutputContext,
  ) => HiddenZoneSearchChoiceHandlerHost;
  hiddenZoneSearchHandlerHostBase: (
    state: GameState,
    legalAction: LegalAction,
    output?: ChronicleOutputContext,
  ) => HiddenZoneSearchActivationHandlerHost;
  installRunnerProgramForFree: (
    state: GameState,
    cardId: CardInstanceId,
    legalAction: LegalAction,
    options?: {
      checkUnique?: boolean;
      typeError?: string;
      memoryError?: string;
    },
    output?: ChronicleOutputContext,
  ) => CardInstanceId;
  installRunnerProgramFromStackWithoutClick: (
    state: GameState,
    cardId: CardInstanceId,
    legalAction: LegalAction,
    output?: ChronicleOutputContext,
  ) => boolean;
  installRunnerProgramFromZoneWithoutClick: (
    state: GameState,
    cardId: CardInstanceId,
    zone: "heap" | "stack",
    installCost: "normal" | "free" | "two_reserved_credits",
    legalAction: LegalAction,
    selection?: InstallSelection,
    output?: ChronicleOutputContext,
  ) => boolean;
  revealCorpRdTop: (state: GameState, legalAction: LegalAction) => void;
  shuffleRunnerStack: (state: GameState, purpose: RandomPurpose) => void;
  startRunnerProgramFreeMemoryChoice: (
    state: GameState,
    selectedProgramId: CardInstanceId,
    sourceCardId: CardInstanceId,
  ) => boolean;
};
