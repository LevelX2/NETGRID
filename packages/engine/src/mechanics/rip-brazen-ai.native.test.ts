import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import { describe, expect, it } from "vitest";
import {
  brazen,
  brazenAccess,
} from "../../../../tests/cards/brazen-ai/fixture";
import { apply } from "../test-fixtures/mechanic-smoke-fixtures";

describe("RIP-C003 Brazen AI", () => {
  it.each([false, true])(
    "at F&E reveals once; does not divert the second access when the first is declined=%s",
    (decline) => {
      const f = brazenAccess({ rd: true });
      expect(
        getPlayerView(f.beforeAccess, "corp").publicEvents.at(-1)?.publicPayload
          .publicRevealDefinitionId,
      ).toBeUndefined();
      expect(f.beforeTurn.cardInstances[f.id]!.faceup).toBe(false);
      for (const side of ["corp", "runner"] as const)
        expect(
          getPlayerView(f.access, side).publicEvents.at(-1)?.publicPayload
            .publicRevealDefinitionId,
        ).toBe(brazen);
      expect(f.access.runner.credits).toBe(0);
      expect(f.access.run?.accessedCardId).toBe(f.id);
      const a = getLegalActions(f.access, "runner").find(
        (x) => x.type === (decline ? "decline_trash" : "steal_agenda"),
      )!;
      expect(a.costs).toEqual([]);
      expect(a.expiresAtStateVersion).toBe(f.access.stateVersion);
      const after = apply(f.access, "runner", (x) => x.actionId === a.actionId);
      expect(after.runner.credits).toBe(decline ? 5 : 0);
      expect(after.runner.scoreArea.includes(f.id)).toBe(!decline);
      expect(after.corp.rd.includes(f.id)).toBe(decline);
      const stale = applyAction(after, {
        matchId: after.matchId,
        side: "runner",
        actionId: a.actionId,
        clientKnownStateVersion: f.access.stateVersion,
        idempotencyKey: "stale-first-access",
      });
      expect(stale.ok).toBe(false);
      const remaining = apply(after, "runner", (x) => x.type === "access_card");
      expect(remaining.corp.badPublicity).toBe(0);
      expect(remaining.run?.accessedCardId).toBe(f.beforeAccess.corp.rd[1]);
      expect(remaining.runner.credits).toBe(decline ? 5 : 0);
      expect(validateGameState(remaining)).toEqual({ ok: true, errors: [] });
      expect(
        replayEvents(
          f.beforeAccess,
          remaining.eventLog.slice(f.beforeAccess.eventLog.length),
        ).actualFinalStateHash,
      ).toBe(hashState(remaining));
    },
  );
  it.each([4, 5])(
    "with a live Red Herrings tax, %s credits gives the exact currently legal option",
    (credits) => {
      const f = brazenAccess({ tax: true, runnerCredits: credits });
      expect(f.beforeTurn.cardInstances[f.id]).toMatchObject({
        faceup: true,
        rezzed: false,
      });
      const choices = getLegalActions(f.access, "runner");
      const steal = choices.find((a) => a.type === "steal_agenda");
      const decline = choices.find((a) => a.type === "decline_trash")!;
      expect(decline.payload).toMatchObject({
        accessAgendaDeclineGainCredits: 5,
      });
      if (credits === 5) {
        expect(steal?.costs[0]?.credits).toBe(5);
        const result = apply(
          f.access,
          "runner",
          (a) => a.actionId === steal?.actionId,
        );
        expect(result.runner.credits).toBe(0);
        expect(result.runner.scoreArea).toContain(f.id);
      } else {
        expect(steal).toBeUndefined();
        expect(decline.payload?.stealBlockedByCost).toBe(true);
      }
      const result = apply(
        f.access,
        "runner",
        (a) => a.actionId === decline.actionId,
      );
      expect(result.runner.credits).toBe(credits + 5);
      expect(result.runner.scoreArea).not.toContain(f.id);
    },
  );
});
