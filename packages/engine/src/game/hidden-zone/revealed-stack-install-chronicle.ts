import { CHRONICLE_DYNAMIC_START_BASE, isChoiceSourceOf, readChoiceBindings, type CardDefinitionId,
  type ChoiceRequest, type ChronicleFlowCursor, type GameState, type LegalAction,
  type RevealedStackInstallReceiptPhase } from "@netgrid/shared";
import { parseRunnerProgramInstallMemoryContinuation } from "../install/runner-program-install-memory";
import { activatedAbilityBindingsForDefinition } from "../../ability-engine/card-capability-binding";
import { simultaneousInstalledProgramTrashIds } from "../state/microtech-backup";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { reportChronicleFlowCursor } from "../../mechanics/chronicle-flow-cursor";

type CurrentState = Pick<GameState, "stateVersion" | "run" | "cardInstances" | "runner" | "pendingRevealedStackProgramInstall">;

/** The existing native choice source carries the mechanical binding; the cursor is only presentation. */
export function requireRevealedStackInstallCursor(state: CurrentState, choice: ChoiceRequest): ChronicleFlowCursor {
  const review = readChoiceBindings(choice.source, "p3_38.revealed_stack_program_install_corp_review");
  const install = readChoiceBindings(choice.source, "p3_38.look_top_stack_show_to_corp_then_install_matching");
  const binding = review ?? install;
  const cursor = choice.revealedStackInstallChronicle;
  const parked = state.pendingRevealedStackProgramInstall;
  const bound = Boolean(parked && install && parked.choice.choiceId === choice.choiceId && parked.choice.source === choice.source);
  if (!binding || !cursor || !binding.sourceCardId || !binding.sourceDefinitionId || !state.run ||
      state.cardInstances[binding.sourceCardId]?.definitionId !== binding.sourceDefinitionId ||
      !state.run.successfulRunAbilityUsedSourceIds?.includes(binding.sourceCardId) ||
      !binding.topCardIds?.length || binding.topCardIds.some((id,i)=>state.runner.stack[i]!==id) ||
      (install && (choice.sourceCardInstanceId !== binding.sourceCardId || choice.sourceCardDefinitionId !== binding.sourceDefinitionId)) ||
      (!bound && !state.runner.rig.programs.includes(binding.sourceCardId)) ||
      !Number.isSafeInteger(cursor.startId) || cursor.startId < CHRONICLE_DYNAMIC_START_BASE ||
      !Number.isSafeInteger(cursor.step) || cursor.step < 0 ||
      !Number.isSafeInteger(cursor.originStateVersion) || cursor.originStateVersion < 1 ||
      cursor.originStateVersion !== binding.stateVersion! - (install ? 1 : 0) ||
      cursor.originStateVersion + cursor.step !== state.stateVersion || cursor.lastReportedStateVersion !== state.stateVersion ||
      (review ? choice.side !== "corp" || cursor.step !== 0 : choice.side !== "runner" || (!bound && cursor.step !== 1)) ||
      (bound && (parked!.sourceCardId !== binding.sourceCardId || parked!.sourceDefinitionId !== binding.sourceDefinitionId || parked!.runId !== state.run.runId || !binding.topCardIds.includes(parked!.selectedProgramId) ||
        !choice.options.some(o=>o.value===parked!.selectedProgramId && o.selectable!==false) ||
        !state.runner.stack.includes(parked!.selectedProgramId) ||
        !state.cardInstances[parked!.selectedProgramId] ||
        CARD_DEFINITIONS_BY_ID[state.cardInstances[parked!.selectedProgramId]!.definitionId]?.type !== "program")))
    throw Error("revealed_stack_install_chronicle_origin_invalid");
  return cursor;
}

export function reportRevealedStackInstall(state: Pick<GameState,"stateVersion">, action: LegalAction,
  cursor: ChronicleFlowCursor, sourceDefinitionId: CardDefinitionId, phase: RevealedStackInstallReceiptPhase): void {
  const previous = action.revealedStackInstallChronicle;
  if (previous && (previous.cursor.startId !== cursor.startId || previous.cursor.originStateVersion !== cursor.originStateVersion || previous.sourceDefinitionId !== sourceDefinitionId))
    throw Error("revealed_stack_install_chronicle_report_conflict");
  action.revealedStackInstallChronicle = { cursor: reportChronicleFlowCursor(state, cursor), sourceDefinitionId, phase };
}

