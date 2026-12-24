import type { RunId } from "@netgrid/shared";
export type RunnerExposeInformationSignal = {
  kind: "run_window" | "proactive";
  informationId: string;
  rootPlanInstanceId?: string;
  parentPlanInstanceId?: string;
  serverId?: string;
  runId?: RunId;
  sourceCardInstanceId: string;
  sourceDefinitionId?: number;
  targetIceInstanceId?: string;
  targetPositionKeys?: string[];
  archivesInspection?: true;
  phase:
    | "expose_unknown_ice"
    | "decline_known_ice"
    | "play_information_event"
    | "install_information_tool"
    | "activate_information_tool"
    | "repair_information_tool"
    | "defer_known_information"
    | "resolve_information_choice";
  choiceBinding?: {
    actionId: string;
    choiceId: string;
    choiceSource: string;
    stateVersion: number;
    selectedOptionIds: string[];
  };
  selectedActionId: string;
  actionIds?: string[];
  rejectedActionIds: string[];
  admissible: boolean;
  evidenceCodes: string[];
};

export type ExposeInformationState = {
  kind: "expose_information";
  signal: RunnerExposeInformationSignal;
};

export type RunnerExposeInformationMemoryRecord = Readonly<{
  /** Public installation of the viewed ICE, never a card identity. */
  iceInstallation: string;
  serverId: string;
  sourceCardInstanceId: string;
  selectedAtStateVersion: number;
  previouslyUnfundedRezCredits?: number;
  previouslyExitedLethalIce?: true;
}>;
