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
  exchangedIceInstanceId?: string;
  exchangedIceDefinitionId?: number;
  sourceRootPosition?: number;
};

export const runStartIceMoveKind =
  "move_rezzed_ice_from_other_fort_to_outermost_at_run_start";
export const runStartIceSwapKind = "swap_rezzed_ice_between_forts_at_run_start";

/** Reads the Engine's exact current geometry and price; never estimates ICE effects. */
export function currentRunStartIceMoveTarget(
  servers: readonly PlayerView["servers"][number][],
  attackedServerId: string,
  option: VisibleChoiceOption,
): CorpRunStartIceMoveTarget | undefined {
  const m = option.metadata;
  if (
    (m?.optionKind !== runStartIceMoveKind &&
      m?.optionKind !== runStartIceSwapKind) ||
    typeof m.sourceCardInstanceId !== "string" ||
    !Number.isSafeInteger(m.creditCost) ||
    Number(m.creditCost) < 0 ||
    !Number.isSafeInteger(m.sourceIcePosition) ||
    Number(m.sourceIcePosition) < 0 ||
    !Number.isSafeInteger(m.targetIcePosition) ||
    Number(m.targetIcePosition) < 0 ||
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
          ...(m.optionKind === runStartIceSwapKind
            ? [
                "sourceDefinitionId",
                "sourceRootPosition",
                "exchangedCardInstanceId",
                "exchangedDefinitionId",
              ]
            : []),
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
  const exchanged =
    m.optionKind === runStartIceSwapKind
      ? target?.ice[m.targetIcePosition!]
      : undefined;
  if (
    m.optionKind === runStartIceSwapKind &&
    (!exchanged?.known ||
      !exchanged.rezzed ||
      exchanged.type !== "ice" ||
      exchanged.controller !== "corp" ||
      exchanged.instanceId === ice?.instanceId ||
      exchanged.instanceId !== m.exchangedCardInstanceId ||
      exchanged.definitionId !== m.exchangedDefinitionId ||
      source?.definitionId !== m.sourceDefinitionId ||
      !Number.isSafeInteger(m.sourceRootPosition) ||
      Number(m.sourceRootPosition) < 0 ||
      target?.root[m.sourceRootPosition!]?.instanceId !== source?.instanceId)
  )
    return undefined;
  if (
    !target ||
    !origin ||
    target.id === origin.id ||
    target.id !== attackedServerId ||
    (m.optionKind === runStartIceMoveKind &&
      target.ice.length !== m.targetIcePosition) ||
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
      (w.kind === runStartIceMoveKind || w.kind === runStartIceSwapKind) &&
      w.kind === m.optionKind &&
      option.id ===
        `ice_move_${source.instanceId}_${w.capabilityKey}_${ice.instanceId}${exchanged ? `_${exchanged.instanceId}` : ""}`,
  );
  if (
    !window ||
    (window.kind !== runStartIceMoveKind &&
      window.kind !== runStartIceSwapKind) ||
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
    ...(exchanged
      ? {
          exchangedIceInstanceId: exchanged.instanceId,
          exchangedIceDefinitionId: exchanged.definitionId!,
          sourceRootPosition: m.sourceRootPosition!,
        }
      : {}),
  };
}
