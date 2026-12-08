import type { AiDecisionInput, LegalAction } from "@netgrid/shared";
import { engineQuoteContractFailure } from "./engine-quote-contract-failure";
export function currentProgramPreservationQuote(
  input: AiDecisionInput | undefined,
  action: LegalAction,
) {
  const q = action.runnerProgramPreservationQuote;
  if (!q) return;
  const fail = (): never => {
    throw engineQuoteContractFailure(
      action,
      "Bind the native program-preservation outcomes to this current Run, source and continuation.",
    );
  };
  const closed = (value: object, keys: string[]) =>
    Object.keys(value).length === keys.length &&
    keys.every((k) => Object.hasOwn(value, k));
  if (
    !closed(q, [
      "schemaVersion",
      "actionId",
      "stateVersion",
      "runId",
      "sourceCardInstanceId",
      "payment",
      "complete",
      ...(q.complete === true ? ["outcomes"] : ["reason"]),
    ])
  )
    return fail();
  if (
    q.schemaVersion !== 1 ||
    action.type !== "continue_run" ||
    action.side !== "runner" ||
    q.actionId !== action.actionId ||
    q.stateVersion !== action.expiresAtStateVersion ||
    !Number.isSafeInteger(q.runId) ||
    !Number.isSafeInteger(q.payment) ||
    q.payment < 0 ||
    (input &&
      (q.stateVersion !== input.playerView.stateVersion ||
        q.runId !== input.playerView.run?.runId ||
        q.sourceCardInstanceId !==
          input.playerView.run?.encounteredIce?.instanceId)) ||
    q.payment !==
      Number(action.payload?.payOrTrashProgramSubroutinePayment ?? 0)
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
  const programs = new Set(
    (input?.playerView.own.rig ?? [])
      .filter((c) => c.type === "program" || c.installedAsRunnerProgram)
      .map((c) => c.instanceId),
  );
  if (
    q.complete !== true ||
    !Array.isArray(q.outcomes) ||
    !q.outcomes.length ||
    q.outcomes.some(
      (o) =>
        !closed(o, ["lostProgramInstanceIds", "after"]) ||
        !o.after?.own ||
        !Array.isArray(o.after.servers) ||
        !Array.isArray(o.lostProgramInstanceIds) ||
        new Set(o.lostProgramInstanceIds).size !==
          o.lostProgramInstanceIds.length ||
        o.lostProgramInstanceIds.some(
          (id) =>
            typeof id !== "string" ||
            (input !== undefined && !programs.has(id)) ||
            o.after.own.rig?.some((c) => c.instanceId === id),
        ) ||
        !Number.isSafeInteger(o.after.own.credits) ||
        o.after.own.credits < 0,
    )
  )
    return fail();
  return structuredClone(q);
}
