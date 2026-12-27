import assert from "node:assert/strict";
import { applyAction, getPlayerView } from "../../packages/engine/src/index";
import { replayActionFromPayload } from "../../packages/engine/src/game/events/replay-action-payload";
import { hash } from "../corp-paired-decks.mts";
import {
  initialFor,
  observeCards,
  variation,
  verifyOrder,
  type Lock,
  type Order,
  type Run,
} from "./worlds.mts";

// Replay only the observed prefix, stopping at the first discrepancy.
// No search, new decision or outcome generated for the excluded world.
export function diagnoseAccess(
  lock: Lock,
  baseline: Run,
  order: Order,
  n: number,
) {
  let other = initialFor(lock, order, baseline.touched);
  let originalState = baseline.initial;
  const observed = new Set(baseline.touched);
  for (const [i, frame] of baseline.prefix.entries()) {
    const changed = [];
    assert.equal(i, frame.index);
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(originalState, side);
      assert.equal(
        observeCards(view, observed),
        frame[side],
        "diagnose:control",
      );
      if (hash(getPlayerView(other, side)) !== frame[side]) changed.push(side);
    }
    const rng = hash([
      other.randomCounter,
      other.randomDrawRecords,
      other.aiTurnPlanRandomCounter,
      other.aiTurnPlanRandomDrawRecords,
    ]);
    assert.equal(rng, frame.random, "diagnose:different_rng");
    if (changed.length) {
      const current = originalState.eventLog.at(-1)!;
      const swapped = other.eventLog.at(-1)!;
      assert.deepEqual(changed, ["runner"]);
      assert.equal(current.type, "access_card");
      assert.equal(current.publicPayload.serverCardOrigin, "rd");
      const card = current.publicPayload.cardDefinitionId;
      assert(
        typeof card === "number" &&
          observed.has(card) &&
          !baseline.touched.includes(card),
      );
      assert.notEqual(swapped.publicPayload.cardDefinitionId, card);
      // The corrected exposure set must reject this old order and the
      // generator must respect it. Do not play any replacement.
      const fixed = [...observed];
      assert.throws(
        () => verifyOrder(lock.start, order, fixed),
        /world:seen_card/,
      );
      verifyOrder(lock.start, variation(lock.start, fixed, n), fixed);
      return {
        index: i,
        changed,
        event: current.type,
        access: current.publicPayload.serverCardsAccessed,
        original: card,
        variation: swapped.publicPayload.cardDefinitionId,
      };
    }
    if (i === lock.choice.index) break;
    const event = baseline.events[baseline.initial.eventLog.length + i]!;
    const side = event.publicPayload.actor;
    assert(side === "corp" || side === "runner");
    const action = replayActionFromPayload(
      event.privatePayload?.[side]?.action,
    );
    assert(
      action && !("kind" in action) && !event.reinforcedWindowHold,
      "diagnose:direct_only",
    );
    const options = { publicEventsMode: "latest" } as const;
    const control = applyAction(originalState, action, options);
    const alternate = applyAction(other, action, options);
    assert(control.ok && control.stateHash === event.stateHashAfter);
    assert(
      alternate.ok && alternate.event.type === event.type,
      "diagnose:illegal_prefix",
    );
    originalState = control.state;
    other = alternate.state;
  }
  throw Error("diagnose:no_view_change");
}
