import type {
  CardInstanceId,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import {
  singleVirusCounterTargets,
  executeSingleVirusCounterRemoval,
} from "../../mechanics/single-virus-counter-removal";
import { selectedChoiceIds } from "../choices/choice-validation";
import { definitionFor } from "../state/card-server-lookup";

export const DAMAGE_CONTROL_VIRUS_CHOICE = "corp.damage_control.choose_virus";

export function startDamageControlVirusChoice(
  state: GameState,
  action: LegalAction,
  source: CardInstanceId,
) {
  const definition = definitionFor(state, source);
  const choices = singleVirusCounterTargets(state);
  if (!choices.length || state.pendingChoice || action.costs[0]?.credits !== 2)
    throw Error("damage_control_virus_choice_not_legal");
  const version = state.stateVersion + 1;
  const bindings = choices.map((target, i) => ({
    id: `virus:${i}`,
    key: target.key,
    count: target.count,
  }));
  state.pendingChoice = {
    choiceId: `${DAMAGE_CONTROL_VIRUS_CHOICE}:${version}:${source}`,
    source: DAMAGE_CONTROL_VIRUS_CHOICE,
    sourceCardInstanceId: source,
    sourceCardDefinitionId: definition.id,
    side: "runner",
    visibility: "private_to_side",
    kind: "select_option",
    presentationKey: "damage_control_virus_choice",
    prompt: "Wähle einen Virusmarker, den die Korp entfernen muss.",
    minSelections: 1,
    maxSelections: 1,
    stateVersion: version,
    damageControlVirus: { sourceId: source, paidCredits: 2, options: bindings },
    options: choices.map((target, i) => ({
      id: bindings[i]!.id,
      label: `${target.label} · ${target.type}`,
      metadata: {
        amount: target.count,
        secondaryAmount: target.mandatoryDrawReduction,
        optionKind: target.type,
        targetTitle: target.label,
        ...(target.targetDefinitionId === undefined
          ? {}
          : { targetDefinitionId: target.targetDefinitionId }),
      },
    })),
  };
}

export function resolveDamageControlVirusChoice(
  state: GameState,
  action: LegalAction,
  actor: PlayerAction,
) {
  const choice = state.pendingChoice;
  const receipt = choice?.damageControlVirus;
  const selected = selectedChoiceIds(actor.selectedChoices);
  if (
    choice?.source !== DAMAGE_CONTROL_VIRUS_CHOICE ||
    !receipt ||
    receipt.sourceId !== choice.sourceCardInstanceId ||
    action.side !== "runner" ||
    choice.side !== "runner" ||
    choice.stateVersion !== state.stateVersion ||
    selected.length !== 1
  )
    throw Error("damage_control_virus_choice_stale");
  const source = state.cardInstances[receipt.sourceId];
  const definition = definitionFor(state, receipt.sourceId);
  if (
    !source?.rezzed ||
    !source.faceup ||
    source.controller !== "corp" ||
    source.zone.side !== "corp" ||
    source.zone.zone !== "serverRoot" ||
    definition.id !== choice.sourceCardDefinitionId
  )
    throw Error("damage_control_virus_source_unbound");
  const bound = receipt.options.find((item) => item.id === selected[0]);
  const target = singleVirusCounterTargets(state).find(
    (candidate) =>
      candidate.key === bound?.key && candidate.count === bound.count,
  );
  if (!bound || !target) throw Error("damage_control_virus_counter_stale");
  delete state.pendingChoice;
  executeSingleVirusCounterRemoval(
    state,
    action,
    target,
    definition.id,
    definition.title,
    receipt.paidCredits,
  );
  const recorded = action.resolvedEffects?.at(-1);
  if (recorded?.kind !== "counter_change")
    throw Error("damage_control_virus_receipt_missing");
  recorded.reason = "damage_control_virus_counter_removed";
}
