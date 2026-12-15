import type { CardDefinitionId, CardInstanceId } from "./identifiers";

/** Conditional prices after the offered installation; this certifies no future run or access. */
export type RunnerTrashCostReductionQuote = {
  schemaVersion: 1;
  actionId: string;
  stateVersion: number;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  assumption: "native_source_install_then_public_installed_targets";
} & (
  | { complete: false; reason: "installation_response_required" }
  | {
      complete: true;
      sourceCost: { clicks: number; credits: number };
      creditsAfterInstall: number;
      clicksAfterInstall: number;
      receivers: Array<{
        cardId: CardInstanceId;
        definitionId: CardDefinitionId;
        serverId: string;
        beforeCredits: number;
        afterCredits: number;
      }>;
    }
);
