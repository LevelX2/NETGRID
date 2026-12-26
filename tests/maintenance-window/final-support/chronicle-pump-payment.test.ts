import { expect, it } from "vitest";
import {
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { paidPump } from "./chronicle-pump.fixture";

it.each(["mixed", "run", "hidden", "pool", "bank"] as const)(
  "publishes only the actual pump debit for %s",
  (kind) => {
    const { before, after, core } = paidPump(kind);
    const bank = kind === "mixed" ? 1 : kind === "bank" ? 2 : 0;
    const pool =
      kind === "pool" ? 2 : kind === "hidden" || kind === "mixed" ? 1 : 0;
    const run = kind === "run" ? 1 : 0;
    expect(before.runner.credits - after.runner.credits).toBe(pool);
    expect(
      (before.cardInstances[core]!.counters?.bit ?? 0) -
        (after.cardInstances[core]!.counters?.bit ?? 0),
    ).toBe(bank);
    expect(after.run?.badPublicityCredits ?? 0).toBe(0);
    expect(after.run?.runnerRunTemporaryCredits?.remaining ?? 0).toBe(0);
    const replay = replayEvents(
      before,
      after.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(after));
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(after, side).publicEvents.at(-1)!;
      expect(getPlayerView(replay.state, side).publicEvents.at(-1)).toEqual(
        event,
      );
      const p = event.publicPayload;
      expect(p).toMatchObject({
        actionType: "pump_breaker",
        pumpBreakerCreditCost: 2,
        breakerCreditsPaid: 2,
        breakerPoolCreditsPaid: pool,
        breakerTemporaryCreditsPaid: run,
        breakerBadPublicityCreditsPaid: run,
        breakerHiddenHostedCreditsPaid: kind === "hidden" ? 1 : 0,
        breakerCreditSourceDefinitionIds: bank ? "668" : "",
        breakerCreditSourceAmounts: bank ? String(bank) : "",
      });
      expect(JSON.stringify(p)).not.toContain("concealed-reserve");
      const debits =
        p.resolvedEffects?.filter((e) => e.reason === "icebreaker_payment") ??
        [];
      expect(debits).toHaveLength(bank ? 1 : 0);
      if (bank) {
        expect(debits[0]).toMatchObject({
          kind: "counter_change",
          sourceDefinitionId: 668,
          cardDefinitionId: 631,
          removedCounterAmount: bank,
          remainingCounters: after.cardInstances[core]!.counters?.bit ?? 0,
        });
        expect(p.counterMutations).toContainEqual(
          expect.objectContaining({
            operation: "remove",
            amount: bank,
            scope: {
              kind: "public_card",
              side: "runner",
              cardInstanceId: debits[0]!.sourceCardInstanceId,
            },
          }),
        );
      }
    }
  },
);
