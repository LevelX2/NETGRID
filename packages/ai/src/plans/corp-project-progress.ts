import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import type { CorpDefenseSignal } from "./corp-defense-contracts";
import type { CorpFundingOrder } from "./corp-funding-orders";
import type { readCorpAgendaInstallTiming } from "../actions/corp-agenda-install-score-horizon";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";
import { readScoreInstallTiming } from "./corp-score-install-timing";
import type { TurnPlanningHeadCandidate } from "./turn-planning-contracts";

// Only the two purposes and facts known before binding enter the rule.
// No candidate, action, selected order, deck identifier or realized outcome.
export type CorpProjectFacts = Readonly<{
  schema: "corp-project-budget-v1";
  clicks: number;
  credits: number;
  funding: CorpFundingOrder["kind"];
  gain: number;
  target: number | null;
  fundingClicks: number;
  installClicks: number;
  installCredits: number;
  installation: "agenda" | "defense";
  timing: NonNullable<ReturnType<typeof readCorpAgendaInstallTiming>> | null;
}>;

type ProtectedWindow = Readonly<{
  clicksAfterDefense: number;
  creditsAfterDefense: number;
  reservedCredits: number;
  reservedClicks: number;
  conversionCredits: number;
}> &
  NonNullable<ReturnType<typeof readScoreInstallTiming>>["timing"];

export type CorpProjectProgress = Readonly<{
  schema: "corp-project-progress-v1";
  sameScoreProject: boolean | null;
  protectedWindow: ProtectedWindow | null;
}>;

// Join at the root and delegated need. Neither the fort nor the ICE action
// alone identifies which agenda would use the protection.
export function readCorpProjectProgress(
  input: AiDecisionInput,
  order: CorpFundingOrder,
  head: TurnPlanningHeadCandidate,
  action: LegalAction,
  projects: readonly CorpScoreProjectSignal[],
  defenses: readonly CorpDefenseSignal[],
): CorpProjectProgress {
  const progress = (protectedWindow: ProtectedWindow | null) => ({
    schema: "corp-project-progress-v1" as const,
    sameScoreProject:
      order.kind === "score" ? order.project === head.rootPlanDedupeKey : null,
    protectedWindow,
  });
  if (
    head.moduleId !== "corp.defend_servers" ||
    head.rootPlanModuleId !== "corp.score_agenda"
  )
    return progress(null);
  const routes = defenses.filter(
    (d) =>
      d.kind === "score_protection_install" &&
      d.parentProjectId === head.rootPlanDedupeKey &&
      d.parentNeedId === head.executorParentNeedId &&
      d.actionId === action.actionId,
  );
  if (!routes.length) return progress(null); // Staging, terminal and draw routes have no such quote.
  const d = routes[0];
  const matches = projects.filter(
    (p) => p.projectId === head.rootPlanDedupeKey,
  );
  const project = matches[0];
  if (
    routes.length !== 1 ||
    d?.kind !== "score_protection_install" ||
    matches.length !== 1 ||
    !project ||
    !project.protectionNeed ||
    project.protectionNeed.needId !== d.parentNeedId ||
    project.protectionNeed.observedAtStateVersion !==
      input.playerView.stateVersion ||
    project.protectionNeed.targetServerId !== d.serverId ||
    project.serverId !== d.serverId ||
    d.sourceCardInstanceId !== action.source ||
    d.serverId !== action.payload?.serverId ||
    d.projection.actionId !== d.actionId ||
    d.projection.sourceCardInstanceId !== action.source ||
    d.projection.targetServerId !== d.serverId
  )
    throw Error("corp_project:progress_binding");
  const p = d.projection;
  const quote = readScoreInstallTiming(input, project);
  if (
    !quote ||
    !project.conversion ||
    !p.funded ||
    !p.preservesReserves ||
    p.effect !== "satisfied" ||
    p.after.rezSearchIncomplete ||
    p.after.protection.runnerAccessSuccessProbability.numerator !== 0
  )
    return progress(null);
  return progress({
    ...quote.timing,
    clicksAfterDefense: p.clicksAfterDefense,
    creditsAfterDefense: p.creditsAfterDefense,
    reservedCredits: p.after.totalScoreReserveCredits,
    reservedClicks: p.after.hardClickReserve,
    conversionCredits: project.conversion.remainingScoreCredits,
  });
}

// Simulator only. Direct agenda deadlines take precedence in the caller.
// An abstention keeps the ordinary winner.
export function evaluateCorpProgress(
  f: CorpProjectFacts,
  progress: CorpProjectProgress,
) {
  const { protectedWindow: w, sameScoreProject: same } = progress;
  if (
    progress.schema !== "corp-project-progress-v1" ||
    Object.keys(progress).length !== 3 ||
    (f.funding === "score" ? typeof same !== "boolean" : same !== null) ||
    (w !== null &&
      (!w ||
        f.installation !== "defense" ||
        Object.keys(w).length !== 10 ||
        ![
          w.advancesRequired,
          w.agendaCredits,
          w.agendaClicks,
          w.maximumNow,
          w.guaranteedNext,
          w.clicksAfterDefense,
          w.creditsAfterDefense,
          w.reservedCredits,
          w.reservedClicks,
          w.conversionCredits,
        ].every((n) => Number.isSafeInteger(n) && n >= 0) ||
        w.clicksAfterDefense !== f.clicks - f.installClicks ||
        w.creditsAfterDefense > f.credits - f.installCredits ||
        w.reservedClicks > w.clicksAfterDefense ||
        w.reservedCredits > w.creditsAfterDefense))
  )
    throw Error("corp_project:progress_facts");
  const hold = (reason: string) => ({ finance: 0, install: 0, reason });
  if (w) {
    // The reserve already includes conversion. Do not spend it twice.
    const now = w.clicksAfterDefense - w.reservedClicks - w.agendaClicks;
    const required = Math.max(0, w.advancesRequired - w.guaranteedNext);
    if (
      w.reservedCredits >= w.conversionCredits &&
      w.creditsAfterDefense >= w.conversionCredits + w.agendaCredits &&
      Math.min(w.maximumNow, now) >= required &&
      now - f.fundingClicks < required
    )
      return { finance: 0, install: 1, reason: "last_protected_window" };
  }
  if (f.funding === "liquidity") return hold("no_project_milestone");
  if (f.funding === "income")
    return { finance: 1, install: 0, reason: "guaranteed_income" };
  if (f.funding === "remaining_capacity")
    return { finance: 0, install: 1, reason: "residual_click" };
  if (same === false) return hold("different_score_project");
  if (
    f.target === null ||
    f.credits >= f.target ||
    f.credits + f.gain < f.target
  )
    return hold("no_new_milestone");
  if (f.clicks === f.fundingClicks) return hold("no_followup_click");
  return { finance: 1, install: 0, reason: "funding_threshold_crossed" };
}
