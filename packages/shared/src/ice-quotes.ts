import type { LastIcePassageConditionQuote } from "./run-state";
import type {
  SubroutineType,
  TraceSuccessEffect,
  MaintenanceEntryCostDefinition,
} from "./card-definitions";
import type { DamageType } from "./game-types";
import type { CardDefinitionId, CardInstanceId, RunId } from "./identifiers";

export type VisibleEffectiveSubroutine = {
  /** Public printed origin, independent of copies and the current slot. */
  textSource?: { definitionId: CardDefinitionId; printedIndex: number };
  lastPassageCondition?: LastIcePassageConditionQuote;
  runnerIcebreakerCounterConditionMet?: boolean;
  randomEndRunSuccesses?: number;
  dieReward?: {
    dieFaces: 6;
    creditOnResults: readonly number[];
    creditAmount: number;
    drawAmount: number;
  };
  programTarget?: "faceup_runner_controlled_programs";
  eligibleProgramTargetCount?: number;
  firstOutermostRewindAvailable?: boolean;
  publicHostedIceForProgramTrash?: number;
  runnerSelectedTrashTargetType?: "program" | "hardware";
  id: string;
  type: SubroutineType;
  amount?: number;
  /** Public damage type for an effective visible damage subroutine. */
  damageType?: DamageType;
  /** Public prevention rule for effective visible damage; absent means true. */
  preventable?: boolean;
  /** One damage subroutine also ends the run when it resolves. */
  endRunAfterDamage?: true;
  traceLimit?: number;
  /** Public surcharge for breaking this specific effective subroutine. */
  additionalBreakCost?: number;
  /** This routine can still resolve or be prevented, but cannot be broken. */
  runnerBreakProhibited?: true;
  runFutureStrengthCancelPaymentAmount?: number;
  traceSuccessEffect?: TraceSuccessEffect;
  deflectorTarget?: "archives" | "any_data_fort" | "subsidiary_data_fort";
  deflectorCost?: number;
  deflectorAutoBreakIfNoTarget?: boolean;
  breakTags?: readonly string[];
  modes?: readonly {
    id: string;
    costs: readonly MaintenanceEntryCostDefinition[];
    subroutine: VisibleEffectiveSubroutine;
  }[];
  sourceDefinitionId?: CardDefinitionId;
  sourceTitle?: string;
  dynamicSourceKind?:
    | "additional_subroutine"
    | "run_duration_additional_subroutine";
  unbrokenRunEffect?: {
    addsFutureEndTheRunSubroutines?: number;
    increasesFutureBreakCostPerSubroutine?: number;
    increasesFutureIceStrength?: number;
    preventsFutureBreaking?: boolean;
    addsFutureEncounterCost?: number;
    preventsJackOut?: boolean;
    causesDamageOrProgramTrash?: boolean;
    createsRunLockOrActionTax?: number;
  };
};

export type VisibleConditionalEncounterEffect =
  | {
      kind: "corp_paid_add_end_the_run_subroutine";
      creditCost: number;
    }
  | {
      kind: "random_encounter_subtype";
      dieFaces: 6;
      subtypesByPair: readonly ["sentry", "wall", "code_gate"];
    }
  | {
      kind: "random_encounter_run_end";
      diceCount: number;
      dieFaces: 6;
      endingFaceCount: number;
    }
  | {
      kind: "random_strength_or_derez_auto_pass";
      dieFaces: 6;
      autoPassResult: 6;
      maxStrengthBonus: number;
    };

/** Public geometry bound to the quoted ICE, without hidden outer ICE identities. */
export type IceEncounterGeometry =
  | { kind: "installed"; outerIceCount: number }
  | { kind: "temporary" };

export type VisibleEffectiveIceRunQuote = {
  /** Exact current receipt or explicitly conditional entry using the same board. */
  preparedIceEncounter?: {
    assumption: "same_installations_at_first_target_encounter";
    stateVersion: number;
    boundRunId: RunId | null;
    sources: Array<{
      sourceCardInstanceId: CardInstanceId;
      sourceDefinitionId: CardDefinitionId;
      amount: number;
      createdAtStateVersion: number;
    }>;
  };
  installedCardEncounter?: {
    assumption: "current_encounter" | "same_installed_cards_at_entry";
    stateVersion: number;
    sourceCardInstanceId: CardInstanceId;
    sourceDefinitionId: CardDefinitionId;
    installedCount: number;
    value: number;
  };
  conditionalIcebreakerStrength?: import("./conditional-icebreaker-strength-quote").ConditionalIcebreakerStrengthQuote;
  /** Exact current-encounter rule, never carried into a later encounter. */
  runnerStrengthReductionsIgnored?: true;
  iceInstanceId: CardInstanceId;
  iceDefinitionId: CardDefinitionId;
  effectiveStrength: number;
  /** Unrezzed and maintained outer ICE count; temporary encounters have no installed position. */
  iceGeometry?: IceEncounterGeometry;
  /** Public current-board strength with encounter-only modifiers applied; no lifecycle simulation. */
  encounterStrength?: number;
  subroutines: VisibleEffectiveSubroutine[];
  breakSubroutineAdditionalCostPerSubroutine?: number;
  breakSubroutineCostSourceDefinitionIds?: CardDefinitionId[];
  breakSubroutineCostSourceTitles?: string[];
  /** Positions of unconditional run-duration sources in the same attribution rows. */
  breakSubroutineRunDurationSourceIndexes?: number[];
  encounterTemporaryTraceCredits?: number;
  conditionalEncounterEffects?: VisibleConditionalEncounterEffect[];
};

/** The Engine selects the future proof from the actual existing rez flags.
 * A missing/incomplete proof never authorizes a different domain. */
export type VisibleCorpIcePostInstallRezQuoteDomain =
  | "single_source_rez"
  | "joint_rez_composition";
