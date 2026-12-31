import type { AiDecisionInput } from "@netgrid/shared";
import type {
  CorpAgendaTurnPlanningLine,
  CorpAgendaTurnPlanningSlice,
} from "../corp/score/corp-agenda-turn-planning";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";
import { planInstanceIdForProposal } from "./plan-instance";
import type { TurnPlanningHeadCandidate } from "./turn-planning-contracts";
import {
  compareTurnLinePriorities,
  type TurnRemainderSearchResult,
} from "./turn-remainder-search";

export type CorpAgendaPath = {
  actionId: string;
  lineId: string;
  planId: string;
  needId?: string;
  credits: number;
  clicks: number;
  affordable: boolean;
  bound: boolean;
  dominated: boolean;
  heads: Array<{ candidateId: string; stepId: string; invocation: string }>;
  rejected?: string;
};

export type CorpAgendaComparison = {
  agenda: string;
  fort: string;
  project: string;
  phase: string;
  admission?: string;
  prerequisite: CorpAgendaTurnPlanningSlice["currentHeadPrerequisiteDisposition"];
  randomizationEligible: boolean;
  install?: CorpAgendaPath;
  protection?: CorpAgendaPath;
  protectionAlternatives?: CorpAgendaPath[];
  competition?:
    | "priorities"
    | "equal_priority"
    | "winner_install"
    | "winner_protection";
};

export type CorpAgendaProbe = {
  /** The original Defense offer, before the selected strategy replaces its frame. */
  iceRecommendation?: import("./corp-protection-allocation").CorpProtectionDecision;
  /** Two-click ICE allocation has no strategic request of its own. */
  iceObservation?: import("./corp-decision-observation").CorpDecisionObservation;
  strategy?: import("./corp-strategy-probe").CorpStrategyProbe;
  projects?: CorpAgendaComparison[];
  unnamed?: number;
  retained?: boolean;
  resolution?:
    | { kind: "engine_window" }
    | {
        kind: "plan";
        continuation: boolean;
        replan?: string;
        planId: string;
        candidateId: string;
        stepId: string;
        routeKey: string;
        actionId: string;
        stateVersion: number;
      };
};

export type AgendaLineSamples = Map<
  CorpScoreProjectSignal,
  {
    created: readonly CorpAgendaTurnPlanningLine[];
    affordable: readonly CorpAgendaTurnPlanningLine[];
  }
>;

