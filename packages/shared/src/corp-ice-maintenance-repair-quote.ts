import type {
  CardDefinitionId,
  CardInstanceId,
  ServerId,
  VisibleEffectiveIceRunQuote,
} from "./index";

export type CorpRepairedActiveIceFact = {
  instanceId: CardInstanceId;
  definitionId: CardDefinitionId;
  strength: number;
  subtypes: string[];
  effectiveRunQuote: VisibleEffectiveIceRunQuote;
};

/** Corp-private facts of the actual offered normal repair. Later runs and rezzes
 * remain conditional; no opponent private identity or future Action is quoted. */
export type CorpIceMaintenanceRepairQuote = {
  schemaVersion: "corp-ice-maintenance-repair-v1";
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  serverId: Exclude<ServerId, "new_remote">;
  sourceRezzed: boolean;
  iceOrder: CardInstanceId[];
  rootOrder: CardInstanceId[];
  currentCost: { clicks: number; credits: number };
  creditsBeforeRepair: number;
  actionsBeforeRepair: number;
} & (
  | { complete: false; reason: "hidden_runner_background" }
  | {
      complete: true;
      creditsAfterRepair: number;
      actionsAfterRepair: number;
      activeIceBefore: CorpRepairedActiveIceFact[];
      activeIceAfter: CorpRepairedActiveIceFact[];
    }
);
