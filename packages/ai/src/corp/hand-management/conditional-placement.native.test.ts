import { afterEach, expect, it } from "vitest";
import {
  createGame,
  applyAction,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { AiSimulationConfig } from "../../product-simulation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { candidates } from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import { corpHqOverflowCandidateIsExactCurrentConversion } from "./hand-overflow";
import fixtures from "./conditional-placement-prefixes.test-fixture.json";
afterEach(resetResidentPlanPortfolioMemory);
it.each(fixtures)(
  "does not turn a rejected conditional placement into hand overflow at $key",
  (f) => {
    const c = f.config as AiSimulationConfig;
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
    const initialState = structuredClone(state);
    for (const row of f.prefix) {
      const { kind, command } = row.application;
      expect(kind).toBe("direct");
      const result = applyAction(
        state,
        command as Parameters<typeof applyAction>[1],
      );
      if (!result.ok) throw Error(JSON.stringify(result.error));
      state = result.state;
    }
    expect(
      replayEvents(
        initialState,
        state.eventLog.slice(initialState.eventLog.length),
      ),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
    // Reconstructed native checkpoint, then a cold replan; not a new whole game.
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
    expect(input.playerView.own.gripOrHq.length).toBeGreaterThan(
      input.playerView.own.maxHandSize,
    );
    const sourceCandidates = candidates(input).filter(
      (x) =>
        x.sourceDefinitionId === f.definition &&
        x.actionType === "install_card",
    );
    expect(sourceCandidates.length).toBeGreaterThan(0);
    for (const candidate of sourceCandidates)
      expect(
        corpHqOverflowCandidateIsExactCurrentConversion(input, candidate),
      ).toBe(false);
    const decision = chooseAiAction(input),
      selected = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(state.cardInstances[selected.source]?.definitionId).not.toBe(
      f.definition,
    );
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: selected.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(
      replayEvents(state, result.state.eventLog.slice(state.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(result.state),
    });
  },
);
