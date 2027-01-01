import type { CorpFundedRemoteAccessRiskNeed } from "../../runtime/corp-funded-score-protection";
import type {
  RemoteDoctrineProfile,
  RemoteProtectionTarget,
  RemotePurpose,
} from "../../remote-doctrine-profile";
import type { CorpRemoteMaturityAssessment } from "../../runtime/corp-remote-maturity-assessment";
export const STRATEGIC_SCORE_REMOTE_PROJECT_ID =
  "strategic-score-remote" as const;

export type CorpRemoteSiteObservation =
  | { gate: "opening" | "no_doctrine" | "no_demand" }
  | {
      gate: "open";
      policy: "retained" | "lease" | "reuse" | "new" | "competing";
      target: string;
      lease: string | null;
      need: string | null;
      capability: CorpRemoteProjectNeed["capability"] | null;
      cadenceOpen: boolean;
      band: RemoteProtectionTarget;
      sites: {
        server: string;
        capacity:
          | "new"
          | ReturnType<typeof import("./scoring-remote-sites").remoteCapacity>;
        leaseProjects: string[];
        competingProjects?: readonly string[];
        retained: boolean;
        placement: "new" | "lease" | "reusable" | "occupied" | "uncertified";
        maturity: CorpRemoteMaturityAssessment | null;
      }[];
    };

export type CorpRemoteProjectNeed = Readonly<{
  needId: string;
  parentProjectId: typeof STRATEGIC_SCORE_REMOTE_PROJECT_ID;
  targetServerId: string;
  observedAtStateVersion: number;
  capability: "improve_remote_protection_path" | "credits";
  minimum: number;
}>;

export type ScoreConsumerSupportState =
  | Readonly<{ kind: "executable" }>
  | Readonly<{
      kind: "awaiting_remote_protection";
      agendaInstanceId: string;
      targetServerId: string;
      protectionNeedId: string;
    }>
  | Readonly<{
      kind: "awaiting_funding";
      parentNeedId: string;
      targetCredits: number;
    }>
  | Readonly<{
      kind: "replan_required";
      reasonCode: string;
    }>;

export type ScoreConsumer = Readonly<{
  projectId: string;
  serverId?: string;
  agendaInstanceId?: string;
  protectionNeed?: Pick<
    CorpFundedRemoteAccessRiskNeed,
    "needId" | "parentProjectId" | "targetServerId" | "observedAtStateVersion"
  >;
  fundingGap?: number;
  fundingMilestone?: Readonly<{ targetCredits?: number }>;
  feasible?: boolean;
}>;

export type CorpRemoteProjectSignal = Readonly<{
  projectId: typeof STRATEGIC_SCORE_REMOTE_PROJECT_ID;
  purpose: "scoring_remote";
  purposes: readonly RemotePurpose[];
  target: Readonly<{
    status: "unbound" | "bound";
    serverId: string;
    targetBindingRevision: number;
  }>;
  serverId: string;
  protectionTarget: RemoteProtectionTarget;
  buildTiming: RemoteDoctrineProfile["buildTiming"];
  targetRecoveryTurns: number;
  phase:
    | "harden_to_protection_target"
    | "fund_rez_path"
    | "payload_ready"
    | "leased_to_score_project"
    | "competing_score_projects"
    | "assessment_unknown";
  maturity: CorpRemoteMaturityAssessment;
  need?: CorpRemoteProjectNeed;
  consumerSupport?: ScoreConsumerSupportState;
  scoreLeaseId?: string;
  // Contemporaneous placement offers, independent of the single background
  // construction target. Only the score owner can install the agenda.
  scoreSites?: readonly Readonly<{
    project: string;
    agenda: string;
    server: string;
    version: number;
    support: ScoreConsumerSupportState;
  }>[];
  cadence: Readonly<{
    turnKey: string;
    maximumActions: number;
    actionsUsed: number;
    open: boolean;
  }>;
  feasible: boolean;
  value: number;
  evidenceCode: string;
}>;

export type CorpRemoteOccupancyClaim = Readonly<{
  serverId: string;
  owner: "score" | "economy" | "ambush";
  ownerId: string;
}>;
