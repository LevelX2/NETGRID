import type { AiDecisionInput } from "@netgrid/shared";
import type { RunActionProjection } from "../run-analysis/runner-run-target-types";

/** Model development, not cash: the opponent may never trash or may remove it. */
export function archiveServiceDevelopmentValue(
  input: AiDecisionInput,
  route: RunActionProjection,
): number {
  const view = input.playerView;
  if (
    input.side !== "runner" ||
    !route.successfulRunArchiveService ||
    route.targetServerId !== "archives" ||
    (route.accessServerId ?? route.targetServerId) !== "archives" ||
    view.opponent.discardCount !== 0 ||
    (view.archiveServiceMarkers ?? 0) > 0
  )
    return 0;
  // A fresh tag is a real cost, especially with several exposed resources.
  const exposedResources =
    view.own.rig?.filter((card) => card.type === "resource" && card.known)
      .length ?? 0;
  if (view.own.tags === 0 && view.opponent.credits >= 2 && exposedResources > 1)
    return 0;
  return view.opponent.credits < 2 ? 165 : 110;
}
