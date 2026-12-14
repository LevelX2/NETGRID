import type {
  CardDefinitionId,
  CardInstanceId,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import { canonicalCapabilityId } from "@netgrid/cards/engine";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  addInstalledIceCounters,
  iceCounterTargetPayload,
} from "../../ability-engine/installed-ice-counters";
import { buildLegalAction } from "../turn/action-builders";
import type { EncounterSpecialWindowHost } from "./encounter-special-windows";
import {
  availableRunnerRunCreditPool,
  spendRunnerRunCredits,
} from "./run-duration-payment";
import { cloneGameStateForAction } from "../apply-action-state";
import { visibleRunnerRunContinuationBoard } from "../view/runner-run-continuation-board";

export function maintenanceAllowsPostPassCounter(
  state: GameState,
  definitionId: CardDefinitionId,
) {
  const receipt = state.normalMaintenanceThisTurn;
  return (
    !!receipt &&
    receipt.turnSerial === state.turnSerial &&
    receipt.controllers.includes("runner") &&
    !receipt.postPassUsedDefinitionIds?.includes(definitionId)
  );
}

const KIND = "add_counters_to_fully_broken_passed_ice";
type CounterRule = Extract<
  NonNullable<
    ReturnType<typeof cardImplementationForDefinitionId>
  >["runnerUtilityLongtail"],
  { kind: typeof KIND }
>;

