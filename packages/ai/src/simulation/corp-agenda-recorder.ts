import type { AiDecision, AiDecisionInput, LegalAction } from "@netgrid/shared";
import type {
  CorpAgendaComparison,
  CorpAgendaProbe,
} from "../plans/corp-agenda-probe";
import {
  projectCorpPosition,
  type CorpPositionFeatures,
} from "./corp-position-features";
import type { CorpPositionBatch } from "./corp-position-recorder";
import type { AiSimulationSummary } from "./ai-simulation-summary";

type Resolution = NonNullable<CorpAgendaProbe["resolution"]>;
export type AgendaStage = "A" | "B" | "C" | "D" | "E";
type Verdict = { stage: AgendaStage; reason: string };
type AgendaOpportunity = CorpAgendaComparison &
  Verdict & {
    applied: "install" | "protection" | "other";
  };
export type CorpAgendaWindow = {
  turnSerial: number;
  stateHashAfter: string;
  actionIndex: number;
  stateVersion: number;
  actionId: string;
  actionType: LegalAction["type"];
  selection: NonNullable<AiDecision["selectionKind"]>;
  resolution: Resolution;
  retained: boolean;
  unnamed: number;
  repeated: number;
  opportunities: AgendaOpportunity[];
  // A privileged post-action observation only. Never feed into the probe.
  iceInstall?: {
    source: string;
    installed: string | null;
    created?: string;
    draw: {
      version: number;
      step: string;
      action: string;
      target: string;
    } | null;
  };
  features?: CorpPositionFeatures;
};
export type CorpStudyBatch = CorpPositionBatch & {
  source: {
    seed: string;
    simulationRngSeed: string;
    corpDeckHash?: string;
    runnerDeckHash?: string;
    rulesRevision: string;
    formatRevision: string;
    formatId: string;
    corpProfileId: string;
    runnerProfileId: string;
    corpDifficulty: string;
    runnerDifficulty: string;
    agendaPointsToWin: number;
    maxActions: number;
  };
  agendaSchema: "corp-agenda-v1";
  agendaWindows: CorpAgendaWindow[];
};

export function classifyAgendaOpportunity(
  row: CorpAgendaComparison,
  resolution: Extract<Resolution, { kind: "plan" }>,
  retained: boolean,
  randomized: boolean,
): Verdict {
  const { install, protection } = row;
  if (!install || !protection)
    return {
      stage: "A",
      reason: !install
        ? row.phase !== "install_agenda"
          ? "other_phase"
          : row.prerequisite !== "ready"
            ? row.prerequisite
            : (row.admission ?? "no_direct_install")
        : "no_bound_protection",
    };
  if (install.actionId === protection.actionId)
    return { stage: "B", reason: "same_action" };
  if (!install.affordable || !protection.affordable)
    return { stage: "B", reason: "insufficient_resources" };
  if (!install.bound || !protection.bound)
    return { stage: "B", reason: "missing_owner_or_action" };
  if (install.dominated || protection.dominated)
    return { stage: "C", reason: "agenda_dominance" };
  if (resolution.continuation) return { stage: "C", reason: "commitment" };
  if (randomized) return { stage: "C", reason: "engine_selection" };
  if (row.randomizationEligible)
    return { stage: "C", reason: "randomized_family_binding" };
  if (!install.heads.length || !protection.heads.length)
    return { stage: "C", reason: "missing_bound_head" };
  if (!row.competition)
    return {
      stage: "C",
      reason: install.rejected ?? protection.rejected ?? "not_in_final_search",
    };
  if (row.competition === "priorities")
    return { stage: "C", reason: "priority_or_root_preference" };
  if (retained) return { stage: "C", reason: "retained_live_head" };
  if (row.competition === "equal_priority")
    return { stage: "D", reason: "other_search_winner" };
  const selected = row.competition === "winner_install" ? install : protection;
  if (
    selected.actionId !== resolution.actionId ||
    selected.planId !== resolution.planId ||
    !selected.heads.some(
      (h) =>
        h.candidateId === resolution.candidateId &&
        h.stepId === resolution.stepId,
    )
  ) {
    return { stage: "D", reason: "different_execution_binding" };
  }
  return { stage: "E", reason: "soft_comparison" };
}

