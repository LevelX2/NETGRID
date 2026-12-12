import type { CardDefinitionId, CardInstanceId, RunId } from "./identifiers";
import type { ServerId } from "./server-ids";
export type CorpMaintenanceAccessFrame = {
  schemaVersion: "corp-maintenance-access-quote-v1";
  visibility: "corp_private";
  actionId: string;
  actionType: "enter_maintenance" | "decline_maintenance";
  enterActionId: string;
  declineActionId: string;
  stateVersion: number;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  targetCardInstanceId: CardInstanceId;
  targetDefinitionId: CardDefinitionId;
  serverId: Exclude<ServerId, "new_remote">;
  runId: RunId;
  accessId: string;
  maintenanceCostSourceId: CardInstanceId;
};
export type CorpAccessTrashPrice = {
  baseCost: number;
  modifier: number;
  totalCost: number;
  sourceContribution: number;
  canTrash: boolean;
};
export type CorpMaintenanceAccessQuote = CorpMaintenanceAccessFrame &
  (
    | {
        complete: true;
        repairCost: { clicks: number; credits: number };
        before: CorpAccessTrashPrice;
        after: CorpAccessTrashPrice;
      }
    | {
        complete: false;
        reason:
          | "unproven_runner_visibility"
          | "unsupported_maintenance_contract";
      }
  );
