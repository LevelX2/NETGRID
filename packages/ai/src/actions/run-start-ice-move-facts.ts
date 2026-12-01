import type { PlayerView, VisibleChoiceOption } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";
export type CorpRunStartIceMoveTarget = {
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  iceInstanceId: string;
  iceDefinitionId: number;
  sourceServerId: string;
  sourceIcePosition: number;
  targetServerId: string;
  targetIcePosition: number;
  creditCost: number;
};

export const runStartIceMoveKind =
  "move_rezzed_ice_from_other_fort_to_outermost_at_run_start";

/** Reads the Engine's exact current geometry and price; never estimates ICE effects. */
export function currentRunStartIceMoveTarget(
  servers: readonly PlayerView["servers"][number][],
  attackedServerId: string,
  option: VisibleChoiceOption,
): CorpRunStartIceMoveTarget | undefined {
  const m = option.metadata;
  if (
    m?.optionKind !== runStartIceMoveKind ||
    typeof m.sourceCardInstanceId !== "string" ||
    !Number.isSafeInteger(m.creditCost) ||
    Number(m.creditCost) < 0 ||
    !Number.isSafeInteger(m.sourceIcePosition) ||
    Number(m.sourceIcePosition) < 0 ||
    !Number.isSafeInteger(m.targetIcePosition) ||
    Object.keys(m).some(
      (key) =>
        ![
          "optionKind",
          "sourceCardInstanceId",
          "targetCardInstanceId",
          "targetDefinitionId",
          "sourceServerId",
          "sourceIcePosition",
          "targetServerId",
          "targetIcePosition",
          "creditCost",
        ].includes(key),
    )
  )
    return undefined;
  const target = servers.find((s) => s.id === m.targetServerId);
  const origin = servers.find((s) => s.id === m.sourceServerId);
  const source = target?.root.find(
    (c) => c.instanceId === m.sourceCardInstanceId,
  );
  const ice = origin?.ice[m.sourceIcePosition!];
  if (
    !target ||
    !origin ||
    target.id === origin.id ||
    target.id !== attackedServerId ||
    target.ice.length !== m.targetIcePosition ||
    !source?.known ||
    !source.rezzed ||
    source.maintenance ||
    source.type !== "upgrade" ||
    typeof source.definitionId !== "number" ||
    source.controller !== "corp" ||
    !ice?.known ||
    !ice.rezzed ||
    ice.type !== "ice" ||
    ice.controller !== "corp" ||
    ice.instanceId !== m.targetCardInstanceId ||
    ice.definitionId !== m.targetDefinitionId
  )
    return undefined;
  const window = planningCardByDefinitionId(
    source.definitionId,
  )?.engine.fortRunWindows?.find(
    (w) =>
      w.kind === runStartIceMoveKind &&
      option.id ===
        `ice_move_${source.instanceId}_${w.capabilityKey}_${ice.instanceId}`,
  );
  if (
    !window ||
    window.kind !== runStartIceMoveKind ||
    window.costs.length !== 1 ||
    window.costs[0]?.kind !== "credit" ||
    window.costs[0].amount !== m.creditCost
  )
    return undefined;
  return {
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    iceInstanceId: ice.instanceId,
    iceDefinitionId: ice.definitionId!,
    sourceServerId: origin.id,
    sourceIcePosition: m.sourceIcePosition!,
    targetServerId: target.id,
    targetIcePosition: m.targetIcePosition!,
    creditCost: m.creditCost!,
  };
}
