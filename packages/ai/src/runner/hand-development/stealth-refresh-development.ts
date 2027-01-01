import { actionCreditCost } from "../../runtime/action-cost";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
import { runnerRunPathCreditBudgetWithVisiblePools } from "../../run-analysis/visible-run-credit-budget";
import { visibleWinningSingleIceForts } from "./installed-breaker-strength-development";
import type { RunnerDevelopmentSignal } from "./development-types";

type Row = {
  cardId: string;
  counterType: "bit" | "recurring_credit";
  before: number;
  after: number;
};

export function isRunnerStealthRefreshAction(
  action: AiDecisionInput["legalActions"][number],
): boolean {
  return (
    action.type === "play_event" &&
    typeof action.payload?.runnerStealthRefreshQuoteJson === "string"
  );
}

export function runnerStealthRefreshDevelopments(
  input: AiDecisionInput,
): RunnerDevelopmentSignal[] {
  const view = input.playerView;
  const rig = view.own.rig;
  if (
    input.side !== "runner" ||
    view.own.clicks < 2 ||
    view.run ||
    !rig?.length
  )
    return [];
  const targets = visibleWinningSingleIceForts(input);
  if (!targets.length) return [];
  return input.legalActions.flatMap((action) => {
    if (
      !isRunnerStealthRefreshAction(action) ||
      !actionMatchesCurrentDecision(input, action)
    )
      return [];
    const source = view.own.gripOrHq.find(
      (card) => card.instanceId === action.source && card.known,
    );
    const cost = actionCreditCost(action);
    if (!source?.definitionId || cost <= 0 || view.own.credits < cost)
      return [];
    let raw: unknown;
    try {
      raw = JSON.parse(String(action.payload?.runnerStealthRefreshQuoteJson));
    } catch {
      return [];
    }
    if (!Array.isArray(raw) || !raw.length) return [];
    const rows = new Map<string, Row>();
    for (const row of raw as Row[]) {
      if (
        !row ||
        typeof row.cardId !== "string" ||
        rows.has(row.cardId) ||
        (row.counterType !== "bit" && row.counterType !== "recurring_credit") ||
        !Number.isSafeInteger(row.before) ||
        !Number.isSafeInteger(row.after) ||
        row.before < 0 ||
        row.after <= row.before
      )
        return [];
      const card = rig.find((c) => c.instanceId === row.cardId);
      const pool = card?.counterDisplays?.find(
        (display) =>
          display.counterType === row.counterType &&
          display.creditPool &&
          display.amount === row.before,
      );
      if (!card?.known || !card.subtypes?.includes("stealth") || !pool)
        return [];
      rows.set(row.cardId, row);
    }
    const refreshedRig: VisibleCard[] = rig.map((card) => {
      const row = rows.get(card.instanceId);
      return row
        ? {
            ...card,
            counters: { ...card.counters, [row.counterType]: row.after },
            counterDisplays: card.counterDisplays!.map((display) =>
              display.counterType === row.counterType && display.creditPool
                ? { ...display, amount: row.after }
                : display,
            ),
          }
        : { ...card };
    });
    const winningFort = targets.find(
      (fort) =>
        !assessKnownRezzedIcePath(
          fort.ice,
          rig.map((c) => ({ ...c })),
          runnerRunPathCreditBudgetWithVisiblePools(view.own.credits, rig),
        ).canReachAccess &&
        assessKnownRezzedIcePath(
          fort.ice,
          refreshedRig,
          runnerRunPathCreditBudgetWithVisiblePools(
            view.own.credits - cost,
            refreshedRig,
          ),
        ).canReachAccess,
    );
    if (!winningFort) return [];
    return [
      {
        developmentId: `stealth-refresh:${source.instanceId}:${winningFort.id}`,
        definitionId: source.definitionId,
        targetKind: "capability",
        phase: "execute",
        purposeCode: "unlock_known_winning_remote",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["play.runner_event"],
        actionIds: [action.actionId],
        priorityClass: "P2",
        value: 1800,
        evidenceCode: `runner_exact_stealth_refresh_unlocks_terminal_access:${winningFort.id}`,
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}
