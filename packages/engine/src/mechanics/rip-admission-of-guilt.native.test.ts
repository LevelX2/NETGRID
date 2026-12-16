import { describe, expect, it } from "vitest";
import { type GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import {
  apply,
  toRunnerTurnFromCorpMain,
  moveCorpCardToHq,
} from "../test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../game/state/zone-mutation";
import {
  admission,
  pattern,
  admissionPosition as position,
  installAdmission as install,
  runAtAdmission,
} from "../../../../tests/cards/admission-of-guilt/fixture";

function replay(before: GameState, after: GameState) {
  expect(validateGameState(after)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(before, after.eventLog.slice(before.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(after));
}
describe("RIP-C001 Admission of Guilt", () => {
  it("exposes an installed copy, without rezzing it or revealing it in HQ", () => {
    const { state, id } = position();
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
      "Admission of Guilt",
    );
    const installed = install(state, id);
    expect(installed.cardInstances[id]).toMatchObject({
      faceup: true,
      rezzed: false,
    });
    expect(
      getPlayerView(installed, "runner").publicEvents.at(-1)?.publicPayload,
    ).toMatchObject({ cardDefinitionId: admission });
    replay(state, installed);
  });

  it("loses on seven Bad Publicity even if scoring crosses the agenda threshold", () => {
    const { state, id } = position();
    const installed = install(state, id);
    installed.cardInstances[id]!.advancementCounters = 3;
    installed.corpBonusAgendaPoints = installed.agendaPointsToWin - 2;
    installed.corp.badPublicity = 6;
    const after = apply(
      installed,
      "corp",
      (a) => a.type === "score_agenda" && a.source === id,
    );
    expect(after.corp.scoreArea).toContain(id);
    expect(after.corp.badPublicity).toBe(7);
    expect(after.winner).toBe("runner");
    expect(after.gameEndReason).toBe("bad_publicity_7");
    replay(installed, after);
  });

  it.each([0, 5])(
    "removes all Bad Publicity (%i) on installed access, before the steal",
    (count) => {
      const { state, id } = position();
      const installed = install(state, id);
      installed.corp.badPublicity = count;
      const run = runAtAdmission(installed, id);
      const access = apply(run, "runner", (a) => a.type === "access_card");
      expect(access.corp.badPublicity).toBe(0);
      expect(access.runner.scoreArea).not.toContain(id);
      expect(
        getPlayerView(access, "runner").publicEvents.at(-1)?.publicPayload
          .resolvedEffects,
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: "remove_bad_publicity",
            amount: count,
            corpBadPublicityAfter: 0,
          }),
        ]),
      );
      replay(run, access);
    },
  );

  it.each(["hq", "rd", "archives"] as const)(
    "clears Bad Publicity on a real %s access without clearing it on the run start",
    (zone) => {
      const { state, id } = position();
      if (zone === "hq") {
        for (const other of state.corp.hq.slice().filter((i) => i !== id)) {
          removeFromAllZones(state, other);
          state.corp.rd.push(other);
          state.cardInstances[other]!.zone = { side: "corp", zone: "rd" };
        }
      } else {
        removeFromAllZones(state, id);
        (zone === "rd" ? state.corp.rd : state.corp.archives).unshift(id);
        state.cardInstances[id]!.zone = { side: "corp", zone };
      }
      state.corp.badPublicity = 3;
      const runner = toRunnerTurnFromCorpMain(state);
      const run = apply(
        runner,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === zone,
      );
      expect(run.corp.badPublicity).toBe(3);
      const offer = getLegalActions(run, "runner").find(
        (a) => a.type === "access_card",
      )!;
      expect(offer).toBeDefined();
      expect(JSON.stringify(offer.payload ?? {})).not.toContain(
        "Admission of Guilt",
      );
      const access = apply(run, "runner", (a) => a.actionId === offer.actionId);
      expect(access.run?.accessedCardId).toBe(id);
      expect(access.corp.badPublicity).toBe(0);
      const stale = applyAction(access, {
        matchId: access.matchId,
        side: "runner",
        actionId: offer.actionId,
        clientKnownStateVersion: run.stateVersion,
        idempotencyKey: "stale-admission-access",
      });
      expect(stale.ok).toBe(false);
      replay(run, access);
    },
  );

  it("does not clear public Bad Publicity on the existing Pattern Development agenda", () => {
    const { state } = position();
    const id = moveCorpCardToHq(state, pattern);
    const installed = install(state, id);
    expect(installed.cardInstances[id]!.faceup).toBe(false);
    installed.corp.badPublicity = 4;
    const run = runAtAdmission(installed, id);
    const after = apply(run, "runner", (a) => a.type === "access_card");
    expect(after.corp.badPublicity).toBe(4);
    replay(run, after);
  });
});
