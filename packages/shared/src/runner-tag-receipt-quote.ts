import type { VisibleCard } from "./visible-card";
export function runnerTagReceiptRigBinding(
  rig: readonly Pick<
    VisibleCard,
    | "instanceId"
    | "definitionId"
    | "rezzed"
    | "maintenance"
    | "tapped"
    | "lifecycleMarkers"
    | "counterDisplays"
  >[],
): string {
  return JSON.stringify(
    rig
      .map((c) => ({
        id: c.instanceId,
        definition: c.definitionId,
        rezzed: c.rezzed === true,
        maintenance: c.maintenance === true,
        tapped: c.tapped === true,
        markers: c.lifecycleMarkers ?? [],
        counters: (c.counterDisplays ?? [])
          .map((d) => ({
            id: d.id,
            amount: d.amount,
            displayKind: d.displayKind,
            counterType: d.counterType,
            usageHint: d.usageHint,
            creditPool: d.creditPool
              ? {
                  kind: d.creditPool.kind,
                  reserved: d.creditPool.reserved === true,
                  capacity: d.creditPool.capacity,
                  uses: d.creditPool.uses?.slice().sort(),
                  ...(d.creditPool.expires
                    ? { expires: d.creditPool.expires }
                    : {}),
                  ...(d.creditPool.runStartQuote
                    ? {
                        runStartQuote: {
                          sourceCardInstanceId:
                            d.creditPool.runStartQuote.sourceCardInstanceId,
                          sourceDefinitionId:
                            d.creditPool.runStartQuote.sourceDefinitionId,
                          stateVersion: d.creditPool.runStartQuote.stateVersion,
                          assumption: d.creditPool.runStartQuote.assumption,
                          amount: d.creditPool.runStartQuote.amount,
                          ...(d.creditPool.runStartQuote.assumption ===
                          "next_run_starts_with_accumulating_source_active"
                            ? {
                                creditGain:
                                  d.creditPool.runStartQuote.creditGain,
                              }
                            : {}),
                        },
                      }
                    : {}),
                  requireHostedBreakerForIcebreakerUse:
                    d.creditPool.requireHostedBreakerForIcebreakerUse === true,
                  requireSelfBreakerForIcebreakerUse:
                    d.creditPool.requireSelfBreakerForIcebreakerUse === true,
                  refresh: d.creditPool.refresh
                    ? {
                        timing: d.creditPool.refresh.timing,
                        behavior: d.creditPool.refresh.behavior,
                        ...(d.creditPool.refresh.pendingReplacement !==
                        undefined
                          ? {
                              pendingReplacement:
                                d.creditPool.refresh.pendingReplacement,
                            }
                          : {}),
                      }
                    : undefined,
                }
              : undefined,
          }))
          .sort((a, b) => a.id.localeCompare(b.id)),
      }))
      .sort((a, b) => a.id.localeCompare(b.id)),
  );
}
export type RunnerTagReceiptDamageQuote = {
  schemaVersion: 1;
  stateVersion: number;
  turnSerial: number;
  context: "first_positive_receipt_current_rig_before_new_information";
  rigBinding: string;
  packets: Array<{
    sourceCardInstanceId: string;
    sourceDefinitionId: number;
    damageType: "net" | "meat" | "core";
    amount: number;
  }>;
  budgets: Array<
    { credits: number } & (
      | {
          complete: false;
          reason: "damage_response_required" | "damage_quote_budget_exhausted";
        }
      | {
          complete: true;
          minimumDamage: number;
          maximumDamage: number;
          hasTagAvoidanceResponse: boolean;
        }
    )
  >;
};

export type RunnerTagActionQuote = {
  schemaVersion: 1;
  context: "after_current_source_costs_and_tag_prefix";
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
} & (
  | {
      complete: false;
      reason:
        | "tag_source_effects_unsupported"
        | "tag_response_required"
        | "damage_response_required"
        | "damage_quote_budget_exhausted";
    }
  | {
      complete: true;
      minimumDamage: number;
      maximumDamage: number;
      allOutcomesFlatline: boolean;
    }
);
