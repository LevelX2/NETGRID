import type {
  CardDefinitionId,
  TraceRulesProfile,
  VisibleEffectiveIceRunQuote,
} from "./index";

/** Public current-board facts for one exclusive printed mode. No future Action
 * or opponent private zone is represented. Bids quote a regular-credit route;
 * later trace offers still own actual payment and revalidation.
 */
export type VisiblePrintedSubroutineModeOutcomeQuote = {
  sourceMaintenance: boolean;
  repairCost?: { actions: number; credits: number };
  followingIce: Array<{
    instanceId: string;
    definitionId: CardDefinitionId;
    strength: number;
    subtypes: string[];
    effectiveRunQuote: VisibleEffectiveIceRunQuote;
  }>;
  trace?: {
    profile: TraceRulesProfile;
    corpBaseStrength: number;
    /** General money after the mode's costs and completed automatic income. */
    regularCreditBalance?: number;
    regularCreditBidLimit?: number;
    /** Automatic mode income is not numeric until its real replacement choice resolves. */
    fundingUnknownReason?: "credit_gain_replacement_choice_required";
    responseKnown: boolean;
    responseUnknownReason?:
      | "hidden_runner_support"
      | "additional_trace_response";
    runnerMaximumStrength?: number;
    guaranteedSuccessBid?: number;
    automaticSuccess: boolean;
    automaticAdditionalTags: number;
  };
};
