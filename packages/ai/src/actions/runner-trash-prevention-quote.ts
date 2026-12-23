import {
  isRunId,
  isCardDefinitionId,
  type RunnerTrashPreventionQuote,
  type VisibleChoiceRequest,
  type VisibleCard,
  type PlayerView,
  isChoiceSourceOf,
} from "@netgrid/shared";
import { validRunnerRunContinuationBoard } from "./runner-run-continuation-board";
/** A temporary HQ encounter is effective without a rez. Admit only the
 * visible, face-up set-aside ICE already bound to this exact current run. */
function isBoundUnrezzedEncounter(
  ice: VisibleCard,
  run: PlayerView["run"],
  setAside: readonly VisibleCard[],
): boolean {
  const match = (card: VisibleCard | undefined) =>
    card?.known === true &&
    card.faceup === true &&
    card.rezzed === false &&
    card.type === "ice" &&
    card.controller === "corp" &&
    card.instanceId === ice.instanceId &&
    card.definitionId === ice.definitionId;
  const current = run?.encounteredIce;
  return (
    run?.phase === "encounter_ice" &&
    match(ice) &&
    match(current) &&
    current?.effectiveRunQuote?.iceInstanceId === ice.instanceId &&
    current.effectiveRunQuote?.iceDefinitionId === ice.definitionId &&
    setAside.filter(match).length === 1
  );
}

/** Positive reader shared by DTO and Run owner. No private future action survives. */
export function sanitizeRunnerTrashPreventionQuote(
  q: RunnerTrashPreventionQuote | undefined,
  binding: {
    side: string;
    stateVersion: number;
    choice: VisibleChoiceRequest;
    optionId: string;
    run: PlayerView["run"];
    publicSetAside: readonly VisibleCard[];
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
    q.runId !== binding.run?.runId ||
    !(
      binding.choice.source === "v120.event_modification.prevent" ||
      isChoiceSourceOf(
        binding.choice.source,
        "v120.event_modification.trash_targets",
      )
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
      (isChoiceSourceOf(
        binding.choice.source,
        "v120.event_modification.trash_targets",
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
          o.currentEncounterIce.type !== "ice" ||
          !isCardDefinitionId(o.currentEncounterIce.definitionId) ||
          (o.currentEncounterIce.rezzed !== true &&
            !isBoundUnrezzedEncounter(
              o.currentEncounterIce,
              binding.run,
              binding.publicSetAside,
            )) ||
          o.currentEncounterIce.effectiveRunQuote?.iceInstanceId !==
            o.currentEncounterIce.instanceId ||
          o.currentEncounterIce.effectiveRunQuote?.iceDefinitionId !==
            o.currentEncounterIce.definitionId))
    )
      return fail();
  }
  return structuredClone(q);
}