/** Validate the existing imminent self-trash owner before a response can consume it. */
export function assertRevealedStackInstallProtection(state: GameState): void {
  const parked = state.pendingRevealedStackProgramInstall;
  const event = state.imminentEvent;
  const window = state.eventModificationWindow;
  const source = event?.source;
  const targets = typeof event?.payload.targetCardIds === "string" ? event.payload.targetCardIds.split(",") : [];
  const nativeSource = source?.definitionId !== undefined ? CARD_DEFINITIONS_BY_ID[source.definitionId] : undefined;
  const expecting = event?.eventType === "runner_installed_trash" && source?.instanceId &&
    targets.includes(source.instanceId) && state.run?.successfulRunAbilityUsedSourceIds?.includes(source.instanceId) &&
    nativeSource && activatedAbilityBindingsForDefinition(nativeSource).some(b=>b.ability.effects.some(e=>e.kind === "look_top_stack_show_to_corp_then_install_matching"));
  const isParked = parked && readChoiceBindings(parked.choice.source, "p3_38.look_top_stack_show_to_corp_then_install_matching");
  if (!expecting && !isParked) return;
  if (!parked || !isParked || !event || window?.eventId !== event.eventId || window.eventType !== "runner_installed_trash" ||
      source?.instanceId !== parked.sourceCardId || source.definitionId !== parked.sourceDefinitionId ||
      !targets.includes(parked.sourceCardId) || parked.trashResolved)
    throw Error("revealed_stack_install_chronicle_protection_invalid");
  const permitted = new Set([parked.sourceCardId, ...simultaneousInstalledProgramTrashIds(state,[parked.sourceCardId])]);
  if (new Set(targets).size !== targets.length || targets.some(id=>!permitted.has(id)) || event.payload.amount !== targets.length)
    throw Error("revealed_stack_install_chronicle_protection_invalid");
  requireRevealedStackInstallCursor(state, parked.choice);
}

export function assertRevealedStackInstallMemoryBinding(state: CurrentState, choice: ChoiceRequest): void {
  const continuation = parseRunnerProgramInstallMemoryContinuation(choice.source);
  const parked = state.pendingRevealedStackProgramInstall;
  if (!isChoiceSourceOf(continuation?.originalChoiceSource, "p3_38.look_top_stack_show_to_corp_then_install_matching") &&
      !(parked && isChoiceSourceOf(parked.choice.source, "p3_38.look_top_stack_show_to_corp_then_install_matching"))) return;
  if (!continuation || !parked || !parked.trashResolved || parked.choice.choiceId !== continuation.originalChoiceId ||
      parked.choice.source !== continuation.originalChoiceSource || parked.selectedProgramId !== continuation.targetCardId)
    throw Error("revealed_stack_install_chronicle_memory_invalid");
  requireRevealedStackInstallCursor(state, parked.choice);
}

/** Validate before looking up an offer, because quotes may execute an isolated
 * copy of a protection response. A damaged current continuation is a structured
 * action rejection rather than an exception from such a quote. */
export function revealedStackInstallBindingError(state: GameState): string | undefined {
  try {
    const choice = state.pendingChoice;
    if (!choice) return;
    if (isChoiceSourceOf(choice.source, "p3_38.revealed_stack_program_install_corp_review") ||
        isChoiceSourceOf(choice.source, "p3_38.look_top_stack_show_to_corp_then_install_matching"))
      requireRevealedStackInstallCursor(state, choice);
    if (state.eventModificationWindow) assertRevealedStackInstallProtection(state);
    if (parseRunnerProgramInstallMemoryContinuation(choice.source)?.kind === "hidden_search")
      assertRevealedStackInstallMemoryBinding(state, choice);
  } catch (error) {
    return error instanceof Error ? error.message : "revealed_stack_install_chronicle_origin_invalid";
  }
}
