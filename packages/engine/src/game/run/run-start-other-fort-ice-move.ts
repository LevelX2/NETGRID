import {
  captureRunStartSelfMoves,
  runStartSelfMoveOptions,
  resolveRunStartSelfMove,
} from "./run-start-self-ice-move";
import { relocateRezzedCorpIce } from "./rezzed-ice-relocation";
import {
  bindChoiceSource,
  type ChoiceOption,
  type GameState,
  type LegalAction,
  type PublicEventPayload,
} from "@netgrid/shared";
import { capabilityKey, canonicalCapabilityId } from "@netgrid/cards/engine";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";
import { spendCorpRunTemporaryCreditsForCurrentRunCost } from "../payment/corp-run-credit-payment";
import { definitionFor, mustServer } from "../state/card-server-lookup";

const KIND = "move_rezzed_ice_from_other_fort_to_outermost_at_run_start";
const SWAP_KIND = "swap_rezzed_ice_between_forts_at_run_start";

type MovementAction = LegalAction & Pick<PublicEventPayload, "runStartIceMovement">;

/** Only choices actually present in this window can be declined. The run
 * also remembers upgrades with no affordable or legal target at this time. */
export function recordRunStartOtherFortIceMoveWindow(
  state: GameState,
  action: MovementAction | undefined,
  decision: "offered" | "declined",
  options: readonly ChoiceOption[],
): void {
  const run = state.run;
  const window = run?.runStartIceMoveWindow;
  if (!action || !run || !window?.sources.length) return;
  const server = mustServer(state, window.serverId);
  const sources = window.sources.flatMap(binding => {
    const rule = cardImplementationForDefinitionId(binding.sourceDefinitionId)
      ?.fortRunWindows?.find(entry =>
        (entry.kind === KIND || entry.kind === SWAP_KIND) &&
        entry.capabilityKey === binding.capabilityKey,
      );
    if (rule?.kind !== KIND && rule?.kind !== SWAP_KIND) return [];
    const quote = options.find(o =>
      o.metadata?.sourceCardInstanceId === binding.sourceCardInstanceId &&
      o.metadata.optionKind === rule.kind,
    )?.metadata;
    if (!quote) return [];
    const sourceRootPosition = server.root.indexOf(binding.sourceCardInstanceId);
    if (sourceRootPosition < 0 || quote.creditCost === undefined)
      throw Error("run_start_ice_move_offer_unbound");
    return [{
      kind: quote.optionKind === KIND ? "move" as const : "swap" as const,
      sourceDefinitionId: binding.sourceDefinitionId,
      sourceRootPosition,
      creditCost: quote.creditCost,
    }];
  }).sort((a, b) => a.sourceRootPosition - b.sourceRootPosition);
  if (!sources.length) return;
  action.runStartIceMovement = {
    ...action.runStartIceMovement, serverId: server.id, runId: run.runId, sources,
  };
  for (const [kind, prefix] of [
    ["move", "runStartIceMove"],
    ["swap", "runStartIceSwap"],
  ] as const) {
    const ids = sources.filter(s => s.kind === kind).map(s => s.sourceDefinitionId);
    if (!ids.length) continue;
    action.payload = {
      ...action.payload,
      [`${prefix}Decision`]: decision,
      [`${prefix}SourceDefinitionIds`]: [...new Set(ids)].join(","),
      [`${prefix}TargetServerId`]: server.id,
      [`${prefix}TargetServerLabel`]: server.label,
    };
  }
}

/** Current controlled rezzed geometry shared by real choices and conditional
 * preparation facts. This does not open a run or manufacture an action.
 */
export function runStartOtherFortIceMoveGeometry(
  state: GameState,
  targetServerId: string,
  scope: "other" | "same" = "other",
) {
  return state.corp.servers.flatMap((origin) =>
    (origin.id === targetServerId) !== (scope === "same")
      ? []
      : origin.ice.flatMap((iceId, icePosition) => {
          const ice = state.cardInstances[iceId];
          return ice &&
            ice.controller === "corp" &&
            ice.rezzed &&
            ice.zone.side === "corp" &&
            ice.zone.zone === "serverIce" &&
            ice.zone.serverId === origin.id &&
            definitionFor(state, iceId).type === "ice"
            ? [
                {
                  cardInstanceId: iceId,
                  definitionId: ice.definitionId,
                  serverId: origin.id,
                  icePosition,
                },
              ]
            : [];
        }),
  );
}

