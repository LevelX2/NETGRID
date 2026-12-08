/** Runner-private conditional costs. No Stack order, target instances or future offers. */
export type RunnerProgramSearchPreparationQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  capabilityKey: string;
  assumption: "declared_target_to_grip_before_shuffle_then_normal_install";
} & (
  | {
      complete: false;
      reason: "source_response_required" | "search_unavailable";
    }
  | {
      complete: true;
      options: Array<
        | {
            targetDefinitionId: number;
            complete: false;
            reason:
              | "target_install_unavailable"
              | "target_response_required"
              | "target_instance_dependent";
          }
        | {
            targetDefinitionId: number;
            complete: true;
            creditsAfterPreparation: number;
            clicksAfterPreparation: number;
            handCountAfterSearch: number;
            handLimitAfterSearch: number;
            handCountAfterPreparation: number;
            handLimitAfterPreparation: number;
            memoryUsedAfterPreparation: number;
            memoryLimitAfterPreparation: number;
          }
      >;
    }
);
