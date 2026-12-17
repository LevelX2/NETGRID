import type { InstalledIceTrashAttempt } from "./installed-ice-trash-attempt";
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
      /** Golden Master already offered this attempt; resume only once DCC settles. */
      afterGoldenMaster?: InstalledIceTrashAttempt;
      visibility?: "overwrite" | "preserve";
    };