// No state versions, action/line IDs or choice variants in the material key.
function materialKey(row: AgendaOpportunity, features: CorpPositionFeatures) {
  return JSON.stringify([
    features,
    row.phase,
    row.admission,
    row.prerequisite,
    row.stage,
    row.reason,
    ...[row.install, row.protection].map(
      (p) => p && [p.credits, p.clicks, p.affordable, p.bound, p.dominated],
    ),
  ]);
}

export function createCorpAgendaRecorder() {
  const windows: CorpAgendaWindow[] = [];
  const latest = new Map<string, string>();
  return {
    before(input: AiDecisionInput) {
      const view = input.playerView;
      if (
        input.side !== "corp" ||
        view.side !== "corp" ||
        view.activeSide !== "corp" ||
        view.phase !== "corp_action_phase" ||
        view.timingPoint !== "corp_action.main" ||
        view.pendingChoice
      )
        return;
      const probe: CorpAgendaProbe = {};
      const features = projectCorpPosition(input);
      const { stateVersion } = view;
      const actionIndex = input.actionNumber;
      return {
        probe,
        features,
        applied(
          action: LegalAction,
          selection: CorpAgendaWindow["selection"],
          confirmedVersion: number,
          stateHashAfter: string,
          iceInstall?: CorpAgendaWindow["iceInstall"],
        ) {
          if (
            confirmedVersion !== stateVersion ||
            action.expiresAtStateVersion !== stateVersion ||
            action.timingPoint !== "corp_action.main" ||
            (windows.at(-1)?.actionIndex ?? -1) >= actionIndex
          ) {
            throw Error("corp_study:unconfirmed_application");
          }
          const { resolution, projects, retained, unnamed } = probe;
          if (!resolution) throw Error("corp_study:missing_planner");
          const window: CorpAgendaWindow = {
            actionIndex,
            stateVersion,
            turnSerial: features.turnSerial,
            stateHashAfter,
            actionId: action.actionId,
            actionType: action.type,
            selection,
            resolution,
            retained: retained === true,
            unnamed: 0,
            repeated: 0,
            opportunities: [],
            ...(iceInstall ? { iceInstall } : {}),
          };
          if (resolution.kind === "plan") {
            if (
              !projects ||
              unnamed === undefined ||
              retained === undefined ||
              resolution.stateVersion !== stateVersion ||
              (selection === "direct" &&
                resolution.actionId !== action.actionId)
            )
              throw Error("corp_study:unbound_plan");
            window.unnamed = unnamed;
            const byTarget = new Map<string, AgendaOpportunity>();
            for (const row of projects) {
              const key = JSON.stringify([row.agenda, row.fort]);
              const verdict = classifyAgendaOpportunity(
                row,
                resolution,
                retained,
                selection !== "direct",
              );
              const opportunity: AgendaOpportunity = {
                ...row,
                ...verdict,
                applied:
                  action.actionId === row.install?.actionId
                    ? "install"
                    : action.actionId === row.protection?.actionId
                      ? "protection"
                      : "other",
              };
              const previous = byTarget.get(key);
              if (previous) window.repeated++;
              if (!previous || previous.stage < verdict.stage)
                byTarget.set(key, opportunity);
            }
            for (const [key, row] of byTarget) {
              const material = materialKey(row, features);
              if (
                resolution.continuation ||
                (latest.get(key) === material && !resolution.replan)
              ) {
                window.repeated++;
                continue;
              }
              latest.set(key, material);
              window.opportunities.push(row);
            }
            if (window.opportunities.length) window.features = features;
          }
          windows.push(window);
        },
      };
    },
    finish(
      summary: AiSimulationSummary,
      positions: CorpPositionBatch,
      source: CorpStudyBatch["source"],
    ): CorpStudyBatch {
      for (const row of windows) {
        const action = summary.actionSequence[row.actionIndex];
        if (
          action?.side !== "corp" ||
          action.timingPoint !== "corp_action.main" ||
          action.stateVersionBefore !== row.stateVersion ||
          action.actionType !== row.actionType
        ) {
          throw Error("corp_study:orphan_decision");
        }
        if (
          row.iceInstall &&
          action.corpNewRemoteCreated &&
          action.targetServerId
        )
          row.iceInstall.created = action.targetServerId;
      }
      return {
        ...positions,
        source,
        agendaSchema: "corp-agenda-v1",
        agendaWindows: windows,
      };
    },
  };
}
