export type RunnerRunStartExposureQuote = {
  schemaVersion: 1;
  runId: number;
  stateVersion: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  sourceAbilityId: number;
  serverId: string;
  creditCost: number;
  minTargets: number;
  maxTargets: number;
};
