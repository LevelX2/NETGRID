import { createChronicleFlowCursor, reportCompletionDraw } from "../../mechanics/chronicle-flow-cursor";
import {
  currentExecution,
  suspendExecution,
} from "../../mechanics/execution-stack";
import type {
  ChoiceRequest,
  FirstDamageDrawFrame,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import {
  CHRONICLE_START_SLOTS,
  BAD_PUBLICITY_LOSS_THRESHOLD,
  RUNNER_DRAW_PROJECTION_SCHEMA_VERSION,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { isInstalledRunnerCard } from "../../mechanics/maintenance-state";
import { returnActingSide } from "../../mechanics/acting-side";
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
  // A simultaneous publicity win still resolves the printed damage, but
  // cannot leave an optional draw waiting past the victory checkpoint.
  if (state.winner || state.corp.badPublicity >= BAD_PUBLICITY_LOSS_THRESHOLD)
    return;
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
  // A dependent trash stays on the stack throughout prevention. Other
  // callers bind when they suspend their remaining effects after damage.
  const caller = currentExecution(state);
  state.pendingFirstDamageRewards = {
    turnSerial: turnSerial!,
    damageId,
    returnTo:
      caller?.kind === "trash_damage_source" && caller.damageId === damageId
        ? caller.kind
        : "standalone",
    returnActiveSide: state.activeSide,
    sourceOrder: remaining.map((reward) => reward.sourceCardId),
    answered: 0,
    remaining,
  };
}

function resultPayload(
  state: GameState,
  action: LegalAction,
  reward: Reward,
  status: "declined" | "pending" | "completed",
  drawnCount: number,
): void {
  reportCompletionDraw(state, action, reward.chronicle, "damage", "result");
  action.payload = {
    ...action.payload,
    firstDamageDrawSourceDefinitionId: reward.sourceDefinitionId,
    firstDamageDrawStatus: status,
    firstDamageDrawnCount: drawnCount,
  };
}

export function firstDamageChoiceId(
  pending: NonNullable<GameState["pendingFirstDamageRewards"]>,
  version: number,
) {
  // Public IDs identify the decision, never the physical copy.
  return `first_damage_draw_${pending.turnSerial}_${pending.answered + 1}_${version}`;
}

export function firstDamageChoiceBound(
  state: GameState,
  choice: ChoiceRequest,
  version: number,
) {
  const reward = state.pendingFirstDamageRewards;
  const source = reward?.remaining[0];
  return (
    !!reward &&
    !reward.drawing &&
    !!source &&
    choice.source === FIRST_DAMAGE_DRAW_SOURCE &&
    choice.side === "runner" &&
    choice.stateVersion === version &&
    choice.choiceId === firstDamageChoiceId(reward, version) &&
    choice.sourceCardInstanceId === source.sourceCardId &&
    choice.sourceCardDefinitionId === source.sourceDefinitionId &&
    choice.presentationKey === "first_damage_draw" &&
    choice.kind === "select_option" && choice.visibility === "public" &&
    choice.minSelections === 1 && choice.maxSelections === 1 &&
    Array.isArray(choice.options) && choice.options.length === 2 &&
    choice.options[0]?.id === "draw" && choice.options[0].value === "draw" &&
    choice.options[0].metadata?.amount === source.amount &&
    choice.options[0].selectable !== false &&
    choice.options[1]?.id === "decline" && choice.options[1].value === "decline" &&
    choice.options[1].selectable !== false
  );
}

/** A credit replacement may span multiple answers. Only the income
 * owner can release its suspended choice into the new action version. */
export function restoreRewardChoice(
  state: GameState,
  choice: ChoiceRequest,
): void {
  if (choice.source === FIRST_DAMAGE_DRAW_SOURCE) {
    const reward = state.pendingFirstDamageRewards;
    if (!reward || !firstDamageChoiceBound(state, choice, choice.stateVersion))
      throw Error("first_damage_suspended_choice_invalid");
    choice.choiceId = firstDamageChoiceId(reward, state.stateVersion + 1);
  }
  state.pendingChoice = choice;
}

/** Open immediately so the existing damage/effect/run owners can suspend. */
export function openFirstDamageReward(state: GameState): void {
  const pending = state.pendingFirstDamageRewards;
  if (
    !pending ||
    currentExecution(state)?.kind === "first_damage_draw" ||
    state.winner ||
    state.pendingRunEndCreditRewards?.suspendedChoice?.source ===
      FIRST_DAMAGE_DRAW_SOURCE ||
    state.pendingMaintenanceEntryCreditRewards?.suspendedChoice?.source ===
      FIRST_DAMAGE_DRAW_SOURCE ||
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
    choiceId: firstDamageChoiceId(pending, state.stateVersion + 1),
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

export function firstDamageDrawPending(state: GameState): boolean {
  return !!(
    state.pendingChoice ||
    state.runnerDrawSequence ||
    state.eventModificationWindow ||
    state.replacementWindow ||
    state.pendingAddTagContinuation ||
    state.tagAvoidanceDrawFrames?.length
  );
}

export function completeFirstDamageDraw(
  state: GameState,
  action: LegalAction,
  frame: FirstDamageDrawFrame,
) {
  if (
    frame.damageId !== state.pendingFirstDamageRewards?.damageId ||
    frame.damageId !== state.firstRunnerDamageThisTurn?.damageId ||
    state.cardInstances[frame.sourceCardId]?.definitionId !==
      frame.sourceDefinitionId ||
    !Number.isSafeInteger(frame.drawnCount) ||
    frame.drawnCount < 0
  )
    throw Error("first_damage_draw_return_unbound");
  const pending = state.pendingFirstDamageRewards;
  if (
    pending.drawing?.sourceCardId !== frame.sourceCardId ||
    pending.drawing.drawnCount !== frame.drawnCount ||
    pending.drawing.drawSequenceId !== frame.drawSequenceId
  )
    throw Error("first_damage_draw_binding_invalid");
  delete pending.drawing;
  resultPayload(state, action, frame, "completed", frame.drawnCount);
  resumeFirstDamageRewards(state, action);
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
  const drawing = currentExecution(state);
  if (drawing?.kind === "first_damage_draw") {
    if (firstDamageDrawPending(state))
      resultPayload(state, action, drawing, "pending", drawing.drawnCount);
    return;
  }
  if (!pending.remaining.length) {
    // Damage can end the run; its last window no longer decides who acts.
    returnActingSide(state, pending.returnActiveSide);
    const parent = pending.tagReturn;
    if (parent) {
      if (
        state.pendingTagDamageReactions ||
        state.pendingAddTagContinuation ||
        state.runnerDrawSequence ||
        state.pendingRunTagReceiptRemoval
      )
        throw Error("tag_damage_child_pending");
      if (parent.remaining.length)
        state.pendingTagDamageReactions = { remaining: parent.remaining };
      if (parent.continuation)
        state.pendingAddTagContinuation = parent.continuation;
      if (parent.draw) state.runnerDrawSequence = parent.draw;
      if (parent.removal) state.pendingRunTagReceiptRemoval = parent.removal;
    }
    delete state.pendingFirstDamageRewards;
    return;
  }
  openFirstDamageReward(state);
  if (state.pendingChoice?.source === FIRST_DAMAGE_DRAW_SOURCE)
    state.activeSide = "runner";
}

/** Departure damage can open a draw after the regular reward checkpoint.
 * Bind the offer once, when the action's visible choice is final. */
export function reportFirstDamageOffer(state: GameState, action: LegalAction): void {
  if (state.pendingChoice?.source === FIRST_DAMAGE_DRAW_SOURCE) {
    const reward = state.pendingFirstDamageRewards?.remaining[0];
    if (!reward) throw Error("first_damage_draw_choice_binding_invalid");
    // Income can rebind this still unanswered choice in a later version.
    // Its original public offer remains open; restoration is not a new offer.
    const reported = reward.chronicle?.lastReportedStateVersion;
    if (reported !== undefined && reported < state.stateVersion + 1) return;
    reward.chronicle ??= createChronicleFlowCursor(state, CHRONICLE_START_SLOTS.firstDamage);
    reportCompletionDraw(state, action, reward.chronicle, "damage", "opened");
    action.payload = {
      ...action.payload,
      firstDamageDrawOpenedSourceDefinitionId: reward.sourceDefinitionId,
      firstDamageDrawOfferedAmount: reward.amount,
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
    currentExecution(state)?.kind === "first_damage_draw" ||
    !reward ||
    !reward.chronicle ||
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
  pending.answered++;
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    choiceVisibility: "public",
  };
  if (selected[0] === "decline") {
    resultPayload(state, action, reward, "declined", 0);
    return;
  }
  const summary = draw.drawRunnerCards(state, reward.amount);
  draw.applyRunnerDrawSummaryPayload(state, action, summary);
  if (!state.winner && firstDamageDrawPending(state)) {
    pending.drawing = {
      drawnCount: summary.drawnCount,
      sourceCardId: reward.sourceCardId,
      ...(state.runnerDrawSequence
        ? { drawSequenceId: state.runnerDrawSequence.sequenceId }
        : {}),
    };
    suspendExecution(state, {
      kind: "first_damage_draw",
      damageId: pending.damageId,
      ...reward,
      chronicle: reward.chronicle,
      drawnCount: summary.drawnCount,
      ...(state.runnerDrawSequence
        ? { drawSequenceId: state.runnerDrawSequence.sequenceId }
        : {}),
    });
  } else {
    resultPayload(state, action, reward, "completed", summary.drawnCount);
  }
}
