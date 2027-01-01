import { bindChoiceSource, type GameState } from "@netgrid/shared";

export function applyPublicHandArchiveChoiceContext(
  state: GameState,
  context: Record<string, unknown>,
): void {
  const sequence = state.corpHandArchiveSequence;
  const choice = state.pendingChoice;
  if (
    sequence?.kind === "draw_discard" &&
    sequence.stage === "choose" &&
    choice?.source ===
      bindChoiceSource("corp_hand_archive.draw_discard", {
        sourceCardId: sequence.sourceId,
      }) &&
    choice.stateVersion === state.stateVersion
  ) {
    const drawn = state.corp.hq.length - sequence.hqCountBeforeDraw;
    if (!Number.isSafeInteger(drawn) || drawn < 0)
      throw Error("public_corp_discard_draw_result_unbound");
    context.corpDiscardSelectionStarted = true;
    context.corpDiscardDrawnCount = drawn;
    context.corpDiscardSelectionCount = choice.minSelections;
    context.sourceDefinitionId = sequence.sourceDefinitionId;
  }
  if (
    sequence?.kind === "discard_gain_draw" &&
    choice?.source ===
      bindChoiceSource("corp_hand_archive.discard_gain_draw", {
        sourceCardId: sequence.sourceId,
      }) &&
    choice.stateVersion === state.stateVersion
  ) {
    context.corpDiscardSelectionStarted = true;
    context.corpDiscardDrawnCount = 0;
    context.corpDiscardSelectionCount = 1;
    context.sourceDefinitionId = sequence.sourceDefinitionId;
  }
  if (
    sequence?.kind === "access_recovery" &&
    choice?.source ===
      bindChoiceSource("corp_hand_archive.access_recovery", {
        sourceCardId: sequence.sourceId,
      }) &&
    choice.stateVersion === state.stateVersion
  ) {
    const option = choice.options.find((o) => o.id === "recover"),
      source = state.cardInstances[sequence.sourceId],
      target = sequence.targets[0];
    if (
      !source ||
      !target ||
      !source.rezzed ||
      source.maintenance ||
      choice.side !== "corp" ||
      choice.sourceCardInstanceId !== sequence.sourceId ||
      choice.sourceCardDefinitionId !== source.definitionId ||
      option?.value !== target.cardId ||
      !Number.isSafeInteger(option.metadata?.creditCost) ||
      option.metadata!.creditCost! < 0
    )
      throw Error("public_access_recovery_choice_binding_invalid");
    context.accessRecoverySelectionStarted = true;
    context.accessRecoverySelectionSourceDefinitionId = source.definitionId;
    context.accessRecoverySelectionTargetDefinitionId = target.definitionId;
    context.accessRecoverySelectionCreditCost = option.metadata!.creditCost;
  }
  if (
    sequence?.kind === "hq_before_access" &&
    sequence.stage === "choose" &&
    choice?.source ===
      bindChoiceSource("corp_hand_archive.hq_before_access", {
        sourceCardId: sequence.sourceId,
      }) &&
    choice.stateVersion === state.stateVersion
  ) {
    const source = state.cardInstances[sequence.sourceId];
    if (
      choice.side !== "corp" ||
      choice.sourceCardInstanceId !== sequence.sourceId ||
      choice.sourceCardDefinitionId !== sequence.sourceDefinitionId ||
      !source?.rezzed ||
      source.maintenance ||
      source.definitionId !== sequence.sourceDefinitionId ||
      source.controller !== "corp" ||
      source.owner !== "corp"
    )
      throw new Error("public_hq_bottom_choice_binding_invalid");
    context.corpHqBottomSelectionStarted = true;
    context.sourceDefinitionId = sequence.sourceDefinitionId;
  }
}
