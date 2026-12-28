import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import {
  RandomPurposeCode,
  type CardInstanceId,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type ResolvedGameEffect,
  type RunnerDrawSequence,
  bindChoiceSource,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { isActionQuoteTransition } from "../action-quote-projection";
import { selectedChoiceIds } from "../choices/choice-validation";
import { rollDeterministicDie } from "../state/draw-random";
import { credits } from "../state/economy-mutation";
import { discardHandCard } from "../state/zone-mutation";

export const RESOURCE_CONTROL_DISCARD_SOURCE =
  "runner_draw.resource_control_discard";

function activeResourceControl(state: GameState, id: CardInstanceId) {
  const instance = state.cardInstances[id];
  if (!instance || instance.controller !== "corp" || !instance.rezzed ||
      instance.maintenance || instance.zone.zone !== "serverRoot") return;
  return engineCardByDefinitionId(instance.definitionId)?.engine.corpRunnerDrawDie;
}

export function activeResourceControlIds(state: GameState): CardInstanceId[] {
  return state.corp.servers.flatMap((server) =>
    server.root.filter((id) => activeResourceControl(state, id)),
  );
}

function queueReceipt(state: GameState, effect: ResolvedGameEffect): void {
  (state.resourceControlDrawReceipts ??= []).push(effect);
}
export function appendResourceControlDrawReceipts(state: GameState, action: LegalAction): void {
  if (!state.resourceControlDrawReceipts?.length) return;
  (action.resolvedEffects ??= []).push(...state.resourceControlDrawReceipts);
  delete state.resourceControlDrawReceipts;
}

function sourceName(sourceDefinitionId: number) {
  return CARD_DEFINITIONS_BY_ID[sourceDefinitionId]!.title;
}

/** One source at a time for the last actual draw. A suspension blocks later draws. */
export function resolveResourceControlForDraw(state: GameState, sequence: RunnerDrawSequence): boolean {
  if (!sequence.resourceControlSources?.length) return false;
  if (isActionQuoteTransition(state)) return true;
  while (sequence.resourceControlSources[0]) {
    const source = sequence.resourceControlSources.shift()!;
    const sourceDefinitionId = state.cardInstances[source]?.definitionId;
    if (sourceDefinitionId === undefined ||
        !engineCardByDefinitionId(sourceDefinitionId)?.engine.corpRunnerDrawDie)
      throw Error("resource_control_draw_source_binding_invalid");
    const drawOrdinal = sequence.drawnCardIds.length;
    const roll = rollDeterministicDie(state, [RandomPurposeCode.ResourceControlDrawDie, source, sequence.sequenceId, drawOrdinal]);
    const needsDiscard = roll === 2 && state.runner.tags > 0 && state.runner.grip.length > 0;
    let credited = 0;
    if (roll === 1) {
      credited = credits(state, "corp", 1, {
        kind: "rule_effect",
        sourceCardId: source,
        sourceDefinitionId,
        reason: "resource_control_runner_draw",
      }).creditedAmount;
    }
    queueReceipt(state, {
      effectId: `resource_control_die:${sequence.sequenceId}:${drawOrdinal}:${source}`,
      kind: roll === 1 ? "gain_credits" : "counter_change",
      reason: "resource_control_runner_draw_die",
      side: "corp",
      visibility: "public",
      sourceDefinitionId,
      sourceTitle: sourceName(sourceDefinitionId),
      amount: credited,
      dieSize: 6,
      dieRoll: roll,
      randomPurpose: RandomPurposeCode.ResourceControlDrawDie,
      randomCounterAfter: state.randomCounter,
      randomEffectOutcome: needsDiscard ? "private_discard" : roll === 1 ?
        (state.pendingCorpCreditGainReplacement ? "credit_choice" : "credit") : "none",
    });
    if (state.pendingChoice || state.eventModificationWindow) {
      sequence.resourceControlAwaitingCreditReplacement = true;
      return true;
    }
    if (needsDiscard) {
      sequence.resourceControlDiscard = { sourceId: source, sourceDefinitionId, drawOrdinal };
      state.pendingChoice = {
        choiceId: `resource_control_discard_${sequence.sequenceId}_${state.stateVersion + 1}`,
        source: bindChoiceSource(RESOURCE_CONTROL_DISCARD_SOURCE, {
          sequenceId: sequence.sequenceId,
          drawOrdinal,
        }),
        sourceCardDefinitionId: sourceDefinitionId,
        sourceCardInstanceId: source,
        side: "runner",
        kind: "select_cards",
        prompt: "Wähle privat eine Handkarte zum Abwerfen.",
        presentationKey: "resource_control_discard",
        options: state.runner.grip.map((id) => ({
          id: `card_${id}`, value: id, label: CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!.title,
          publicLabel: "Handkarte abwerfen",
        })),
        minSelections: 1,
        maxSelections: 1,
        visibility: "hidden_info_barrier",
        stateVersion: state.stateVersion + 1,
      };
      return true;
    }
  }
  delete sequence.resourceControlSources;
  return false;
}

export function resolveResourceControlDiscard(
  state: GameState, action: LegalAction, player: PlayerAction, sequence: RunnerDrawSequence,
): void {
  const receipt = sequence.resourceControlDiscard;
  const choice = state.pendingChoice;
  const selected = selectedChoiceIds(player.selectedChoices);
  if (
    !choice ||
    choice.side !== "runner" ||
    action.side !== "runner" ||
    choice.stateVersion !== state.stateVersion ||
    !receipt ||
    receipt.drawOrdinal !== sequence.drawnCardIds.length ||
    choice.sourceCardInstanceId !== receipt.sourceId ||
    choice.sourceCardDefinitionId !== receipt.sourceDefinitionId ||
    choice.source !==
      bindChoiceSource(RESOURCE_CONTROL_DISCARD_SOURCE, {
        sequenceId: sequence.sequenceId,
        drawOrdinal: receipt.drawOrdinal,
      }) ||
    selected.length !== 1
  )
    throw Error("resource_control_discard_binding_invalid");
  const target = choice.options.find((row) => row.id === selected[0])?.value;
  if (typeof target !== "string" || !state.runner.grip.includes(target))
    throw Error("resource_control_discard_target_changed");
  discardHandCard(state, "runner", target);
  delete state.pendingChoice;
  delete sequence.resourceControlDiscard;
  queueReceipt(state, {
    effectId: `resource_control_discard:${sequence.sequenceId}:${receipt.drawOrdinal}:${receipt.sourceId}`,
    kind: "discard_cards",
    reason: "resource_control_runner_draw_discard",
    cardDefinitionId: state.cardInstances[target]!.definitionId,
    side: "runner",
    visibility: "public",
    sourceDefinitionId: receipt.sourceDefinitionId,
    sourceTitle: sourceName(receipt.sourceDefinitionId),
    amount: 1,
  });
}
