import type { AiDecisionInput } from "@netgrid/shared";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import { corpRemoteHasEngineQuotedReusableScoreFriction } from "./corp-score-defense-continuity";
import { corpScoreProjectHasCurrentProtectionRequote } from "./score-protection-needs";

export function isFundedSameTurnInstall(project: CorpScoreProjectSignal) {
  return (
    project.phase === "install_agenda" &&
    project.feasible &&
    project.sameTurnCloseout &&
    project.sameTurnConversionProof === "engine_quoted_path"
  );
}

// All facts are local to this decision. ICE belongs to the fort, but a
// protection requote (including its reserve) belongs to one exact route.
// Neither fact by itself proves an executable continuation.
export function readCorpScoreSites(
  input: AiDecisionInput,
  projects: readonly CorpScoreProjectSignal[],
  recentlyCompromised: ReadonlySet<string>,
  hqAgendas: ReadonlySet<string>,
) {
  const needsRequote = new Set<CorpScoreProjectSignal>();
  const preparedInstalls: CorpScoreProjectSignal[] = [];
  const preparedAgendas = new Set<string>();
  const agendasWithReusableIce = new Set<string>();
  const preparedConversions = new Set<string>();
  const friction = new Map<string, boolean>();
  for (const project of projects) {
    const { phase, serverId, agendaInstanceId: agenda } = project;
    if (serverId === undefined) continue;
    const conversion =
      phase === "convert_agenda" && project.sameTurnCloseout && project.feasible;
    if (phase !== "install_agenda" && !conversion) continue;
    if (
      recentlyCompromised.has(serverId) &&
      !corpScoreProjectHasCurrentProtectionRequote(input, project)
    ) {
      needsRequote.add(project);
      continue;
    }
    if (serverId === "new_remote" || agenda === undefined) continue;
    if (conversion) {
      if (hqAgendas.has(agenda)) preparedConversions.add(agenda);
      continue;
    }
    preparedInstalls.push(project);
    preparedAgendas.add(agenda);
    if (!friction.has(serverId))
      friction.set(
        serverId,
        corpRemoteHasEngineQuotedReusableScoreFriction(input, serverId),
      );
    if (friction.get(serverId)) agendasWithReusableIce.add(agenda);
  }
  return {
    needsRequote,
    preparedInstalls,
    preparedAgendas,
    agendasWithReusableIce,
    preparedConversions,
  };
}
