import type { AbilityRef } from "./card-definitions";
import type { CardInstanceId } from "./identifiers";
import type { Side, TimingPointId } from "./game-types";
import type { ServerId } from "./server-ids";

export type Cost = {
  trashInstalledCardId?: CardInstanceId;
  derezCardId?: CardInstanceId;
  maintenanceSourceCardId?: CardInstanceId;
  returnProgramToGripCardId?: CardInstanceId;
  clicks?: number;
  credits?: number;
};

export type ChoiceRequirement = {
  choiceId: string;
  minSelections: number;
  maxSelections: number;
  optionIds: string[];
};

export type TargetRequirement = {
  id: string;
  kind: "card" | "server" | "subroutine" | "side";
  zoneScope?: string[];
  side?: Side;
  visibility?: "known_to_actor" | "public" | "engine_only";
  allowedServers?: ServerId[];
  sourceIceRef?: CardInstanceId;
  targetCardRef?: CardInstanceId;
  allowedSides?: Side[];
};

/** The exact encounter scope and array indexes in the current offer. */
export type EncounterActionTargets = {
  encounterSubroutineIds?: readonly string[];
  encounterRemainingSubroutineIds?: readonly string[];
  subroutineIndexes?: readonly number[];
  payOrEndRunSubroutineIndexes?: readonly number[];
  payOrTrashProgramSubroutineIndexes?: readonly number[];
};

/** Private execution receipt for a suspended paid breaker action. Planning and
 * presentation quotes do not survive into the continuation. */
export type PaidBreakerActionReceipt = EncounterActionTargets & {
  actionId: string;
  side: "runner";
  type: "break_subroutine";
  label: string;
  source: CardInstanceId | "basic_action" | "game_rule";
  timingPoint: TimingPointId;
  costs: Cost[];
  targetRequirements: TargetRequirement[];
  choiceRequirements?: ChoiceRequirement[];
  abilityRef?: AbilityRef;
  effectRef?: string;
  visibility: "public" | "private_to_actor";
  expiresAtStateVersion: number;
  payload: Record<string, string | number | boolean>;
};
