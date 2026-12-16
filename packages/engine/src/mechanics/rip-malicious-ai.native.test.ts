import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import {
  malicious,
  maliciousAccess,
} from "../../../../tests/cards/malicious-ai/fixture";
import { apply, applyChoice } from "../test-fixtures/mechanic-smoke-fixtures";

describe("RIP-C005 Malicious AI", () => {
  it.each([
    [2, "free"],
    [3, "paid"],
    [10, undefined],
  ] as const)(
    "at %s credits with %s defense, damage still happens without payment or a standalone buy-off",
    (credits, defense) => {
      const f = maliciousAccess({ credits, ...(defense ? { defense } : {}) });
      expect(
        getPlayerView(f.before, "runner").publicEvents.at(-1)?.publicPayload
          .title,
      ).not.toBe("Malicious AI");
      expect(f.access.pendingChoice).toBeUndefined();
      expect(f.access.runner.coreDamage).toBe(1);
      expect(f.access.runner.credits).toBe(credits);
      expect(
        getLegalActions(f.access, "runner").some(
          (a) => a.type === "steal_agenda",
        ),
      ).toBe(true);
      expect(
        replayEvents(
          f.before,
          f.access.eventLog.slice(f.before.eventLog.length),
        ).actualFinalStateHash,
      ).toBe(hashState(f.access));
    },
  );
  it.each([
    [3, "free"],
    [4, "paid"],
  ] as const)(
    "charges %s credits in all with %s defense, and charges zero on pass",
    (credits, defense) => {
      const f = maliciousAccess({ credits, defense, rd: true });
      expect(
        getPlayerView(f.access, "corp").publicEvents.at(-1)?.publicPayload
          .publicRevealDefinitionId,
      ).toBe(malicious);
      expect(f.access.runner.coreDamage).toBe(0);
      const choice = f.access.pendingChoice!;
      const option = choice.options.find(
        (o) => o.metadata?.optionKind === "prevent_damage",
      )!;
      expect(option.metadata).toMatchObject({
        creditCost: credits,
        damagePreventionSurcharge: 3,
        amount: 1,
      });
      const payment = applyChoice(f.access, "runner", option.id);
      const pass = applyChoice(f.access, "runner", "pass");
      expect(payment.runner.coreDamage).toBe(0);
      expect(payment.runner.credits).toBe(0);
      expect(pass.runner.coreDamage).toBe(1);
      expect(pass.runner.credits).toBe(credits);
      expect(payment.run?.accessedCardId).toBe(f.id);
      expect(validateGameState(payment)).toEqual({ ok: true, errors: [] });
      const action = getLegalActions(f.access, "runner")[0]!;
      const stale = applyAction(payment, {
        matchId: payment.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: f.access.stateVersion,
        idempotencyKey: "surcharge-stale",
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: [option.id],
        },
      });
      expect(stale.ok).toBe(false);
      expect(
        replayEvents(f.before, payment.eventLog.slice(f.before.eventLog.length))
          .actualFinalStateHash,
      ).toBe(hashState(payment));
      const steal = apply(payment, "runner", (a) => a.type === "steal_agenda");
      expect(steal.runner.scoreArea).toContain(f.id);
    },
  );
  it("quotes ordinary bad-publicity run credits alongside liquid credits without admitting unaffordable prevention", () => {
    const f = maliciousAccess({ credits: 1, defense: "free", badPublicity: 2 });
    expect(
      f.access.pendingChoice?.options.some((o) => o.metadata?.creditCost === 3),
    ).toBe(true);
    const paid = applyChoice(
      f.access,
      "runner",
      f.access.pendingChoice!.options.find((o) => o.metadata?.creditCost === 3)!
        .id,
    );
    expect(paid.runner.credits).toBe(0);
    expect(paid.run?.badPublicityCredits).toBe(0);
  });
});
