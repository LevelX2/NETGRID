import { expect, it, vi } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
} from "../../../packages/engine/src/index";
import {
  putCorpIceOnServer,
  scoreCorpAgendaForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { exactHq } from "../repair-reactive-group/ai-fixture";
import { apply, assertReplay, choose, fixture, trimRd } from "./fixture";

it.each([false, true])(
  "binds counted local Purge offers for two copies without cloning the board (draw replacement: %s)",
  (spg) => {
    const { state, source, ice } = fixture(spg, [], [7]);
    const second = Object.values(state.cardInstances).find(
      (card) => card.definitionId === 684 && card.instanceId !== source,
    )!.instanceId;
    const outer = putCorpIceOnServer(state, "hq", 91);
    scoreCorpAgendaForTest(state, 7);
    exactHq(state, [source, second]);
    trimRd(state, 3);

    state.cardInstances[ice]!.counters = { pattel: 2, power: 1 };
    state.cardInstances[outer]!.counters = { virus: 3 };
    state.poxCountersByServer = { hq: 4 };
    state.purgeableRunnerVirusCounters = {
      corp: { skivviss: 2, thought: 3 },
      servers: { hq: { socket_hq: 1 } },
      effects: {
        one: { counterType: "scaldan", amount: 1 },
        two: { counterType: "garbage", amount: 2, serverId: "hq" },
      },
    };
    expect(validateGameState(state).ok).toBe(true);
    const boardHash = hashState(state);
    const before = structuredClone(state);
    const cloned = vi.spyOn(globalThis, "structuredClone");
    const offers = (() => {
      try {
        const legal = getLegalActions(state, "corp");
        expect(
          cloned.mock.calls.filter(([value]) => {
            if (!value || typeof value !== "object") return false;
            return (
              ("cardInstances" in value && "eventLog" in value) ||
              ("actionId" in value && "costs" in value)
            );
          }),
        ).toEqual([]);
        return legal.filter((action) =>
          [source, second].includes(action.source),
        );
      } finally {
        cloned.mockRestore();
      }
    })();
    expect(state).toEqual(before);
    expect(hashState(state)).toBe(boardHash);
    expect(new Set(offers.map((offer) => offer.actionId)).size).toBe(
      offers.length,
    );

    for (const id of [source, second]) {
      const ownedOffers = offers.filter((offer) => offer.source === id);
      expect(
        ownedOffers
          .map((offer) => {
            const payload = offer.payload!;
            return (
              payload.targetCardId ??
              payload.targetServerId ??
              payload.virusLocationKind ??
              payload.virusHandMode
            );
          })
          .sort(),
      ).toEqual(
        [
          "draw_bottom",
          "corp",
          "hq",
          ice,
          outer,
          "rd",
          "archives",
          ...(spg ? ["r1"] : []),
        ].sort(),
      );

      for (const action of ownedOffers) {
        const payload = action.payload!;
        const clearsCorpPool = payload.virusLocationKind === "corp";
        const isPurge = payload.virusHandMode === "purge_location";
        const forTurn = clearsCorpPool ? 2 : 4;
        const extra = spg ? 1 : 0;
        expect(payload).toMatchObject({
          corpZoneTransitionProjectionActionId: action.actionId,
          corpZoneTransitionProjectionSourceCardInstanceId: id,
          corpZoneTransitionProjectionSourceDefinitionId: 684,
          corpZoneTransitionProjectionStateVersion: state.stateVersion,
          corpZoneTransitionProjectionTimingPoint: state.timingPoint,
          corpZoneTransitionProjectionComplete: true,
          corpZoneTransitionProjectionGrossDrawCount: (isPurge ? 1 : 2) + extra,
          corpZoneTransitionProjectionSourceHqConsumptionCount: 1,
          corpZoneTransitionProjectionPostDrawDispositionCount:
            (isPurge ? 0 : 1) + extra,
          corpZoneTransitionProjectionMandatoryBaseDrawCountAfter: forTurn,
          corpZoneTransitionProjectionMandatoryGrossDrawCountAfter:
            forTurn + extra,
          corpZoneTransitionProjectionMandatoryVirusDrawCountAfter:
            clearsCorpPool ? 0 : 2,
        });
        expect(payload.counterMutations).toBeUndefined();
        if (!isPurge) continue;

        let after = apply(state, action);
        if (spg) after = choose(after, after.pendingChoice!.options[0]!.id);
        expect(after.corp.archives).toContain(id);
        expect(after.corp.hq).toContain(id === source ? second : source);
        expect(after.corp.rd).toHaveLength(2);
        expect(getPlayerView(after, "corp")).toMatchObject({
          corpMandatoryBaseDrawQuote: {
            baseCount: forTurn,
            virusDrawCount: clearsCorpPool ? 0 : 2,
          },
          corpMandatoryGrossDrawCount: forTurn + extra,
        });
        assertReplay(state, after);
      }
    }
  },
);
