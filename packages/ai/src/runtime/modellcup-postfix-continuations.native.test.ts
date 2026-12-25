import { afterEach, expect, it } from "vitest";
import {
  hashState,
  applyAction,
  getPlayerView,
  replayEvents,
} from "@netgrid/engine";
import { buildAiDecisionInput } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { validateCurrentEncounterStrengthQuote } from "../corp/defense/current-encounter-strength-quote";
import {
  encounterFixture,
  corpDeck,
} from "../../../../tests/maintenance-window/running-on-borrowed-time/fixture";
import { encounterIce } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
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
    const previousActions = new Map<
      string,
      { actionId: string; actionType: string }
    >();
    const result = simulateAiGame({
      replayPolicy: "always",
      ...(fixture.config as AiSimulationConfig),
      maxActions: fixture.prefixActions + 2,
      diagnosticAppliedActionCapture: (frame) => {
        expect(frame.decision.fallbackUsed || frame.decision.timeoutUsed).toBe(
          false,
        );
        if (frame.actionIndex === fixture.prefixActions - 1) {
          boundedPrefixSeen = true;
        }
        if (frame.actionIndex === fixture.prefixActions) {
          continuationSeen = true;
          const previousAction = previousActions.get(frame.side);
          expect(previousAction).toBeDefined();
          expect(
            (frame.input as AiDecisionInputWithDeckCapabilities)
              .observedTurnPlanAction,
          ).toMatchObject(previousAction!);
        }
        previousActions.set(frame.side, {
          actionId: frame.legalAction.actionId,
          actionType: frame.legalAction.type,
        });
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
  // The archived Modellcup prefix embeds historical action quotes. The current
  // regression binds the same conditional packet directly: one scored Running
  // on Borrowed Time adds a stop when Mule takes its first wear counter.
  const fixture = encounterFixture(1);
  const state = encounterIce(fixture.state, "rd", 691);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: [...corpDeck.cards, { id: 702, quantity: 1 }].map((x) => ({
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
    targetIceInstanceId: fixture.ice,
    targetDefinitionId: 691,
    targetServerId: "rd",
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
  if (!q.complete) throw Error("Missing complete native encounter quote");
  const actual = getPlayerView(result.state, "runner").run!.encounteredIce!
    .effectiveRunQuote!;
  const ref = result.state.cardInstances[fixture.ice]!.publicInstallation;
  expect(ref).toBeDefined();
  expect(ref).not.toBe(fixture.ice);
  expect(q.after.iceInstanceId).toBe(fixture.ice);
  expect(actual).toEqual({ ...q.after, iceInstanceId: ref });
  expect(
    actual.subroutines.filter((s) => s.type === "end_the_run"),
  ).toHaveLength(2);
  expect(result.state.cardInstances[fixture.ice]!.counters?.strain).toBe(1);
  expect(
    replayEvents(state, result.state.eventLog.slice(state.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(result.state) });
}, 30000);
