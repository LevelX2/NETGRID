import type { AgentInput } from "./adapter.ts";
import type { WorkerResult } from "./contracts.ts";
import { contentEnvelope } from "./workflow.ts";
import { ensure, StudioError } from "./validation.ts";

/** Only new agent-authored data. The caller must first verify the original claim. */
export function invalidProjectPayload(message: string): never {
  throw new StudioError("PROJECT_PAYLOAD_INVALID", message, 422);
}

export function assertedProjectPayload<T>(field: string, read: () => T): T {
  try {
    return read();
  } catch (error) {
    if (
      error instanceof StudioError &&
      (error.status === 422 ||
        error.code === "WORK_PLAN_BINDING_MISMATCH" ||
        error.code === "PROJECT_RESERVE_BINDING")
    )
      invalidProjectPayload(`${field}: ${error.code}: ${error.message}`);
    throw error;
  }
}

/** Compare new body references to verified, immutable claim references, never new heads. */
export function assertClaimedContentPayload(
  input: AgentInput,
  result: WorkerResult,
): void {
  const project = input.project!;
  const targets = project.reviewTargets;
  if (targets.some((target) => target.reserveProgramHash)) {
    if (!result.proposal)
      invalidProjectPayload("proposal.body: Vorratsentscheidung fehlt.");
    let value: unknown;
    try {
      value = JSON.parse(result.proposal.body);
    } catch {
      invalidProjectPayload(
        "proposal.body: Vorratsentscheidung ist kein JSON.",
      );
    }
    ensure(
      value && typeof value === "object" && !Array.isArray(value),
      "PROJECT_PAYLOAD_INVALID",
      "proposal.body: Vorratsentscheidung benötigt ein Objekt.",
      422,
    );
    const data = value as Record<string, unknown>;
    const target = targets[0]!;
    if (
      targets.length !== 1 ||
      data.taskId !== target.taskId ||
      data.inputHash !== target.inputHash ||
      data.programHash !== target.reserveProgramHash
    )
      invalidProjectPayload(
        "proposal.body: Task-, Input- und Programmhash exakt aus project.reviewTargets übernehmen.",
      );
    const performance = result.reviewDecisions.find(
      (decision) => decision.taskId === target.taskId,
    )?.decision;
    if (
      (data.decision === "commit" && performance !== "accept") ||
      (performance === "blocked" && data.decision !== "block")
    )
      invalidProjectPayload(
        "proposal.body: Inhaltsentscheidung widerspricht der Prüfleistungsentscheidung; fehlende Prüfgrundlage erlaubt keine Übernahme.",
      );
    return;
  }
  const envelope = result.proposal
    ? contentEnvelope(result)
    : { revisionDecisions: [], planDecisions: [] };
  const decided = targets.filter(
    (target) =>
      result.reviewDecisions.find(
        (decision) => decision.taskId === target.taskId,
      )?.decision !== "blocked" ||
      envelope.revisionDecisions.some(
        (decision) => decision.taskId === target.taskId,
      ) ||
      envelope.planDecisions.some(
        (decision) => decision.taskId === target.taskId,
      ),
  );
  const revisions = decided.flatMap((target) => target.revisionIds);
  const plans = decided.filter((target) => target.planHash);
  if (
    envelope.revisionDecisions.length !== revisions.length ||
    new Set(envelope.revisionDecisions.map((decision) => decision.revisionId))
      .size !== revisions.length ||
    envelope.revisionDecisions.some(
      (decision) => !revisions.includes(decision.revisionId),
    ) ||
    envelope.planDecisions.length !== plans.length ||
    new Set(envelope.planDecisions.map((decision) => decision.taskId)).size !==
      plans.length
  )
    invalidProjectPayload(
      "proposal.body: Jedes gebundene Artefakt und jeden Plan genau einmal ausdrücklich entscheiden; Prüfleistungsannahme allein übernimmt nichts.",
    );
  for (const decision of envelope.revisionDecisions) {
    const target = targets.find((target) =>
      target.revisionIds.includes(decision.revisionId),
    );
    const revision = project.proposals.find(
      (revision) => revision.id === decision.revisionId,
    );
    if (
      !target ||
      !revision ||
      decision.taskId !== target.taskId ||
      decision.inputHash !== target.inputHash ||
      decision.revisionHash !== revision.hash
    )
      invalidProjectPayload(
        "proposal.body.revisionDecisions: Task-, Input-, Revisionskennung und Hash exakt aus dem Originalclaim übernehmen.",
      );
    const performance = result.reviewDecisions.find(
      (entry) => entry.taskId === target.taskId,
    )?.decision;
    if (
      (decision.decision === "commit" && performance !== "accept") ||
      (performance === "blocked" && decision.decision !== "block")
    )
      invalidProjectPayload(
        "proposal.body.revisionDecisions: Zurückgegebene oder blockierte Prüfleistung darf keine Inhaltsübernahme erzeugen.",
      );
  }
  for (const decision of envelope.planDecisions) {
    const target = plans.find((target) => target.taskId === decision.taskId);
    if (
      !target ||
      decision.inputHash !== target.inputHash ||
      decision.planHash !== target.planHash
    )
      invalidProjectPayload(
        "proposal.body.planDecisions: Task-, Input- und Planhash exakt aus dem Originalclaim übernehmen.",
      );
    const performance = result.reviewDecisions.find(
      (entry) => entry.taskId === target.taskId,
    )?.decision;
    if (
      (decision.decision === "commit" && performance !== "accept") ||
      (performance === "blocked" && decision.decision !== "block")
    )
      invalidProjectPayload(
        "proposal.body.planDecisions: Zurückgegebene oder blockierte Prüfleistung darf keinen Plan übernehmen.",
      );
  }
}
