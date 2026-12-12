import type { CardDefinitionId, CardInstanceId, RunId } from "./identifiers";
import type { ServerId } from "./server-ids";

export type CorpTrashProtectionQuote = {
  schemaVersion: "corp-trash-protection-v1";
  visibility: "corp_private";
  assumption: "same_fort_after_paid_install_and_rez";
  actionId: string;
  stateVersion: number;
  runId: RunId | null;
  sourceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  serverId: Exclude<ServerId, "new_remote">;
  context: "install" | "rez";
  rootOrder: CardInstanceId[];
  hqOrder: CardInstanceId[];
  /** R&D contents are not inspected, even for the Corp. */
  storedRd: "unknown" | "not_applicable";
} & (
  | { complete: false; reason: string }
  | {
      complete: true;
      currentCredits: number;
      currentClicks: number;
      remainingRezCredits: number;
      receivers: Array<{
        cardId: CardInstanceId;
        definitionId: CardDefinitionId;
        zone: "hq" | "serverRoot";
        beforeCredits: number;
        afterCredits: number;
      }>;
    }
);
