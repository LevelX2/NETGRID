import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { AiSimulationConfig } from "../../product-simulation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  candidates,
  exactHq,
} from "../../../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import {
  apply,
  offer,
} from "../../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { moveCorpCardToHq } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { CARD_DEFINITIONS_BY_ID } from "../../../../engine/src/card-definitions";
import { createRemote } from "../../../../engine/src/game/state/zone-mutation";
import { corpEconomyDevelopmentCampaigns } from "../economy/economy-signals";
import { corpHqOverflowCandidateIsExactCurrentConversion } from "./hand-overflow";
import fixtures from "./conditional-placement-prefixes.test-fixture.json";

const conditionalIncomeRezCost = CARD_DEFINITIONS_BY_ID[706]!.rezCost!;

// Both archived prefixes contain obsolete actions. Rebuild only the current
// overflow condition, then execute and replay the freely selected action.
function unprotectedConditionalIncomePosition(
  c: AiSimulationConfig,
  definition: number,
) {
  let state = createGameAfterSetup({
    seed: "conditional-placement-unprotected-income",
    runnerDeck: c.runnerDeck!,
    corpDeck: c.corpDeck!,
    agendaPointsToWin: 7,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const hand = [definition, 638, 656, 697, 702, 690].map((definitionId) =>
    moveCorpCardToHq(state, definitionId),
  );
  exactHq(state, hand);
  createRemote(state);
  state.corp.credits = conditionalIncomeRezCost + 1;
  expect(validateGameState(state)).toMatchObject({ ok: true });
  return state;
}

afterEach(resetResidentPlanPortfolioMemory);
it.each(fixtures)(
  "does not turn a rejected conditional placement into hand overflow at $key",
  (f) => {
    const c = f.config as AiSimulationConfig;
    const state = unprotectedConditionalIncomePosition(c, f.definition);
    // Both positions enter the real current planner with cold plan memory.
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
    const allCandidates = candidates(input);
    const sourceCandidates = allCandidates.filter(
      (x) =>
        x.sourceDefinitionId === f.definition &&
        x.actionType === "install_card",
    );
    expect(sourceCandidates.length).toBeGreaterThan(0);
    if (f.key === "A-R_C-C_3") {
      expect(input.playerView.own).toMatchObject({
        credits: conditionalIncomeRezCost + 1,
        clicks: 3,
        maxHandSize: 5,
      });
      expect(input.playerView.own.gripOrHq).toHaveLength(6);
      expect(input.playerView.servers.find((s) => s.id === "r1")).toMatchObject(
        { ice: [], root: [] },
      );
      const source = input.playerView.own.gripOrHq.find(
        (card) => card.definitionId === 706,
      )!;
      expect(source.rezCost).toBe(conditionalIncomeRezCost);
      const installation = input.legalActions.find(
        (a) =>
          a.type === "install_card" &&
          a.source === source.instanceId &&
          a.payload?.serverId === "r1",
      )!;
      expect(installation).toMatchObject({
        costs: [{ clicks: 1 }],
        expiresAtStateVersion: state.stateVersion,
        payload: { cardId: source.instanceId, placement: "root" },
      });
      expect(
        JSON.parse(
          String(installation.payload?.corpEconomyRootInstallationPriceJson),
        ),
      ).toMatchObject({
        complete: true,
        payable: true,
        actionId: installation.actionId,
        sourceCardId: source.instanceId,
        targetServerId: "r1",
        stateVersion: state.stateVersion,
        installCredits: 0,
        rezCredits: conditionalIncomeRezCost,
      });
      expect(
        corpEconomyDevelopmentCampaigns(input, allCandidates, []).some(
          (signal) =>
            signal.actionIds.some((id) =>
              sourceCandidates.some((candidate) => candidate.actionId === id),
            ),
        ),
      ).toBe(false);
    }
    for (const candidate of sourceCandidates)
      expect(
        corpHqOverflowCandidateIsExactCurrentConversion(input, candidate),
      ).toBe(false);
    const decision = chooseAiAction(input),
      selected = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(selected.expiresAtStateVersion).toBe(state.stateVersion);
    expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
      actionId: selected.actionId,
      stateVersion: state.stateVersion,
    });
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
    expect(validateGameState(result.state)).toMatchObject({ ok: true });
    expect(
      replayEvents(state, result.state.eventLog.slice(state.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(result.state),
    });
  },
);
