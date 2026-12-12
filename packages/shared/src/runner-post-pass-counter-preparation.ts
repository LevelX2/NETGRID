import type { VisibleCard } from "./visible-card";

/** Conditional target facts only: no installation, future run or full break is promised. */
export type RunnerPostPassCounterPreparation = {
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  capabilityKey: string;
  capabilityId: number;
  stateVersion: number;
  condition: "counter_placement_on_current_known_ice";
  price: number;
  counterType: "strain";
  amount: number;
  targets: { serverId: string; targetIceId: string; after: VisibleCard }[];
};
