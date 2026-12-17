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
  CardConditionalSubroutineModifierImplementation,
  CardAgendaDifficultyModifierImplementation,
  CardBreakAbilityUseCostModifierImplementation,
  CardRunnerCorpTrashProhibition,
  CardRunnerMandatoryRunAction,
  CardBreakSubroutineCostModifierImplementation,
  CardHandSizeModifierImplementation,
  CardScoredRunStartTagTollModifier,
  CardIceStrengthModifierImplementation,
  CardIcebreakerStrengthModifierImplementation,
  CardInstallCostModifierImplementation,
  CardRunnerInstallCostModifierImplementation,
  CardMemoryUnitsModifierImplementation,
  CardMaintenanceRepairCostModifierImplementation,
  CardBasicAdvanceCostModifierImplementation,
  CardNewDataFortCreationLockModifierImplementation,
  CardRezCostModifierImplementation,
  CardStealCostModifierImplementation,
  CardTrashCostModifierImplementation,
} from "./definition-modifier-contracts";

export type CardModifierImplementation =
  | CardBasicAdvanceCostModifierImplementation
  | CardMaintenanceRepairCostModifierImplementation
  | CardRezCostModifierImplementation
  | CardInstallCostModifierImplementation
  | CardRunnerInstallCostModifierImplementation
  | CardNewDataFortCreationLockModifierImplementation
  | CardStealCostModifierImplementation
  | CardIceStrengthModifierImplementation
  | CardIcebreakerStrengthModifierImplementation
  | CardAdditionalSubroutineModifierImplementation
  | CardConditionalSubroutineModifierImplementation
  | CardHandSizeModifierImplementation
  | CardScoredRunStartTagTollModifier
  | CardMemoryUnitsModifierImplementation
  | CardAgendaDifficultyModifierImplementation
  | CardTrashCostModifierImplementation
  | CardBreakSubroutineCostModifierImplementation
  | CardRunnerCorpTrashProhibition
  | CardRunnerMandatoryRunAction
  | CardBreakAbilityUseCostModifierImplementation
  | CardAccessCountModifierImplementation;

export type CardAbilityImplementation =
  | OnPlayCardAbilityImplementation
  | ActivatedCardAbilityImplementation;