/** Timing and pass receipts belong to the caller; payment/effect mutation is shared. */
export function applyPostPassCounterTransition(
  state: GameState,
  sourceId: string,
  targetId: string,
  rule: CounterRule,
  action: LegalAction,
) {
  if (!state.run) throw Error("POST_PASS_COUNTER_RUN_MISSING");
  if (!Number.isSafeInteger(rule.amount) || rule.amount <= 0)
    throw Error("POST_PASS_COUNTER_AMOUNT_INVALID");
  const payment = spendRunnerRunCredits(
    { state },
    rule.cost.amount,
    undefined,
    action,
  );
  if (payment.paid !== true) {
    if (!state.runnerCostPenaltySupportWindow)
      throw Error("POST_PASS_COUNTER_PAYMENT_OUTCOME_MISSING");
    return { payment };
  }
  const mutation = addInstalledIceCounters(
    state,
    targetId,
    rule.counterType,
    rule.amount,
  );
  const run = state.run;
  if (!run) throw Error("POST_PASS_COUNTER_RUN_MISSING");
  if (rule.limit === "once_per_turn_per_definition_after_normal_maintenance") {
    const current = state.normalMaintenanceThisTurn;
    if (
      !current ||
      current.turnSerial !== state.turnSerial ||
      !current.controllers.includes("runner")
    )
      throw Error("POST_PASS_MAINTENANCE_MISSING");
    (current.postPassUsedDefinitionIds ??= []).push(
      state.cardInstances[sourceId]!.definitionId,
    );
  } else
    run.fullyBrokenPassCounterUsedSourceIdsThisRun = [
      ...(run.fullyBrokenPassCounterUsedSourceIdsThisRun ?? []),
      sourceId,
    ].sort();
  return { payment, mutation };
}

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
  return [...state.runner.rig.programs, ...state.runner.rig.resources]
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
      const requiresMaintenance =
        mechanic.limit ===
        "once_per_turn_per_definition_after_normal_maintenance";
      if (
        requiresMaintenance &&
        (!target.rezzed ||
          !maintenanceAllowsPostPassCounter(state, source.definitionId))
      )
        return [];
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
        (!requiresMaintenance && mechanic.limit !== "once_per_run_per_source")
      )
        throw Error("POST_PASS_COUNTER_CONTRACT_INVALID");
      if (availableRunnerRunCreditPool({ state }) < mechanic.cost.amount)
        return [];
      if (!host.callbacks?.iceStrengthFor)
        throw Error("POST_PASS_COUNTER_STRENGTH_OWNER_MISSING");
      const abilityId = canonicalCapabilityId(
        source.definitionId,
        mechanic.capabilityKey,
      );
      const action = buildLegalAction(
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
        },
        {
          abilityRef: {
            sourceCardInstanceId: sourceId,
            sourceAbilityId: abilityId,
          },
          effectRef: `effect.${abilityId}`,
        },
      );
      const projected = cloneGameStateForAction(state);
      const { payment } = applyPostPassCounterTransition(
        projected,
        sourceId,
        targetId,
        mechanic,
        structuredClone(action),
      );
      const binding = {
        schemaVersion: "runner-run-action-quote-v1" as const,
        visibility: "runner_private" as const,
        actionId: action.actionId,
        actionType: action.type,
        stateVersion: state.stateVersion,
        timingPoint: action.timingPoint,
        runId: run.runId,
        sourceCardInstanceId: sourceId,
        sourceDefinitionId: source.definitionId,
        capabilityKey: mechanic.capabilityKey,
        capabilityId: abilityId,
        price: mechanic.cost.amount,
        condition: "after_current_action_costs_and_effects" as const,
      };
      if (payment.paid !== true) {
        action.runnerRunActionQuote = {
          ...binding,
          complete: false,
          reason: "payment_support_choice",
        };
      } else if (projected.run!.runCreditSpendCap) {
        // The current payment is valid, but the generic continuation board
        // does not model this limit's later payments and run-end shortfall.
        action.runnerRunActionQuote = {
          ...binding,
          complete: false,
          reason: "run_spend_limit",
        };
      } else {
        const parts = {
          normalCreditsSpent: payment.normalCreditsSpent!,
          hostedCreditsSpent: payment.hostedCreditsSpent!,
          badPublicityCreditsSpent: payment.badPublicityCreditsSpent!,
          temporaryRunCreditsSpent: payment.temporaryRunCreditsSpent!,
        };
        if (
          Object.values(parts).some((n) => !Number.isSafeInteger(n) || n < 0) ||
          Object.values(parts).reduce((a, b) => a + b, 0) !==
            mechanic.cost.amount
        )
          throw Error("POST_PASS_COUNTER_PAYMENT_PARTS_INVALID");
        action.runnerRunActionQuote = {
          ...binding,
          complete: true,
          payment: parts,
          after: visibleRunnerRunContinuationBoard(projected),
          runAfter: {
            badPublicityCredits: projected.run!.badPublicityCredits ?? 0,
            ...(projected.run!.runnerRunTemporaryCredits
              ? {
                  runnerRunTemporaryCredits: {
                    ...projected.run!.runnerRunTemporaryCredits,
                  },
                }
              : {}),
          },
        };
        action.payload = {
          ...action.payload,
          iceStrengthAfter: host.callbacks.iceStrengthFor(projected, targetId),
        };
      }
      return [action];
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
    JSON.stringify(action.runnerRunActionQuote) !==
      JSON.stringify(expected.runnerRunActionQuote) ||
    Object.entries(expected.payload!).some(
      ([key, value]) => action.payload?.[key] !== value,
    )
  )
    throw Error("POST_PASS_COUNTER_BINDING_INVALID");
  const sourceId = action.source as CardInstanceId;
  const targetId = expected.payload!.targetIceId as CardInstanceId;
  const paid = expected.payload!.paymentAmount as number;
  const rule = cardImplementationForDefinitionId(
    state.cardInstances[sourceId]!.definitionId,
  )?.runnerUtilityLongtail;
  if (rule?.kind !== KIND) throw Error("POST_PASS_COUNTER_CONTRACT_MISSING");
  const { payment, mutation } = applyPostPassCounterTransition(
    state,
    sourceId,
    targetId,
    rule,
    action,
  );
  if (payment.paid !== true) return;
  if (!mutation) throw Error("POST_PASS_COUNTER_RESULT_INVALID");
  const run = state.run!;
  const source =
    CARD_DEFINITIONS_BY_ID[state.cardInstances[sourceId]!.definitionId]!;
  const target =
    CARD_DEFINITIONS_BY_ID[state.cardInstances[targetId]!.definitionId]!;
  action.payload = {
    ...action.payload,
    paidCredits: paid,
    runnerCreditsAfter: state.runner.credits,
    normalCreditsSpent: payment.normalCreditsSpent!,
    hostedCreditsSpent: payment.hostedCreditsSpent!,
    badPublicityCreditsSpent: payment.badPublicityCreditsSpent!,
    temporaryRunCreditsSpent: payment.temporaryRunCreditsSpent!,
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
