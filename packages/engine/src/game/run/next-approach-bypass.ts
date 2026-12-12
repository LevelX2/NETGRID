import type {
  CardDefinition,
  CardInstanceId,
  GameState,
  LegalAction,
  ResolvedGameEffect,
  SubroutineDefinition,
} from "@netgrid/shared";
import { credits } from "../state/economy-mutation";
import { publicServerLabel } from "../view/server-view";
import { iceEncounterGeometry } from "./ice-encounter-geometry";
import { appendResolvedSubroutineEffect } from "./encounter-resolution";

/** Resolve the installed neighbour now; later topology never selects a replacement. */
export function resolveInnerIceCreditBypass(
  state: GameState,
  definition: CardDefinition,
  subroutine: SubroutineDefinition,
  index: number,
  action: LegalAction | undefined,
): void {
  const run = state.run;
  const source = run?.encounteredIceId;
  if (
    !run ||
    !source ||
    !action ||
    subroutine.type !== "gain_credits_and_bypass_inner_ice" ||
    !Number.isSafeInteger(subroutine.amount) ||
    subroutine.amount! < 0
  )
    throw Error("inner_ice_bypass_resolution_binding_invalid");
  const geometry = iceEncounterGeometry(state, source);
  if (!geometry) throw Error("inner_ice_bypass_source_geometry_missing");
  const server = state.corp.servers.find((s) => s.ice.includes(source));
  const target = server?.ice[server.ice.indexOf(source) - 1];
  if (!run.resolvedSubroutineIndexes.includes(index))
    run.resolvedSubroutineIndexes.push(index);
  appendResolvedSubroutineEffect(
    action,
    definition,
    index,
    subroutine,
    undefined,
    { amount: 0 },
  );
  const result = action.resolvedEffects!.find(
    (effect) =>
      effect.kind === "resolve_subroutine" &&
      effect.sourceDefinitionId === definition.id &&
      effect.subroutineIndex === index,
  )!;
  result.bypassScheduled = false;
  if (!target || !server) return;
  run.nextApproachBypasses ??= [];
  run.nextApproachBypasses.push({
    sourceCardInstanceId: source,
    sourceDefinitionId: definition.id,
    targetIceId: target,
    serverId: server.id,
  });
  Object.assign(result, publicTarget(state, target), { bypassScheduled: true });
  const gain = credits(state, "corp", subroutine.amount!, {
    kind: "subroutine",
    sourceCardId: source,
    sourceDefinitionId: definition.id,
    reason: "inner_ice_bypass",
  });
  if (state.pendingCorpCreditGainReplacement) delete result.amount;
  else result.amount = gain.creditedAmount;
}

/** All receipts for this installation trigger together, exactly at its next approach. */
export function consumeNextApproachBypass(
  state: GameState,
  target: CardInstanceId,
  action: LegalAction | undefined,
): boolean {
  const run = state.run;
  const receipts = run?.nextApproachBypasses?.filter(
    (r) => r.targetIceId === target,
  );
  if (!run || !receipts?.length) return false;
  if (!action) throw Error("next_approach_bypass_action_missing");
  run.nextApproachBypasses = run.nextApproachBypasses!.filter(
    (r) => r.targetIceId !== target,
  );
  if (!run.nextApproachBypasses.length) delete run.nextApproachBypasses;
  const server = state.corp.servers.find((s) => s.ice.includes(target));
  const applicable = receipts.filter(
    (r) => r.serverId === server?.id && r.serverId === run.attackedServerId,
  );
  if (!applicable.length) return false;
  // No encounter happened: a previous ICE's resolution cannot qualify pass triggers.
  run.bypassedCurrentIce = true;
  delete run.encounteredIceId;
  run.brokenSubroutineIndexes = [];
  run.resolvedSubroutineIndexes = [];
  for (const receipt of applicable) {
    action.resolvedEffects ??= [];
    action.resolvedEffects.push({
      effectId: `bypass_${action.resolvedEffects.length}`,
      kind: "bypass_ice",
      visibility: "public",
      sourceDefinitionId: receipt.sourceDefinitionId,
      ...publicTarget(state, target),
    });
  }
  return true;
}

function publicTarget(
  state: GameState,
  target: CardInstanceId,
): Pick<
  ResolvedGameEffect,
  "serverId" | "serverLabel" | "icePosition" | "targetCardDefinitionId"
> {
  const server = state.corp.servers.find((s) => s.ice.includes(target));
  const card = state.cardInstances[target];
  if (!server || !card)
    throw Error("next_approach_bypass_target_not_installed");
  const label = publicServerLabel(state, server.id);
  return {
    serverId: server.id,
    ...(label ? { serverLabel: label } : {}),
    icePosition: server.ice.indexOf(target) + 1,
    ...(card.rezzed || card.faceup
      ? { targetCardDefinitionId: card.definitionId }
      : {}),
  };
}
