import { buildAiDecisionInputDto } from "@netgrid/ai";
import {
  CARD_DEFINITIONS_BY_ID,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import { hiddenTwin } from "@netgrid/engine/test-fixtures/hidden-information-twin";
import type { GameState, PublicGameEvent, Side } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import * as anika from "../../../tests/maintenance-window/anika-pell/fixture";
import * as cycles from "../../../tests/maintenance-window/cycles-for-lease/fixture";
import {
  projectEngineEventToServerRecord,
  projectReplayEventsForPerspective,
} from "./event-projection";
import { spectatorEvent } from "./spectator-view";

function projection(state: GameState, start: number) {
  const records = state.eventLog
    .slice(start)
    .map((event) =>
      projectEngineEventToServerRecord(state.matchId, event, false, 7),
    );
  function recipient(side: Side) {
    const view = getPlayerView(state, side);
    const events = view.publicEvents.slice(-records.length);
    const dto = buildAiDecisionInputDto({
      side,
      playerView: view,
      eventTail: events,
      legalActions: view.legalActions,
      difficulty: "normal",
      seed: "public-scenario",
      decisionId: "chronicle-visibility",
      actionNumber: state.stateVersion,
      profileId: "chronicle",
    });
    const tail = dto.eventTail;
    const history = dto.playerView.publicEvents.slice(-records.length);
    for (const feed of [tail, history]) {
      expect(feed.map((e) => e.eventId)).toEqual(events.map((e) => e.eventId));
      for (const { publicPayload } of feed) {
        expect(publicPayload).not.toHaveProperty("chronicleParts");
        expect(publicPayload).not.toHaveProperty("nextTurnSide");
        for (const effect of publicPayload.resolvedEffects ?? [])
          expect(effect).not.toHaveProperty("atTurnStart");
      }
    }
    return {
      events,
      tail,
      history,
      replay: projectReplayEventsForPerspective(records, side),
    };
  }
  return {
    corp: recipient("corp"),
    runner: recipient("runner"),
    observer: records.map((r) => spectatorEvent(r.publicPayload)),
  };
}

function twins(before: GameState, advance: (state: GameState) => GameState) {
  const ice = before.corp.servers.find((s) => s.id === "hq")!.ice[0];
  const first = ice ?? before.corp.rd[0]!;
  if (ice) expect(before.cardInstances[ice]!.rezzed).toBeFalsy();
  const second = before.corp.rd.find(
    (id) =>
      (!ice ||
        CARD_DEFINITIONS_BY_ID[before.cardInstances[id]!.definitionId]!.type ===
          "ice") &&
      before.cardInstances[id]!.definitionId !==
        before.cardInstances[first]!.definitionId,
  )!;
  expect(second).toBeDefined();
  const other = hiddenTwin(before, first, second);
  other.seed = "unpublished-twin-seed";
  const start = before.eventLog.length;
  const left = advance(before);
  const right = advance(other);
  expect(hashState(left)).not.toBe(hashState(right));
  const result = projection(left, start);
  expect(projection(right, start)).toEqual(result);
  expect(left.eventLog.at(-1)!.stateHashAfter).not.toEqual(
    right.eventLog.at(-1)!.stateHashAfter,
  );
  expect(JSON.stringify(result)).not.toMatch(
    /stateHash|privatePayload|ownerBindings|randomDraw|randomCounter|"seed"|unpublished-twin-seed/i,
  );
  for (const id of [first, second])
    expect(JSON.stringify(result)).not.toContain(JSON.stringify(id));
  for (const events of [
    result.observer,
    result.corp.replay,
    result.runner.replay,
  ]) {
    expect(events.every((e) => e.historyRevision === 7)).toBe(true);
    expect(events.map(({ historyRevision: _, ...e }) => e)).toEqual(
      result.runner.events,
    );
    for (const id of Object.keys(before.cardInstances))
      expect(JSON.stringify(events)).not.toContain(JSON.stringify(id));
  }
  return result;
}

describe("chronicle visibility at public and owner boundaries", () => {
  it("binds two origins and the public redirect target without publishing hidden references", () => {
    const { state, sources, bank } = anika.fixture(2, true, true);
    expect(state.corp.servers.find((s) => s.id === "hq")!.ice).toHaveLength(1);
    const shown = twins(state, (s) =>
      anika.choose(anika.choose(anika.run(s), "redirect_1"), "redirect_0"),
    );
    function check(events: PublicGameEvent[], own: boolean) {
      const entries = events
        .map((e) => e.publicPayload)
        .filter((p) => p.chronicleParts);
      const ref = (id: string) =>
        own ? id : state.cardInstances[id]!.publicInstallation;
      const [a, b] = [entries[0]!, entries[1]!].map(
        (e) => e.chronicleParts!.at(-1)!.originStateVersion,
      );
      expect(b).toBeGreaterThan(a!);
      expect(
        entries.map((e) =>
          e.chronicleParts!.map((p) => [
            p.originStateVersion,
            p.step,
            p.sourceDefinitionId,
          ]),
        ),
      ).toEqual([
        [[a, 0, anika.CARD]],
        [
          [a, 1, anika.CARD],
          [b, 0, anika.CARD],
        ],
        [[b, 1, anika.CARD]],
      ]);
      const windows = entries.map((e) => e.creditGainReplacement!);
      const openings = windows
        .slice(0, 2)
        .map((w) => w.opened!.sourceCardInstanceId);
      expect([...openings].sort()).toEqual(sources.map(ref).sort());
      expect(
        windows.slice(1).map((w) => w.resolved!.sourceCardInstanceId),
      ).toEqual(openings);
      expect(windows[1]!.resolved!.targetCardInstanceId).toBe(ref(bank!));
    }
    check(shown.corp.events, true);
    check(shown.runner.events, false);
  });

  it("retains both public income identities across the actual turn boundary", () => {
    const f = cycles.fixture([cycles.CARD, cycles.CARD]);
    const before = cycles.runnerTurn(f.state);
    const shown = twins(before, cycles.endRunnerTurn);
    for (const side of ["corp", "runner"] as const) {
      const { events, history, tail } = shown[side];
      const payload = events.at(-1)!.publicPayload;
      expect(payload.nextTurnSide).toBe("corp");
      const effects = payload.resolvedEffects!.filter(
        (e) => e.sourceDefinitionId === cycles.CARD,
      );
      expect(effects.map((e) => e.atTurnStart)).toEqual([true, true]);
      expect(effects.map((e) => e.sourceCardInstanceId).sort()).toEqual(
        f.sources
          .map((id) =>
            side === "corp" ? id : before.cardInstances[id]!.publicInstallation,
          )
          .sort(),
      );
      for (const feed of [history, tail])
        expect(
          feed.at(-1)!.publicPayload.resolvedEffects!.map((e) => e.effectId),
        ).toEqual(payload.resolvedEffects!.map((e) => e.effectId));
    }
  });
});
