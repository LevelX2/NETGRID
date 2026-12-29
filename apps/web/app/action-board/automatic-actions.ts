import type { PlayerView, LegalAction } from "../../lib/presented-player-view";
import type { Side } from "@netgrid/shared";
import type { AiPacingTriggerMode } from "./board-types";
import { addStringRef } from "./references";

export function automaticEndTurnAction(
  view: PlayerView,
  actions: LegalAction[],
  side: Side,
  options: {
    accessRevealVisible?: boolean;
    exposeReviewVisible?: boolean;
    damageImpactVisible?: boolean;
    confirmationVisible?: boolean;
    actionCueVisible?: boolean;
  } = {},
): LegalAction | undefined {
  if (
    view.run ||
    options.accessRevealVisible ||
    options.exposeReviewVisible ||
    options.damageImpactVisible ||
    options.confirmationVisible ||
    options.actionCueVisible
  )
    return undefined;
  if (view.winner || view.pendingChoice || view.activeSide !== side)
    return undefined;
  const ownActions = actions.filter((action) => action.side === side);
  // Optional card abilities also use end_turn and require a player's decision.
  if (ownActions.length !== 1) return undefined;
  const [action] = ownActions;
  return action?.type === "end_turn" &&
    action.source === "game_rule" &&
    action.payload?.runnerEndTurnActionsForgone === undefined
    ? action
    : undefined;
}

export function automaticCorpMandatoryDrawAction(
  view: PlayerView,
  actions: LegalAction[],
  side: Side,
): LegalAction | undefined {
  if (
    side !== "corp" ||
    view.winner ||
    view.pendingChoice ||
    view.activeSide !== "corp"
  )
    return undefined;
  const ownActions = actions.filter((action) => action.side === side);
  const mandatoryDraw = ownActions.find(
    (action) => action.type === "mandatory_draw",
  );
  if (!mandatoryDraw) return undefined;
  return ownActions.every((action) => action.type === "mandatory_draw")
    ? mandatoryDraw
    : undefined;
}

export function isCorpEncounterPassAction(action: LegalAction): boolean {
  return (
    action.side === "corp" &&
    action.type === "continue_run" &&
    action.source === "game_rule" &&
    action.timingPoint === "run.encounter_ice"
  );
}

export function isAutomaticCorpRunPassAction(action: LegalAction): boolean {
  return (
    action.side === "corp" &&
    action.type === "decline_rez" &&
    action.source === "game_rule" &&
    action.timingPoint.startsWith("run.") &&
    action.costs.length === 0 &&
    action.targetRequirements.length === 0 &&
    (action.choiceRequirements?.length ?? 0) === 0
  );
}

export function automaticCorpRunPassAction(
  view: PlayerView,
  actions: LegalAction[],
  side: Side,
): LegalAction | undefined {
  if (side !== "corp" || !view.run || view.winner || view.pendingChoice)
    return undefined;
  const passActions = actions.filter(isAutomaticCorpRunPassAction);
  return passActions.length === 1 ? passActions[0] : undefined;
}

// A paused simulation keeps its saved speed. In a player match only
// window hold can require the next step to be requested explicitly.
export function aiPacingForGame(
  preference: AiPacingTriggerMode,
  simulation: boolean,
  windowHold: boolean,
) {
  const tempo = !simulation && preference === "manual" ? "paced" : preference;
  const trigger: AiPacingTriggerMode =
    !simulation && windowHold ? "manual" : tempo;
  return { tempo, trigger };
}

export function aiPacingDelayMs(
  mode: AiPacingTriggerMode,
  hasPendingCue: boolean,
  autoDismissMs: number,
): number | null {
  if (mode === "manual") return null;
  if (!hasPendingCue) return mode === "fast" ? 120 : 650;
  if (autoDismissMs <= 0) return mode === "fast" ? 750 : 900;
  const minimum = mode === "fast" ? 320 : 650;
  return Math.max(autoDismissMs, minimum);
}

export function humanCorpRunServerActionBlocksAutomaticRunnerAiAdvance(
  view: PlayerView | undefined,
  actions: readonly LegalAction[],
  currentRunAutoPassActive: boolean,
): boolean {
  if (
    !view?.run ||
    view.side !== "corp" ||
    view.winner ||
    view.pendingChoice ||
    currentRunAutoPassActive
  )
    return false;
  const attackedServer = view.servers.find(
    (server) => server.id === view.run?.attackedServerId,
  );
  if (!attackedServer) return false;
  const attackedServerCardIds = new Set(
    [...attackedServer.ice, ...attackedServer.root].map(
      (card) => card.instanceId,
    ),
  );
  return actions.some((action) => {
    if (action.side !== "corp" || !action.timingPoint.startsWith("run."))
      return false;
    const sourceCardIds = new Set<string>();
    if (action.abilityRef?.sourceCardInstanceId)
      sourceCardIds.add(action.abilityRef.sourceCardInstanceId);
    if (action.source !== "basic_action" && action.source !== "game_rule")
      sourceCardIds.add(action.source);
    addStringRef(sourceCardIds, action.payload?.cardId);
    return Array.from(sourceCardIds).some((cardId) =>
      attackedServerCardIds.has(cardId),
    );
  });
}

export function aiPacingFallbackDelayMs(
  mode: AiPacingTriggerMode,
  hasPendingAiCue: boolean,
): number | null {
  if (hasPendingAiCue) return null;
  if (mode === "manual") return 0;
  return 4000;
}

export function aiAdvanceRequestMode(
  pacingMode: AiPacingTriggerMode,
  observableAiVsAi: boolean,
): "single_step" | "until_human" {
  if (observableAiVsAi) return "single_step";
  return pacingMode === "fast" ? "until_human" : "single_step";
}
