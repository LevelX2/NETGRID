import type { CardInstanceId, CardDefinitionId } from "./identifiers";
import type { TimingPointId } from "./game-types";

/** Count-only upper bounds across the current effect's finite installation choices.
 * No card identities from future draws and no future LegalActions are projected. */
export type CorpDrawHorizonQuote = {
  schemaVersion: "corp-draw-horizon-v1";
  actionId: string;
  stateVersion: number;
  timingPoint: TimingPointId;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
} & (
  | {
      complete: true;
      grossDrawCountMaximum: number;
      netDeckConsumptionMaximum: number;
      netHandDeltaMaximum: number;
      mandatoryBaseDrawCountMaximum: number;
      mandatoryGrossDrawCountMaximum: number;
      mandatoryVirusDrawCountMaximum: number;
    }
  | {
      complete: false;
      reason:
        | "installation_response_required"
        | "installation_changed_draw_pile"
        | "projection_branch_limit";
    }
);
