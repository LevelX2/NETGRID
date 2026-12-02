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
    regularCreditBidLimit?: number;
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
