import type { CorpEconomyNeedSignal } from "../corp/economy/economy-types";
import type {
  CorpCentralDefenseAllocation,
  CorpCentralDefenseHqHoldCadence,
} from "../corp/defense/corp-central-defense-allocation";
import type { CorpDefenseSignal } from "./corp-defense-contracts";
import type { CorpRemoteProjectSignal } from "../corp/scoring-remote/scoring-remote-types";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";

export type CorpCorePlanDomain = {
  iceFollowUp?: import("./corp-protection-order").CorpIceFollowUp;
  iceDestination?: {
    trial: import("../simulation/corp-ice-destination").IceDestinationTrial;
    offers: import("../corp/defense/corp-allocation-offers").CorpAllocationOffers;
  };
  openingChoice?: import("./corp-opening-choice").OpeningChoice;
  protectionTrial?: import("./corp-protection-allocation").ProtectionTaskTrial;
  protectionOrders?: import("./corp-protection-order").CorpProtectionOrders;
  scoreProjects: CorpScoreProjectSignal[];
  /** Site facts for Maestro's free comparison only. No proposal or support. */
  deferredInstallSites?: readonly CorpScoreProjectSignal[];
  remoteProjects: CorpRemoteProjectSignal[];
  defenseNeeds: CorpDefenseSignal[];
  centralDefenseAllocation?: CorpCentralDefenseAllocation;
  centralDefenseHqHoldCadence?: CorpCentralDefenseHqHoldCadence;
  centralDefenseHqHoldSelection?: {
    selectedActionId: string;
    sourceCardInstanceId: string;
    selectedAtStateVersion: number;
    targetServerId: "rd";
  };
  economyNeeds: CorpEconomyNeedSignal[];
};

export type ScoreState = { kind: "score"; signal: CorpScoreProjectSignal };

export type RemoteState = { kind: "remote"; signal: CorpRemoteProjectSignal };

export type DefenseState = {
  kind: "defense";
  signals: readonly CorpDefenseSignal[];
  centralAllocation?: CorpCentralDefenseAllocation;
  hqHoldCadence?: CorpCentralDefenseHqHoldCadence;
  hqHoldSelection?: NonNullable<
    CorpCorePlanDomain["centralDefenseHqHoldSelection"]
  >;
};
