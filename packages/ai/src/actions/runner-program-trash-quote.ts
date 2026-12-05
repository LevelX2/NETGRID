import type {
  RunnerProgramTrashQuote,
  VisibleCard,
  VisibleChoiceRequest,
} from "@netgrid/shared";

/** Private Engine facts, bound to exactly one current option. No rule derivation. */
export function sanitizeRunnerProgramTrashQuote(
  value: unknown,
  binding: {
    side: string;
    stateVersion: number;
    choice: VisibleChoiceRequest;
    optionId: string;
    target: unknown;
  },
  sanitizeCard: (card: VisibleCard) => VisibleCard,
): RunnerProgramTrashQuote | undefined {
  if (value === undefined) return;
  const q = value as RunnerProgramTrashQuote;
  const invalid = (): never => {
    throw Error("invalid_runner_program_trash_projection");
  };
  if (
    !q ||
    typeof q !== "object" ||
    Array.isArray(q) ||
    binding.side !== "corp" ||
    binding.choice.side !== "corp" ||
    binding.choice.kind !== "select_cards" ||
    q.schemaVersion !== 1 ||
    q.context !== "after_program_removal_before_followup" ||
    q.stateVersion !== binding.stateVersion ||
    binding.choice.stateVersion !== binding.stateVersion ||
    q.choiceId !== binding.choice.choiceId ||
    q.choiceSource !== binding.choice.source ||
    q.optionId !== binding.optionId ||
    typeof binding.target !== "string" ||
    q.targetProgramInstanceId !== binding.target
  )
    invalid();
  const keys = [
    "schemaVersion",
    "context",
    "choiceId",
    "choiceSource",
    "optionId",
    "stateVersion",
    "targetProgramInstanceId",
    "status",
    ...(q.status === "unknown" ? ["reason"] : ["runnerRig", "servers"]),
  ];
  if (Object.keys(q).some((key) => !keys.includes(key))) invalid();
  const common = {
    schemaVersion: 1 as const,
    context: q.context,
    choiceId: q.choiceId,
    choiceSource: q.choiceSource,
    optionId: q.optionId,
    stateVersion: q.stateVersion,
    targetProgramInstanceId: q.targetProgramInstanceId,
  };
  if (q.status === "unknown") {
    if (q.reason !== "unproven_runner_visibility") invalid();
    return { ...common, status: "unknown", reason: q.reason };
  }
  if (
    q.status !== "complete" ||
    !Array.isArray(q.runnerRig) ||
    !Array.isArray(q.servers)
  )
    return invalid();
  if (
    q.runnerRig.some(
      (c) =>
        !isCard(c) ||
        c.known !== true ||
        c.controller !== "runner" ||
        c.instanceId === q.targetProgramInstanceId,
    ) ||
    new Set(q.runnerRig.map((c) => c.instanceId)).size !== q.runnerRig.length ||
    q.servers.some((s) => !s || typeof s !== "object") ||
    new Set(q.servers.map((s) => s.id)).size !== q.servers.length
  )
    invalid();
  return {
    ...common,
    status: "complete",
    runnerRig: q.runnerRig.map(sanitizeCard),
    servers: q.servers.map((s) => {
      if (
        !s ||
        typeof s.id !== "string" ||
        (s.id as string) === "new_remote" ||
        Object.keys(s).some((key) => !["id", "root", "ice"].includes(key)) ||
        !Array.isArray(s.root) ||
        !Array.isArray(s.ice) ||
        s.root.some(
          (c) => !isCard(c) || c.known !== true || c.controller !== "corp",
        ) ||
        s.ice.some((c) => !isCard(c)) ||
        new Set(s.root.map((c) => c.instanceId)).size !== s.root.length ||
        new Set(s.ice.map((c) => c.instanceId)).size !== s.ice.length
      )
        invalid();
      for (const ice of s.ice)
        if (
          ice.known !== true ||
          ice.rezzed !== true ||
          ice.controller !== "corp" ||
          ice.type !== "ice" ||
          ice.effectiveRunQuote?.iceInstanceId !== ice.instanceId ||
          ice.effectiveRunQuote.iceDefinitionId !== ice.definitionId
        )
          invalid();
      return {
        id: s.id,
        root: s.root.map(sanitizeCard),
        ice: s.ice.map(sanitizeCard),
      };
    }),
  };
}

function isCard(value: unknown): value is VisibleCard {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    typeof (value as VisibleCard).instanceId === "string" &&
    (value as VisibleCard).instanceId.length > 0
  );
}
