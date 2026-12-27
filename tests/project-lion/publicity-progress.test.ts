import { expect, it } from "vitest";
import {
  getPlayerView,
  validateGameState,
  hashState,
  replayEvents,
} from "../../packages/engine/src/index";
import {
  impending,
  choose,
  frameUp,
  apply,
  offer,
} from "../chrysalid-matrix/plausible-deniability/fixture";
import type { GameState } from "../../packages/shared/src/index";

it("LION-30 binds the pending credit before rez, prevention or decline", () => {
  const { after, source, sysop } = impending(2);
  for (const s of [after, choose(after, "rez:" + source)]) {
    for (const edit of [
      (x: GameState) => {
        x.runnerBadPublicityAttempts!.attempts[0]!.remaining = 2;
      },
      (x: GameState) => {
        x.runnerBadPublicityAttempts!.attempts[0]!.amount = 2;
      },
      (x: GameState) => {
        x.runnerBadPublicityAttempts!.attempts[0]!.sourceDefinitionId = 166;
      },
      (x: GameState) => {
        delete x.runnerBadPublicityAttempts;
      },
      (x: GameState) => {
        x.runnerBadPublicityAttempts!.attempts = [];
      },
      (x: GameState) => {
        x.runnerBadPublicityAttempts!.response!.resumeSide = "corp";
      },
    ]) {
      const bad = structuredClone(s);
      edit(bad);
      const saved = structuredClone(bad);
      expect(validateGameState(bad).errors).toContain(
        "runner_bad_publicity_progress_invalid",
      );
      for (const id of [
        "decline",
        s === after ? "rez:" + source : "prevent:" + source + ":" + sysop,
      ])
        expect(() => choose(bad, id)).toThrow(
          "runner_bad_publicity_progress_invalid",
        );
      expect(bad).toEqual(saved);
    }
  }
});
it.each([false, true])(
  "LION-30 compares public amounts and sources after partial prevention (%s)",
  (prevent) => {
    const { before, source, sysop } = impending(2);
    before.corp.badPublicity = 4;
    before.runnerTurnFlags!.blackOpsLiberatedOrTrashedDuringSuccessfulHqOrRdRunThisTurn = true;
    const open = apply(
      before,
      offer(
        before,
        "runner",
        (a) =>
          a.type === "play_event" &&
          before.cardInstances[a.source]?.definitionId === frameUp,
      ),
    );
    expect(open.runnerBadPublicityAttempts?.attempts[0]).toMatchObject({
      amount: 2,
      remaining: 2,
      sourceDefinitionId: frameUp,
    });
    const end = prevent
      ? choose(choose(open, "rez:" + source), "prevent:" + source + ":" + sysop)
      : choose(open, "decline");
    expect(end.corp.badPublicity).toBe(prevent ? 5 : 6);
    const replay = replayEvents(
      before,
      end.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
    for (const side of ["corp", "runner"] as const) {
      const last = (s: GameState) =>
        getPlayerView(s, side).publicEvents.at(-1)!.publicPayload;
      expect(last(end)).toMatchObject({
        runnerBadPublicityApplied: prevent ? 1 : 2,
        runnerBadPublicityPreventedTotal: prevent ? 1 : 0,
        resolvedEffects: expect.arrayContaining([
          expect.objectContaining({
            kind: "add_bad_publicity",
            amount: prevent ? 1 : 2,
            sourceDefinitionId: frameUp,
          }),
        ]),
      });
      expect(last(replay.state)).toEqual(last(end));
    }
  },
);
