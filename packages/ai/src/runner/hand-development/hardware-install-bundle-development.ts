import { actionCreditCost } from "../../runtime/action-cost";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { actionMatchesCurrentDecision } from "../../actions/current-legal-action";
import { runnerPreparedCardNeed } from "./hand-development-evaluation";
import type { RunnerDevelopmentSignal } from "./development-types";

type Row = { cardId: string; discount: boolean; cost: number };
export function isRunnerHardwareBundleAction(action: LegalAction): boolean {
  return (
    action.type === "play_event" &&
    typeof action.payload?.runnerHardwareBundleQuoteJson === "string"
  );
}

export function runnerHardwareBundleDevelopments(
  input: AiDecisionInput,
): RunnerDevelopmentSignal[] {
  return input.legalActions.flatMap((action) => {
    if (
      input.side !== "runner" ||
      !isRunnerHardwareBundleAction(action) ||
      !actionMatchesCurrentDecision(input, action)
    )
      return [];
    const grip = input.playerView.own.gripOrHq;
    const source = grip.find((c) => c.instanceId === action.source && c.known);
    if (!source?.definitionId) return [];
    let raw: { limit?: number; rows?: Row[] };
    try {
      raw = JSON.parse(String(action.payload?.runnerHardwareBundleQuoteJson));
    } catch {
      return [];
    }
    if (
      !raw ||
      !Number.isSafeInteger(raw.limit) ||
      raw.limit! < 1 ||
      !Array.isArray(raw.rows) ||
      raw.rows.some(
        (row) =>
          !row ||
          typeof row.cardId !== "string" ||
          typeof row.discount !== "boolean" ||
          !Number.isSafeInteger(row.cost) ||
          row.cost < 0 ||
          !grip.some(
            (c) =>
              c.instanceId === row.cardId && c.known && c.type === "hardware",
          ),
      )
    )
      return [];
    const cash =
      input.playerView.own.credits -
      actionCreditCost(action);
    const productive = raw.rows.filter((row) => {
      const card = grip.find((c) => c.instanceId === row.cardId)!;
      const need = runnerPreparedCardNeed({ input }, card);
      return (
        row.cost <= cash &&
        need.currentNeed !== "none" &&
        need.developmentRole !== "duplicate_or_low_value"
      );
    });
    const paired = productive.some((a) =>
      productive.some(
        (b) =>
          a.cardId !== b.cardId &&
          (!a.discount || !b.discount) &&
          a.cost + b.cost <= cash,
      ),
    );
    if (!paired && !productive.some((row) => row.discount)) return [];
    return [
      {
        developmentId: `hardware-install-bundle:${source.instanceId}`,
        definitionId: source.definitionId,
        targetKind: "capability",
        phase: "execute",
        purposeCode: "develop_productive_hardware_bundle",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: true,
        semanticActionTypes: ["play.runner_event"],
        actionIds: [action.actionId],
        priorityClass: "P3",
        value: paired ? 360 : 220,
        evidenceCode: paired
          ? "runner_hardware_bundle_saves_install_action"
          : "runner_hardware_bundle_saves_install_credits",
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}
