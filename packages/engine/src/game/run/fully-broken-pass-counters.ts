import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  addInstalledIceCounters,
  iceCounterTargetPayload,
} from "../../ability-engine/installed-ice-counters";
import { buildLegalAction } from "../turn/action-builders";
import type { EncounterSpecialWindowHost } from "./encounter-special-windows";

const KIND = "add_counters_to_fully_broken_passed_ice";

/** The movement marker records the actual rezzed, fully broken encounter.
 * Derez after passing does not erase that history; leaving installation does.
 */
export function fullyBrokenPassedIceCounterActions(
  host: EncounterSpecialWindowHost,
): LegalAction[] {
  const { state } = host;
  const run = state.run;
  const targetId = run?.fullyBrokenPassedIcePendingId;
  const target = targetId ? state.cardInstances[targetId] : undefined;
  const server = state.corp.servers.find((s) => s.ice.includes(targetId!));
  if (
    !run ||
    run.phase !== "movement" ||
    state.activeSide !== "runner" ||
    state.timingPoint !== "run.jack_out_window" ||
    !targetId ||
    !target ||
    !run.fullyBrokenIceIds?.includes(targetId) ||
    !server ||
    target.controller !== "corp" ||
    target.zone.side !== "corp" ||
    target.zone.zone !== "serverIce" ||
    target.zone.serverId !== server.id
  )
    return [];
  const targetDefinition = CARD_DEFINITIONS_BY_ID[target.definitionId];
  if (targetDefinition?.type !== "ice") return [];
  const used = new Set(run.fullyBrokenPassCounterUsedSourceIdsThisRun ?? []);
  return state.runner.rig.programs
    .slice()
    .sort()
    .flatMap((sourceId) => {
      const source = state.cardInstances[sourceId];
      if (
        !source ||
        source.controller !== "runner" ||
        source.maintenance ||
        !source.faceup ||
        !source.rezzed ||
        source.zone.side !== "runner" ||
        source.zone.zone !== "rig" ||
        used.has(sourceId)
      )
        return [];
      const mechanic = cardImplementationForDefinitionId(
        source.definitionId,
      )?.runnerUtilityLongtail;
      if (mechanic?.kind !== KIND) return [];
      if (
        !Number.isSafeInteger(mechanic.cost.amount) ||
        mechanic.cost.amount < 0 ||
        !Number.isSafeInteger(mechanic.amount) ||
        mechanic.amount <= 0 ||
        mechanic.counterType !== "strain" ||
        mechanic.counterEffect.kind !== "ice_strength" ||
        mechanic.counterEffect.minimumStrength !== 0 ||
        !Number.isSafeInteger(mechanic.counterEffect.amountPerCounter) ||
        mechanic.counterEffect.amountPerCounter >= 0 ||
        mechanic.limit !== "once_per_run_per_source"
      )
        throw Error("POST_PASS_COUNTER_CONTRACT_INVALID");
      if (state.runner.credits < mechanic.cost.amount) return [];
      if (!host.callbacks?.iceStrengthFor)
        throw Error("POST_PASS_COUNTER_STRENGTH_OWNER_MISSING");
      const projected: GameState = {
        ...state,
        cardInstances: { ...state.cardInstances, [targetId]: { ...target } },
      };
      addInstalledIceCounters(
        projected,
        targetId,
        mechanic.counterType,
        mechanic.amount,
      );
      const abilityId = canonicalCapabilityId(
        source.definitionId,
        mechanic.capabilityKey,
      );
      return [
        buildLegalAction(
          state,
          "runner",
          "trigger_ability",
          "Verschleißmarker auf das gerade passierte ICE legen",
          sourceId,
          [{ credits: mechanic.cost.amount }],
          {
            cardId: sourceId,
            sourceDefinitionId: source.definitionId,
            cardImplementationCapabilityBindingKind: "card_spec_capability_key",
            cardImplementationAbilityKey: mechanic.capabilityKey,
            cardImplementationAbilityId: abilityId,
            runnerUtilityAbility: KIND,
            abilityKind: KIND,
            runId: run.runId,
            targetIceId: targetId,
            targetIceDefinitionId: target.definitionId,
            ...iceCounterTargetPayload(state, [targetId]),
            serverId: server.id,
            serverLabel: server.label,
            targetIceIndex: server.ice.indexOf(targetId),
            paymentAmount: mechanic.cost.amount,
            counterType: mechanic.counterType,
            addedCounterAmount: mechanic.amount,
            iceStrengthBefore: host.callbacks.iceStrengthFor(state, targetId),
            iceStrengthAfter: host.callbacks.iceStrengthFor(
              projected,
              targetId,
            ),
          },
          {
            abilityRef: {
              sourceCardInstanceId: sourceId,
              sourceAbilityId: abilityId,
            },
            effectRef: `effect.${abilityId}`,
          },
        ),
      ];
    });
}

export function resolveFullyBrokenPassedIceCounters(
  host: EncounterSpecialWindowHost,
  action: LegalAction,
): void {
  const { state } = host;
  const expected = fullyBrokenPassedIceCounterActions(host).find(
    (a) => a.source === action.source,
  );
  if (
    !expected ||
    action.side !== "runner" ||
    action.type !== expected.type ||
    action.actionId !== expected.actionId ||
    action.expiresAtStateVersion !== state.stateVersion ||
    action.timingPoint !== expected.timingPoint ||
    JSON.stringify(action.costs) !== JSON.stringify(expected.costs) ||
    JSON.stringify(action.abilityRef) !== JSON.stringify(expected.abilityRef) ||
    action.effectRef !== expected.effectRef ||
    Object.entries(expected.payload!).some(
      ([key, value]) => action.payload?.[key] !== value,
    )
  )
    throw Error("POST_PASS_COUNTER_BINDING_INVALID");
  if (!host.callbacks?.spendCredits)
    throw Error("POST_PASS_COUNTER_PAYMENT_OWNER_MISSING");
  const sourceId = action.source as CardInstanceId;
  const targetId = expected.payload!.targetIceId as CardInstanceId;
  const paid = expected.payload!.paymentAmount as number;
  // Everything, including the complete counter mutation, was checked by the quote.
  host.callbacks.spendCredits("runner", paid);
  const mutation = addInstalledIceCounters(
    state,
    targetId,
    "strain",
    expected.payload!.addedCounterAmount as number,
  );
  const run = state.run!;
  run.fullyBrokenPassCounterUsedSourceIdsThisRun = [
    ...(run.fullyBrokenPassCounterUsedSourceIdsThisRun ?? []),
    sourceId,
  ].sort();
  const source =
    CARD_DEFINITIONS_BY_ID[state.cardInstances[sourceId]!.definitionId]!;
  const target =
    CARD_DEFINITIONS_BY_ID[state.cardInstances[targetId]!.definitionId]!;
  action.payload = {
    ...action.payload,
    paidCredits: paid,
    runnerCreditsAfter: state.runner.credits,
  };
  action.resolvedEffects = [
    ...(action.resolvedEffects ?? []),
    {
      effectId: `post-pass-counters:${run.runId}:${state.stateVersion}:${sourceId}`,
      kind: "counter_change",
      visibility: "public",
      side: "runner",
      reason: "card_resolver",
      paidCredits: paid,
      sourceDefinitionId: source.id,
      sourceTitle: source.title,
      cardDefinitionId: target.id,
      cardTitle: target.title,
      counterMutation: mutation,
    },
  ];
}
