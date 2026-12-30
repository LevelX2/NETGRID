import {
  ORIGINALSET_DEFAULT_DECKS,
  type CorpRestrictedCreditRouteRequest,
  type GameState,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  putCorpRootInRemote,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import { withEngineFactFrameForState } from "../engine-fact-frame";
import { quoteCorpRestrictedCreditRoute } from "./corp-restricted-credit-route-quote";

function prepared(credits: number, markers: number) {
  const state = apply(
    createGameAfterSetup({
      seed: "u18-government-contract",
      corpDeck: {
        ...ORIGINALSET_DEFAULT_DECKS.corp,
        cards: [
          ...ORIGINALSET_DEFAULT_DECKS.corp.cards,
          { id: 117, quantity: 1 },
          { id: 549, quantity: 1 },
        ],
      },
    }),
    "corp",
    (a) => a.type === "mandatory_draw",
  );
  const contract = putCorpRootInRemote(state, 117);
  Object.assign(state.cardInstances[contract]!, {
    faceup: true,
    rezzed: true,
    advancementCounters: markers,
  });
  const consumer = putCorpRootInRemote(state, 549);
  const r1 = state.corp.servers.find((s) => s.id === "r1")!;
  r1.root = r1.root.filter((id) => id !== consumer);
  state.corp.servers.push({
    id: "r2",
    kind: "remote",
    label: "Remote 2",
    ice: [],
    root: [consumer],
  });
  state.cardInstances[consumer]!.zone = {
    side: "corp",
    zone: "serverRoot",
    serverId: "r2",
  };
  state.corp.credits = credits;
  state.corp.clicks = 0;
  return { state, contract, consumer };
}

describe("Government Contract current offers", () => {
  it.each([
    ["two", 0, 2, "r2", 2],
    ["one", 1, 2, "r2", 1],
    ["marker", 0, 1, "r2", 0],
    ["unreachable", 0, 2, "r3", 0],
  ] as const)(
    "%s preserves native funding",
    (_name, credits, markers, server, payoutCount) => {
      const { state, contract, consumer } = prepared(credits, markers);
      const before = structuredClone(state);
      const offers = getLegalActions(state, "corp");
      const payout = offers.find(
        (a) => a.type === "activated_card_ability" && a.source === contract,
      )!;
      expect(payout).toBeDefined();
      const request: CorpRestrictedCreditRouteRequest = {
        matchId: state.matchId,
        side: "corp",
        stateVersion: state.stateVersion,
        timingPoint: state.timingPoint,
        payoutActionId: payout.actionId,
        consumer: {
          actionType: "rez_card",
          serverId: server,
          sourceCardInstanceId: consumer,
        },
      };
      const direct = quoteCorpRestrictedCreditRoute(state, request);
      expect(
        withEngineFactFrameForState(state, (s) =>
          quoteCorpRestrictedCreditRoute(s, request),
        ),
      ).toEqual(direct);
      expect(state).toEqual(before);
      expect(hashState(state)).toBe(hashState(before));
      expect(state.randomCounter).toBe(before.randomCounter);
      expect(getLegalActions(state, "corp")).toEqual(offers);
      for (const side of ["corp", "runner"] as const)
        expect(getPlayerView(state, side)).toEqual(getPlayerView(before, side));
      if (!payoutCount) {
        expect(direct).toMatchObject({
          status: "unavailable",
          reason: "consumer_not_available_after_payout",
        });
        return;
      }
      expect(direct).toMatchObject({
        status: "quoted",
        quote: {
          payoutCount,
          consumer: {
            creditCost: 4,
            restrictedCreditsApplied: Math.min(4, 3 * payoutCount),
            generalCreditsRequired: Math.max(0, 4 - 3 * payoutCount),
          },
        },
      });
      let current: GameState = state;
      for (let i = 0; i < payoutCount; i++)
        current = apply(
          current,
          "corp",
          (a) => a.type === "activated_card_ability" && a.source === contract,
        );
      expect(current.cardInstances[contract]!.advancementCounters).toBe(
        markers - payoutCount,
      );
      const done = apply(
        current,
        "corp",
        (a) => a.type === "rez_card" && a.source === consumer,
      );
      expect(done.cardInstances[consumer]!.rezzed).toBe(true);
      expect(done.corp.credits).toBe(credits + 3 * payoutCount - 4);
      const replay = replayEvents(
        state,
        done.eventLog.slice(state.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(done));
    },
  );
});
