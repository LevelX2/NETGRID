import { afterEach, expect, it } from "vitest";
import {
  hashState,
  createGame,
  applyAction,
  applyRandomizedIceInstallSelection,
  getPlayerView,
  replayEvents,
} from "@netgrid/engine";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { validateCurrentEncounterStrengthQuote } from "../corp/defense/current-encounter-strength-quote";
import packet from "./test-fixtures/modellcup-encounter-packet-prefix.json";
import type { AiSimulationConfig } from "../product-simulation";
import { simulateAiGame } from "../product-simulation";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";
import fixtures from "./test-fixtures/modellcup-postfix-continuations.json";

afterEach(resetResidentPlanPortfolioMemory);

it.each(fixtures)(
  "continues the fresh native product prefix at $key",
  (fixture) => {
    // Free product decisions from the original setup, including warm plan memory.
    // This bounded prefix is a continuation regression, not a scored full game.
    let boundedPrefixSeen = false;
    let continuationSeen = false;
    const result = simulateAiGame({
      ...(fixture.config as AiSimulationConfig),
      maxActions: fixture.prefixActions + 2,
      diagnosticAppliedActionCapture: (frame) => {
        expect(frame.decision.fallbackUsed || frame.decision.timeoutUsed).toBe(
          false,
        );
        if (frame.actionIndex === fixture.prefixActions - 1) {
          // The tag-receipt fixture keeps its warm historical binding. Other
          // correct planning changes may alter the old encounter path; its
          // exact failure position is reconstructed separately below.
          if (fixture.key === "A-R_B-C_1")
            expect(hashState(frame.stateAfter)).toBe(fixture.prefixHash);
          boundedPrefixSeen = true;
        }
        if (frame.actionIndex === fixture.prefixActions) {
          continuationSeen = true;
          if (fixture.key === "A-R_B-C_1") {
            expect(
              (frame.input as AiDecisionInputWithDeckCapabilities)
                .observedTurnPlanAction,
            ).toMatchObject({
              actionId: "rm",
              actionType: "remove_tag",
              boundChoices: [],
            });
          }
        }
      },
    });
    expect(boundedPrefixSeen && continuationSeen).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.runtimeFailures).toEqual([]);
    expect(result.replayOk).toBe(true);
    expect(result.actions).toBe(fixture.prefixActions + 2);
  },
  30000,
);

it("continues the controlled native encounter packet and executes its actual added stop", () => {
  const c = packet.config as AiSimulationConfig;
  let state = createGame({
    matchId: c.matchId!,
    seed: c.seed!,
    agendaPointsToWin: 7,
    runnerDeck: c.runnerDeck!,
    corpDeck: c.corpDeck!,
    runnerDeckMetadata: c.runnerDeckMetadata!,
    corpDeckMetadata: c.corpDeckMetadata!,
    controllers: {
      runner: {
        controllerId: "runner-ai",
        side: "runner",
        type: "ai",
        displayName: "Runner KI",
        difficulty: "hard",
        profileId: "runner-ai-v0.9-hard",
      },
      corp: {
        controllerId: "corp-ai",
        side: "corp",
        type: "ai",
        displayName: "Corp KI",
        difficulty: "hard",
        profileId: "corp-ai-v0.9-hard",
      },
    },
  });
  expect(hashState(state)).toBe(packet.initialHash);
  for (const row of packet.prefix) {
    const { kind, command } = row.application;
    let result: ReturnType<typeof applyAction>;
    if (kind === "direct")
      result = applyAction(state, command as Parameters<typeof applyAction>[1]);
    else {
      expect(kind).toBe("engine_randomized_ice_install_selection");
      const selection = applyRandomizedIceInstallSelection(
        state,
        command as unknown as Parameters<
          typeof applyRandomizedIceInstallSelection
        >[1],
      );
      if (!selection.ok) throw Error(JSON.stringify(selection.error));
      expect(selection.receipt).toEqual(row.application.receipt);
      result = selection;
    }
    if (!result.ok) throw Error(JSON.stringify(result.error));
    state = result.state;
    expect(hashState(state)).toBe(row.stateHashAfter);
  }
  expect(hashState(state)).toBe(packet.checkpointHash);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: c.corpDeck!.id,
      side: "corp",
      cards: c.corpDeck!.cards.map((x) => ({
        cardId: x.id,
        quantity: x.quantity,
      })),
    },
  });
  const q = validateCurrentEncounterStrengthQuote(
    input.playerView.run!.encounteredIce!.currentEncounterDefenseQuotes![0]!,
  );
  expect(q).toMatchObject({
    complete: true,
    beforeExchange: { hardEndTheRunSubroutineCount: 1 },
    afterExchange: { hardEndTheRunSubroutineCount: 2 },
  });
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("corp.defend_servers");
  expect(decision.selectedChoices?.selectedOptionIds).toEqual(["use"]);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: decision.selectedChoices!,
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(
    getPlayerView(
      result.state,
      "runner",
    ).run!.encounteredIce!.effectiveRunQuote!.subroutines.filter(
      (s) => s.type === "end_the_run",
    ),
  ).toHaveLength(2);
  expect(
    replayEvents(state, result.state.eventLog.slice(state.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(result.state) });
}, 30000);
