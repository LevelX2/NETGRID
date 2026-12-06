/** Current payment only; drawn identities, mandatory disposition and later actions remain a boundary. */
export type RunnerActivatedDrawQuote = {
  schemaVersion: 1;
  context: "after_activation_costs_before_draw";
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  sourceAbilityId: number;
  cost: { clicks: number; credits: number; maintenanceSourceCardId?: string };
  handLimitBefore: number;
  handLimitAfterCosts: number;
};
