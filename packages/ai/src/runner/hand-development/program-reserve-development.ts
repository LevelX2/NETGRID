import { actionClickCost, actionCreditCost } from "../../runtime/action-cost";
import { deckTactic } from "../../deck-tactics";
import type { AiDecisionInput } from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { runnerProgramReserveProfile } from "../../runner-canonical-hint-semantics";
import { assessProgramReserveTargets } from "../rig-coverage/program-reserve-targets";
import type { RunnerHandDevelopmentEvaluation } from "./runner-hand-development-types";
import type {
  RunnerEconomyPosture,
  RunnerRunTargetEvaluation,
} from "../../runner-run-target-evaluation";

/** Development admission, with conditional later-turn recovery value.
 * Only today's exact install is priced; no post-install route or future cash is certified. */
export function assessProgramReserveDevelopment(
  input: AiDecisionInput,
  evaluation: RunnerHandDevelopmentEvaluation,
  targets: readonly RunnerRunTargetEvaluation[],
  economy: RunnerEconomyPosture,
) {
  const profile = runnerProgramReserveProfile(
    evaluation.definitionId
      ? AI_HINTS_BY_CARD.get(evaluation.definitionId)
      : undefined,
  );
  if (!profile) return undefined;
  const action = input.legalActions.find(
    (a) =>
      a.actionId === evaluation.legalActionId &&
      a.type === "install_card" &&
      a.payload?.cardId === evaluation.cardInstanceId,
  );
  if (!action)
    return {
      admitted: false,
      value: 0,
      priorityClass: "P5" as const,
      evidenceCodes: ["program_reserve_development:deferred"],
    };
  const setupCredits = actionCreditCost(action);
  const target = assessProgramReserveTargets(
    input,
    input.playerView.own.heapOrArchives,
    setupCredits,
  )[0];
  const own = input.playerView.own;
  const existing = (own.rig ?? []).some(
    (c) =>
      !c.maintenance &&
      runnerProgramReserveProfile(
        c.definitionId ? AI_HINTS_BY_CARD.get(c.definitionId) : undefined,
      )?.server === profile.server,
  );
  const safePresentOpportunity = targets.some(
    (t) =>
      t.targetServerId === profile.server &&
      t.pathPassability === "reachable" &&
      !t.unrezzedIceRiskUnderfunded &&
      !(t.unavoidableVisibleIceHazardCount ?? 0),
  );
  const admitted =
    !!target &&
    target.value >= 10 &&
    !existing &&
    action.expiresAtStateVersion === input.playerView.stateVersion &&
    action.payload?.runnerProgramTrashBeforeInstall !== true &&
    !action.choiceRequirements?.length &&
    !action.targetRequirements.length &&
    action.costs.every((c) =>
      Object.keys(c).every((k) => k === "clicks" || k === "credits"),
    ) &&
    own.credits - setupCredits >= economy.minimumCreditFloor &&
    own.clicks > actionClickCost(action) &&
    own.tags === 0 &&
    safePresentOpportunity &&
    !targets.some((t) => t.scoreThreat || t.accessPayoff === "agenda");
  const coupled =
    admitted &&
    deckTactic(input) === "archive_recovery" &&
    targets.some(
      (t) =>
        t.targetServerId === profile.server &&
        t.hqInspection &&
        t.pathPassability === "reachable" &&
        t.recommendation === "run_now" &&
        !t.unrezzedIceRiskUnderfunded &&
        !t.unavoidableVisibleIceHazardCount,
    );
  return {
    admitted,
    value: admitted ? Math.min(200, 80 + target.value) : 0,
    priorityClass: coupled ? ("P4" as const) : ("P5" as const),
    evidenceCodes: [
      ...(coupled ? ["deck_tactic:archive_recovery"] : []),
      `program_reserve_development:${admitted ? "admitted" : "deferred"}`,
      `program_reserve_trigger:${profile.server}`,
      ...(target
        ? [
            `program_reserve_target:${target.card.instanceId}`,
            `program_reserve_need:${target.reason}`,
          ]
        : []),
      "program_reserve_future_recovery_conditional",
      "program_reserve_no_future_cost_or_route_claim",
    ],
  };
}
