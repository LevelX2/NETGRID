import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { readCorpCentralAgendaExposure } from "../corp/defense/corp-central-defense-facts-adapter";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";

// The current and post-install HQ figures are conditional on access.
// They do not predict the Runner's next target or an actual steal.
export type CorpAgendaRisk = Readonly<{
  schema: "corp-agenda-risk-v1";
  protection: "protected" | "exposed" | "unknown";
  pressure: boolean | null;
  remainingAgendas: number;
  hqBefore: number | null;
  hqAfter: number | null;
}>;

export function readCorpAgendaRisk(
  input: AiDecisionInput,
  action: LegalAction,
  projects: readonly CorpScoreProjectSignal[],
): CorpAgendaRisk {
  const view = input.playerView;
  const matches = projects.filter(
    (p) =>
      p.phase === "install_agenda" &&
      p.actionIds?.includes(action.actionId) &&
      p.agendaInstanceId === action.source &&
      p.serverId === action.payload?.serverId,
  );
  const project = matches[0];
  const agendas = view.own.gripOrHq.filter((c) => c.type === "agenda");
  if (
    !project ||
    matches.length !== 1 ||
    !agendas.some((c) => c.instanceId === action.source)
  )
    throw Error("corp_project:score_binding");
  const need = project.protectionNeed;
  const install = need?.agendaInstallProtection;
  if (
    (need &&
      (need.parentProjectId !== project.projectId ||
        need.targetServerId !== project.serverId ||
        need.observedAtStateVersion !== view.stateVersion)) ||
    (install &&
      (install.actionId !== action.actionId ||
        install.observedAtStateVersion !== view.stateVersion))
  )
    throw Error("corp_project:protection_binding");
  const assessment = install?.assessment;
  return {
    schema: "corp-agenda-risk-v1",
    protection:
      assessment?.knowledge !== "known" || assessment.rezSearchIncomplete
        ? "unknown"
        : assessment.fundedProtection && assessment.protection.protectsScore
          ? "protected"
          : "exposed",
    pressure: project.deadlinePressure ?? null,
    remainingAgendas: agendas.length - 1,
    hqBefore:
      readCorpCentralAgendaExposure(input, "hq")?.expectedPoints ?? null,
    hqAfter:
      readCorpCentralAgendaExposure(input, "hq", action.source)
        ?.expectedPoints ?? null,
  };
}

// A numeric last window is necessary but does not establish a deadline.
// No recommendation means keeping the planner's existing order.
export function evaluateAgendaWindow(risk: CorpAgendaRisk) {
  const { protection, pressure, remainingAgendas, hqBefore, hqAfter } = risk;
  if (
    Object.keys(risk).length !== 6 ||
    risk.schema !== "corp-agenda-risk-v1" ||
    !["protected", "exposed", "unknown"].includes(protection) ||
    !(pressure === null || typeof pressure === "boolean") ||
    !Number.isSafeInteger(remainingAgendas) ||
    remainingAgendas < 0 ||
    ![hqBefore, hqAfter].every(
      (n) => n === null || (Number.isFinite(n) && n >= 0),
    ) ||
    (remainingAgendas === 0 && hqAfter !== null && hqAfter > 0)
  )
    throw Error("corp_project:risk_facts");
  if (protection === "unknown" || pressure === null)
    return { finance: 0, install: 0, reason: "unknown_window" };
  if (protection === "protected" && pressure)
    return { finance: 0, install: 1, reason: "protected_deadline" };
  if (
    protection === "exposed" &&
    !pressure &&
    remainingAgendas > 0 &&
    hqAfter !== null &&
    hqAfter > 0
  )
    return { finance: 1, install: 0, reason: "exposed_fort_and_hq" };
  return { finance: 0, install: 0, reason: "no_clear_deadline_advantage" };
}
