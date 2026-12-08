import {
  isRunId,
  isCardDefinitionId,
  type RunnerTrashPreventionQuote,
  type VisibleChoiceRequest,
} from "@netgrid/shared";
import { validRunnerRunContinuationBoard } from "./runner-run-continuation-board";
/** Positive reader shared by DTO and Run owner. No private future action survives. */
export function sanitizeRunnerTrashPreventionQuote(
  q: RunnerTrashPreventionQuote | undefined,
  binding: {
    side: string;
    stateVersion: number;
    choice: VisibleChoiceRequest;
    optionId: string;
  },
) {
  if (q === undefined) return;
  const fail = (): never => {
    throw Error("invalid_runner_trash_prevention_quote");
  };
  const closed = (v: object, keys: string[]) =>
    Object.keys(v).length === keys.length &&
    keys.every((k) => Object.hasOwn(v, k));
  if (
    !q ||
    typeof q !== "object" ||
    !closed(q, [
      "schemaVersion",
      "stateVersion",
      "runId",
      "choiceId",
      "optionId",
      "complete",
      q.complete === true ? "outcomes" : "reason",
    ]) ||
    binding.side !== "runner" ||
    binding.choice.side !== "runner" ||
    q.schemaVersion !== 1 ||
    q.stateVersion !== binding.stateVersion ||
    q.choiceId !== binding.choice.choiceId ||
    q.optionId !== binding.optionId ||
    !isRunId(q.runId) ||
    !(
      binding.choice.source === "v120.event_modification.prevent" ||
      binding.choice.source.startsWith("v120.event_modification.trash_targets:")
    )
  )
    return fail();
  if (!q.complete) {
    if (
      q.complete !== false ||
      !["response_required", "projection_budget_exhausted"].includes(q.reason)
    )
      return fail();
    return structuredClone(q);
  }
  if (
    q.complete !== true ||
    !Array.isArray(q.outcomes) ||
    !q.outcomes.length ||
    q.outcomes.length > 16
  )
    return fail();
  for (const o of q.outcomes) {
    if (
      !closed(o, [
        "protectedTargetId",
        "lostProgramInstanceIds",
        "after",
        "runEnded",
        "runCredits",
        ...(o.currentEncounterIce ? ["currentEncounterIce"] : []),
      ]) ||
      !(
        o.protectedTargetId === null || typeof o.protectedTargetId === "string"
      ) ||
      (q.optionId === "pass" && o.protectedTargetId !== null) ||
      (binding.choice.source.startsWith(
        "v120.event_modification.trash_targets:",
      ) &&
        o.protectedTargetId !== q.optionId) ||
      !Array.isArray(o.lostProgramInstanceIds) ||
      new Set(o.lostProgramInstanceIds).size !==
        o.lostProgramInstanceIds.length ||
      o.lostProgramInstanceIds.some(
        (id) =>
          typeof id !== "string" ||
          o.after?.own?.rig?.some((c) => c.instanceId === id),
      ) ||
      !validRunnerRunContinuationBoard(o.after, q.stateVersion) ||
      typeof o.runEnded !== "boolean" ||
      !o.runCredits ||
      !Object.keys(o.runCredits).every((k) =>
        ["badPublicityCredits", "runnerRunTemporaryCredits"].includes(k),
      ) ||
      !Number.isSafeInteger(o.runCredits.badPublicityCredits) ||
      o.runCredits.badPublicityCredits! < 0 ||
      (o.runCredits.runnerRunTemporaryCredits &&
        (!closed(o.runCredits.runnerRunTemporaryCredits, [
          "sourceDefinitionId",
          "remaining",
          "returnUnusedAtRunEnd",
        ]) ||
          o.runCredits.runnerRunTemporaryCredits.returnUnusedAtRunEnd !==
            true ||
          !isCardDefinitionId(
            o.runCredits.runnerRunTemporaryCredits.sourceDefinitionId,
          ) ||
          !Number.isSafeInteger(
            o.runCredits.runnerRunTemporaryCredits.remaining,
          ) ||
          o.runCredits.runnerRunTemporaryCredits.remaining < 0 ||
          !o.runCredits.runnerRunTemporaryCredits.sourceDefinitionId)) ||
      (o.currentEncounterIce &&
        (!o.currentEncounterIce.known ||
          !o.currentEncounterIce.rezzed ||
          o.currentEncounterIce.effectiveRunQuote?.iceInstanceId !==
            o.currentEncounterIce.instanceId))
    )
      return fail();
  }
  return structuredClone(q);
}
