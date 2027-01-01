import type { ServerId, RemoteServerId } from "./server-ids";
import type { CardInstanceId, CardDefinitionId, RunId } from "./identifiers";
import type { Side } from "./game-types";
import type { VisibleEffectiveIceRunQuote } from "./ice-quotes";
import type { VisibleCard } from "./visible-card";
import type { CounterDisplay } from "./counter-display";

export type VisibleServerRunProhibitedStatus = {
  id: string;
  kind: "run_prohibited";
  scope: "target_server";
  reason:
    | "required_corp_activity_during_latest_corp_turn_missing"
    | "access_prohibition_until_turn_end"
    | "different_fort_has_persistent_run_lock";
  permittedServerId?: Exclude<ServerId, "new_remote">;
  targetServerId: Exclude<ServerId, "new_remote">;
  /** Central access effects disclose their definition, never a hidden zone handle. */
  sourceCardInstanceId?: CardInstanceId;
  sourceDefinitionId?: CardDefinitionId;
  sourceAbilityId: string;
  sourceTitle: string;
  sourceSide: "corp";
};

export type VisibleServerCostModifierStatus = {
  id: string;
  kind: "cost_modifier";
  scope: "target_server";
  costKind: "corp_ice_install";
  operation: "increase" | "reduce";
  amount: number;
  targetServerId: Exclude<ServerId, "new_remote">;
  sourceCardInstanceId: CardInstanceId;
  sourceTitle: string;
  sourceSide: Side;
};

export type VisibleServerRunPaymentRestrictionStatus = {
  id: string;
  kind: "run_payment_restriction";
  scope: "target_server";
  restriction: "runner_stealth_bit_payment_sources";
  targetServerId: Exclude<ServerId, "new_remote">;
  sourceCardInstanceId: CardInstanceId;
  sourceTitle: string;
  sourceSide: "corp";
};

/** Public, server-scoped permission for a Corp to rez an unrezzed ICE during a run. */
export type VisibleServerDuringRunIceRezSupportStatus = {
  id: string;
  kind: "during_run_ice_rez_support";
  scope: "target_server";
  costModel: "half_rez_cost_rounded_down";
  target: "unrezzed_ice_on_this_fort";
  limit: "once_per_run_per_source";
  targetServerId: Exclude<ServerId, "new_remote">;
  sourceCardInstanceId: CardInstanceId;
  sourceTitle: string;
  sourceSide: "corp";
};

export type VisibleServerStatus =
  | VisibleServerRunProhibitedStatus
  | VisibleServerCostModifierStatus
  | VisibleServerRunPaymentRestrictionStatus
  | VisibleServerDuringRunIceRezSupportStatus
  | {
      id: string;
      kind: "ice_strength_reduction_for_turn";
      scope: "target_server";
      targetServerId: "rd";
      amount: number;
      sourceTitle: string;
      sourceSide: "runner";
    };

/** Corp-private agenda placement fact independent of the current action window. */
export type VisibleCorpAgendaRootPlacement = Readonly<{
  serverId: RemoteServerId;
  stateVersion: number;
  canReceiveAgenda: boolean;
  /** True only when the agenda consumes installed assets at this fort. */
  replacesAssets: boolean;
}>;

/** Corp-private fixed-rez projections for the current fort and state. */
export type VisibleCorpRemoteRezPlanning = Readonly<{
  stateVersion: number;
  serverId: Exclude<ServerId, "new_remote">;
  iceOrder: readonly CardInstanceId[];
}> &
  (
    | Readonly<{ kind: "independent" }>
    | Readonly<{
        kind: "projected";
        complete: boolean;
        paths: readonly Readonly<{
          minimumStartingCredits: number;
          corpBidCreditsAfterRez: number;
          rezzedIce: readonly VisibleEffectiveIceRunQuote[];
        }>[];
      }>
  );

export type VisibleServers = Array<{
  id: Exclude<ServerId, "new_remote">;
  label: string;
  ice: VisibleCard[];
  root: VisibleCard[];
  /** Installed Archives upgrades. The Archives root field lists discards. */
  archivesInstalledRoot?: VisibleCard[];
  corpAgendaRootPlacement?: VisibleCorpAgendaRootPlacement;
  corpRemoteRezPlanning?: VisibleCorpRemoteRezPlanning;
  /** Current visible alternatives for a future normal Remote breach. */
  runnerScoringRemoteTrashQuote?: {
    stateVersion: number;
    serverId: Exclude<ServerId, "new_remote">;
    alternatives: {
      removedSourceIds: CardInstanceId[];
      runnerCreditCost: number;
      maxAdvancement: number;
    }[];
  };
  /** Runner-only lower bound from public active/persisted server modifiers; excludes hidden agenda self-costs. */
  runnerAgendaStealCostQuote?: {
    stateVersion: number;
    serverId: Exclude<ServerId, "new_remote">;
    minimumCreditCost: number;
    complete: true;
  };
  counterDisplays?: CounterDisplay[];
  statuses?: VisibleServerStatus[];
  /** Corp-only independence of the remaining fixed rez branches.
   * In server order through the approached ICE. No future action is promised. */
  corpApproachRezComposition?: {
    stateVersion: number;
    runId: RunId;
    serverId: Exclude<ServerId, "new_remote">;
    layers: { ice: CardInstanceId; credits: number | null }[];
  };
  /** Corp-private proof that fixed rez branches compose in this Archives window. */
  corpArchivesFixedRezComposition?: {
    stateVersion: number;
    iceOrder: CardInstanceId[];
    /** Upper bound on total ICE rez spending in the direct post-cleanup run. */
    rezCreditCeiling?: number;
  };
  /** Corp-private current-turn quote; assumes unchanged installed sources. */
  corpAdvancePlanQuote?: {
    schemaVersion: "corp-basic-advance-plan-v2";
    stateVersion: number;
    serverId: Exclude<ServerId, "new_remote">;
    basicCreditCosts: number[];
    assumedActiveSourceCardIds: CardInstanceId[];
    rewards: Array<{
      sourceCardId: CardInstanceId;
      amount: number;
      /** Per-source price at 1..N active copies of this definition in this fort. */
      creditsByActiveCopies: number[];
      rez?: { actionId: string; credits: number };
    }>;
  };
}>;
