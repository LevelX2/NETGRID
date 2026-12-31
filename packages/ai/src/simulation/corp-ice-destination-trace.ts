import type { CorpDecisionObservation } from "../plans/corp-decision-observation";
import type { CorpProtectionDecision } from "../plans/corp-protection-allocation";
import type { CorpTurnForecast } from "@netgrid/engine";
import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { compareIceFollowUp, type LastClickPrice } from "./corp-ice-follow-up";
import type { IcePreview } from "./corp-ice-destination";
import type {
  IceDestinationTrial,
  IceDestinationResult,
} from "./corp-ice-destination";

export type IceDestinationRecord = {
  index: number;
  version: number;
  result: IceDestinationResult;
  lastClick?: LastClickPrice;
  execution:
    | "abstained"
    | "other_plan"
    | "first_only"
    | "replanned"
    | "confirmed";
};

// Only an applied ICE opens the following comparison. The next planner
// needs no speculative action ID. Confirm only after both native commands.
export function createIceDestinationTrace() {
  const rows: IceDestinationRecord[] = [];
  let pending:
    | {
        row: IceDestinationRecord;
        observation?: Pick<CorpDecisionObservation, "iceFollowUpAction">;
        match: string;
        turn: number | undefined;
        expected: NonNullable<ReturnType<IceDestinationTrial["expected"]>>;
      }
    | undefined;
  function fresh(input: AiDecisionInput) {
    if (
      !pending ||
      input.matchId !== pending.match ||
      input.side !== "corp" ||
      input.playerView.timingPoint !== "corp_action.main" ||
      input.playerView.pendingChoice ||
      input.playerView.turnSerial !== pending.turn ||
      input.actionNumber !== pending.row.index + 1 ||
      input.playerView.stateVersion !== pending.row.version + 1
    )
      return;
    const actions = input.legalActions.filter(pending.expected.matches);
    if (actions.length === 1) return actions[0];
  }
  return {
    rows,
    followUp(
      input: AiDecisionInput,
      forecast: CorpTurnForecast,
      preview: IcePreview,
    ) {
      const action = fresh(input);
      if (!pending || !action) return;
      const { row, expected } = pending;
      if (row.result.status !== "decided" || row.result.choice !== "fort")
        return;
      return compareIceFollowUp(
        input,
        forecast,
        preview,
        action,
        expected.maximum,
        (price) => {
          row.lastClick = price;
        },
      );
    },
    applied(
      input: AiDecisionInput,
      action: LegalAction,
      direct: boolean,
      trial?: IceDestinationTrial,
      decision?: CorpProtectionDecision,
      observation?: CorpDecisionObservation,
    ) {
      const index = input.actionNumber,
        version = input.playerView.stateVersion;
      if (pending) {
        const { row } = pending;
        const next = fresh(input);
        if (pending.observation)
          pending.observation.iceFollowUpAction = next?.actionId ?? null;
        pending = undefined;
        row.execution =
          direct && next?.actionId === action.actionId
            ? "confirmed"
            : "replanned";
      }
      const result = decision?.iceDestination;
      if (!result) {
        if (trial) {
          const reference = trial.uncompared();
          if (!reference) throw Error("corp_ice_destination:missing_result");
          if (observation && observation.procedure !== "plan_competition") {
            observation.procedure = "ice_priority";
            observation.icePriority = reference;
          }
        }
        return;
      }
      if (!trial) throw Error("corp_ice_destination:missing_trial");
      const reference = trial.verify(input, result);
      if (
        decision.version !== version ||
        decision.actions.length !== 1 ||
        decision.actions[0] !== reference.action ||
        decision.scoreAction !== reference.scoreAction ||
        decision.project !== reference.project ||
        decision.need !== reference.need
      )
        throw Error("corp_ice_destination:result_binding");
      // Plan competition already records the selected path. Keep the
      // proposed ICE continuation independent, including its fresh match.
      if (observation?.procedure === "plan_competition")
        observation.iceRecommendation = { decision: structuredClone(decision) };
      const followUp = observation?.iceRecommendation ?? observation;
      const row: IceDestinationRecord = {
        index,
        version,
        result,
        execution: "abstained",
      };
      rows.push(row);
      if (result.status === "open") return;
      const expected = trial.expected();
      if (!expected) throw Error("corp_ice_destination:missing_continuation");
      if (followUp)
        followUp.plannedFollowUps = [
          { source: expected.source, server: expected.server },
        ];
      if (!direct || expected.first !== action.actionId) {
        row.execution = "other_plan";
        return;
      }
      if (!input.matchId) throw Error("corp_ice_destination:missing_match");
      row.execution = "first_only";
      pending = {
        row,
        ...(followUp ? { observation: followUp } : {}),
        match: input.matchId,
        turn: input.playerView.turnSerial,
        expected,
      };
    },
  };
}
