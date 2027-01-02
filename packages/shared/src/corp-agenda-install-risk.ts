import type { PlayerView } from "./player-view";
import type { RemoteServerId } from "./server-ids";
import type { CorpRunnerWindowRiskProjection } from "./corp-action-risk-projection";

export const CORP_AGENDA_INSTALL_RISK_VERSION =
  "corp-agenda-install-risk-v1" as const;

/** Conditional native transition, never a set of future executable actions. */
export type CorpAgendaInstallRiskProjection = Readonly<{
  schemaVersion: typeof CORP_AGENDA_INSTALL_RISK_VERSION;
  stateVersion: number;
  actionId: string;
  agendaCardId: string;
  targetServerId: string;
}> &
  (
    | Readonly<{
        complete: true;
        projectedServerId: string;
        projectedView: Omit<PlayerView, "legalActions" | "publicEvents">;
        runnerWindow: CorpRunnerWindowRiskProjection;
      }>
    | Readonly<{
        complete: false;
        reason:
          | "invalid_action_binding"
          | "native_installation_rejected"
          | "information_boundary"
          | "pending_resolution"
          | "installation_did_not_remain_at_target";
      }>
  );

export const CORP_AGENDA_INSTALL_REVIEW_VERSION =
  "corp-agenda-install-review-v1" as const;

/** Internal position reviews only. One ordinary installation without
 * replacement, restricted payment, debt, discard or an intervening choice.
 * The next Runner window still carries its entire board. */
export type CorpAgendaInstallReview =
  | CorpAgendaInstallRiskProjection
  | CorpDirectAgendaInstall;

export type CorpDirectAgendaInstall = Readonly<{
  schemaVersion: typeof CORP_AGENDA_INSTALL_REVIEW_VERSION;
  stateVersion: number;
  actionId: string;
  agendaCardId: string;
  targetServerId: string;
  complete: true;
  projectedServerId: RemoteServerId;
  installation: Readonly<{
    stateVersion: number;
    agenda: PlayerView["own"]["gripOrHq"][number];
    hqIds: readonly string[];
    own: Pick<PlayerView["own"], "clicks" | "credits">;
  }>;
  runnerWindow: Readonly<{
    complete: true;
    additionalActions: 1;
    projectedView: Omit<PlayerView, "legalActions" | "publicEvents">;
  }>;
}>;
