import type { CardDefinitionId, CardInstanceId } from "./identifiers";
import type { ServerId } from "./server-ids";

export type RestrictedRunGrantTarget =
  | { kind: "servers"; serverIds: readonly Exclude<ServerId, "new_remote">[] }
  | { kind: "subsidiary_fort" }
  | { kind: "any_fort" };

/** An already paid, unspent action for the Runner's current turn. */
export type RunnerRestrictedRunGrant = {
  sourceCardId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  turnSerial: number;
  target: RestrictedRunGrantTarget;
  effect:
    | {
        kind: "accessed_ice_installation";
        breakerDefinitionId: CardDefinitionId;
      }
    | {
        kind: "no_access_trash";
        paidResourceDefinitionId: CardDefinitionId;
      }
    | { kind: "one_free_stored_access_trash" }
    | {
        kind: "cannot_break_nontrace_damage_subroutines";
        paidHardwareDefinitionId: CardDefinitionId;
      };
};
