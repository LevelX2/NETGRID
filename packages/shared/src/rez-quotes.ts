import type { CardInstanceId, CardDefinitionId } from "./identifiers";
import type { ServerId } from "./server-ids";
import type { VisibleEffectiveIceRunQuote } from "./ice-quotes";

export type VisibleMandatoryCorpRezCosts = {
  agendaPoints: number;
};

/**
 * Engine-certified effective rez-cost projection.
 *
 * Incomplete projections intentionally carry only their identity, server and
 * state-version binding. Consumers must not reconstruct missing costs from
 * printed card data.
 */
export type VisibleInstalledCorpRezCostQuoteBinding = {
  context: "installed";
  cardId: CardInstanceId;
  targetServerId: Exclude<ServerId, "new_remote">;
  projectedServerId: Exclude<ServerId, "new_remote">;
  expiresAtStateVersion: number;
};

export type VisiblePostInstallCorpRezCostQuoteBinding = {
  context: "post_install";
  cardId: CardInstanceId;
  targetServerId: ServerId;
  expiresAtStateVersion: number;
};

type VisibleCompleteCorpRezCostQuoteFields = {
  complete: true;
  projectedServerId: Exclude<ServerId, "new_remote">;
  /**
   * Printed/base credit component before public Engine modifiers.
   *
   * Consumers must still use `finalCredits` as the exact payment base. This
   * field exists to make every applied modifier auditable, not as a fallback.
   */
  baseCredits: number;
  /**
   * Exact credit payment after public Engine modifiers and before a certified
   * variable-rez parameter adds its own credits.
   */
  finalCredits: number;
  mandatoryAdditionalCosts: VisibleMandatoryCorpRezCosts;
  reductionSourceDefinitionIds?: CardDefinitionId[];
  increaseSourceDefinitionIds?: CardDefinitionId[];
};

export type VisibleVariableCorpRezCostParameter =
  | {
      kind: "x_strength";
      additionalCreditsPerValue: number;
      minValue: number;
      maxValue: number;
      minValueFinalCredits: number;
      maxValueFinalCredits: number;
      effectiveStrengthFromValue: true;
      traceLimitFromValue?: true;
    }
  | {
      kind: "x_counters";
      additionalCreditsPerValue: number;
      minValue: number;
      minValueFinalCredits: number;
      counterType: "deus";
    }
  | {
      kind: "paid_end_the_run_subroutines";
      additionalCreditsPerSubroutine: number;
      minSubroutines: number;
      minSubroutinesFinalCredits: number;
      firstEndTheRunSubroutineCount: number;
      firstEndTheRunFinalCredits: number;
      /** Corp-only run facts for exactly the quoted first paid stopping branch. */
      firstEndTheRunRunQuote?: VisibleEffectiveIceRunQuote;
    }
  | {
      kind: "alternate_subtype";
      baseSubtypes: string[];
      baseSubtypesFinalCredits: number;
      alternateSubtypes: string[];
      alternateSubtypesAdditionalCredits: number;
      alternateSubtypesFinalCredits: number;
    };

type VisibleFixedCorpRezCostQuoteFields =
  VisibleCompleteCorpRezCostQuoteFields & {
    costKind: "fixed";
    variableParameter?: never;
  };

type VisibleVariableCorpRezCostQuoteFields =
  VisibleCompleteCorpRezCostQuoteFields & {
    costKind: "variable";
    variableParameter: VisibleVariableCorpRezCostParameter;
  };

export type VisibleCorpRezCostQuote =
  | (VisibleInstalledCorpRezCostQuoteBinding & {
      complete: false;
    })
  | (VisibleInstalledCorpRezCostQuoteBinding &
      (
        | VisibleFixedCorpRezCostQuoteFields
        | VisibleVariableCorpRezCostQuoteFields
      ))
  | (VisiblePostInstallCorpRezCostQuoteBinding & {
      complete: false;
    })
  | (VisiblePostInstallCorpRezCostQuoteBinding &
      (
        | VisibleFixedCorpRezCostQuoteFields
        | VisibleVariableCorpRezCostQuoteFields
      ));
