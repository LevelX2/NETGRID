/**
 * Defines top-level CardSpec ability and modifier unions.
 *
 * This module is declarative only: it must not execute effects, query
 * GameState, or contain concrete card IDs.
 */
import type {
  ActivatedCardAbilityImplementation,
  OnPlayCardAbilityImplementation,
} from "./definition-ability-contracts";
import type {
  CardAccessCountModifierImplementation,
  CardAdditionalSubroutineModifierImplementation,
  CardEncounterSubroutineModifierImplementation,
  CardAgendaDifficultyModifierImplementation,
  CardBreakAbilityUseCostModifierImplementation,
  CardBreakSubroutineCostModifierImplementation,
  CardHandSizeModifierImplementation,
  CardIceStrengthModifierImplementation,
  CardInstallCostModifierImplementation,
  CardRunnerInstallCostModifierImplementation,
  CardMemoryUnitsModifierImplementation,
  CardMaintenanceRepairCostModifierImplementation,
  CardNewDataFortCreationLockModifierImplementation,
  CardRezCostModifierImplementation,
  CardStealCostModifierImplementation,
  CardTrashCostModifierImplementation,
} from "./definition-modifier-contracts";

export type CardModifierImplementation =
  | CardMaintenanceRepairCostModifierImplementation
  | CardRezCostModifierImplementation
  | CardInstallCostModifierImplementation
  | CardRunnerInstallCostModifierImplementation
  | CardNewDataFortCreationLockModifierImplementation
  | CardStealCostModifierImplementation
  | CardIceStrengthModifierImplementation
  | CardAdditionalSubroutineModifierImplementation
  | CardEncounterSubroutineModifierImplementation
  | CardHandSizeModifierImplementation
  | CardMemoryUnitsModifierImplementation
  | CardAgendaDifficultyModifierImplementation
  | CardTrashCostModifierImplementation
  | CardBreakSubroutineCostModifierImplementation
  | CardBreakAbilityUseCostModifierImplementation
  | CardAccessCountModifierImplementation;

export type CardAbilityImplementation =
  | OnPlayCardAbilityImplementation
  | ActivatedCardAbilityImplementation;
