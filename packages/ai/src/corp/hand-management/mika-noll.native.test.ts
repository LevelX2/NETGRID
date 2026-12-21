import { afterEach, expect, it, vi } from "vitest";
import { applyAction, getPlayerView } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { automaticRunIncomeFacts } from "../economy/automatic-run-income-choice";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import {
  activateCorpDrawDiscard,
  assertCorpDiscardReplay,
  corpDrawDiscardFixture,
  exactCorpHand,
  topCorpDraws,
} from "../../../../engine/src/test-fixtures/corp-draw-discard-fixture";

vi.mock("@netgrid/cards/engine", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/engine")>();
  const { legacyCorpDrawDiscardCard, legacyCorpDrawDiscardDefinition } =
    await import("../../../../engine/src/test-fixtures/legacy-corp-draw-discard-implementation");
  return {
    ...actual,
    cardSpecImplementations: () =>
      actual
        .cardSpecImplementations()
        .map((rule) =>
          legacyCorpDrawDiscardDefinition(rule, rule.cardDefinitionId),
        ),
    cardSpecImplementationById: (id: number) =>
      legacyCorpDrawDiscardDefinition(
        actual.cardSpecImplementationById(id),
        id,
      ),
    engineCardByDefinitionId: (id: number) =>
      legacyCorpDrawDiscardCard(actual.engineCardByDefinitionId(id), id),
  };
});
vi.mock("@netgrid/cards/planning", async (original) => {
  const actual = await original<typeof import("@netgrid/cards/planning")>();
  const { legacyCorpDrawDiscardCard } =
    await import("../../../../engine/src/test-fixtures/legacy-corp-draw-discard-implementation");
  return {
    ...actual,
    planningCardByDefinitionId: (id: number) =>
      legacyCorpDrawDiscardCard(actual.planningCardByDefinitionId(id), id),
  };
});

it.each([0, 1])(
  "keeps the gain unknown through the DTO and natively completes both choices with debt %i",
  (debt) => {
    const f = corpDrawDiscardFixture({ investmentFirm: true });
    f.state.actionEconomy = {
      ...f.state.actionEconomy,
      corpCreditForfeitDebt: { remaining: debt },
    };
    matches.add(f.state.matchId);
    exactCorpHand(f.state, [635, 635, 635]);
    topCorpDraws(f.state, [588, 588, 588]);
    const before = structuredClone(f.state);
    function choose(state: GameState) {
      const input = buildAiDecisionInput(state, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: {
          side: "corp",
          deckSnapshotId: "mika-credit-replacement",
          cards: f.deck.cards.map((c) => ({
            cardId: c.id,
            quantity: c.quantity,
          })),
        },
      });
      Object.assign(input, buildAiDecisionInputDto(input));
      const decision = chooseAiAction(input);
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      expect(action.type).toBe("resolve_choice");
      if (!decision.selectedChoices)
        throw Error("missing_native_credit_selection");
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: decision.selectedChoices,
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw Error(result.error.code);
      return { input, decision, state: result.state };
    }
    const first = choose(activateCorpDrawDiscard(before, f.sourceId));
    const options = first.input.playerView.pendingChoice!.options.filter(
      (o) => o.metadata?.targetDefinitionId === 635,
    );
    expect(options).toHaveLength(3);
    for (const option of options) {
      expect(option.metadata?.discardCreditGainUnknown).toBe(true);
      expect(option.metadata).not.toHaveProperty("discardCreditGain");
    }
    expect(first.state.corp.credits).toBe(before.corp.credits);
    expect(first.state.pendingCorpCreditGainReplacement).toMatchObject({
      sourceDefinitionId: 1245,
      requestedAmount: 1,
    });
    const allocation = choose(first.state);
    expect(allocation.decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "corp.economy" },
    });
    const last = allocation.input.playerView.publicEvents.at(-1)!;
    const unbound = {
      ...allocation.input,
      playerView: {
        ...allocation.input.playerView,
        publicEvents: [
          ...allocation.input.playerView.publicEvents.slice(0, -1),
          {
            ...last,
            publicPayload: { ...last.publicPayload, sourceDefinitionId: 674 },
          },
        ],
      },
    };
    expect(() => automaticRunIncomeFacts(unbound)).toThrow(
      "automatic_run_income_receipt_invalid",
    );
    const final = allocation.state;
    const projected =
      allocation.decision.decisionDebug?.planFirstDecision?.turnPlanning?.consideredLines?.find(
        (line) => line.firstActionId === allocation.decision.actionId,
      );
    expect(projected?.projectedEndState).toMatchObject({
      creditMinimum: final.corp.credits,
      creditMaximum: final.corp.credits,
    });
    expect(final.corp.credits).toBe(before.corp.credits + (debt === 0 ? 1 : 0));
    expect(final.pendingChoice).toBeUndefined();
    const firm = Object.values(final.cardInstances).find(
      (c) => c.definitionId === 541 && c.rezzed,
    )!;
    // The actual chosen split, never a forecast of the unresolved reward.
    expect(
      final.corp.credits -
        before.corp.credits +
        (firm.counters?.recurring_credit ?? 0) / 2,
    ).toBe(1);
    assertCorpDiscardReplay(before, final);
  },
);

