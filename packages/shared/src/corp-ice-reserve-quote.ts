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
  context:
    | "install"
    | "rez"
    | "prepare"
    | "resolve"
    | "repair"
    | "score_prepare"
    | "turn_install";
  serverId: string | null;
  capacity: number;
  availability: "installed" | "corp_score_area";
  preparation: "action" | "on_score";
  installWindow:
    | "before_successful_run_finalizes_on_this_fort"
    | "start_of_owner_turn";
  installDiscount: number;
  prepareActions: number;
  currentCredits: number;
  currentClicks: number;
  targets: Array<
    {
      targetId: string;
      serverId: string;
      targetDefinitionId: number;
      optionId: string | null;
      /** Corp-private origin of an exact scored preparation offer. */
      sourceZone?: "hq" | "archives";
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
