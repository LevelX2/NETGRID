import type { AiDecisionInput } from "@netgrid/shared";
import { readCorpAgendaInstallTiming } from "../actions/corp-agenda-install-score-horizon";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
import {
  readScoreFundingHorizon,
  compareScoreFundingHorizon,
} from "./corp-funding-horizon";
import {
  readCorpProtectionHorizon,
  protectionSupportsWindow,
} from "./corp-protection-horizon";
import type { CorpScoreHandoff } from "./corp-project-sequence";
import type { CorpDefenseSignal } from "./corp-defense-contracts";
import {
  readCorpProjectProgress,
  evaluateCorpProgress,
  type CorpProjectFacts,
  type CorpProjectProgress,
} from "./corp-project-progress";
import type { CorpScoreProjectSignal } from "./corp-score-contracts";
import {
  evaluateAgendaWindow,
  readCorpAgendaRisk,
  type CorpAgendaRisk,
} from "./corp-project-risk";
import type { CorpFundingOrder } from "./corp-funding-orders";
import type { TurnPlanningHeadCandidate } from "./turn-planning-contracts";
import {
  compareTurnLinePriorities,
  type TurnRemainderSearchResult,
} from "./turn-remainder-search";

export type CorpProjectMode =
  | "reference"
  | "finance"
  | "install"
  | "budget"
  | "risk"
  | "progress"
  | "sequence"
  | "horizon";
export type CorpProjectTrial = {
  index: number;
  version: number;
  decisionId: string;
  mode: CorpProjectMode;
  followUp?: CorpScoreHandoff;
};

export type { CorpProjectFacts } from "./corp-project-progress";

export function evaluateCorpProjects(
  f: CorpProjectFacts,
  risk?: CorpAgendaRisk,
  progress?: CorpProjectProgress,
) {
  const { timing: t, clicks, credits, gain, funding, target } = f;
  if (
    Object.keys(f).length !== 11 ||
    !Object.hasOwn(f, "timing") ||
    (t !== null && (!t || Object.keys(t).length !== 3)) ||
    f.schema !== "corp-project-budget-v1" ||
    ![
      "score",
      "defense",
      "income",
      "liquidity",
      "remaining_capacity",
      "prepare_operation",
    ].includes(funding) ||
    !["agenda", "defense"].includes(f.installation) ||
    (f.installation === "agenda") !== !!t ||
    (target === null) !==
      (funding === "income" || funding === "remaining_capacity") ||
    ![
      clicks,
      credits,
      gain,
      f.fundingClicks,
      f.installClicks,
      f.installCredits,
      ...(target === null ? [] : [target]),
      ...(t
        ? [
            t.advancementRequirement,
            t.maximumCurrentTurnAdvances,
            t.nextCorpTurnFlexibleClicks,
          ]
        : []),
    ].every((n) => Number.isSafeInteger(n) && n >= 0) ||
    !gain ||
    !f.fundingClicks ||
    !f.installClicks ||
    f.fundingClicks > clicks ||
    f.installClicks > clicks ||
    f.installCredits > credits ||
    (t &&
      (t.maximumCurrentTurnAdvances > t.advancementRequirement ||
        t.maximumCurrentTurnAdvances > clicks - f.installClicks))
  )
    throw Error("corp_project:facts");
  const values = (finance: number, install: number, reason: string) => ({
    finance,
    install,
    reason,
  });
  if (progress && t && !risk) throw Error("corp_project:missing_risk");
  const extra = progress && evaluateCorpProgress(f, progress);
  if (risk && !t) throw Error("corp_project:unexpected_risk");
  if (t) {
    const window = risk && evaluateAgendaWindow(risk);
    if (progress && (risk?.protection === "unknown" || risk?.pressure === null))
      return values(0, 0, "unknown_window");
    const requiredNow = Math.max(
      0,
      t.advancementRequirement - t.nextCorpTurnFlexibleClicks,
    );
    const afterFunding = clicks - f.fundingClicks - f.installClicks;
    if (
      t.maximumCurrentTurnAdvances >= requiredNow &&
      afterFunding < requiredNow
    )
      return window ?? values(0, 1, "last_install_window");
  }
  if (extra) return extra;
  if (funding === "remaining_capacity") return values(0, 1, "residual_click");
  if (funding === "liquidity" && target !== null) {
    // Sensitivity benchmark, never a quote for a second transaction.
    const distance =
      target - credits - Math.floor(clicks / f.fundingClicks) * gain;
    return distance > 0
      ? values(1, 0, "liquidity_pressure")
      : values(0, 0, "no_pressure");
  }
  return values(1, 0, "guaranteed_income");
}

