import type { VisibleCard } from "./visible-card";
import type { CardDefinitionId, CardInstanceId } from "./identifiers";
import type { VisibleEffectiveIceRunQuote } from "./ice-quotes";
import type { VisibleCorpIcePostRezRunQuote } from "./encounter-quotes";
import type {
  VisibleCorpRezCostQuote,
  VisibleMandatoryCorpRezCosts,
} from "./rez-quotes";
import type { ServerId } from "./server-ids";

/** One exact layer on the post-install board. Unrezzed layers are independent
 * fixed-rez branches, never a claim that all layers can be rezzed together. */
export type VisibleCorpIcePostInstallFortIce = VisibleCard & {
  known: true;
  definitionId: CardDefinitionId;
  type: "ice";
} & (
    | {
        rezzed: true;
        effectiveRunQuote: VisibleEffectiveIceRunQuote;
      }
    | {
        rezzed: false;
        effectivePostRezRunQuote: Extract<
          VisibleCorpIcePostRezRunQuote,
          { complete: true }
        >;
        effectiveRezCostQuote: Extract<
          VisibleCorpRezCostQuote,
          { complete: true; costKind: "fixed" }
        >;
      }
  );

/** Engine proof about these exact fixed layer branches, not a payment plan. */
export type VisibleCorpIcePostInstallRezComposition =
  | { status: "independent_fixed_branches" }
  | {
      status: "not_certified";
      reason:
        | "relative_ice_dependency"
        | "rez_lifecycle_dependency"
        | "modifier_dependency"
        | "additional_rez_cost_dependency"
        | "unmodeled_card_mechanics"
        | "unmodeled_state_dependency"
        | "hidden_background_source"
        | "non_fixed_run_facts";
    };

/**
 * Corp-private complete fort projection after this exact outer ICE install.
 * Every layer is recomputed on the same post-install board, including hidden
 * Corp ICE. Variable rez choices and unsupported projections remain incomplete;
 * consumers must never substitute the current board's older layer quotes.
 */
export type VisibleCorpIcePostInstallFortRunQuote = {
  schemaVersion: 1;
  context: "post_install_fort";
  actionId: string;
  cardId: CardInstanceId;
  iceDefinitionId: CardDefinitionId;
  targetServerId: ServerId;
  projectedServerId: Exclude<ServerId, "new_remote">;
  expiresAtStateVersion: number;
  /** Canonical server order, innermost to outermost, including the new ICE. */
  iceOrder: CardInstanceId[];
} & (
  | {
      complete: true;
      ice: VisibleCorpIcePostInstallFortIce[];
      rezComposition: VisibleCorpIcePostInstallRezComposition;
    }
  | {
      complete: false;
      unavailableIceId: CardInstanceId | null;
      reason:
        | "ice_identity_unavailable"
        | "variable_rez_choice_required"
        | "rez_payment_choice_required"
        | "on_rez_lifecycle_projection_required"
        | "on_install_lifecycle_projection_required"
        | "install_payment_projection_unavailable"
        | "install_trigger_projection_required"
        | "active_run_context"
        | "hidden_background_source"
        | "pending_choice"
        | "rez_cost_projection_unavailable"
        | "effective_run_projection_unavailable";
    }
);

/** Corp-private current-action projection. Never forwarded into PublicEvents. */
export type VisibleCorpIceSourceRezChoice =
  | { kind: "x_strength"; value: number }
  | { kind: "x_counters"; value: number }
  | { kind: "paid_end_the_run_subroutines"; subroutineCount: number }
  | { kind: "alternate_subtype"; selectedSubtypes: string[] };

export type VisibleCorpIcePostInstallSourceRezFortIce = VisibleCard & {
  known: true;
  definitionId: CardDefinitionId;
  type: "ice";
  rezzed: true;
  effectiveRunQuote: VisibleEffectiveIceRunQuote;
};

/** Receipt is bound to the current install, never to an invented future action. */
export type VisibleCorpIcePostInstallSourceRezReceipt = {
  actionId: string;
  cardId: CardInstanceId;
  iceDefinitionId: CardDefinitionId;
  targetServerId: ServerId;
  projectedServerId: Exclude<ServerId, "new_remote">;
  expiresAtStateVersion: number;
  credits: number;
  mandatoryAdditionalCosts: VisibleMandatoryCorpRezCosts;
  /** null is exclusively the fixed-price branch, never a chosen variable. */
  variableRezChoice: VisibleCorpIceSourceRezChoice | null;
};

