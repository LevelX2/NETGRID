import type { AiDecisionInput } from "@netgrid/shared";

export type VisibleRunnerCoverageKind =
  | "wall"
  | "code_gate"
  | "sentry"
  | "ap"
  | "trace";

/** Observed installed ICE describes current demand, never the opposing deck. */
export function runnerVisibleCoverageDemand(input: AiDecisionInput) {
  const knownKinds = new Set<VisibleRunnerCoverageKind>();
  let knownIceCount = 0;
  let unknownIceCount = 0;
  for (const server of input.playerView.servers) {
    for (const ice of server.ice) {
      if (!ice.known) {
        unknownIceCount += 1;
        continue;
      }
      knownIceCount += 1;
      const subtypes = new Set(
        (ice.subtypes ?? []).map((subtype) =>
          subtype.toLowerCase().replace(/[\s_-]/g, ""),
        ),
      );
      if (subtypes.has("wall") || subtypes.has("barrier"))
        knownKinds.add("wall");
      if (subtypes.has("codegate")) knownKinds.add("code_gate");
      if (subtypes.has("sentry")) knownKinds.add("sentry");
      if (subtypes.has("ap")) knownKinds.add("ap");
      if (subtypes.has("trace")) knownKinds.add("trace");
    }
  }
  return { knownKinds, knownIceCount, unknownIceCount };
}
