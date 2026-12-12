import type { CardDefinitionId, CardInstanceId, RunId } from "./identifiers";
import type { CorpAccessTrashPrice } from "./maintenance-access-quote";
import type { MaintenanceEntryFacts } from "./maintenance-entry-facts";
export type CorpMaintenanceReceiverFunction = {
  cardInstanceId: CardInstanceId;
  definitionId: CardDefinitionId;
  active: boolean;
} & (
  | { kind: "hosted_credit_income"; hostedCredits: number }
  | {
      kind: "encounter_ice_strength_response";
      /** Actual current response offers, not hypothetical future encounters. */
      actionIds: string[];
    }
  | {
      kind: "fort_ice_swap";
      unrezzedFortIceIds: CardInstanceId[];
      hqIceIds: CardInstanceId[];
    }
  | {
      kind: "fort_ice_install_and_postpass_move";
      /** Actual current installations with a positive marginal source saving.
       * An inactive source or a closed install window supplies no targets. */
      installTargets: Array<{
        cardInstanceId: CardInstanceId;
        creditsWithSource: number;
        creditsWithoutSource: number;
      }>;
      /** Eligible moves from the existing current post-pass rule owner only. */
      postPassTargetIceIds: CardInstanceId[];
    }
  | { kind: "unknown" }
);
export type CorpMaintenancePreparationFrame = {
  schemaVersion: "corp-maintenance-preparation-quote-v6";
  visibility: "corp_private";
  condition: "same_prepared_board_and_runner_cash_only_budget_on_matching_access";
  projectionScope: "conditional_access_prices_and_static_entry_facts";
  entryStatus: "not_evaluated";
  context: "install" | "rez" | "repair";
  actionId: string;
  actionType: "install_card" | "rez_card" | "repair_card";
  stateVersion: number;
  runId: RunId | null;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  sourceServerId: string | null;
  targetServerId: string;
  sourceRezzed: boolean;
  sourceInMaintenance: boolean;
  rootOrder: CardInstanceId[];
  iceOrder: CardInstanceId[];
  /** Exact current same-fort receivers, excluding the source. Null means that
   * visibility, source contract, current window or payment is not certified.
   * This is not a future access, entry or protection-value certificate. */
  currentReceiverIds: CardInstanceId[] | null;
  /** Current own functional prerequisites, independent of future entry/value. */
  currentReceiverFunctions: CorpMaintenanceReceiverFunction[] | null;
  /** Exact current preparation, including source activation. Independent of
   * the later Runner payment and entry projections; null means unproven. */
  currentPreparationExpenses: {
    clicks: number;
    credits: number;
    remainingRezCredits: number;
  } | null;
  /** Current offered action cost, present only with the current receiver proof. */
  currentCost: { clicks: number; credits: number } | null;
};
export type CorpMaintenancePreparationQuote = CorpMaintenancePreparationFrame &
  (
    | {
        complete: false;
        reason:
          | "unproven_runner_visibility"
          | "unsupported_maintenance_contract"
          | "unmodeled_background_transition"
          | "runner_payment_projection_required"
          | "receiver_price_projection_required"
          | "additional_preparation_costs"
          | "preparation_not_funded"
          | "unbound_preparation_window";
      }
    | {
        complete: true;
        currentCost: { clicks: number; credits: number };
        remainingRezCredits: number;
        corpCreditsAfterPreparation: number;
        runnerCredits: number;
        /** Independently bounded static input facts, not guaranteed future entry. */
        entryFacts: MaintenanceEntryFacts;
        /** Public identities used by the current cash-only payment proof. */
        runnerRigSnapshot: Array<{
          instanceId: CardInstanceId;
          definitionId: CardDefinitionId;
        }>;
        repairCost: { clicks: number; credits: number };
        targets: Array<{
          cardInstanceId: CardInstanceId;
          definitionId: CardDefinitionId;
          protectedHostedCredits: number;
          before: CorpAccessTrashPrice;
          after: CorpAccessTrashPrice;
        }>;
      }
  );