/** Separate bounded future branches: install, then exactly one source rez.
 * A source-only scope can preserve other unrezzed ICE without claiming their
 * future rez effects. The funding precondition does not assert affordability. */
export type VisibleCorpIcePostInstallSourceRezBranchesQuote = {
  schemaVersion: 1;
  context: "post_install_source_rez_branches";
  actionId: string;
  cardId: CardInstanceId;
  iceDefinitionId: CardDefinitionId;
  targetServerId: ServerId;
  projectedServerId: Exclude<ServerId, "new_remote">;
  expiresAtStateVersion: number;
  iceOrder: CardInstanceId[];
} & (
  | {
      complete: true;
      /** Exact subset, independent of an uncertified joint-rez composition. */
      sourceOnlyScope?: "preserve_unrezzed_siblings";
      /** Actual paid install snapshot; sibling rez states are preserved. */
      installedIce: Array<
        | VisibleCorpIcePostInstallSourceRezFortIce
        | (VisibleCard & {
            known: true;
            definitionId: CardDefinitionId;
            type: "ice";
            rezzed: false;
          })
      >;
      branches: Array<{
        sourceRez: VisibleCorpIcePostInstallSourceRezReceipt;
        funding: {
          kind: "minimum_credit_precondition";
          availableCreditsAfterInstall: number;
          requiredAdditionalCredits: number;
          creditsBeforeSourceRez: number;
          creditsAfterSourceRez: number;
          creditGainOnSourceRez: number;
        };
        ice: Array<
          | VisibleCorpIcePostInstallSourceRezFortIce
          | (VisibleCard & {
              known: true;
              definitionId: CardDefinitionId;
              type: "ice";
              rezzed: false;
            })
        >;
      }>;
    }
  | {
      complete: false;
      unavailableIceId: CardInstanceId | null;
      reason:
        | Extract<
            VisibleCorpIcePostInstallFortRunQuote,
            { complete: false }
          >["reason"]
        | "other_ice_unrezzed"
        | "source_variable_rez_required"
        | "mandatory_rez_cost_projection_required"
        | "unsupported_source_branch";
    }
);

/** Corp-private current-action projection. Never forwarded into PublicEvents. */
export type CorpMobileIceMoveQuote = {
  schemaVersion: "corp-mobile-ice-move-v2";
  stateVersion: number;
  actionId: string;
  sourceIceInstanceId: string;
  sourceServerId: string;
  targetServerId: string;
  corpGeneralCreditsBeforeMove: number;
  corpCreditsAfterMove: number;
  continuation: {
    requiresRez: boolean;
    rezCredits: number;
    mandatoryAgendaPoints: number;
    corpCreditsAfterDefense: number;
    corpGeneralCreditsAfterDefense: number;
    corpAgendaPointsAfterDefense: number;
  };
  beforeIce: VisibleCard[];
  afterIce: VisibleCard[];
};

/** Corp-private current-action projection. Never forwarded into PublicEvents. */
export type CorpTemporaryIceStrengthPulseQuote = {
  schemaVersion: 1;
  kind: "prepare_rez" | "activate";
  stateVersion: number;
  actionId: string;
  sourceCardInstanceId: CardInstanceId;
  sourceDefinitionId: CardDefinitionId;
  targetIceInstanceId: CardInstanceId | null;
  targetServerId: Exclude<ServerId, "new_remote"> | null;
  capabilityKey: string;
  sourceTrashed: true;
  expires: "turn_end";
  turnSerial: number;
  pulseCredits: number;
  sourceRezCredits: number;
} & (
  | { complete: false; reason: string }
  | {
      complete: true;
      iceRezCredits: number;
      corpCreditsAfterDefense: number;
      corpGeneralCreditsAfterDefense: number;
      corpAgendaPointsAfterDefense: number;
      remoteProgramAgendaCanEndGameAfterAccess: boolean;
      beforeIce: VisibleCard;
      afterIce: VisibleCard;
    }
);
