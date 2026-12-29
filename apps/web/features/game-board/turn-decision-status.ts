import type { Side, ServerId } from "@netgrid/shared";
import type { PlayerView } from "../../lib/presented-player-view";
import {
  currentTurnNumberForView,
  turnSideForView,
} from "./board-view-helpers";

type Phase = "setup" | "start" | "action" | "end" | "run" | "finished";
type Step =
  | "mulligan"
  | "mandatoryDraw"
  | "actions"
  | "beforeEnd"
  | "endConfirm"
  | "endAbilities"
  | "discard"
  | "checkpoint"
  | "choice"
  | "prevention"
  | "replacement"
  | "runStart"
  | "fortReaction"
  | "approach"
  | "rez"
  | "encounter"
  | "movement"
  | "beforeAccess"
  | "access"
  | "finished";
export type TurnDecisionStatus = {
  turn: number | null;
  turnSide: Side | null;
  phase: Phase;
  step: Step;
  serverId?: Exclude<ServerId, "new_remote">;
  decisionSide: Side | null;
  ownReaction: boolean;
};

/** No private opponent choices, personal hold modes or displayed action labels
 * enter this projection. An own action is an authority for acting, not proof
 * that the other side has no simultaneous support offer. */
export function turnDecisionStatus(
  view: PlayerView,
  confirmedDecisionOwner?: Side,
): TurnDecisionStatus {
  const turnSide = turnSideForView(view);
  const ownChoice =
    view.pendingChoice?.side === view.side ? view.pendingChoice : undefined;
  const ownOffers = view.legalActions.filter(
    (action) => action.side === view.side,
  );
  const decisionSide =
    confirmedDecisionOwner ?? ownChoice?.side ?? view.activeSide;
  const base = {
    turn: turnSide ? currentTurnNumberForView(view) : null,
    turnSide,
    decisionSide:
      !confirmedDecisionOwner &&
      decisionSide === view.side &&
      !ownChoice &&
      ownOffers.length === 0
        ? null
        : decisionSide,
    ownReaction:
      !ownChoice && decisionSide !== view.side && ownOffers.length > 0,
  };
  if (view.phase === "game_over" || view.winner)
    return {
      ...base,
      turn: null,
      turnSide: null,
      decisionSide: null,
      ownReaction: false,
      phase: "finished",
      step: "finished",
    };
  if (view.phase === "setup")
    return { ...base, phase: "setup", step: "mulligan" };

  let phase: Phase;
  let step: Step;
  if (view.run) {
    phase = "run";
    switch (view.run.phase) {
      case "approach_ice":
        // An approach positioned at the fort before any ICE is the
        // run-start window, not the later movement/access window.
        step =
          ownChoice?.presentationKey === "start_run_redirect" ||
          view.timingPoint === "runner_action.main" ||
          (view.run.position?.kind === "server" && !view.run.hasPassedIce)
            ? "runStart"
            : ownOffers.some(
                  (a) => a.type === "rez_ice" || a.type === "decline_rez",
                )
              ? "rez"
              : "approach";
        break;
      case "encounter_ice":
        step = "encounter";
        break;
      case "movement":
        if (view.timingPoint === "run.movement_rez_window") {
          step = view.run.position?.kind === "server" ? "fortReaction" : "rez";
        } else if (
          view.timingPoint === "run.jack_out_window" &&
          view.run.position?.kind === "server"
        ) {
          // The Fort-only pass and the subsequent Runner choice use the
          // very same timing, position and activeSide. The actual decision
          // owner resolves this in live play. Without it, only own offers
          // can establish the step; otherwise keep neutral movement.
          if (
            confirmedDecisionOwner === "corp" ||
            (!confirmedDecisionOwner &&
              ownOffers.some((a) => a.payload?.runFortPassPass === true))
          )
            step = "fortReaction";
          else if (
            confirmedDecisionOwner === "runner" ||
            (!confirmedDecisionOwner &&
              ownOffers.some(
                (a) => a.type === "continue_run" || a.type === "jack_out",
              ))
          )
            step = "beforeAccess";
          else step = "movement";
        } else if (view.timingPoint === "game.checkpoint") {
          step = ownOffers.some(
            (a) =>
              a.type === "continue_run" &&
              a.payload?.hiddenRunnerResourceAccessStartContinue === true,
          )
            ? "beforeAccess"
            : "checkpoint";
        } else step = "movement";
        break;
      case "access":
        step = "access";
        break;
    }
  } else {
    switch (view.phase) {
      case "corp_draw_phase":
        phase = "start";
        step = "mandatoryDraw";
        break;
      case "corp_discard_phase":
      case "runner_discard_phase":
        phase = "end";
        step = view.timingPoint.endsWith("select_cards")
          ? "discard"
          : view.timingPoint === "runner_discard.flatline_check"
            ? "checkpoint"
            : "endConfirm";
        break;
      default: {
        phase = "action";
        step = "actions";
        if (view.phase === "runner_action_phase" && view.side === "runner") {
          const endOffers = ownOffers.filter((a) => a.type === "end_turn");
          const final = endOffers.some(
            (a) => a.payload?.runnerEndTurnFinal === true,
          );
          const ordinary = ownOffers.some(
            (a) =>
              a.type !== "end_turn" &&
              a.type !== "set_hosted_credit_reservation",
          );
          const optional = endOffers.some((a) => a.source !== "game_rule");
          if (final) {
            phase = "end";
            step = optional ? "endAbilities" : "endConfirm";
          } else if (
            !ordinary &&
            endOffers.some(
              (a) => a.payload?.runnerEndTurnActionsForgone !== undefined,
            )
          )
            step = "beforeEnd";
          else if (!ordinary && optional) {
            phase = "end";
            step = "endAbilities";
          }
        }
      }
    }
  }
  if (ownChoice) {
    const prevention = [
      "damage_prevention",
      "counter_prevention",
      "trash_prevention_targets",
      "expose_prevention",
    ].some((key) => ownChoice.presentationKey === key);
    if (!view.run && ownChoice.presentationKey === "turn_start_order") {
      phase = "start";
      step = "choice";
    } else if (
      ownChoice.presentationKey === "damage_replacement" ||
      ownChoice.presentationKey === "pdca_damage_replacement"
    )
      step = "replacement";
    else if (prevention) step = "prevention";
    else if (
      step === "mandatoryDraw" ||
      step === "actions" ||
      step === "endConfirm" ||
      step === "checkpoint" ||
      step === "endAbilities"
    )
      step = "choice";
  }
  // A reaction can pass the decision to the other side. Only the turn
  // owner's public clicks describe how many actions remain.
  if (
    step === "actions" &&
    (view.phase === "corp_action_phase" || view.phase === "runner_action_phase")
  ) {
    const player = turnSide === view.side ? view.own : view.opponent;
    if (player.clicks === 0) step = "beforeEnd";
  }
  return {
    ...base,
    phase,
    step,
    ...(view.run ? { serverId: view.run.attackedServerId } : {}),
  };
}
