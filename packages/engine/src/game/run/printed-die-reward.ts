import { returnActingSide } from "../../mechanics/acting-side";
import { bindChoiceSource } from "@netgrid/shared";
import { printedDieRewardParameters } from "@netgrid/cards/engine";
import { iceEncounterGeometry } from "./ice-encounter-geometry";
import type {
  GameState,
  LegalAction,
  PlayerAction,
  SubroutineDefinition,
} from "@netgrid/shared";
import { definitionFor } from "../state/card-server-lookup";
import { rollDeterministicDie } from "../state/draw-random";
import { credits } from "../state/economy-mutation";
import { selectedChoiceIds } from "../choices/choice-validation";
import { drawCorpCardsForAction } from "../hidden-zone/corp-draw-public-result";
import { effectiveIceRunSubroutines } from "./effective-ice-run-subroutines";
import { appendResolvedSubroutineEffect } from "./encounter-resolution";

export const PRINTED_DRAW_SOURCE = "printed_subroutine.optional_draw";

/** Execute one current reward; true means its optional draw suspends the run. */
export function resolvePrintedDieReward(
  state: GameState,
  subroutine: SubroutineDefinition,
  index: number,
  action: LegalAction,
): boolean {
  const run = state.run;
  if (
    !run?.encounteredIceId ||
    subroutine.type !== "roll_die_credit_or_optional_draw" ||
    state.pendingChoice
  )
    throw Error("printed_die_reward_encounter_invalid");
  const source = run.encounteredIceId;
  const definition = definitionFor(state, source);
  const parameters = printedDieRewardParameters(subroutine);
  const die = rollDeterministicDie(state, [63, run.runId, source, index]);
  run.resolvedSubroutineIndexes.push(index);
  appendResolvedSubroutineEffect(
    action,
    definition,
    index,
    subroutine,
    undefined,
    { dieRoll: die },
  );
  if (parameters.creditOnResults.includes(die)) {
    const result = credits(state, "corp", parameters.creditAmount, {
      kind: "subroutine",
      sourceCardId: source,
      sourceDefinitionId: definition.id,
      reason: "printed_die_reward",
    });
    // Pending replacement results are published by the common gain window.
    // Otherwise bind the observed pool gain, including zero and interception.
    if (!state.pendingCorpCreditGainReplacement)
      appendResolvedSubroutineEffect(
        action,
        definition,
        index,
        subroutine,
        undefined,
        { dieRoll: die, amount: result.creditedAmount },
      );
    return false;
  }
  openPrintedDrawChoice(
    state,
    subroutine,
    index,
    action,
    parameters.drawAmount,
  );
  return true;
}

/** All optional printed draws share choice, replacement, result and continuation owners. */
export function resolvePrintedOptionalDraw(
  state: GameState,
  subroutine: SubroutineDefinition,
  index: number,
  action: LegalAction,
): void {
  const run = state.run;
  if (
    !run?.encounteredIceId ||
    subroutine.type !== "corp_optional_draw" ||
    state.pendingChoice
  )
    throw Error("printed_optional_draw_encounter_invalid");
  const amount = printedDrawAmount(subroutine);
  run.resolvedSubroutineIndexes.push(index);
  openPrintedDrawChoice(state, subroutine, index, action, amount);
}

function printedDrawAmount(subroutine: SubroutineDefinition): number {
  if (subroutine.type === "roll_die_credit_or_optional_draw")
    return printedDieRewardParameters(subroutine).drawAmount;
  if (
    subroutine.type !== "corp_optional_draw" ||
    !Number.isSafeInteger(subroutine.amount) ||
    subroutine.amount! <= 0
  )
    throw Error("printed_optional_draw_amount_invalid");
  return subroutine.amount!;
}

