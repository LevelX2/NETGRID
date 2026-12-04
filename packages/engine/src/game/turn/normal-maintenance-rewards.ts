import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { RUNNER_DRAW_PROJECTION_SCHEMA_VERSION } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { isInstalledRunnerCard } from "../../mechanics/maintenance-state";
import { runnerDirectDrawProjectionPayload } from "../../ability-engine/runner-draw-projection";
import { selectedChoiceIds } from "../choices/choice-validation";
import type { TurnBasicExecutionHost } from "./turn-basic-execution";

export const NORMAL_MAINTENANCE_DRAW_SOURCE =
  "maintenance.normal_completion_draw";
type Reward = NonNullable<
  GameState["pendingNormalMaintenanceRewards"]
>["remaining"][number];

/** Called only after the normal state action has paid and removed its marker. */
export function recordNormalMaintenanceCompletion(
  state: GameState,
  targetCardId: CardInstanceId,
): void {
  const target = state.cardInstances[targetCardId];
  const turnSerial = state.turnSerial;
  if (
    !target ||
    target.maintenance ||
    state.run ||
    state.activeSide !== target.controller ||
    state.timingPoint !== `${target.controller}_action.main` ||
    !Number.isSafeInteger(turnSerial) ||
    turnSerial! < 0
  )
    throw Error("normal_maintenance_completion_binding_invalid");
  if (state.normalMaintenanceThisTurn?.turnSerial !== turnSerial)
    state.normalMaintenanceThisTurn = {
      turnSerial: turnSerial!,
      controllers: [],
    };
  const entry = state.normalMaintenanceThisTurn!;
  if (entry.controllers.includes(target.controller)) return;
  entry.controllers.push(target.controller);
  if (target.controller !== "runner") return;
  const remaining = [
    ...state.runner.rig.programs,
    ...state.runner.rig.hardware,
    ...state.runner.rig.resources,
  ]
    .slice()
    .sort()
    .flatMap((sourceCardId): Reward[] => {
      const card = state.cardInstances[sourceCardId]!;
      if (
        card.controller !== "runner" ||
        !card.rezzed ||
        !card.faceup ||
        card.maintenance ||
        !isInstalledRunnerCard(state, sourceCardId)
      )
        return [];
      const reward = cardImplementationForDefinitionId(
        card.definitionId,
      )?.normalMaintenanceReward;
      return reward
        ? [
            {
              sourceCardId,
              sourceDefinitionId: card.definitionId,
              amount: reward.effect.amount,
            },
          ]
        : [];
    });
  if (!remaining.length) return;
  if (state.pendingNormalMaintenanceRewards || state.pendingChoice)
    throw Error("normal_maintenance_reward_window_occupied");
  state.pendingNormalMaintenanceRewards = {
    turnSerial: turnSerial!,
    targetCardId,
    remaining,
  };
}

function targetPayload(state: GameState) {
  const target =
    state.cardInstances[state.pendingNormalMaintenanceRewards!.targetCardId]!;
  return target.faceup || target.rezzed
    ? { normalMaintenanceTargetDefinitionId: target.definitionId }
    : {};
}

function resultPayload(
  state: GameState,
  action: LegalAction,
  reward: Reward,
  status: "declined" | "pending" | "completed",
  drawnCount: number,
) {
  action.payload = {
    ...action.payload,
    ...targetPayload(state),
    normalMaintenanceDrawSourceDefinitionId: reward.sourceDefinitionId,
    normalMaintenanceDrawStatus: status,
    normalMaintenanceDrawnCount: drawnCount,
  };
}

