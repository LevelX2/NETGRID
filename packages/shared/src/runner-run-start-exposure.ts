import type {
  CanonicalCapabilityId,
  CardDefinitionId,
  CardInstanceId,
  RunId,
} from "./identifiers";
import type { ChoiceRequest } from "./pending-choices";
import type { ServerId } from "./server-ids";

export const RUNNER_RUN_START_EXPOSURE_SOURCE = "runner_run_start.expose_ice";

export type RunnerRunStartExposureChoice = ChoiceRequest & {
  source: typeof RUNNER_RUN_START_EXPOSURE_SOURCE;
  runnerRunStartExposure: RunnerRunStartExposureQuote;
};

export type RunnerRunStartExposureQuote = {
  schemaVersion: 1;
  runId: RunId;
  stateVersion: number;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceAbilityId: CanonicalCapabilityId;
  serverId: Exclude<ServerId, "new_remote">;
  creditCost: number;
  minTargets: number;
  maxTargets: number;
};