const matches = new Set<string>();
afterEach(() => {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
});

it.each([
  {
    name: "spare ICE instead of exposing agendas",
    hand: [635, 635, 635],
    draw: [588, 588, 588],
    reward: true,
  },
  {
    name: "needed ICE instead of a one-credit bonus",
    hand: [622, 684, 684, 684],
    draw: [628, 663, 628],
    reward: false,
  },
])(
  "natively resolves the observed discard and evaluates $name",
  ({ hand, draw, reward }) => {
    const f = corpDrawDiscardFixture();
    matches.add(f.state.matchId);
    exactCorpHand(f.state, hand);
    topCorpDraws(f.state, draw);
    const before = structuredClone(f.state);
    // Controlled activation isolates the mandatory observed choice. Free setup,
    // rez and activation heads are covered in hand-archive-preparation.native.
    const pending = activateCorpDrawDiscard(f.state, f.sourceId);
    const input = buildAiDecisionInput(pending, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: {
        side: "corp",
        deckSnapshotId: "mika-observed-hand",
        cards: f.deck.cards.map((c) => ({
          cardId: c.id,
          quantity: c.quantity,
        })),
      },
    });
    Object.assign(input, buildAiDecisionInputDto(input));
    const options = input.playerView.pendingChoice!.options;
    expect(
      options.every((o) => o.metadata?.discardCreditGain !== undefined),
    ).toBe(true);
    expect(getPlayerView(pending, "runner").pendingChoice).toBeUndefined();
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
      selectedPlan: { moduleId: "corp.hand_and_agenda_management" },
      route: { actionId: action.actionId, stateVersion: pending.stateVersion },
    });
    expect(action.type).toBe("resolve_choice");
    if (!decision.selectedChoices)
      throw Error("missing_native_discard_selection");
    const result = applyAction(pending, {
      matchId: pending.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: pending.stateVersion,
      selectedChoices: decision.selectedChoices,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(result.error.code);
    const discarded = result.state.corp.archives.filter(
      (id) => !pending.corp.archives.includes(id),
    );
    expect(discarded).toHaveLength(2);
    expect(
      discarded.some((id) =>
        [622, 635].includes(result.state.cardInstances[id]!.definitionId),
      ),
    ).toBe(reward);
    expect(result.state.corp.credits).toBe(
      before.corp.credits + (reward ? 1 : 0),
    );
    expect(result.state.corp.clicks).toBe(before.corp.clicks - 1);
    assertCorpDiscardReplay(before, result.state);
  },
);
