import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { buildEngineDeck } from "@netgrid/decks";
import * as ai from "@netgrid/ai";
import type { GameState, Side } from "@netgrid/shared";
import { expect, it } from "vitest";
import { projectEngineEventToServerRecord } from "./event-projection";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import {
  currentSideOffers,
  lateCorpCampaignWindowActions,
} from "./current-side-offers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";

function play(state: GameState, side: Side, actionId: string) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  return r.state;
}

// A controlled native installation, then actual service submissions. No fake
// AI decision or generated LegalAction. Each setup uses the authentic snapshots
// resolved by the service; only the initial board and credits are synthetic.
it.each([
  {
    startCredits: 0,
    expectRez: true,
    protectedRemote: false,
    fast: true,
    timed: false,
  },
  {
    startCredits: 4,
    expectRez: false,
    protectedRemote: false,
    fast: true,
    timed: false,
  },
  {
    startCredits: 0,
    expectRez: true,
    protectedRemote: true,
    fast: true,
    timed: true,
  },
  {
    startCredits: 0,
    expectRez: false,
    protectedRemote: false,
    fast: false,
    timed: false,
  },
])(
  "schedules a single native late campaign opportunity ($startCredits/$protectedRemote/$fast)",
  async ({ startCredits, expectRez, protectedRemote, fast, timed }) => {
    const storage = new InMemoryMatchStorage();
    const inputs: ai.AiDecisionInputWithDeckCapabilities[] = [];
    const decisions: Array<ReturnType<typeof ai.chooseAiAction>> = [];
    let now = Date.parse("2026-12-28T00:00:00Z");
    const service = new MultiplayerService(storage, {
      tokenSalt: "meister-late-synthetic",
      now: () => new Date(now).toISOString(),
      buildAiDecisionInput: (...args) => {
        const input = ai.buildAiDecisionInput(...args);
        inputs.push(input);
        if (input.playerView.timingPoint === "runner_action.main") now += 5000;
        return input;
      },
      chooseAiAction: (input, options) => {
        const decision = ai.chooseAiAction(input, options);
        decisions.push(decision);
        return decision;
      },
    });
    try {
      const created = await service.createMatch({
        hostSide: "runner",
        mode: "human_runner_vs_corp_ai",
        corpAiVariant: "maestro",
        corpDifficulty: "hard",
        aiPacingMode: "paced",
        aiTraceMode: "detailed",
        seed: "meister-late-synthetic",
        participantADecks: {
          runnerDeckSnapshotId: "standard_standard_runner_rd_express_1.1.0",
        },
        participantBDecks: {
          corpDeckSnapshotId: "standard_standard_corp_ivory_bastion_1.1.0",
        },
        settings: {
          rulesFormatId: "unlimited",
          matchFormat: "rules_match",
          cardPool: "originalset_classic_maintenance-window_proteus",
          ...(timed
            ? {
                playerClock: {
                  mode: "player_clock" as const,
                  startingTimeMs: 60000,
                  gracePeriodMs: 0,
                  graceReset: "player_change" as const,
                },
              }
            : {}),
        },
      });
      const record = (await storage.load(created.matchId))!;
      const assigned = record.match.deckSetup.assignment!;
      const participants = record.privateDeckSnapshots!.participants;
      const corp = participants[assigned.corpPlayer].corp,
        runner = participants[assigned.runnerPlayer].runner;
      let state = createGameAfterSetup({
        matchId: created.matchId,
        seed: "meister-late-synthetic",
        rulesFormatId: "unlimited",
        corpDeck: buildEngineDeck(corp),
        runnerDeck: buildEngineDeck(runner),
        corpDeckMetadata: corp.publicMetadata,
        runnerDeckMetadata: runner.publicMetadata,
      });
      const mandatory = getLegalActions(state, "corp").find(
        (a) => a.type === "mandatory_draw",
      )!;
      state = play(state, "corp", mandatory.actionId);
      const source = Object.values(state.cardInstances).find(
        (c) => c.definitionId === 523,
      )!.instanceId;
      expect(source).toBeDefined();
      removeFromAllZones(state, source);
      state.corp.hq.push(source);
      Object.assign(state.cardInstances[source]!, {
        zone: { side: "corp", zone: "hq" },
        faceup: false,
        rezzed: false,
      });
      state.corp.credits = 13;
      state.corp.clicks = 1;
      if (protectedRemote) {
        const ice = Object.values(state.cardInstances).find(
          (c) => c.definitionId === 442,
        )!.instanceId;
        removeFromAllZones(state, ice);
        state.corp.hq.push(ice);
        Object.assign(state.cardInstances[ice]!, {
          zone: { side: "corp", zone: "hq" },
          faceup: false,
          rezzed: false,
        });
        state.corp.clicks = 2;
        const installIce = getLegalActions(state, "corp").find(
          (a) =>
            a.type === "install_card" &&
            a.source === ice &&
            a.payload?.serverId === "new_remote",
        )!;
        state = play(state, "corp", installIce.actionId);
        Object.assign(state.cardInstances[ice]!, {
          faceup: true,
          rezzed: true,
        });
      }
      const install = getLegalActions(state, "corp").find(
        (a) =>
          a.type === "install_card" &&
          a.source === source &&
          a.payload?.serverId === (protectedRemote ? "r1" : "new_remote"),
      )!;
      expect(install).toBeDefined();
      state = play(state, "corp", install.actionId);
      expect(state.cardInstances[source]!.rezzed).toBe(false);
      // End the Corp turn through its actual engine offer. Prevent extra discard
      // choices by making the prepared fixture's hand legal before final submit.
      while (state.corp.hq.length > 5) {
        const id = state.corp.hq.at(-1)!;
        removeFromAllZones(state, id);
        state.corp.archives.push(id);
        Object.assign(state.cardInstances[id]!, {
          zone: { side: "corp", zone: "archives" },
          faceup: false,
          rezzed: false,
        });
      }
      state = play(
        state,
        "corp",
        getLegalActions(state, "corp").find((a) => a.type === "end_turn")!
          .actionId,
      );
      expect(state.timingPoint).toBe("runner_action.main");
      state.runner.credits = startCredits;
      expect(validateGameState(state).ok).toBe(true);
      record.gameState = state;
      if (record.match.playerClock)
        record.match.playerClock.visibilityExpiresAtMs = now + 60000;
      record.match.baseline = state.baseline;
      record.match.aiPacingMode = fast ? "fast" : "paced";
      record.eventLog = state.eventLog.map((e) =>
        projectEngineEventToServerRecord(
          created.matchId,
          e,
          e.visibilityClass === "hidden_info_barrier",
          0,
        ),
      );
      record.stateSnapshots = [];
      record.actionReceipts = [];
      record.aiDecisionTraces = [];
      delete record.aiPlanRuntime;
      await storage.save(record);
      inputs.length = 0;
      decisions.length = 0;
      const start = state;
      for (let i = 0; i < 4; i++) {
        const before = (await service.loadForTest(created.matchId))!;
        expect(currentSideOffers(before.gameState).aiDecisionSide).toBe(
          "runner",
        );
        expect(lateCorpCampaignWindowActions(before.gameState)).toHaveLength(0);
        const gain = getLegalActions(before.gameState, "runner").find(
          (a) => a.type === "gain_credit",
        )!;
        expect(gain).toBeDefined();
        const submitted = await service.submitAction({
          matchId: created.matchId,
          side: "runner",
          sessionToken: created.hostSessionToken,
          actionId: gain.actionId,
          clientKnownStateVersion: before.gameState.stateVersion,
          clientKnownMatchVersion: before.match.matchVersion,
          idempotencyKey: `meister-credit-${i}`,
        });
        expect(submitted.ok).toBe(true);
        const after = (await service.loadForTest(created.matchId))!;
        expect(after.gameState.runner.clicks).toBe(3 - i);
        if (i < 3) {
          expect(inputs).toHaveLength(0);
          expect(after.gameState.cardInstances[source]!.rezzed).toBe(false);
        }
        if (i === 3) {
          expect(inputs.length).toBe(fast ? 1 : 0);
          const afterHuman = play(before.gameState, "runner", gain.actionId);
          expect(currentSideOffers(afterHuman).aiDecisionSide).toBe("runner");
          expect(
            lateCorpCampaignWindowActions(afterHuman).some(
              (a) => a.source === source,
            ),
          ).toBe(true);
          expect(after.gameState.stateVersion).toBe(
            afterHuman.stateVersion + (expectRez ? 1 : 0),
          );
          expect(decisions).toHaveLength(expectRez ? 1 : 0);

          expect(after.gameState.cardInstances[source]!.rezzed).toBe(expectRez);
          expect(after.gameState.corp.credits).toBe(expectRez ? 7 : 13);
          expect(after.gameState.activeSide).toBe("runner");
          const beforeClock = before.match.playerClock,
            afterClock = after.match.playerClock;
          expect(afterClock?.activity?.decisionOwnerSide).toBe("runner");
          expect(beforeClock?.mode).toBe(timed ? "player_clock" : "none");
          expect(afterClock?.mode).toBe(beforeClock?.mode);
          if (
            beforeClock?.mode === "player_clock" &&
            afterClock?.mode === "player_clock"
          )
            expect(afterClock.remainingMs.runner).toBe(
              beforeClock.remainingMs.runner,
            );
          if (beforeClock?.mode === "none" && afterClock?.mode === "none")
            expect(afterClock.consumedMs.runner).toBe(
              beforeClock.consumedMs.runner,
            );

          expect(currentSideOffers(after.gameState).aiDecisionSide).toBe(
            "runner",
          );
          if (expectRez) {
            expect(decisions).toHaveLength(1);
            const actual = inputs[0]!.legalActions.find(
              (a) => a.actionId === decisions[0]!.actionId,
            )!;
            expect(actual.source).toBe(source);
            expect(actual.payload?.rootRez).toBe(true);
            expect(after.gameState.cardInstances[source]!.counters?.bit).toBe(
              12,
            );
          }
          expect(
            replayEvents(
              start,
              after.gameState.eventLog.slice(start.eventLog.length),
            ).actualFinalStateHash,
          ).toBe(hashState(after.gameState));
          expect(after.gameState.randomCounter).toBe(start.randomCounter);
          // Retry the identical human action receipt: no second optional call.
          const duplicate = await service.submitAction({
            matchId: created.matchId,
            side: "runner",
            sessionToken: created.hostSessionToken,
            actionId: gain.actionId,
            clientKnownStateVersion: before.gameState.stateVersion,
            clientKnownMatchVersion: before.match.matchVersion,
            idempotencyKey: `meister-credit-${i}`,
          });
          expect(duplicate.ok).toBe(true);
          expect(inputs.length).toBe(fast ? 1 : 0);
          const end = getLegalActions(after.gameState, "runner").find(
            (a) => a.type === "end_turn",
          )!;
          let next = play(after.gameState, "runner", end.actionId);
          const startDraw = getLegalActions(next, "corp").find(
            (a) => a.type === "mandatory_draw",
          )!;
          expect(startDraw).toBeDefined();
          next = play(next, "corp", startDraw.actionId);
          expect(next.corp.credits).toBe(expectRez ? 9 : 13);
          if (expectRez)
            expect(next.cardInstances[source]!.counters?.bit).toBe(10);
        }
      }
    } finally {
      service.closeStorage();
    }
  },
);
