import { CARD_IMPLEMENTATIONS } from "../../card-implementations/registry";
import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";
import { cardCounter, setCardCounter } from "../state/turn-flags-counters";
import { publicCounterMutation } from "../../mechanics/public-counter-mutations";
import { selectedChoiceIds } from "../choices/choice-validation";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";

export const HACK_COUNTER_DECAY_SOURCE = "run_end.hack_counter_decay";

function candidates(state: GameState) {
  return state.runner.rig.programs
    .filter(
      (id) =>
        state.cardInstances[id]?.controller === "runner" &&
        state.cardInstances[id]!.faceup === true &&
        cardCounter(state, id, "hack") > 0,
    )
    .sort();
}

export function queueHackCounterDecayForRunEnd(state: GameState): void {
  if (state.winner || !candidates(state).length) return;
  state.pendingRunnerHackCounterDecay =
    (state.pendingRunnerHackCounterDecay ?? 0) + 1;
}

function sourceDefinition() {
  const sources = CARD_IMPLEMENTATIONS.filter(
    (d) =>
      d.runnerEventTargetedEffect?.kind ===
        "add_strength_counter_to_installed_icebreaker" &&
      d.runnerEventTargetedEffect.counterType === "hack" &&
      d.runnerEventTargetedEffect.decayAfterRun === 1,
  );
  if (sources.length !== 1)
    throw Error("run_end_hack_counter_decay_rule_unbound");
  return CARD_DEFINITIONS_BY_ID[sources[0]!.cardDefinitionId]!;
}

function applyOne(
  state: GameState,
  target: CardInstanceId,
  action: LegalAction,
): void {
  const source = sourceDefinition();
  const definition = definitionFor(state, target);
  const before = cardCounter(state, target, "hack");
  if (before <= 0 || !candidates(state).includes(target))
    throw Error("run_end_hack_counter_choice_stale");
  setCardCounter(state, target, "hack", before - 1);
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    {
      effectId: `${target}:hack-counter-decay:${action.resolvedEffects?.length ?? 0}`,
      kind: "counter_change",
      visibility: "public",
      side: "runner",
      counterType: "hack",
      amount: 1,
      removedCounterAmount: 1,
      remainingCounters: before - 1,
      sourceDefinitionId: source.id,
      sourceTitle: source.title,
      cardDefinitionId: definition.id,
      cardTitle: definition.title,
      reason: "run_end_hack_counter_decay",
      counterMutation: publicCounterMutation({
        operation: "remove",
        counterType: "hack",
        before,
        after: before - 1,
        scope: { kind: "public_card", side: "runner", cardInstanceId: target },
      }),
    },
  ];
  const pending = state.pendingRunnerHackCounterDecay ?? 0;
  if (pending > 1) state.pendingRunnerHackCounterDecay = pending - 1;
  else delete state.pendingRunnerHackCounterDecay;
}

export function resumeHackCounterDecayAfterRun(
  state: GameState,
  action: LegalAction,
): void {
  if (state.winner) {
    delete state.pendingRunnerHackCounterDecay;
    return;
  }
  if (
    state.run ||
    state.pendingChoice ||
    state.eventModificationWindow ||
    state.imminentEvent
  )
    return;
  while ((state.pendingRunnerHackCounterDecay ?? 0) > 0) {
    const targets = candidates(state);
    if (!targets.length) {
      delete state.pendingRunnerHackCounterDecay;
      return;
    }
    if (targets.length === 1) {
      applyOne(state, targets[0]!, action);
      continue;
    }
    const source = sourceDefinition();
    action.payload = {
      ...action.payload,
      hackCounterDecayTargetCount: targets.length,
    };
    state.pendingChoice = {
      choiceId: `run_end_hack_counter_decay_${state.stateVersion + 1}`,
      source: HACK_COUNTER_DECAY_SOURCE,
      sourceCardDefinitionId: source.id,
      kind: "select_cards",
      side: "runner",
      visibility: "public",
      prompt: "Wähle ein Programm, das einen Hackmarker verliert",
      minSelections: 1,
      maxSelections: 1,
      stateVersion: state.stateVersion + 1,
      options: targets.map((id) => ({
        id: `card_${id}`,
        value: id,
        label: definitionFor(state, id).title,
        metadata: { amount: cardCounter(state, id, "hack") },
      })),
    };
    return;
  }
}

export function resolveHackCounterDecayChoice(
  state: GameState,
  action: LegalAction,
  submission: PlayerAction,
): void {
  const current = state.pendingChoice;
  const ids = selectedChoiceIds(submission.selectedChoices);
  const match = current?.options.find(
    (o) => o.id === ids[0] && o.selectable !== false,
  );
  if (
    !current ||
    current.source !== HACK_COUNTER_DECAY_SOURCE ||
    state.run ||
    current.stateVersion !== state.stateVersion ||
    action.side !== "runner" ||
    !(state.pendingRunnerHackCounterDecay && ids.length === 1) ||
    typeof match?.value !== "string" ||
    match.metadata?.amount !== cardCounter(state, match.value, "hack")
  )
    throw Error("run_end_hack_counter_choice_unbound");
  applyOne(state, match.value, action);
  delete state.pendingChoice;
}
