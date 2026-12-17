import type { GameState, PlayerView, Side } from "@netgrid/shared";
import { deferredDamageRepaymentEvent } from "../damage/damage-event-resolution";
import { quoteDamagePacketSequence } from "../damage/damage-packet-quote";

export function visibleDeferredRunnerDamage(
  state: GameState,
  side: Side,
): PlayerView["deferredRunnerDamage"] {
  const ledger = state.deferredRunnerDamage;
  if (!ledger?.debts.length || state.winner) return;
  const amount = ledger.debts.reduce((sum, debt) => sum + debt.amount, 0);
  const visible = { amount, turnSerial: ledger.turnSerial };
  // Corp sees the public liability, not a quote influenced by the hidden grip.
  if (side !== "runner" || state.run || state.pendingChoice) return visible;
  const quote = quoteDamagePacketSequence(
    state,
    ledger.debts.map((debt) => deferredDamageRepaymentEvent(state, debt)),
    "runner",
  );
  if (!quote.complete) return visible;
  return {
    ...visible,
    minimumDamage: Math.min(
      ...quote.outcomes.map(
        (o) => o.damage.net + o.damage.meat + o.damage.core,
      ),
    ),
  };
}