/** Capture the event's sources once, before any run-start choices or rezzes. */
export function captureRunStartOtherFortIceMoves(state: GameState): void {
  const run = state.run;
  if (!run || run.runStartIceMoveWindow)
    throw Error("run_start_ice_move_event_binding_invalid");
  const server = mustServer(state, run.attackedServerId);
  const sources = server.root
    .slice()
    .sort()
    .flatMap((sourceCardInstanceId) => {
      const source = state.cardInstances[sourceCardInstanceId];
      if (
        !source ||
        source.controller !== "corp" ||
        !source.rezzed ||
        source.maintenance ||
        source.zone.side !== "corp" ||
        source.zone.zone !== "serverRoot" ||
        source.zone.serverId !== server.id
      )
        return [];
      return (
        cardImplementationForDefinitionId(source.definitionId)
          ?.fortRunWindows ?? []
      )
        .filter((window) => window.kind === KIND || window.kind === SWAP_KIND)
        .map((window) => ({
          sourceCardInstanceId,
          sourceDefinitionId: source.definitionId,
          capabilityKey: window.capabilityKey,
        }));
    });
  sources.push(...captureRunStartSelfMoves(state));
  if (sources.length)
    run.runStartIceMoveWindow = { serverId: server.id, sources };
}

/** Current legal targets, not a strategic recommendation or a hidden-board quote. */
export function runStartOtherFortIceMoveOptions(
  state: GameState,
): ChoiceOption[] {
  const run = state.run;
  const event = run?.runStartIceMoveWindow;
  if (
    !run ||
    !event ||
    run.successful ||
    run.encounteredIceId ||
    run.phase !== "approach_ice" ||
    run.startOfRunIceRepositionOpen !== true ||
    run.attackedServerId !== event.serverId
  )
    return [];
  const target = mustServer(state, event.serverId);
  const available = corpGeneralCreditAvailability(state);
  return [
    ...runStartSelfMoveOptions(state),
    ...event.sources.flatMap((binding) => {
      const source = state.cardInstances[binding.sourceCardInstanceId];
      const window =
        source &&
        cardImplementationForDefinitionId(
          source.definitionId,
        )?.fortRunWindows?.find(
          (candidate) =>
            (candidate.kind === KIND || candidate.kind === SWAP_KIND) &&
            candidate.capabilityKey === binding.capabilityKey,
        );
      if (
        !source ||
        source.definitionId !== binding.sourceDefinitionId ||
        source.controller !== "corp" ||
        !source.rezzed ||
        source.maintenance ||
        source.zone.side !== "corp" ||
        source.zone.zone !== "serverRoot" ||
        source.zone.serverId !== target.id ||
        !target.root.includes(binding.sourceCardInstanceId) ||
        (window?.kind !== KIND && window?.kind !== SWAP_KIND) ||
        available < window.costs[0].amount
      )
        return [];
      return runStartOtherFortIceMoveGeometry(state, target.id).flatMap(
        (geometry) => {
          const iceId = geometry.cardInstanceId,
            sourceIcePosition = geometry.icePosition;
          const ice = state.cardInstances[iceId]!;
          const origin = mustServer(state, geometry.serverId);
          const exchanges =
            window.kind === SWAP_KIND
              ? runStartOtherFortIceMoveGeometry(state, target.id, "same")
              : [undefined];
          return exchanges.map((exchanged) => {
            const label = exchanged
              ? `Swap ${origin.label} ICE ${sourceIcePosition + 1} with ${target.label} ICE ${exchanged.icePosition + 1} (${window.costs[0].amount} credits)`
              : `${definitionFor(state, binding.sourceCardInstanceId).title}: ${definitionFor(state, iceId).title} aus ${origin.label} nach ${target.label} verschieben (${window.costs[0].amount} Credits)`;
            return {
              id: `ice_move_${binding.sourceCardInstanceId}_${binding.capabilityKey}_${iceId}${exchanged ? `_${exchanged.cardInstanceId}` : ""}`,
              label,
              publicLabel: label,
              value: binding.sourceCardInstanceId,
              metadata: {
                optionKind: window.kind,
                sourceCardInstanceId: binding.sourceCardInstanceId,
                targetCardInstanceId: iceId,
                targetDefinitionId: ice.definitionId,
                sourceServerId: origin.id,
                sourceIcePosition,
                targetServerId: target.id,
                targetIcePosition: exchanged?.icePosition ?? target.ice.length,
                creditCost: window.costs[0].amount,
                ...(exchanged
                  ? {
                      sourceDefinitionId: binding.sourceDefinitionId,
                      sourceRootPosition: target.root.indexOf(
                        binding.sourceCardInstanceId,
                      ),
                      exchangedCardInstanceId: exchanged.cardInstanceId,
                      exchangedDefinitionId: exchanged.definitionId,
                    }
                  : {}),
              },
            };
          });
        },
      );
    }),
  ];
}

