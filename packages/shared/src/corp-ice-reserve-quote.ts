import type { CorpBoardRunProjection } from "./corp-board-run-projection";
import type { RunId } from "./identifiers";

/** Actor-private conditional same-board projection, never a future offer. */
export type CorpIceReserveQuote = {
  schemaVersion: "corp-ice-reserve-v1";
  visibility: "corp_private";
  assumption: "same_board_after_reserve_install_and_separate_rez";
  actionId: string;
  stateVersion: number;
  runId: RunId | null;
  choiceId: string | null;
  sourceId: string;
  sourceDefinitionId: number;
  capabilityId: number;
  context: "install" | "rez" | "prepare" | "resolve" | "repair";
  serverId: string;
  installDiscount: number;
  prepareActions: number;
  currentCredits: number;
  currentClicks: number;
  targets: Array<
    {
      targetId: string;
      targetDefinitionId: number;
      optionId: string | null;
    } & (
      | { complete: false; reason: string }
      | {
          complete: true;
          currentCredits: number;
          conditionalCredits: number;
          conditionalActions: number;
          installCredits: number;
          rezCredits: number;
          before: CorpBoardRunProjection;
          after: CorpBoardRunProjection;
        }
    )
  >;
};
