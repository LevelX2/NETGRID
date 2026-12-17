import {
  deferResidualRunnerDamage,
  runnerDamageDeferralSource,
} from "./turn-end-deferred-damage";
import {
  recordRunnerTakenDamagePoint,
  runnerDamagePointNeedsTracking,
} from "./known-damage-point-order";
import type {
  DamageType,
  GameState,
  ImminentEvent,
  Side,
} from "@netgrid/shared";
import { cloneGameStateForAction } from "../apply-action-state";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";
import {
  applyAutomaticDamagePrevention,
  hasAutomaticDamagePrevention,
  collectEventModificationCandidates,
  payDamagePreventionCandidate,
  cardImplementationDamagePreventionSourceForCandidate,
} from "./prevention-sources";
import {
  definitionFor,
  damageTypePayload,
  runnerInstalledCardIds,
} from "./damage-runtime-context";
import { scoredPdcaAgendaIds } from "./damage-event-resolution";

export type DamagePacketOutcome = {
  state: GameState;
  handCount: number;
  damage: Record<DamageType, number>;
  flatline: boolean;
};
export type DamagePacketQuote =
  | {
      complete: false;
      reason: "damage_response_required" | "damage_quote_budget_exhausted";
    }
  | { complete: true; outcomes: DamagePacketOutcome[] };

/** Count-only public packet projection. Costs, candidates, limits and source
 * removal use the execution owners. No Grip identity or RNG outcome is read.
 * Hand replacements and Corp responses are explicit projection boundaries. */
export function quoteDamagePacketSequence(
  state: GameState,
  packets: readonly ImminentEvent[],
  viewer: Side,
): DamagePacketQuote {
  const outcomes: DamagePacketOutcome[] = [];
  let visits = 0;
  let reason:
    | Extract<DamagePacketQuote, { complete: false }>["reason"]
    | undefined;
  const initial: DamagePacketOutcome = {
    state: cloneGameStateForAction(state),
    handCount: state.runner.grip.length,
    damage: { net: 0, meat: 0, core: 0 },
    flatline: false,
  };
  function visit(
    branch: DamagePacketOutcome,
    index: number,
    event?: ImminentEvent,
  ): void {
    if (reason) return;
    if (++visits > 512) {
      reason = "damage_quote_budget_exhausted";
      return;
    }
    if (branch.flatline || index === packets.length) {
      outcomes.push(branch);
      return;
    }
    const packet = structuredClone(event ?? packets[index]!);
    const originalAmount = Number(packet.payload.amount),
      type = damageTypePayload(packet);
    if (
      !Number.isSafeInteger(originalAmount) ||
      originalAmount < 0 ||
      packet.eventType !== "damage"
    )
      throw Error("damage_packet_quote_invalid_packet");
    if (
      scoredPdcaAgendaIds(branch.state).length ||
      branch.state.eventModificationHarness?.damageReplacement
    ) {
      reason = "damage_response_required";
      return;
    }
    const replacements = [
      ...runnerInstalledCardIds(branch.state),
      ...(viewer === "runner" ? branch.state.runner.grip : []),
    ].some(
      (id) =>
        cardImplementationForDefinitionId(definitionFor(branch.state, id).id)
          ?.flatlineReplacementSources?.length,
    );
    const permanent =
      type === "meat" &&
      branch.state.runnerPermanentMeatDamagePrevention &&
      packet.payload.cannotBePrevented !== true;
    if (!permanent && hasAutomaticDamagePrevention(branch.state, packet)) {
      if (
        collectEventModificationCandidates(branch.state, packet).some(
          (c) => c.kind === "increase",
        )
      ) {
        reason = "damage_response_required";
        return;
      }
      branch = { ...branch, state: cloneGameStateForAction(branch.state) };
      applyAutomaticDamagePrevention(branch.state, packet);
    }
    const amount = Number(packet.payload.amount);
    const effectiveAmount = permanent ? 0 : amount;
    const deferral = !!runnerDamageDeferralSource(branch.state, packet);
    if (!deferral && effectiveAmount > branch.handCount && replacements) {
      reason = "damage_response_required";
      return;
    }
    // Passing is an outcome for optional prevention, after mandatory shields.
    const resolvedAmount = deferral ? 0 : effectiveAmount;
    const trackTaken =
      resolvedAmount > 0 &&
      runnerDamagePointNeedsTracking(branch.state, type, "public_installed");
    const afterState =
      deferral || trackTaken ? cloneGameStateForAction(branch.state) : branch.state;
    if (deferral) deferResidualRunnerDamage(afterState, packet, false);
    else if (trackTaken) recordRunnerTakenDamagePoint(afterState, type, "public_installed");
    const after: DamagePacketOutcome = {
      ...branch,
      state: afterState,
      damage: {
        ...branch.damage,
        [type]: branch.damage[type] + resolvedAmount,
      },
      handCount: Math.max(0, branch.handCount - resolvedAmount),
      flatline: resolvedAmount > branch.handCount,
    };
    visit(after, index + 1);
    if (!effectiveAmount || reason) return;
    const candidates = collectEventModificationCandidates(branch.state, packet);
    for (const candidate of candidates) {
      const source = candidate.sourceRef.instanceId
        ? cardImplementationDamagePreventionSourceForCandidate(
            definitionFor(branch.state, candidate.sourceRef.instanceId),
            candidate,
          )
        : undefined;
      if (
        candidate.controller !== "runner" ||
        candidate.kind !== "prevent" ||
        source?.corpMayPayToBypass ||
        source?.corpMayCancelUntilEndOfTurn
      ) {
        reason = "damage_response_required";
        return;
      }
      const maximum = Math.min(amount, candidate.preventAmount ?? 0);
      const quantities = candidate.selectablePreventAmount
        ? Array.from({ length: maximum }, (_, n) => n + 1)
        : [maximum];
      for (const quantity of quantities) {
        if (!Number.isSafeInteger(quantity) || quantity <= 0)
          throw Error("damage_packet_quote_prevention_invalid");
        const next = cloneGameStateForAction(branch.state);
        payDamagePreventionCandidate(next, candidate, quantity);
        if (
          next.pendingCorpCreditGainReplacement ||
          next.runnerCostPenaltySupportWindow
        ) {
          reason = "damage_response_required";
          return;
        }
        visit({ ...branch, state: next }, index, {
          ...packet,
          payload: { ...packet.payload, amount: amount - quantity },
        });
      }
    }
  }
  visit(initial, 0);
  return reason ? { complete: false, reason } : { complete: true, outcomes };
}
