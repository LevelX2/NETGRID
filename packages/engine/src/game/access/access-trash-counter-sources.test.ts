import { describe, expect, it } from "vitest";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import {
  applyAction,
  createGameAfterSetup,
  CARD_DEFINITIONS_BY_ID,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import { CARD_IMPLEMENTATIONS } from "../../card-implementations/registry";
import {
  MECHANIC_SMOKE_GAMES,
  toRunnerTurn,
  removeEverywhere,
  moveRunnerCardToGrip,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  freeTrashAccessSourceForContext,
  type RunnerAccessActionHost,
} from "./access-actions";
import { quoteCorpRootRemovalBudget } from "../view/visible-corp-root-to-hq-quote";

function offer(
  state: GameState,
  side: Side,
  predicate: (a: LegalAction) => boolean,
) {
  const action = getLegalActions(state, side).find(predicate);
  if (!action) throw Error("missing access counter fixture offer");
  return action;
}

function apply(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `u42-${state.stateVersion}-${action.actionId}`,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

/** Controlled existing public pools, installed upgrade and safe central pile.
 * Subsequent actions use native offers without manufacturing a breach. */
function fixture(
  server: "hq" | "rd",
  root: boolean,
  n: number,
  starting?: GameState,
) {
  const s =
    starting ??
    toRunnerTurn(
      MECHANIC_SMOKE_GAMES.assetNodeEffects(`u42-${server}-${root}-${n}`),
    );
  function safeCard(type: "upgrade" | "operation") {
    const card = Object.values(s.cardInstances).find(
      (x) =>
        x.owner === "corp" &&
        x.instanceId !== s.corp.identity &&
        CARD_DEFINITIONS_BY_ID[x.definitionId]?.type === type &&
        !CARD_IMPLEMENTATIONS.find((i) => i.cardDefinitionId === x.definitionId)
          ?.accessEffects?.length,
    );
    if (!card) throw Error("missing access counter fixture card");
    return card;
  }
  const pile = safeCard("operation");
  removeEverywhere(s, pile.instanceId);
  if (server === "hq") {
    for (const id of [...s.corp.hq]) {
      removeEverywhere(s, id);
      s.corp.rd.push(id);
      s.cardInstances[id] = {
        ...s.cardInstances[id]!,
        zone: { side: "corp", zone: "rd" },
        faceup: false,
        rezzed: false,
      };
    }
    s.corp.hq.push(pile.instanceId);
  } else s.corp.rd.unshift(pile.instanceId);
  s.cardInstances[pile.instanceId] = {
    ...pile,
    zone: { side: "corp", zone: server },
    faceup: false,
    rezzed: false,
  };
  const upgrade = root ? safeCard("upgrade") : undefined;
  if (upgrade) {
    removeEverywhere(s, upgrade.instanceId);
    s.corp.servers.find((x) => x.id === server)!.root.push(upgrade.instanceId);
    s.cardInstances[upgrade.instanceId] = {
      ...upgrade,
      zone: { side: "corp", zone: "serverRoot", serverId: server },
      faceup: true,
      rezzed: true,
    };
  }
  const counter: "crumble" | "garbage" =
    server === "hq" ? "crumble" : "garbage";
  s.purgeableRunnerVirusCounters = { corp: { [counter]: n } };
  return {
    s,
    id: upgrade?.instanceId ?? pile.instanceId,
    pileId: pile.instanceId,
    counter,
  };
}
function rootBudgetHost(state: GameState): RunnerAccessActionHost {
  return {
    state,
    cards: {
      definitionFor: (id: string) =>
        CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!,
      cardInstanceFor: (id: string) => state.cardInstances[id]!,
    },
    payment: {
      hostedPaymentCredits: () => 0,
      restrictedHostedCreditSourceIds: () => [],
      isRestrictedHostedCreditSource: () => false,
    },
  } as unknown as RunnerAccessActionHost;
}
function begin(s: GameState, server: "hq" | "rd") {
  return apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === server,
    ),
  );
}
function access(s: GameState) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "access_card"),
  );
}
function freeOffer(s: GameState) {
  return getLegalActions(s, "runner").find(
    (a) =>
      a.type === "trash_accessed_card" && a.payload?.freeAccessTrash === true,
  );
}
function expectReplay(before: GameState, after: GameState) {
  const events = after.eventLog.slice(before.eventLog.length);
  const replay = replayEvents(before, events);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
  for (const side of ["corp", "runner"] as const) {
    const project = (state: GameState) => {
      const view = getPlayerView(state, side);
      return {
        ...view,
        publicEvents: view.publicEvents.filter(
          (e) => e.stateVersionAfter > before.stateVersion,
        ),
      };
    };
    expect(project(replay.state)).toEqual(project(after));
  }
}
describe("static access-trash rule selection and live pools", () => {
  it.each(["hq", "rd"] as const)(
    "uses the current central pile and installed upgrade at threshold in %s",
    (server) => {
      for (const root of [false, true])
        for (const n of [0, 1, 2, 4]) {
          const { s, id, pileId, counter } = fixture(server, root, n);
          expect(validateGameState(s).ok).toBe(true);
          const initial = structuredClone(s);
          let state = access(begin(s, server));
          const offered = freeOffer(state);
          expect(Boolean(offered)).toBe(n >= 2);
          if (root) {
            const q = quoteCorpRootRemovalBudget(rootBudgetHost(s), id, server);
            expect(q.complete).toBe(true);
            if (q.complete) expect(q.alternativeTrash).toBe(n >= 2);
          }
          if (offered) {
            expect(state.run?.accessedCardId).toBe(id);
            expect(
              offered.payload?.proteusRunnerVirusFreeTrashCounterType,
            ).toBe(counter);
            expect(offered.costs).toEqual([]);
            // Current-version offer becomes invalid after the stock changes:
            // actual state owner must rederive, never reuse the old availability.
            const low = structuredClone(state);
            low.purgeableRunnerVirusCounters = { corp: { [counter]: 1 } };
            const before = structuredClone(low);
            const rejected = applyAction(low, {
              matchId: low.matchId,
              side: "runner",
              actionId: offered.actionId,
              clientKnownStateVersion: low.stateVersion,
            });
            expect(rejected.ok).toBe(false);
            expect(rejected.state).toEqual(before);
            expect(low).toEqual(before);
            state = apply(state, offered);
            expect(state.corp.archives).toContain(id);
            if (root) {
              expect(state.purgeableRunnerVirusCounters?.corp?.[counter]).toBe(
                n,
              );
              expect(state.run?.virusAccessTrashCounterUses?.length ?? 0).toBe(
                server === "rd" ? 1 : 0,
              );
              state = access(state);
              expect(state.run?.accessedCardId).toBe(pileId);
              const next = freeOffer(state)!;
              expect(next.payload?.proteusRunnerVirusFreeTrashCounterType).toBe(
                counter,
              );
              state = apply(state, next);
              expect(state.corp.archives).toContain(pileId);
            }
            expect(state.run).toBeUndefined();
            expect(
              state.purgeableRunnerVirusCounters?.corp?.[counter] ?? 0,
            ).toBe(server === "rd" ? n - 2 : n);
            expect(state.runner.credits).toBe(initial.runner.credits);
          }
          expect(s).toEqual(initial);
          expectReplay(s, state);
        }
    },
  );
  it.each([
    ["hq", 142, "crumble"],
    ["rd", 147, "garbage"],
  ] as const)(
    "uses a real native run-awarded pool from the %s program",
    (server, definitionId, counter) => {
      const start = toRunnerTurn(
        createGameAfterSetup({
          seed: `u42-native-${server}`,
          runnerDeck: {
            ...DEMO_DECKS.demo_runner_001,
            cards: [
              ...DEMO_DECKS.demo_runner_001.cards.filter(
                (c) => c.id !== definitionId,
              ),
              { id: definitionId, quantity: 1 },
            ],
          },
          corpDeck: DEMO_DECKS.demo_corp_001,
        }),
      );
      const f = fixture(server, false, 0, start);
      const id = moveRunnerCardToGrip(f.s, definitionId);
      f.s.runner.credits = 20;
      const before = structuredClone(f.s);
      let s = apply(
        f.s,
        offer(
          f.s,
          "runner",
          (a) => a.type === "install_card" && a.source === id,
        ),
      );
      expect(s.runner.rig.programs).toContain(id);
      for (const n of [1, 2]) {
        s = access(begin(s, server));
        // If the successful-run counter is applied before access, the
        // second access may already offer free removal; declining is legal.
        if (s.run) {
          const decline = getLegalActions(s, "runner").find(
            (a) => a.type === "decline_trash" || a.type === "continue_run",
          );
          expect(decline).toBeDefined();
          s = apply(s, decline!);
        }
        expect(s.run).toBeUndefined();
        expect(s.purgeableRunnerVirusCounters?.corp?.[counter]).toBe(n);
      }
      const card =
        CARD_DEFINITIONS_BY_ID[s.cardInstances[f.pileId]!.definitionId]!;
      expect(
        freeTrashAccessSourceForContext(s, card, {
          zone: server,
          serverId: server,
          allowedZones: [],
        }),
      ).toMatchObject({
        enabled: true,
        counterType: counter,
        sourceDefinitionId: definitionId,
      });
      expectReplay(before, s);
    },
  );
  it("rechecks zone, run prohibition and override before the static rule", () => {
    const { s, id } = fixture("hq", true, 4);
    const definition =
      CARD_DEFINITIONS_BY_ID[s.cardInstances[id]!.definitionId]!;
    const quote = (
      zone: "hq" | "rd" | "remote_root" | "archives",
      serverId: "hq" | "rd",
      allowedZones: string[] = [],
    ) =>
      freeTrashAccessSourceForContext(s, definition, {
        zone,
        serverId,
        allowedZones,
      });
    expect(quote("remote_root", "hq")).toEqual({
      enabled: true,
      counterType: "crumble",
      sourceDefinitionId: 142,
      counterRemoval: { timing: "none" },
    });
    expect(quote("archives", "hq")).toEqual({ enabled: false });
    expect(quote("hq", "rd")).toEqual({ enabled: false });
    s.purgeableRunnerVirusCounters = { corp: { crumble: 0 } };
    expect(quote("hq", "hq", ["hq"])).toEqual({ enabled: true });
    const run = begin(s, "hq").run!;
    s.run = { ...run, accessedCardTrashProhibitedBy: 142 };
    expect(quote("hq", "hq", ["hq"])).toEqual({ enabled: false });
  });
});