/** Revalidate the exact current event/option/cost before the first mutation. */
export function resolveRunStartOtherFortIceMove(
  state: GameState,
  action: MovementAction,
  selectedOptionId: string,
): void {
  const run = state.run;
  const event = run?.runStartIceMoveWindow;
  const choice = state.pendingChoice;
  if (
    !run ||
    !event ||
    !choice ||
    choice.side !== "corp" ||
    choice.source !==
      bindChoiceSource(
        selectedOptionId.startsWith("ice_self_move_")
          ? "corp.start_of_run_self_ice_move"
          : "corp.start_of_run_redirect",
        { runId: run.runId, serverId: event.serverId },
      ) ||
    choice.stateVersion !== state.stateVersion ||
    action.side !== "corp" ||
    action.type !== "resolve_choice" ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== state.timingPoint
  )
    throw Error("run_start_ice_move_choice_binding_invalid");
  const offered = choice.options.find(
    (option) => option.id === selectedOptionId,
  );
  const current = runStartOtherFortIceMoveOptions(state).find(
    (option) => option.id === selectedOptionId,
  );
  if (!offered?.metadata || !current?.metadata)
    throw Error("run_start_ice_move_source_target_or_cost_drift");
  // JSON persistence may reorder object properties; compare the exact factual fields.
  const offeredValues = new Map(Object.entries(offered.metadata));
  const currentEntries = Object.entries(current.metadata);
  if (
    offeredValues.size !== currentEntries.length ||
    currentEntries.some(([key, value]) => offeredValues.get(key) !== value) ||
    offered.value !== current.value
  )
    throw Error("run_start_ice_move_source_target_or_cost_drift");
  if (current.id.startsWith("ice_self_move_")) {
    resolveRunStartSelfMove(state, action, current);
    return;
  }
  const sourceId = current.metadata!.sourceCardInstanceId!;
  const iceId = current.metadata!.targetCardInstanceId!;
  const exchangedId = current.metadata.exchangedCardInstanceId;
  const exchanged = exchangedId ? state.cardInstances[exchangedId] : undefined;
  const bindingIndex = event.sources.findIndex(
    (binding) =>
      binding.sourceCardInstanceId === sourceId &&
      current.id ===
        `ice_move_${sourceId}_${binding.capabilityKey}_${iceId}${exchangedId ? `_${exchangedId}` : ""}`,
  );
  const binding = event.sources[bindingIndex];
  const ice = state.cardInstances[iceId];
  if (!binding || ice?.zone.side !== "corp" || ice.zone.zone !== "serverIce")
    throw Error("run_start_ice_move_event_source_missing");
  const origin = mustServer(state, ice.zone.serverId);
  const target = mustServer(state, event.serverId);
  const creditCost = current.metadata!.creditCost!;
  const targetIceIndex = current.metadata.targetIcePosition!;
  const sourceIceIndex = current.metadata.sourceIcePosition!;
  if (current.metadata.optionKind === SWAP_KIND && (!exchangedId || !exchanged))
    throw Error("run_start_ice_swap_pair_binding_missing");
  const sourceRootPosition = target.root.indexOf(sourceId);
  spendCorpRunTemporaryCreditsForCurrentRunCost(state, creditCost);
  relocateRezzedCorpIce(state, {
    sourceCardInstanceId: sourceId,
    sourceDefinitionId: binding.sourceDefinitionId,
    iceInstanceId: iceId,
    iceDefinitionId: ice.definitionId,
    sourceServerId: origin.id,
    sourceIcePosition: sourceIceIndex,
    targetServerId: target.id,
    targetIcePosition: targetIceIndex,
    creditCost,
    ...(exchanged && exchangedId
      ? {
          exchangedIceInstanceId: exchangedId,
          exchangedIceDefinitionId: exchanged.definitionId,
          sourceRootPosition,
        }
      : {}),
  });
  event.sources.splice(bindingIndex, 1);
  run.position = {
    kind: "ice",
    serverId: target.id,
    iceIndex: target.ice.length - 1,
  };
  delete state.pendingChoice;
  action.runStartIceMovement = {
    runId: run.runId,
    serverId: target.id,
    // The following encounter may own the event's sourceDefinitionId.
    payment: {
      originServerId: origin.id, sourceRootPosition,
      sourceDefinitionId: binding.sourceDefinitionId, creditCost,
    },
  };
  action.payload = {
    ...(action.payload ?? {}),
    fortRunWindowAbility: current.metadata.optionKind!,
    ...(exchanged
      ? {
          exchangedDefinitionId: exchanged.definitionId,
          exchangedCardId: exchangedId!,
        }
      : {}),
    cardId: sourceId,
    sourceDefinitionId: binding.sourceDefinitionId,
    cardImplementationCapabilityBindingKind: "card_spec_capability_key",
    cardImplementationAbilityId: canonicalCapabilityId(
      binding.sourceDefinitionId,
      capabilityKey(binding.capabilityKey),
    ),
    cardImplementationAbilityKey: binding.capabilityKey,
    targetCardId: iceId,
    targetDefinitionId: ice.definitionId,
    sourceServerId: origin.id,
    sourceServerLabel: origin.label,
    targetServerId: target.id,
    targetServerLabel: target.label,
    sourceIceIndex,
    targetIceIndex,
    runId: run.runId,
    movedIceCount: exchanged ? 2 : 1,
    creditCost,
    corpCreditsAfter: state.corp.credits,
  };
}
