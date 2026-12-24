import type { GameState, LegalAction, PlayerAction } from "@netgrid/shared";
import { RUNNER_DRAW_PROJECTION_SCHEMA_VERSION } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { isInstalledRunnerCard } from "../../mechanics/maintenance-state";
import { phaseOwner } from "../../mechanics/phase-owner";
import { runnerDirectDrawProjectionPayload } from "../../ability-engine/runner-draw-projection";
import { selectedChoiceIds } from "../choices/choice-validation";
import type { TurnBasicExecutionHost } from "../turn/turn-basic-execution";

export const FIRST_DAMAGE_DRAW_SOURCE = "damage.first_suffered_draw";
type Reward = NonNullable<
  GameState["pendingFirstDamageRewards"]
>["remaining"][number];

/** The final damage owner calls this after prevention and flatline determination. */
export function recordFirstRunnerDamage(
  state: GameState,
  damageId: string,
): void {
  const turnSerial = state.turnSerial;
  if (!Number.isSafeInteger(turnSerial) || turnSerial! < 0 || !damageId)
    throw Error("first_damage_event_binding_invalid");
  if (state.firstRunnerDamageThisTurn?.turnSerial === turnSerial) return;
  state.firstRunnerDamageThisTurn = { turnSerial: turnSerial!, damageId };
  if (state.winner) return;
  const remaining = Object.values(state.cardInstances)
    .filter(
      (card) =>
        card.controller === "runner" &&
        card.faceup &&
        card.rezzed &&
        !card.maintenance &&
        isInstalledRunnerCard(state, card.instanceId),
    )
    .sort((a, b) =>
      a.instanceId < b.instanceId ? -1 : a.instanceId > b.instanceId ? 1 : 0,
    )
    .flatMap((card): Reward[] => {
      const reward = cardImplementationForDefinitionId(
        card.definitionId,
      )?.firstDamageReward;
      return reward
        ? [
            {
              sourceCardId: card.instanceId,
              sourceDefinitionId: card.definitionId,
              amount: reward.effect.amount,
            },
          ]
        : [];
    });
  if (!remaining.length) return;
  if (state.pendingFirstDamageRewards)
    throw Error("first_damage_reward_window_occupied");
  state.pendingFirstDamageRewards = {
    turnSerial: turnSerial!,
    damageId,
    returnActiveSide: state.activeSide,
    remaining,
  };
}

function resultPayload(
  action: LegalAction,
  reward: Reward,
  status: "declined" | "pending" | "completed",
  drawnCount: number,
): void {
  action.payload = {
    ...action.payload,
    firstDamageDrawSourceDefinitionId: reward.sourceDefinitionId,
    firstDamageDrawStatus: status,
    firstDamageDrawnCount: drawnCount,
  };
}

/** Open immediately so the existing damage/effect/run owners can suspend. */
export function openFirstDamageReward(state: GameState): void {
  const pending = state.pendingFirstDamageRewards;
  if (
    !pending ||
    pending.drawing ||
    state.winner ||
    state.pendingChoice ||
    state.runnerDrawSequence ||
    state.eventModificationWindow ||
    state.pendingAddTagContinuation
  )
    return;
  const reward = pending.remaining[0];
  if (!reward) return;
  const projection = runnerDirectDrawProjectionPayload(state, [reward.amount]);
  state.pendingChoice = {
    choiceId: `first_damage_draw_${pending.turnSerial}_${reward.sourceCardId}_${state.stateVersion + 1}`,
    source: FIRST_DAMAGE_DRAW_SOURCE,
    sourceCardInstanceId: reward.sourceCardId,
    sourceCardDefinitionId: reward.sourceDefinitionId,
    presentationKey: "first_damage_draw",
    side: "runner",
    prompt: "Nach dem ersten erlittenen Schaden Karten ziehen?",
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
}

/** Finish ordinary draw/tax/replacement before the next independently bound copy. */
export function resumeFirstDamageRewards(
  state: GameState,
  action: LegalAction,
): void {
  const pending = state.pendingFirstDamageRewards;
  if (!pending) return;
  if (pending.turnSerial !== state.turnSerial)
    throw Error("first_damage_reward_turn_drift");
  if (state.winner) {
    delete state.pendingFirstDamageRewards;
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
      action,
      pending.drawing,
      interrupted ? "pending" : "completed",
      pending.drawing.drawnCount,
    );
    if (interrupted) return;
    delete pending.drawing;
  }
  if (!pending.remaining.length) {
    // Damage can end the run; its last window no longer decides who acts.
    state.activeSide = phaseOwner(state) ?? pending.returnActiveSide;
    delete state.pendingFirstDamageRewards;
    return;
  }
  openFirstDamageReward(state);
  if (state.pendingChoice?.source === FIRST_DAMAGE_DRAW_SOURCE) {
    state.activeSide = "runner";
    action.payload = {
      ...action.payload,
      firstDamageDrawOpenedSourceDefinitionId:
        pending.remaining[0]!.sourceDefinitionId,
      firstDamageDrawOfferedAmount: pending.remaining[0]!.amount,
    };
  }
}

export function resolveFirstDamageDrawChoice(
  state: GameState,
  action: LegalAction,
  playerAction: PlayerAction,
  draw: Pick<
    TurnBasicExecutionHost["draw"],
    "drawRunnerCards" | "applyRunnerDrawSummaryPayload"
  >,
): void {
  const choice = state.pendingChoice;
  const pending = state.pendingFirstDamageRewards;
  const reward = pending?.remaining[0];
  const selected = selectedChoiceIds(playerAction.selectedChoices);
  if (
    !choice ||
    choice.source !== FIRST_DAMAGE_DRAW_SOURCE ||
    !pending ||
    pending.drawing ||
    !reward ||
    pending.turnSerial !== state.turnSerial ||
    pending.damageId !== state.firstRunnerDamageThisTurn?.damageId ||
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
    throw Error("first_damage_draw_choice_binding_invalid");
  pending.remaining.shift();
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    choiceVisibility: "public",
    firstDamageDrawDecision: true,
  };
  if (selected[0] === "decline") {
    resultPayload(action, reward, "declined", 0);
    return;
  }
  pending.drawing = { ...reward, drawnCount: 0 };
  const summary = draw.drawRunnerCards(state, reward.amount);
  pending.drawing.drawnCount = summary.drawnCount;
  if (state.runnerDrawSequence)
    pending.drawing.drawSequenceId = state.runnerDrawSequence.sequenceId;
  draw.applyRunnerDrawSummaryPayload(state, action, summary);
}
