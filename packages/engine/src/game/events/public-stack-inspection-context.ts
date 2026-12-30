import { CHRONICLE_DYNAMIC_START_BASE, readPublicChroniclePart, type LegalAction, type GameState, type PublicEventPayload, type PublicChroniclePart, type PublicStackInspectionResult } from "@netgrid/shared";
import type { NativeStackInspectionReport } from "../../mechanics/chronicle-output-context";

/** Bind each actual owner report to its numbered ordinary effect before public projection.
 * The transition-local report carrier itself never enters the public effect list. */
export function publicStackInspectionContext(
  before: GameState, state: GameState, action: LegalAction,
  reports: readonly NativeStackInspectionReport[],
): Pick<PublicEventPayload, "stackInspectionResults" | "chronicleParts"> {
  if (!reports.length) return {};
  const stackInspectionResults: PublicStackInspectionResult[] = [];
  const chronicleParts: PublicChroniclePart[] = [];
  for (const {cursor, sourceDefinitionId, facts, openingEffectRef} of reports) {
    const {originStateVersion, startId, step} = cursor;
    if (startId < CHRONICLE_DYNAMIC_START_BASE || originStateVersion + step !== state.stateVersion ||
        stackInspectionResults.some(result => result.originStateVersion === originStateVersion && result.startId === startId))
      throw Error("public_stack_inspection_origin_invalid");
    const phase = facts.phase;
    let effectId: number | undefined;
    if (phase === "opened" || phase === "empty") {
      const matches = (action.resolvedEffects ?? []).map((effect, id) => ({effect,id})).filter(({effect}) => effect.effectId === openingEffectRef);
      const entry = matches[0];
      if (!openingEffectRef || step !== 0 || matches.length !== 1 || !entry ||
          entry.effect.kind !== "look_top_stack_take_matching" || entry.effect.side !== "runner" ||
          entry.effect.visibility !== "public" || entry.effect.sourceDefinitionId !== sourceDefinitionId ||
          entry.effect.amount !== facts.lookedCount || (phase === "empty") !== (facts.lookedCount === 0))
        throw Error("public_stack_inspection_effect_invalid");
      effectId = entry.id;
    } else {
      const prior = before.pendingChoice, priorCursor = prior?.stackInspectionChronicle;
      if (openingEffectRef !== undefined || action.type !== "resolve_choice" || action.side !== "runner" ||
          prior?.stackInspectionOrigin?.sourceDefinitionId !== sourceDefinitionId ||
          priorCursor?.originStateVersion !== originStateVersion || priorCursor.startId !== startId ||
          priorCursor.step !== step - 1 || step !== (phase === "selected" ? 1 : 2))
        throw Error("public_stack_inspection_continuation_invalid");
    }
    const status = phase === "opened" || (phase === "selected" && facts.remainder === "ordering") ? "open" : "completed";
    const receipt = effectId === undefined ? {kind:"stackInspection",phase} : {kind:"stackInspection",phase,effectId};
    const part = readPublicChroniclePart({originStateVersion,startId,step,owner:"runner",sourceDefinitionId,status,receipt});
    if (!part) throw Error("public_stack_inspection_receipt_invalid");
    // Rebuild by variant; do not copy unknown internal report properties.
    const publicFacts = phase === "opened" || phase === "empty" ? {phase,lookedCount:facts.lookedCount}
      : phase === "selected" ? {phase, lookedCount:facts.lookedCount, foundDefinitionIds:[...facts.foundDefinitionIds],
        paidCredits:facts.paidCredits,remainderCount:facts.remainderCount,remainder:facts.remainder}
      : {phase,remainderCount:facts.remainderCount};
    stackInspectionResults.push({originStateVersion,startId,sourceDefinitionId,facts:publicFacts});
    chronicleParts.push(part);
  }
  return {stackInspectionResults,chronicleParts};
}
