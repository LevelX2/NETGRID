export type RunnerStrategicProgramSearchTarget = {
  definitionId: number;
  secondDefinitionId?: number;
  purpose:
    | "hardware_restock"
    | "finite_breaker_pool"
    | "workshop_material"
    | "install_search"
    | "recurring_breaker_economy"
    | "memory_support"
    | "rd_pressure_support"
    | "hq_pressure_support";
  rank: number;
  evidenceCodes: string[];
};
