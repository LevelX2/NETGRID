import { canonicalCapabilityId } from "@netgrid/cards/planning";
import type {
  AiDecisionInput,
  RunnerPostPassCounterPreparation,
} from "@netgrid/shared";
import { postPassCounterProfile } from "../run-analysis/post-pass-counter-profile";

export function validPostPassCounterPreparation(
  q: RunnerPostPassCounterPreparation,
  stateVersion: number,
) {
  const rule = q && postPassCounterProfile(q.sourceDefinitionId);
  return (
    !!rule &&
    typeof q.sourceCardInstanceId === "string" &&
    q.stateVersion === stateVersion &&
    q.capabilityKey === rule.capabilityKey &&
    q.capabilityId ===
      canonicalCapabilityId(q.sourceDefinitionId, rule.capabilityKey) &&
    q.condition === "counter_placement_on_current_known_ice" &&
    q.price === rule.cost.amount &&
    q.amount === rule.amount &&
    q.counterType === rule.counterType &&
    Array.isArray(q.targets) &&
    q.targets.every(
      (t) =>
        !!t && typeof t.targetIceId === "string" && t.targetIceId.length > 0,
    ) &&
    new Set(q.targets.map((t) => t.targetIceId)).size === q.targets.length &&
    q.targets.every(
      (t) =>
        typeof t.serverId === "string" &&
        t.after?.known &&
        t.after.rezzed &&
        t.after.type === "ice" &&
        t.after.instanceId === t.targetIceId &&
        t.after.effectiveRunQuote?.iceInstanceId === t.targetIceId &&
        t.after.effectiveRunQuote.iceDefinitionId === t.after.definitionId &&
        Number.isSafeInteger(t.after.effectiveRunQuote.effectiveStrength),
    )
  );
}

export function currentPostPassCounterPreparation(
  input: AiDecisionInput,
  sourceId: string,
) {
  const source = input.playerView.own.gripOrHq.find(
    (c) => c.instanceId === sourceId,
  );
  if (!postPassCounterProfile(source?.definitionId)) return;
  const matches =
    input.playerView.runnerPostPassCounterPreparations?.filter(
      (q) => q.sourceCardInstanceId === sourceId,
    ) ?? [];
  const q = matches[0];
  if (
    input.side !== "runner" ||
    !source?.known ||
    !q ||
    matches.length !== 1 ||
    source.definitionId !== q.sourceDefinitionId ||
    !validPostPassCounterPreparation(q, input.playerView.stateVersion) ||
    q.targets.some(
      (t) =>
        !input.playerView.servers
          .find((s) => s.id === t.serverId)
          ?.ice.some(
            (c) =>
              c.instanceId === t.targetIceId &&
              c.known &&
              c.rezzed &&
              c.definitionId === t.after.definitionId,
          ),
    )
  )
    throw Object.assign(
      new Error("post_pass_counter_preparation_quote_missing_or_invalid"),
      {
        code: "post_pass_counter_preparation_quote_missing_or_invalid",
        owner: "runner.develop_board_and_hand",
        sourceCardInstanceId: sourceId,
        stateVersion: input.playerView.stateVersion,
      },
    );
  return q;
}