// Both branches must survive the existing search with exactly the same
// obligations. Keep its order within each purpose, including helper ownership.
export function compareCorpProjects(
  trial: CorpProjectTrial,
  input: AiDecisionInput,
  search: TurnRemainderSearchResult,
  heads: readonly TurnPlanningHeadCandidate[],
  funding: ReadonlyMap<string, CorpFundingOrder>,
  projects: readonly CorpScoreProjectSignal[],
  defenses: readonly CorpDefenseSignal[],
) {
  const v = input.playerView;
  const withSequence = trial.mode === "sequence" || trial.mode === "horizon";
  const withProgress = trial.mode === "progress" || withSequence;
  if (
    trial.index !== input.actionNumber ||
    trial.decisionId !== input.decisionId ||
    trial.version !== v.stateVersion ||
    input.side !== "corp" ||
    v.pendingChoice ||
    v.timingPoint !== "corp_action.main" ||
    ![
      "finance",
      "install",
      "budget",
      "risk",
      "progress",
      "sequence",
      "horizon",
      "reference",
    ].includes(trial.mode)
  )
    throw Error("corp_project:binding");
  const base = search.lines.find((l) => l.lineId === search.selectedLineId);
  if (
    !base ||
    !["P4", "P6"].includes(base.priorityClass) ||
    base.priorityCoverage.violatedObligationIds.length ||
    v.own.corpEndTurnCreditObligation?.creditsDue ||
    v.own.installRezOnlyCredits
  )
    throw Error("corp_project:protected");
  const describe = (line: typeof base) => {
    const head = heads.find(
      (h) => h.candidateId === line.steps[0]?.candidateId,
    );
    if (
      !head ||
      head.priorityClass !== base.priorityClass ||
      compareTurnLinePriorities(base, line) !== 0 ||
      !base.priorityCoverage.satisfiedObligationIds.every((id) =>
        line.priorityCoverage.satisfiedObligationIds.includes(id),
      )
    )
      return;
    const a = input.legalActions.find(
      (x) => x.actionId === head.currentBinding.actionId,
    );
    if (
      !a ||
      a.side !== "corp" ||
      a.timingPoint !== v.timingPoint ||
      a.expiresAtStateVersion !== v.stateVersion ||
      head.currentBinding.stateVersion !== v.stateVersion
    )
      throw Error("corp_project:stale_action");
    if (
      withProgress &&
      head.moduleId === "corp.score_agenda" &&
      a.type === "advance_card"
    )
      throw Error("corp_project:third_purpose");
    const order = funding.get(head.candidateId);
    const link = {
      candidate: head.candidateId,
      action: a.actionId,
      root: head.rootPlanInstanceId,
      need: head.executorParentNeedId ?? null,
      line: line.lineId,
    };
    if (head.moduleId === "corp.economy" && order)
      return { kind: "finance" as const, link, a, order };
    if (
      (head.moduleId === "corp.defend_servers" ||
        head.moduleId === "corp.score_agenda") &&
      a.type === "install_card" &&
      a.source === head.invocation.sourceCardInstanceId
    )
      return {
        kind: "install" as const,
        link,
        a,
        head,
        agenda: head.moduleId === "corp.score_agenda",
      };
    return;
  };
  const first = describe(base);
  if (!first) throw Error("corp_project:unrelated_plan");
  const other = search.lines
    .map(describe)
    .find((x) => x && x.kind !== first.kind);
  const finance = first.kind === "finance" ? first : other;
  const install = first.kind === "install" ? first : other;
  if (
    finance?.kind !== "finance" ||
    install?.kind !== "install" ||
    finance.link.action === install.link.action
  )
    throw Error("corp_project:no_pair");
  const { order } = finance;
  if (order.balance !== v.own.credits + order.gain)
    throw Error("corp_project:receipt");
  const timing = install.agenda
    ? readCorpAgendaInstallTiming(input, install.a)
    : null;
  if (timing === undefined) throw Error("corp_project:missing_timing");
  const facts: CorpProjectFacts = {
    schema: "corp-project-budget-v1",
    clicks: v.own.clicks,
    credits: v.own.credits,
    funding: order.kind,
    gain: order.gain,
    target: "target" in order ? order.target : null,
    fundingClicks: actionClickCost(finance.a),
    installClicks: actionClickCost(install.a),
    installCredits: actionCreditCost(install.a),
    installation: install.agenda ? "agenda" : "defense",
    timing,
  };
  const risk =
    (trial.mode === "risk" || withProgress) && install.agenda
      ? readCorpAgendaRisk(input, install.a, projects)
      : undefined;
  const progress = withProgress
    ? readCorpProjectProgress(
        input,
        order,
        install.head,
        install.a,
        projects,
        defenses,
      )
    : undefined;
  let values =
    trial.mode === "budget" || trial.mode === "risk" || progress
      ? evaluateCorpProjects(facts, risk, progress)
      : null;
  let horizon:
    | {
        funding: ReturnType<typeof readScoreFundingHorizon>;
        protection: ReturnType<typeof readCorpProtectionHorizon> | null;
      }
    | undefined;
  if (trial.mode === "horizon" && progress) {
    let protection: ReturnType<typeof readCorpProtectionHorizon> | null = null;
    if (progress.protectedWindow || risk?.protection === "protected") {
      const project = projects.find(
        (p) => p.projectId === install.head.rootPlanDedupeKey,
      );
      if (
        !project ||
        (install.agenda &&
          (project.agendaInstanceId !== install.a.source ||
            project.serverId !== install.a.payload?.serverId ||
            !project.actionIds?.includes(install.a.actionId)))
      )
        throw Error("corp_project:horizon_parent");
      protection = readCorpProtectionHorizon(input, project, !install.agenda);
    }
    horizon = {
      protection,
      funding: readScoreFundingHorizon(input, order, facts, projects),
    };
  }
  if (horizon && values) {
    if (
      values.reason === "last_protected_window" ||
      values.reason === "protected_deadline"
    ) {
      if (!horizon.protection || !protectionSupportsWindow(horizon.protection))
        values = {
          finance: 0,
          install: 0,
          reason: "unconfirmed_protection_duration",
        };
    } else if (
      horizon.funding &&
      !install.agenda &&
      order.kind === "score" &&
      order.basis === "score_protection_gap"
    ) {
      values = compareScoreFundingHorizon(
        horizon.funding,
        progress?.sameScoreProject === true,
      );
    }
  }
  let purpose = first.kind;
  if (trial.mode === "finance" || trial.mode === "install")
    purpose = trial.mode;
  if (values && values.finance !== values.install)
    purpose = values.finance > values.install ? "finance" : "install";
  const selected = purpose === "finance" ? finance.link : install.link;
  let handoff: CorpScoreHandoff | undefined;
  if (
    withSequence &&
    purpose === "install" &&
    values?.reason === "last_protected_window"
  ) {
    const project = projects.find(
      (p) => p.projectId === install.head.rootPlanDedupeKey,
    );
    const ice = install.head.invocation.sourceCardInstanceId;
    if (
      v.turnSerial === undefined ||
      !project?.agendaInstanceId ||
      !project.serverId ||
      !ice ||
      install.head.executorParentPlanInstanceId !== selected.root
    )
      throw Error("corp_project:sequence_parent");
    handoff = {
      index: trial.index,
      version: trial.version,
      turn: v.turnSerial,
      root: selected.root,
      project: project.projectId,
      agenda: project.agendaInstanceId,
      ice,
      fort: project.serverId,
      action: selected.action,
    };
  }
  return {
    lineId: selected.line,
    receipt: {
      index: trial.index,
      version: trial.version,
      mode: trial.mode,
      facts,
      ...(risk ? { risk } : {}),
      ...(progress ? { progress } : {}),
      ...(horizon ? { horizon } : {}),
      ...(handoff ? { handoff } : {}),
      values,
      finance: finance.link,
      install: install.link,
      reference: first.kind,
      selected: purpose,
    },
  };
}
