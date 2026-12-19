import { visibleInstalledRoot } from "../runtime/visible-server-cards";
import type { CorpRootRezPreparationQuote } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
import { sanitizeCorpBoardRunProjection } from "./corp-board-run-projection";
import { sameStructure } from "../corp/defense/current-encounter-strength-quote";

type Quote = Extract<
  CorpRootRezPreparationQuote,
  { kind: "run_start_ice_move" }
>;
const closed = (v: object, keys: string[]) =>
  Object.keys(v).every((k) => keys.includes(k));
const integer = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
/** One positive contract for direct setup and embedded installation options. */
export function validateRootRunStartMovementProjection(q: Quote): void {
  const fail = (): never => {
    throw Error("root_run_start_movement_projection_invalid");
  };
  const rule = planningCardByDefinitionId(
    q.sourceDefinitionId,
  )?.engine.fortRunWindows?.find((r) => r.capabilityKey === q.capabilityKey);
  if (
    !rule ||
    (rule.kind !==
      "move_rezzed_ice_from_other_fort_to_outermost_at_run_start" &&
      rule.kind !== "swap_rezzed_ice_between_forts_at_run_start") ||
    q.movementKind !== rule.kind ||
    !integer(q.activationCredits) ||
    rule.costs.length !== 1 ||
    rule.costs[0]?.kind !== "credit" ||
    q.activationCredits !== rule.costs[0]?.amount ||
    !q.projection
  )
    return fail();
  const p = q.projection;
  if (!p.complete) {
    if (
      !closed(p, ["complete", "reason"]) ||
      ![
        "current_run_not_preparation",
        "unproven_runner_visibility",
        "source_rez_not_funded",
        "source_observation_required",
        "activation_not_funded",
        "movement_projection_bound_exceeded",
      ].includes(p.reason)
    )
      return fail();
    return;
  }
  if (
    p.complete !== true ||
    !closed(p, ["complete", "before", "routes"]) ||
    !Array.isArray(p.routes) ||
    p.routes.length > 32
  )
    return fail();
  const before = sanitizeCorpBoardRunProjection(p.before, (c) => c),
    destination = before.servers.find((s) => s.id === q.sourceServerId);
  if (
    !destination ||
    !sameStructure(
      destination.ice.map((c) => c.instanceId),
      q.iceOrder,
    ) ||
    !sameStructure(
      visibleInstalledRoot(destination).map((c) => c.instanceId),
      q.rootOrder,
    )
  )
    return fail();
  const bindings = new Set<string>();
  for (const route of p.routes) {
    if (
      !closed(route, ["target", "after", "corpCreditsAfter"]) ||
      !integer(route.corpCreditsAfter) ||
      !route.target
    )
      return fail();
    const t = route.target,
      swap = q.movementKind === "swap_rezzed_ice_between_forts_at_run_start";
    if (
      !closed(t, [
        "sourceCardInstanceId",
        "sourceDefinitionId",
        "iceInstanceId",
        "iceDefinitionId",
        "sourceServerId",
        "sourceIcePosition",
        "targetServerId",
        "targetIcePosition",
        "creditCost",
        ...(swap
          ? [
              "exchangedIceInstanceId",
              "exchangedIceDefinitionId",
              "sourceRootPosition",
            ]
          : []),
      ]) ||
      t.sourceCardInstanceId !== q.sourceCardInstanceId ||
      t.sourceDefinitionId !== q.sourceDefinitionId ||
      t.targetServerId !== q.sourceServerId ||
      t.sourceServerId === t.targetServerId ||
      !integer(t.sourceIcePosition) ||
      !integer(t.targetIcePosition) ||
      t.creditCost !== q.activationCredits
    )
      return fail();
    const origin = before.servers.find((s) => s.id === t.sourceServerId),
      ice = origin?.ice[t.sourceIcePosition],
      exchanged = destination.ice[t.targetIcePosition];
    if (
      !origin ||
      !ice?.known ||
      !ice.rezzed ||
      ice.controller !== "corp" ||
      ice.instanceId !== t.iceInstanceId ||
      ice.definitionId !== t.iceDefinitionId ||
      (swap
        ? !exchanged?.rezzed ||
          exchanged.instanceId !== t.exchangedIceInstanceId ||
          exchanged.definitionId !== t.exchangedIceDefinitionId ||
          !integer(t.sourceRootPosition)
        : t.targetIcePosition !== destination.ice.length)
    )
      return fail();
    const key = t.iceInstanceId + ":" + (t.exchangedIceInstanceId ?? "");
    if (bindings.has(key)) return fail();
    bindings.add(key);
    const after = sanitizeCorpBoardRunProjection(route.after, (c) => c);
    if (after.servers.length !== before.servers.length) return fail();
    const receiving = after.servers.find((s) => s.id === q.sourceServerId);
    const source = visibleInstalledRoot(receiving).find(
      (c) => c.instanceId === q.sourceCardInstanceId,
    );
    if (
      !source?.rezzed ||
      source.maintenance ||
      source.definitionId !== q.sourceDefinitionId ||
      (swap &&
        visibleInstalledRoot(receiving)[t.sourceRootPosition!]?.instanceId !==
          source.instanceId)
    )
      return fail();
    for (const fort of before.servers) {
      const a = after.servers.find((s) => s.id === fort.id);
      if (!a) return fail();
      const expected = fort.ice.map((c) => c.instanceId);
      if (fort.id === t.sourceServerId) {
        if (swap) expected[t.sourceIcePosition] = t.exchangedIceInstanceId!;
        else expected.splice(t.sourceIcePosition, 1);
      }
      if (fort.id === t.targetServerId) {
        if (swap) expected[t.targetIcePosition] = t.iceInstanceId;
        else expected.push(t.iceInstanceId);
      }
      if (
        !sameStructure(
          expected,
          a.ice.map((c) => c.instanceId),
        )
      )
        return fail();
    }
  }
}