/** Runs once after each action. Draw/tax/replacement owners finish before the next copy. */
export function resumeNormalMaintenanceRewards(
  state: GameState,
  action: LegalAction,
): void {
  const pending = state.pendingNormalMaintenanceRewards;
  if (!pending) return;
  if (pending.turnSerial !== state.turnSerial)
    throw Error("normal_maintenance_reward_turn_drift");
  if (state.winner) {
    delete state.pendingNormalMaintenanceRewards;
    return;
  }
  if (pending.drawing) {
    const interrupted = !!(
      state.pendingChoice ||
      state.runnerDrawSequence ||
      state.eventModificationWindow ||
      state.pendingAddTagContinuation
    );
    resultPayload(
      state,
      action,
      pending.drawing,
      interrupted ? "pending" : "completed",
      pending.drawing.drawnCount,
    );
    if (interrupted) return;
    delete pending.drawing;
  }
  if (
    state.pendingChoice ||
    state.runnerDrawSequence ||
    state.eventModificationWindow ||
    state.pendingAddTagContinuation
  )
    return;
  const reward = pending.remaining[0];
  if (!reward) {
    delete state.pendingNormalMaintenanceRewards;
    return;
  }
  const projection = runnerDirectDrawProjectionPayload(state, [reward.amount]);
  state.pendingChoice = {
    choiceId: `normal_maintenance_draw_${pending.turnSerial}_${reward.sourceCardId}_${state.stateVersion + 1}`,
    source: NORMAL_MAINTENANCE_DRAW_SOURCE,
    sourceCardInstanceId: reward.sourceCardId,
    sourceCardDefinitionId: reward.sourceDefinitionId,
    presentationKey: "normal_maintenance_draw",
    side: "runner",
    prompt: "Nach normaler Wartung Karten ziehen?",
    kind: "select_option",
    options: [
      {
        id: "draw",
        value: "draw",
        label: "Karten ziehen",
        metadata: { amount: reward.amount },
        runnerDrawProjection: {
          schemaVersion: RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
          projectedGrossDrawCount: projection.projectedGrossDrawCount,
          projectedPostDrawDispositionCount:
            projection.projectedPostDrawDispositionCount,
          projectedNetHandDelta: projection.projectedNetHandDelta,
          visibleDrawTaxSourceCount: projection.visibleDrawTaxSourceCount,
        },
      },
      { id: "decline", value: "decline", label: "Auf das Ziehen verzichten" },
    ],
    minSelections: 1,
    maxSelections: 1,
    visibility: "public",
    stateVersion: state.stateVersion + 1,
  };
  state.activeSide = "runner";
  action.payload = {
    ...action.payload,
    ...targetPayload(state),
    normalMaintenanceDrawOpenedSourceDefinitionId: reward.sourceDefinitionId,
    normalMaintenanceDrawOfferedAmount: reward.amount,
  };
}

export function resolveNormalMaintenanceDrawChoice(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
  draw: Pick<
    TurnBasicExecutionHost["draw"],
    "drawRunnerCards" | "applyRunnerDrawSummaryPayload"
  >,
): void {
  const choice = state.pendingChoice;
  const pending = state.pendingNormalMaintenanceRewards;
  const reward = pending?.remaining[0];
  const selected = selectedChoiceIds(playerAction.selectedChoices);
  if (
    !choice ||
    choice.source !== NORMAL_MAINTENANCE_DRAW_SOURCE ||
    !pending ||
    pending.drawing ||
    !reward ||
    pending.turnSerial !== state.turnSerial ||
    choice.side !== "runner" ||
    action.side !== "runner" ||
    playerAction.side !== "runner" ||
    choice.stateVersion !== state.stateVersion ||
    action.payload?.choiceId !== choice.choiceId ||
    choice.sourceCardInstanceId !== reward.sourceCardId ||
    choice.sourceCardDefinitionId !== reward.sourceDefinitionId ||
    selected.length !== 1 ||
    !["draw", "decline"].includes(selected[0]!) ||
    !choice.options.some((o) => o.id === selected[0] && o.selectable !== false)
  )
    throw Error("normal_maintenance_draw_choice_binding_invalid");
  pending.remaining.shift();
  delete state.pendingChoice;
  action.payload = { ...action.payload, choiceVisibility: "public" };
  if (selected[0] === "decline") {
    resultPayload(state, action, reward, "declined", 0);
    return;
  }
  pending.drawing = { ...reward, drawnCount: 0 };
  const summary = draw.drawRunnerCards(state, reward.amount);
  pending.drawing.drawnCount = summary.drawnCount;
  if (state.runnerDrawSequence)
    pending.drawing.drawSequenceId = state.runnerDrawSequence.sequenceId;
  draw.applyRunnerDrawSummaryPayload(state, action, summary);
}