function openPrintedDrawChoice(
  state: GameState,
  subroutine: SubroutineDefinition,
  index: number,
  action: LegalAction,
  amount: number,
): void {
  const run = state.run!;
  const source = run.encounteredIceId!;
  const definition = definitionFor(state, source);
  state.pendingChoice = {
    choiceId: `printed_draw_${run.runId}_${index}_${state.stateVersion + 1}`,
    source: bindChoiceSource(PRINTED_DRAW_SOURCE, {
      subroutineId: subroutine.id,
    }),
    sourceCardInstanceId: source,
    sourceCardDefinitionId: definition.id,
    printedSubroutineDraw: {
      runId: run.runId,
      subroutineIndex: index,
      originalSubroutine: structuredClone(subroutine),
      returnActiveSide: state.activeSide,
    },
    side: "corp",
    kind: "select_option",
    presentationKey: "printed_subroutine_draw",
    prompt: "Karten ziehen?",
    options: [0, amount].map((amount) => ({
      id: `draw_${amount}`,
      value: amount,
      label: `${amount} Karten ziehen`,
      metadata: { amount },
    })),
    minSelections: 1,
    maxSelections: 1,
    visibility: "public",
    stateVersion: state.stateVersion + 1,
  };
  action.payload = {
    ...action.payload,
    sourceDefinitionId: definition.id,
    printedSubroutineDrawChoiceOpened: true,
    printedSubroutineDrawAmount: amount,
    printedSubroutineDrawSubroutineIndex: index,
  };
  state.activeSide = "corp";
}

/** Reads the original, already resolved subroutine without rolling or re-executing it. */
export function boundPrintedDrawAmount(state: GameState): number {
  const choice = state.pendingChoice,
    receipt = choice?.printedSubroutineDraw,
    run = state.run;
  const sourceId = choice?.sourceCardInstanceId;
  if (
    !choice ||
    !receipt ||
    !run ||
    !sourceId ||
    choice.source !==
      bindChoiceSource(PRINTED_DRAW_SOURCE, {
        subroutineId: receipt.originalSubroutine.id,
      }) ||
    choice.side !== "corp" ||
    run.runId !== receipt.runId ||
    run.encounteredIceId !== sourceId ||
    run.phase !== "encounter_ice" ||
    !run.resolvedSubroutineIndexes.includes(receipt.subroutineIndex) ||
    run.brokenSubroutineIndexes.includes(receipt.subroutineIndex) ||
    state.cardInstances[sourceId]?.definitionId !==
      choice.sourceCardDefinitionId ||
    (state.cardInstances[sourceId]?.rezzed !== true &&
      iceEncounterGeometry(state, sourceId)?.kind !== "temporary") ||
    state.cardInstances[sourceId]?.maintenance === true
  )
    throw Error("printed_draw_choice_binding_invalid");
  const current = effectiveIceRunSubroutines(
    state,
    sourceId,
    definitionFor(state, sourceId),
  )[receipt.subroutineIndex];
  if (JSON.stringify(current) !== JSON.stringify(receipt.originalSubroutine))
    throw Error("printed_draw_subroutine_stale");
  return printedDrawAmount(receipt.originalSubroutine);
}

export function resolvePrintedDrawChoice(
  state: GameState,
  action: LegalAction,
  player: PlayerAction,
): void {
  const amount = boundPrintedDrawAmount(state);
  const choice = state.pendingChoice!;
  const selected = selectedChoiceIds(player.selectedChoices);
  const option = choice.options.find((o) => o.id === selected[0]);
  if (
    action.side !== "corp" ||
    choice.stateVersion !== state.stateVersion ||
    selected.length !== 1 ||
    !option ||
    (option.value !== 0 && option.value !== amount) ||
    option.id !== `draw_${option.value}`
  )
    throw Error("printed_draw_selection_invalid");
  const returnSide = choice.printedSubroutineDraw!.returnActiveSide;
  delete state.pendingChoice;
  returnActingSide(state, returnSide);
  action.payload = {
    ...action.payload,
    sourceDefinitionId: choice.sourceCardDefinitionId!,
    printedSubroutineDrawDeclined: option.value === 0,
    hiddenZoneBarrier: option.value > 0,
  };
  drawCorpCardsForAction(state, action, option.value, {
    sourceCardId: choice.sourceCardInstanceId!,
    sourceDefinitionId: choice.sourceCardDefinitionId!,
  });
}
