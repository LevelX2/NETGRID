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
  { mode: "fast", startCredits: 0, expectRez: true },
  { mode: "fast", startCredits: 4, expectRez: false },
  {
    mode: "fast",
    startCredits: 0,
    expectRez: true,
    protection: "active",
    timed: true,
  },
  { mode: "paced", startCredits: 0, expectRez: true, timed: true },
  { mode: "manual", startCredits: 0, expectRez: true, preview: true },
  { mode: "paced", startCredits: 4, expectRez: false },
  { mode: "manual", startCredits: 0, expectRez: false, decoy: true },
  {
    mode: "manual",
    startCredits: 4,
    expectRez: true,
    protection: "inactive",
    cash: 12,
  },
  {
    mode: "fast",
    startCredits: 4,
    expectRez: false,
    protection: "inactive",
    cash: 11,
  },
] as const)(
  "schedules a single native late campaign opportunity ($mode/$startCredits/$protection/$decoy)",
  async (scenario) => {
    const { startCredits, expectRez, mode } = scenario;
    const fast = mode === "fast";
    const timed = "timed" in scenario;
    const decoy = "decoy" in scenario;
    const protectedRemote =
      "protection" in scenario ? scenario.protection : undefined;
    const cash = "cash" in scenario ? scenario.cash : 13;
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
        (c) => c.definitionId === (decoy ? 424 : 523),
      )!.instanceId;
      expect(source).toBeDefined();
      removeFromAllZones(state, source);
      state.corp.hq.push(source);
      Object.assign(state.cardInstances[source]!, {
        zone: { side: "corp", zone: "hq" },
        faceup: false,
        rezzed: false,
      });
      state.corp.credits = cash;
      state.corp.clicks = 1;
      if (protectedRemote) {
        const ice = Object.values(state.cardInstances).find(
          (c) => c.definitionId === (protectedRemote === "active" ? 442 : 477),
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
        if (protectedRemote === "active") {
          Object.assign(state.cardInstances[ice]!, {
            faceup: true,
            rezzed: true,
          });
        }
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
      record.match.aiPacingMode = mode;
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
        if (!submitted.ok) throw Error(submitted.error.code);
        let after = (await service.loadForTest(created.matchId))!;
        expect(
          submitted.actorPayload.aiTurnPresentation?.optionalRunnerWindow,
        ).toBe(!fast && i === 3 ? true : undefined);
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
          ).toBe(!decoy);
          if (!fast) {
            expect(hashState(after.gameState)).toBe(hashState(afterHuman));
            expect(submitted.actorPayload.aiTurnPresentation).toMatchObject({
              activeAiSide: "corp",
              canAdvanceAi: true,
              optionalRunnerWindow: true,
            });
            const request = {
              matchId: created.matchId,
              side: "runner" as const,
              sessionToken: created.hostSessionToken,
              knownStateVersion: after.gameState.stateVersion,
              knownMatchVersion: after.match.matchVersion,
              mode:
                mode === "manual"
                  ? ("single_step" as const)
                  : ("until_human" as const),
            };
            expect(
              await service.advanceAi({
                ...request,
                knownStateVersion: before.gameState.stateVersion,
              }),
            ).toMatchObject({ ok: false, error: { code: "stale_state" } });
            if ("preview" in scenario || decoy) {
              const preview = await service.prepareAiDecisionDebug({
                ...request,
                requesterSide: "runner",
              });
              expect(preview.ok).toBe(!decoy);
              if (!preview.ok) expect(preview.error.code).toBe("ai_no_action");
              expect(
                hashState((await storage.load(created.matchId))!.gameState),
              ).toBe(hashState(afterHuman));
            }
            const result = await service.advanceAi(request);
            if (!result.ok) throw Error(result.error.code);
            expect(
              result.requesterPayload.aiTurnPresentation?.optionalRunnerWindow,
            ).toBeUndefined();
            expect(
              result.requesterPayload.aiTurnPresentation?.canAdvanceAi,
            ).toBe(false);
            expect(await service.advanceAi(request)).toMatchObject({
              ok: false,
              error: { code: "ai_not_active" },
            });
            after = (await service.loadForTest(created.matchId))!;
            if (!expectRez) {
              expect(hashState(after.gameState)).toBe(hashState(afterHuman));
              expect(after.match.matchVersion).toBe(
                request.knownMatchVersion + 1,
              );
            }
          }
          expect(inputs).toHaveLength(decoy ? 0 : 1);
          expect(after.gameState.stateVersion).toBe(
            afterHuman.stateVersion + (expectRez ? 1 : 0),
          );
          expect(decisions).toHaveLength(expectRez ? 1 : 0);

          expect(after.gameState.cardInstances[source]!.rezzed).toBe(expectRez);
          expect(after.gameState.corp.credits).toBe(
            expectRez ? cash - 6 : cash,
          );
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
          expect(inputs).toHaveLength(decoy ? 0 : 1);
          const end = getLegalActions(after.gameState, "runner").find(
            (a) => a.type === "end_turn",
          )!;
          let next = play(after.gameState, "runner", end.actionId);
          const startDraw = getLegalActions(next, "corp").find(
            (a) => a.type === "mandatory_draw",
          )!;
          expect(startDraw).toBeDefined();
          next = play(next, "corp", startDraw.actionId);
          expect(next.corp.credits).toBe(expectRez ? cash - 4 : cash);
          if (expectRez)
            expect(next.cardInstances[source]!.counters?.bit).toBe(10);
        }
      }
    } finally {
      service.closeStorage();
    }
  },
);