// Inspect the actual bounded search. Only scalar evidence and local binding keys
// cross the observer boundary. No mutable planner objects leave this function.
export function observeCorpAgendaSearch(params: {
  probe: CorpAgendaProbe;
  input: AiDecisionInput;
  samples: AgendaLineSamples;
  slices: readonly { projectId: string; slice: CorpAgendaTurnPlanningSlice }[];
  headLines: ReadonlyMap<string, string>;
  records: readonly {
    head: TurnPlanningHeadCandidate;
    route: { step: { stepId: string } };
  }[];
  search: TurnRemainderSearchResult;
  retained: boolean;
}): void {
  const { probe, input, search } = params;
  if (probe.projects || params.samples.size !== params.slices.length)
    throw Error("corp_study:search_binding");
  probe.projects = [];
  probe.unnamed = 0;
  probe.retained = params.retained;
  let index = 0;
  for (const [project, sample] of params.samples) {
    const entry = params.slices[index++];
    if (!entry || entry.projectId !== project.projectId)
      throw Error("corp_study:project_binding");
    const { slice } = entry;
    if (!project.agendaInstanceId || !project.serverId) {
      probe.unnamed++;
      continue;
    }
    const root = planInstanceIdForProposal({
      moduleId: "corp.score_agenda",
      dedupeKey: project.projectId,
    });
    function path(line: CorpAgendaTurnPlanningLine): CorpAgendaPath {
      const isProtection = line.family === "safe_setup";
      const planId = isProtection ? line.providerPlanInstanceId : root;
      if (!planId) throw Error("corp_study:missing_plan_binding");
      const action = input.legalActions.find(
        (a) => a.actionId === line.currentActionId,
      );
      const owner = isProtection ? "corp.defend_servers" : "corp.score_agenda";
      const bound =
        action?.expiresAtStateVersion === input.playerView.stateVersion &&
        action.timingPoint === input.playerView.timingPoint &&
        line.nodes[0]?.ownerModuleId === owner &&
        (isProtection
          ? line.providerModuleId === owner &&
            !!line.parentNeedId &&
            line.parentNeedId === project.protectionNeed?.needId &&
            project.protectionNeed.targetServerId === project.serverId
          : project.actionIds?.includes(line.currentActionId) === true);
      const heads = params.records
        .filter(
          ({ head }) =>
            params.headLines.get(head.candidateId) === line.lineId &&
            head.moduleId === owner &&
            head.executorPlanInstanceId === planId &&
            head.currentBinding.stateVersion ===
              input.playerView.stateVersion &&
            head.currentBinding.actionId === line.currentActionId &&
            (!isProtection ||
              (head.executorParentPlanInstanceId === root &&
                head.executorParentNeedId === line.parentNeedId)),
        )
        .map(({ head, route }) => ({
          candidateId: head.candidateId,
          stepId: route.step.stepId,
          invocation: head.invocation.invocationKey,
        }));
      const rejection =
        search.rejectedCurrentSteps.find((e) =>
          heads.some((h) => h.candidateId === e.candidateId),
        ) ??
        search.pruneEvents.find(
          (e) =>
            !e.prefixLineId &&
            heads.some((h) => h.candidateId === e.candidateId),
        );
      return {
        actionId: line.currentActionId,
        lineId: line.lineId,
        planId,
        ...(line.parentNeedId ? { needId: line.parentNeedId } : {}),
        credits: line.totalCreditCost,
        clicks: line.totalClickCost,
        affordable: sample.affordable.includes(line),
        bound,
        dominated: slice.pruned.some((p) => p.lineId === line.lineId),
        heads,
        ...(rejection ? { rejected: rejection.reasonCode } : {}),
      };
    }
    const rush = sample.created.filter((line) => line.family === "pure_rush");
    if (rush.length > 1) throw Error("corp_study:ambiguous_family");
    const install = rush[0] && path(rush[0]);
    const protections = sample.created
      .filter((line) => line.family === "safe_setup")
      .map(path);
    const protection = protections[0];
    const row: CorpAgendaComparison = {
      project: project.projectId,
      agenda: project.agendaInstanceId,
      fort: project.serverId,
      phase: project.phase,
      prerequisite: slice.currentHeadPrerequisiteDisposition,
      ...(project.routeAssessment
        ? { admission: project.routeAssessment }
        : {}),
      randomizationEligible: slice.randomizationEligibility !== undefined,
      ...(install ? { install } : {}),
      ...(protection ? { protection } : {}),
      ...(protections.length > 1
        ? { protectionAlternatives: protections.slice(1) }
        : {}),
    };
    if (install && protection) {
      const competition = agendaCompetition(
        search,
        install.heads,
        protections.flatMap((p) => p.heads),
      );
      if (competition) row.competition = competition;
    }
    probe.projects.push(row);
  }
}

export function agendaCompetition(
  search: TurnRemainderSearchResult,
  install: readonly { candidateId: string }[],
  protection: readonly { candidateId: string }[],
): CorpAgendaComparison["competition"] {
  const starts = (heads: readonly { candidateId: string }[]) =>
    search.lines.filter((line) =>
      heads.some((h) => line.steps[0]?.candidateId === h.candidateId),
    );
  const direct = starts(install),
    safe = starts(protection);
  if (!direct.length || !safe.length) return undefined;
  const winner = search.lines.find(
    (line) => line.lineId === search.selectedLineId,
  );
  if (
    winner &&
    direct.includes(winner) &&
    safe.some((b) => compareTurnLinePriorities(winner, b) === 0)
  )
    return "winner_install";
  if (
    winner &&
    safe.includes(winner) &&
    direct.some((a) => compareTurnLinePriorities(winner, a) === 0)
  )
    return "winner_protection";
  return direct.some((a) =>
    safe.some((b) => compareTurnLinePriorities(a, b) === 0),
  )
    ? "equal_priority"
    : "priorities";
}
