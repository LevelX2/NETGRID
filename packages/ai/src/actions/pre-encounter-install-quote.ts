import {
  parseCanonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { LegalAction } from "@netgrid/shared";
import { validRunnerRunContinuationBoard } from "./runner-run-continuation-board";
import { PlanResolutionFailure } from "../plans/plan-resolution-failure";

const count = (v: unknown) => Number.isSafeInteger(v) && Number(v) >= 0;
export function validatePreEncounterInstallQuote(action: LegalAction) {
  const q = action.runnerPreEncounterInstallQuote;
  if (!q && action.payload?.preEncounterInstallSourceId === undefined) return;
  const fail = (): never => {
    throw new PlanResolutionFailure("engine_quote_contract_failed", {
      side: action.side,
      stateVersion: action.expiresAtStateVersion,
      timingPoint: action.timingPoint,
      legalActionTypes: [action.type],
      unresolvedActionIds: [action.actionId],
      owner: "action_semantics",
      removalCondition:
        "Bind the native installation's fresh complete board to the current source, program, host, price, run, geometry and version.",
    });
  };
  if (!q) return fail();
  if (
    Object.keys(q).some(
      (k) =>
        ![
          "schemaVersion",
          "visibility",
          "condition",
          "actionId",
          "stateVersion",
          "runId",
          "serverId",
          "iceId",
          "iceIndex",
          "sourceCardInstanceId",
          "sourceDefinitionId",
          "capabilityId",
          "targetCardInstanceId",
          "targetDefinitionId",
          "hostCardInstanceId",
          "costs",
          "complete",
          ...(q.complete ? ["after", "runAfter"] : ["reason"]),
        ].includes(k),
    ) ||
    q.schemaVersion !== "runner-pre-encounter-install-v1" ||
    q.visibility !== "runner_private" ||
    q.condition !==
      "after_current_install_before_encounter_entry_and_responses" ||
    action.side !== "runner" ||
    action.type !== "install_card" ||
    action.timingPoint !== "run.approach_ice" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !count(q.stateVersion) ||
    !count(q.runId) ||
    !count(q.iceIndex) ||
    !q.serverId ||
    !q.iceId ||
    q.sourceCardInstanceId !== action.source ||
    q.sourceCardInstanceId !== action.payload?.preEncounterInstallSourceId ||
    q.targetCardInstanceId !== action.payload?.cardId ||
    !count(q.targetDefinitionId) ||
    q.capabilityId !== action.abilityRef?.sourceAbilityId ||
    action.abilityRef?.sourceCardInstanceId !== q.sourceCardInstanceId ||
    q.capabilityId !== action.payload.preEncounterInstallCapabilityId ||
    q.iceId !== action.payload.iceId ||
    q.hostCardInstanceId !== (action.payload.hostOnCardId ?? null) ||
    JSON.stringify(q.costs) !== JSON.stringify(action.costs)
  )
    return fail();
  const capability = parseCanonicalCapabilityId(q.capabilityId);
  if (
    capability.cardDefinitionId !== q.sourceDefinitionId ||
    !planningCardByDefinitionId(
      q.sourceDefinitionId,
    )?.engine.fortRunWindows?.some(
      (w) =>
        w.kind === "install_grip_program_before_encounter" &&
        w.capabilityKey === capability.capabilityKey,
    )
  )
    return fail();
  if (!q.complete) {
    if (
      q.complete !== false ||
      !["pending_installation", "unresolved_transition"].includes(q.reason) ||
      "after" in q ||
      "runAfter" in q
    )
      return fail();
  } else if (
    !validRunnerRunContinuationBoard(q.after) ||
    !q.runAfter ||
    Object.keys(q.runAfter).some(
      (k) => !["badPublicityCredits", "runnerRunTemporaryCredits"].includes(k),
    ) ||
    !count(q.runAfter.badPublicityCredits) ||
    (q.runAfter.runnerRunTemporaryCredits &&
      (Object.keys(q.runAfter.runnerRunTemporaryCredits).some(
        (k) =>
          !["sourceDefinitionId", "remaining", "returnUnusedAtRunEnd"].includes(
            k,
          ),
      ) ||
        !count(q.runAfter.runnerRunTemporaryCredits.sourceDefinitionId) ||
        !count(q.runAfter.runnerRunTemporaryCredits.remaining) ||
        q.runAfter.runnerRunTemporaryCredits.returnUnusedAtRunEnd !== true)) ||
    q.after.servers.find((s) => s.id === q.serverId)?.ice[q.iceIndex]
      ?.instanceId !== q.iceId ||
    !q.after.own.rig?.some(
      (c) =>
        c.instanceId === q.targetCardInstanceId &&
        c.definitionId === q.targetDefinitionId &&
        c.type === "program",
    ) ||
    q.after.own.rig.some(
      (c) => c.instanceId === q.sourceCardInstanceId && c.maintenance !== true,
    )
  )
    return fail();
  return structuredClone(q);
}
