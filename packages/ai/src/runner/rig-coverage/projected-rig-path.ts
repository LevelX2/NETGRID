import { projectVisibleConditionalStrengthForRig } from "@netgrid/engine";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";

/** Conditional encounter facts must describe the same prospective rig as the
 * path comparison. Actual install/MU/payment authority stays with Coverage. */
export function projectRunnerRigForKnownPath(
  input: AiDecisionInput,
  prospectiveRig: readonly VisibleCard[],
):
  | { status: "complete"; input: AiDecisionInput }
  | { status: "unknown"; reason: string } {
  const original = input.playerView.own.rig ?? [];
  const originalIds = new Set(original.map((c) => c.instanceId));
  const projection = projectVisibleConditionalStrengthForRig(
    original,
    prospectiveRig.map((c) =>
      originalIds.has(c.instanceId) ? c : { ...c, rezzed: true },
    ),
    input.playerView.servers.flatMap((s) => s.ice),
    input.playerView.stateVersion,
  );
  if (projection.status === "unknown") return projection;
  const ice = new Map(projection.ice.map((c) => [c.instanceId, c]));
  return {
    status: "complete",
    input: {
      ...input,
      playerView: {
        ...input.playerView,
        own: { ...input.playerView.own, rig: projection.rig },
        servers: input.playerView.servers.map((s) => ({
          ...s,
          ice: s.ice.map((c) => ice.get(c.instanceId)!),
        })),
      },
    },
  };
}
