import type { PlayerView, VisibleChoiceOption } from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

export const runStartIceStrengthKind = "boost_other_fort_ice_at_run_start";
export type CorpRunStartIceStrengthTarget = {
  sourceCardInstanceId: string;
  sourceDefinitionId: number;
  sourceIcePosition: number;
  targetServerId: string;
  targetCardIds: string;
  targetIceCount: number;
  strengthBonus: number;
};

/** Read the complete current Engine offer; never manufacture targets or strength quotes. */
export function currentRunStartIceStrengthTarget(
  servers: readonly PlayerView["servers"][number][],
  attackedServerId: string,
  option: VisibleChoiceOption,
): CorpRunStartIceStrengthTarget | undefined {
  const m = option.metadata;
  if (
    m?.optionKind !== runStartIceStrengthKind ||
    typeof m.sourceCardInstanceId !== "string" ||
    m.maintenanceSourceCardId !== m.sourceCardInstanceId ||
    typeof m.targetCardIds !== "string" ||
    !Number.isSafeInteger(m.targetIceCount) ||
    Number(m.targetIceCount) < 0 ||
    !Number.isSafeInteger(m.strengthBonus) ||
    Number(m.strengthBonus) <= 0 ||
    Object.keys(m).some(
      (key) =>
        ![
          "optionKind",
          "sourceCardInstanceId",
          "sourceDefinitionId",
          "sourceIcePosition",
          "maintenanceSourceCardId",
          "targetServerId",
          "targetCardIds",
          "targetIceCount",
          "strengthBonus",
        ].includes(key),
    )
  )
    return undefined;
  const server = servers.find((s) => s.id === m.targetServerId);
  const source = server?.ice.find(
    (c) => c.instanceId === m.sourceCardInstanceId,
  );
  if (
    !server ||
    server.id !== attackedServerId ||
    !source?.known ||
    !source.rezzed ||
    source.maintenance ||
    source.controller !== "corp" ||
    source.type !== "ice" ||
    server.ice.indexOf(source) !== m.sourceIcePosition ||
    source.definitionId !== m.sourceDefinitionId ||
    typeof source.definitionId !== "number"
  )
    return undefined;
  const targets = server.ice.filter((c) => c.instanceId !== source.instanceId);
  if (
    targets.length !== m.targetIceCount ||
    targets.map((c) => c.instanceId).join(",") !== m.targetCardIds ||
    targets.some((c) => !c.known || c.controller !== "corp" || c.type !== "ice")
  )
    return undefined;
  const rule = planningCardByDefinitionId(
    source.definitionId,
  )?.engine.fortRunWindows?.find(
    (w) =>
      w.kind === runStartIceStrengthKind &&
      option.id === `ice_strength_${source.instanceId}_${w.capabilityKey}`,
  );
  if (
    rule?.kind !== runStartIceStrengthKind ||
    rule.amount !== m.strengthBonus ||
    targets.length < rule.minimumTargets ||
    option.value !== source.instanceId
  )
    return undefined;
  return {
    sourceCardInstanceId: source.instanceId,
    sourceDefinitionId: source.definitionId,
    sourceIcePosition: m.sourceIcePosition!,
    targetServerId: server.id,
    targetCardIds: m.targetCardIds,
    targetIceCount: m.targetIceCount!,
    strengthBonus: m.strengthBonus!,
  };
}
