import type { CardInstanceId } from "./identifiers";
import type { LegalAction } from "./legal-actions";

export type DamageControlReaction =
  | { kind: "runner_trashed_node"; sourceId: CardInstanceId }
  | {
      kind: "runner_ice_trash_attempt";
      iceId: CardInstanceId;
      operation: LegalAction;
      temporary?: true;
      continueEncounterAfterTrash?: true;
      visibility?: "overwrite" | "preserve";
    };
