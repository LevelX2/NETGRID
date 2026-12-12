import type { AiCardHint } from "../ai-hint-contracts";
import type { listPlanningCardsWithFacts } from "@netgrid/cards/planning";

export type ClosedMechanicalHintOverlay = {
  effects: NonNullable<AiCardHint["effects"]>;
  conditions: NonNullable<AiCardHint["conditions"]>;
  functionSignals: string[];
  tacticSignals: string[];
  roles: string[];
  remoteRole?: NonNullable<AiCardHint["remoteRole"]>;
};

export type PlanningEntry = ReturnType<
  typeof listPlanningCardsWithFacts
>[number];

export type PlanningAbility = NonNullable<
  PlanningEntry["planning"]["engine"]["abilities"]
>[number];

export type PlanningEffect = PlanningAbility["effects"][number];

export type GenericTypedHintOverlay = Pick<
  ClosedMechanicalHintOverlay,
  "effects" | "conditions" | "functionSignals"
> & {
  targetProfiles: NonNullable<AiCardHint["targetProfiles"]>;
};

export type PlanningVirusCounterScope = NonNullable<
  NonNullable<
    PlanningEntry["planning"]["engine"]["virusCounter"]
  >["addOnSuccessfulRun"]
>["counterScope"];
