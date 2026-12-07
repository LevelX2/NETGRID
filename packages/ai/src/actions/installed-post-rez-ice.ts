import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";

/** Read the complete native installed-ICE projection; never synthesize rez by
 * toggling a flag while retaining the pre-rez encounter facts. */
export function boundInstalledPostRezIce(
  ice: VisibleCard,
  server: AiDecisionInput["playerView"]["servers"][number],
  view: AiDecisionInput["playerView"],
): VisibleCard | undefined {
  if (ice.rezzed === true) return ice;
  const post = ice.effectivePostRezRunQuote;
  if (
    !ice.known ||
    !post?.complete ||
    post.context !== "installed_post_rez" ||
    post.cardId !== ice.instanceId ||
    post.iceDefinitionId !== ice.definitionId ||
    post.targetServerId !== server.id ||
    post.projectedServerId !== server.id ||
    post.expiresAtStateVersion !== view.stateVersion ||
    post.effectiveRunQuote.iceInstanceId !== ice.instanceId ||
    post.effectiveRunQuote.iceDefinitionId !== ice.definitionId
  )
    return undefined;
  const continuation = post.unrezzedOuterContinuation;
  if (continuation) {
    const run = view.run,
      position = run?.position;
    const index = server.ice.findIndex((c) => c.instanceId === ice.instanceId);
    if (
      !run ||
      run.runId !== continuation.runId ||
      position?.kind !== "ice" ||
      view.timingPoint !== "run.approach_ice" ||
      position.serverId !== server.id ||
      index < 0 ||
      index >= position.iceIndex
    )
      return undefined;
    const skipped = server.ice.slice(index + 1, position.iceIndex + 1);
    if (
      skipped.some((c) => c.rezzed) ||
      skipped.map((c) => c.instanceId).join() !==
        continuation.skippedIceIds.join()
    )
      return undefined;
  }
  return { ...ice, rezzed: true, effectiveRunQuote: post.effectiveRunQuote };
}
