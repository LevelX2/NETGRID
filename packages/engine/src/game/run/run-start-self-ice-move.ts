import type { ChoiceOption, GameState, LegalAction } from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { effectiveCardHasNormalizedSubtype } from "../../ability-engine/card-implementation-modifiers";
import { definitionFor, mustServer } from "../state/card-server-lookup";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendCorpRunTemporaryCreditsForCurrentRunCost } from "../payment/corp-run-credit-payment";

const kind = "move_source_ice_to_rezzed_wall_fort_at_run_start";

export function captureRunStartSelfMoves(state: GameState) {
  return state.corp.servers.flatMap((server) =>
    server.ice.flatMap((id) => {
      const ice = state.cardInstances[id];
      if (
        !ice ||
        ice.maintenance ||
        ice.controller !== "corp" ||
        ice.zone.side !== "corp" ||
        ice.zone.zone !== "serverIce" ||
        ice.zone.serverId !== server.id
      )
        return [];
      return (
        cardImplementationForDefinitionId(ice.definitionId)?.fortRunWindows ??
        []
      )
        .filter((rule) => rule.kind === kind)
        .map((rule) => ({
          sourceCardInstanceId: id,
          sourceDefinitionId: ice.definitionId,
          capabilityKey: rule.capabilityKey,
        }));
    }),
  );
}

export function runStartSelfMoveOptions(state: GameState): ChoiceOption[] {
  const run = state.run;
  if (
    run?.phase !== "approach_ice" ||
    !run.startOfRunIceRepositionOpen ||
    run.encounteredIceId ||
    run.successful ||
    run.runStartIceMoveWindow?.serverId !== run.attackedServerId ||
    corpGeneralCreditAvailability(state) < 1
  )
    return [];
  return (run.runStartIceMoveWindow?.sources ?? []).flatMap((binding) => {
    const id = binding.sourceCardInstanceId;
    const ice = state.cardInstances[id];
    if (
      !ice ||
      ice.definitionId !== binding.sourceDefinitionId ||
      ice.controller !== "corp" ||
      ice.maintenance ||
      ice.zone.side !== "corp" ||
      ice.zone.zone !== "serverIce"
    )
      return [];
    const origin = mustServer(state, ice.zone.serverId);
    const originIndex = origin.ice.indexOf(id);
    const rule = cardImplementationForDefinitionId(
      ice.definitionId,
    )?.fortRunWindows?.find(
      (r) => r.kind === kind && r.capabilityKey === binding.capabilityKey,
    );
    if (originIndex < 0 || rule?.kind !== kind || rule.costs[0].amount !== 1)
      return [];
    return state.corp.servers
      .filter(
        (dest) =>
          dest.id !== origin.id &&
          dest.ice.some((candidateId) => {
            const candidate = state.cardInstances[candidateId];
            return (
              candidate?.rezzed &&
              candidate.controller === "corp" &&
              candidate.zone.side === "corp" &&
              candidate.zone.zone === "serverIce" &&
              candidate.zone.serverId === dest.id &&
              effectiveCardHasNormalizedSubtype(state, candidateId, "wall")
            );
          }),
      )
      .map((dest) => ({
        id: `ice_self_move_${id}_${dest.id}`,
        label: `${definitionFor(state, id).title} nach ${dest.label} (1 Credit)`,
        publicLabel: "ICE beim Start des Runs verschieben",
        value: id,
        metadata: {
          optionKind: kind,
          sourceCardInstanceId: id,
          targetCardInstanceId: id,
          sourceDefinitionId: ice.definitionId,
          targetDefinitionId: ice.definitionId,
          sourceServerId: origin.id,
          targetServerId: dest.id,
          sourceIcePosition: originIndex,
          targetIcePosition: dest.ice.length,
          creditCost: 1,
        },
      }));
  });
}

export function resolveRunStartSelfMove(
  state: GameState,
  action: LegalAction,
  option: ChoiceOption,
): void {
  const run = state.run!,
    event = run.runStartIceMoveWindow!;
  const m = option.metadata!;
  const id = m.sourceCardInstanceId!;
  const ice = state.cardInstances[id]!;
  const origin = mustServer(state, m.sourceServerId!);
  const dest = mustServer(state, m.targetServerId!);
  if (
    origin.ice[m.sourceIcePosition!] !== id ||
    dest.id === origin.id ||
    !event.sources.some(
      (binding) =>
        binding.sourceCardInstanceId === id &&
        binding.sourceDefinitionId === ice.definitionId,
    )
  )
    throw Error("run_start_self_ice_move_binding_invalid");
  spendCorpRunTemporaryCreditsForCurrentRunCost(state, 1);
  origin.ice.splice(m.sourceIcePosition!, 1);
  dest.ice.push(id);
  ice.zone = { side: "corp", zone: "serverIce", serverId: dest.id };
  if (!ice.rezzed) ice.publiclyKnownInstallation = true;
  event.sources = event.sources.filter(
    (binding) => binding.sourceCardInstanceId !== id,
  );
  const attacked = mustServer(state, run.attackedServerId);
  run.position = attacked.ice.length
    ? { kind: "ice", serverId: attacked.id, iceIndex: attacked.ice.length - 1 }
    : { kind: "server", serverId: attacked.id };
  delete state.pendingChoice;
  action.payload = {
    ...action.payload,
    runStartSelfIceMoved: true,
    runStartSelfIceSourceDefinitionId: ice.definitionId,
    runStartSelfIceFromFort: origin.id,
    runStartSelfIceToFort: dest.id,
    runStartSelfIceFromPosition: m.sourceIcePosition! + 1,
    runStartSelfIceToPosition: m.targetIcePosition! + 1,
    runStartSelfIceRevealed: !ice.rezzed,
  };
}
