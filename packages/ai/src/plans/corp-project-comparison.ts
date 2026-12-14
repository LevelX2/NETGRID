import type { AiDecisionInput } from "@netgrid/shared";
import { readCorpAgendaInstallTiming } from "../actions/corp-agenda-install-score-horizon";
import { actionClickCost, actionCreditCost } from "../runtime/action-cost";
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
  | "risk";
export type CorpProjectTrial = {
  index: number;
  version: number;
  decisionId: string;
  mode: CorpProjectMode;
};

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

export function evaluateCorpProjects(
  f: CorpProjectFacts,
  risk?: CorpAgendaRisk,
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
  if (risk && !t) throw Error("corp_project:unexpected_risk");
  if (t) {
    const window = risk && evaluateAgendaWindow(risk);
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
) {
  const v = input.playerView;
  if (
    trial.index !== input.actionNumber ||
    trial.decisionId !== input.decisionId ||
    trial.version !== v.stateVersion ||
    input.side !== "corp" ||
    v.pendingChoice ||
    v.timingPoint !== "corp_action.main" ||
    !["finance", "install", "budget", "risk", "reference"].includes(trial.mode)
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
    trial.mode === "risk" && install.agenda
      ? readCorpAgendaRisk(input, install.a, projects)
      : undefined;
  const values =
    trial.mode === "budget" || trial.mode === "risk"
      ? evaluateCorpProjects(facts, risk)
      : null;
  let purpose = first.kind;
  if (trial.mode === "finance" || trial.mode === "install")
    purpose = trial.mode;
  if (values && values.finance !== values.install)
    purpose = values.finance > values.install ? "finance" : "install";
  const selected = purpose === "finance" ? finance.link : install.link;
  return {
    lineId: selected.line,
    receipt: {
      index: trial.index,
      version: trial.version,
      mode: trial.mode,
      facts,
      ...(risk ? { risk } : {}),
      values,
      finance: finance.link,
      install: install.link,
      reference: first.kind,
      selected: purpose,
    },
  };
}
