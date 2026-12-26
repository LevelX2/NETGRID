import { expect, it } from "vitest";
import { projectChronicleSequences } from "@netgrid/shared";
import { getPlayerView, hashState, replayEvents } from "../../index";
import {
  apply,
  fixture,
  installSecondReserve,
  mixedWithdrawals,
  load,
  offered,
  startNextCorpTurn,
  withdraw,
} from "../../../../../tests/chrysalid-matrix/lady-butterfield/fixture";

it.each([0, 1, 2])(
  "keeps a withdrawal of %i from one reserve separate from the next copy",
  (amount) => {
    const f = fixture(12);
    const { state, second } = installSecondReserve(f.state);
    const firstLoad = apply(state, load(state, f.source));
    const both = apply(firstLoad, load(firstLoad, second));
    const initial = startNextCorpTurn(both);
    const choice = initial.pendingChoice!;
    const open = apply(
      initial,
      offered(initial, "corp", (a) => a.type === "resolve_choice"),
      {
        choiceId: choice.choiceId,
        selectedOptionIds: [choice.options.find((o) => o.value === second)!.id],
      },
    );
    expect(open.pendingChoice?.sourceCardInstanceId).toBe(second);
    const middle = withdraw(open, amount);
    expect(middle.pendingChoice?.sourceCardInstanceId).toBe(f.source);
    const final = withdraw(middle, amount);
    const steps = final.eventLog.slice(initial.eventLog.length);
    const replay = replayEvents(initial, steps);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(final));
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(final, side).publicEvents.slice(-3);
      expect(getPlayerView(replay.state, side).publicEvents.slice(-3)).toEqual(
        events,
      );
      const projected = projectChronicleSequences(events);
      expect(projected.diagnostics).toEqual([]);
      const status = amount === 0 ? "declined" : "completed";
      expect(
        projected.sequences.map((s) =>
          s.steps.map((step) => [
            step.part.originStateVersion,
            step.part.step,
            step.part.status,
            step.part.receipt.kind,
          ]),
        ),
      ).toEqual(
        [open, middle].map((s) => [
          [s.stateVersion, 0, "open", "withdrawalOpened"],
          [s.stateVersion, 1, status, "withdrawalResolved"],
        ]),
      );
      expect(
        projected.byEventId
          .get(events[1]!.eventId)
          ?.map((step) => step.part.receipt.kind),
      ).toEqual(["withdrawalResolved", "withdrawalOpened"]);
      for (const [i, event] of events.slice(1).entries()) {
        const p = event.publicPayload;
        expect(p.hostedCreditWithdrawal?.resolved).toEqual({
          sourceDefinitionId: 1016,
          maximum: 2,
          amount,
          storedCredits: 2 - amount,
          poolCredits: 10 + (i + 1) * amount,
          effectId: 0,
        });
        expect(
          p.resolvedEffects?.find(
            (e) => e.effectId === p.hostedCreditWithdrawal!.resolved!.effectId,
          ),
        ).toMatchObject({
          kind: "take_hosted_credits",
          amount,
          remainingCounters: 2 - amount,
        });
        expect(JSON.stringify(p)).not.toContain(":" + second + ":");
      }
      expect(
        projectChronicleSequences(events.slice(1)).diagnostics.map(
          (d) => d.code,
        ),
      ).toEqual(["missing_start"]);
      expect(
        projectChronicleSequences(events.slice(0, 2)).sequences.map(
          (s) => s.steps.at(-1)?.part.status,
        ),
      ).toEqual([status, "open"]);
    }
  },
);

it.each([
  { amount: 0, stored: 2, automatic: 2 },
  { amount: 1, stored: 4, automatic: 3 },
  { amount: 2, stored: 2, automatic: 2 },
])(
  "keeps the automatic income after withdrawing $amount before empty trash",
  ({ amount, stored, automatic }) => {
    const { initial, open, final, leasing } = mixedWithdrawals(amount, stored);
    const pool = 10 + amount + automatic;
    const remaining = stored - automatic;
    expect(open.corp.credits).toBe(10);
    expect(final.corp.credits).toBe(pool);
    expect(final.cardInstances[leasing]!.zone.zone).toBe(
      remaining ? "serverRoot" : "archives",
    );
    expect(final.cardInstances[leasing]!.counters?.bit ?? 0).toBe(remaining);
    const steps = final.eventLog.slice(initial.eventLog.length);
    const replay = replayEvents(initial, steps);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(final));
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(final, side).publicEvents.slice(
        -steps.length,
      );
      expect(
        getPlayerView(replay.state, side).publicEvents.slice(-steps.length),
      ).toEqual(events);
      expect(projectChronicleSequences(events).diagnostics).toEqual([]);
      const p = events.at(-1)!.publicPayload;
      expect(p.hostedCreditWithdrawal?.resolved).toMatchObject({
        effectId: 0,
        amount,
        storedCredits: 2 - amount,
        poolCredits: pool,
      });
      expect(p.resolvedEffects).toMatchObject([
        {
          effectId: 0,
          kind: "take_hosted_credits",
          sourceDefinitionId: 1016,
          amount,
          remainingCounters: 2 - amount,
        },
        {
          effectId: 1,
          kind: "take_hosted_credits",
          sourceDefinitionId: 1227,
          side: "corp",
          amount: automatic,
          remainingCounters: remaining,
        },
        ...(remaining
          ? []
          : [
              {
                effectId: 2,
                kind: "trash_source_when_empty",
                sourceDefinitionId: 1227,
              },
            ]),
      ]);
      expect(JSON.stringify(p)).not.toContain(leasing);
    }
  },
);
