import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { beforeEach, describe, expect, it } from "vitest";
import catalog from "../../../../../data/decks/standard-deck-catalog-1.0.0.json";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { corpRezOrTrashDefenseChoiceSignal } from "./rez-or-trash-choice";
import { selectedCorpRezOrTrashIceOptionId } from "./defense-choice-binding";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { ActionSemanticCandidate } from "../../action-semantic-candidate-types";
import { moveCorpCardToHq } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";

const FAO = 298;
const CARYATID = 71;
const HOMING = 83;
const GATEKEEPER = 82;
function deck(side: "runner" | "corp"): DeckDefinition {
  const d = catalog.decks.find(
    (d) =>
      d.side === side &&
      (side === "corp"
        ? [CARYATID, HOMING, GATEKEEPER].every((id) =>
            d.cards.some((c) => c.cardId === id),
          )
        : d.cards.some((c) => c.cardId === FAO)),
  )!;
  return {
    id: d.standardDeckId,
    name: d.name,
    side,
    identity: d.identityCardId,
    cards: [
      ...d.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
      ...(side === "runner" ? [{ id: 286, quantity: 1 }] : []),
    ],
  };
}
const corpDeck = deck("corp"),
  runnerDeck = deck("runner");
function selectedOptionId(decision: ReturnType<typeof chooseAiAction>): string {
  const choice = decision.selectedChoices as { selectedOptionIds?: string[] };
  const id = choice?.selectedOptionIds?.[0];
  if (!id) throw Error("native_selected_option_required");
  return id;
}
function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
): GameState {
  if (!action) throw Error("native_action_required");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "variants:" + state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}
function fixture(
  definitionId: number,
  credits = 20,
  worm = false,
  reserveBits?: number,
) {
  let state = createGameAfterSetup({
    matchId: "forced:" + definitionId,
    seed: "forced:" + definitionId,
    agendaPointsToWin: 7,
    corpDeck:
      reserveBits === undefined
        ? corpDeck
        : {
            ...corpDeck,
            cards: [
              ...corpDeck.cards,
              { id: 656, quantity: 1 },
              { id: 1223, quantity: 1 },
            ],
          },
    runnerDeck,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(credits)
    .withCorpIceOnServer("rd", definitionId)
    .withRunnerCredits(20)
    .withRunnerCardInGrip(FAO);
  let reserve: string | undefined;
  if (reserveBits !== undefined) {
    reserve = moveCorpCardToHq(state, 656);
    removeFromAllZones(state, reserve);
    state.corp.scoreArea.push(reserve);
    Object.assign(state.cardInstances[reserve]!, {
      zone: { side: "corp", zone: "scoreArea" },
      faceup: true,
      counters: { bit: reserveBits },
      scoredAtStateVersion: state.stateVersion,
    });
  }
  if (worm) {
    builder.withRunnerProgramInstalled(286);
    state.runner.memoryUsed = 1;
  }
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "end_turn")!,
  );
  const initial = structuredClone(state),
    start = state.eventLog.length;
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) =>
        a.type === "play_event" &&
        state.cardInstances[a.source]?.definitionId === FAO,
    )!,
  );
  const target = state.corp.servers
    .find((s) => s.id === "rd")!
    .ice.find((id) => state.cardInstances[id]?.definitionId === definitionId)!;
  const choice = state.pendingChoice!,
    option = choice.options.find((o) => o.value === target)!;
  state = apply(state, getLegalActions(state, "runner")[0]!, {
    choiceId: choice.choiceId,
    selectedOptionIds: [option.id],
  });
  return { state, initial, start, target, reserve };
}
function inputFor(state: GameState, side: "corp" | "runner" = "corp") {
  const deck = side === "corp" ? corpDeck : runnerDeck;
  return buildAiDecisionInput(state, side, {
    difficulty: "hard",
    decisionId: "forced:" + state.stateVersion,
    profileId: "forced-native",
    ownDeckSnapshot: {
      deckSnapshotId: "forced-native",
      side,
      cards: deck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}
beforeEach(() => resetResidentPlanPortfolioMemory());
describe("native mandatory variable ICE rez", () => {
  it.each([CARYATID, HOMING, GATEKEEPER])(
    "quotes and applies %s under the sole Defense executor",
    (definitionId) => {
      const { state, initial, start, target } = fixture(definitionId);
      const stateHash = hashState(state),
        input = inputFor(state),
        choice = input.playerView.pendingChoice!;
      expect(hashState(state)).toBe(stateHash);
      const quotes = choice.options.flatMap((o) =>
        o.forcedIceRezQuote ? [o.forcedIceRezQuote] : [],
      );
      expect(quotes).toHaveLength(choice.options.length - 1);
      for (const q of quotes)
        expect(q).toMatchObject({
          schemaVersion: 1,
          choiceId: choice.choiceId,
          choiceSource: choice.source,
          stateVersion: state.stateVersion,
          iceInstanceId: target,
          iceDefinitionId: definitionId,
          serverId: "rd",
          creditsBeforeRez: 20,
        });
      expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
      expect(
        JSON.stringify(state.eventLog.slice(start).map((e) => e.publicPayload)),
      ).not.toMatch(
        new RegExp('"[^"]*definitionId":' + definitionId + "(?=[,}])", "i"),
      );
      expect(
        JSON.stringify(state.eventLog.slice(start).map((e) => e.publicPayload)),
      ).not.toContain("forcedIceRezQuote");
      const decision = chooseAiAction(input),
        portfolio = residentPlanPortfolioSnapshot(input)!;
      expect(decision.fallbackUsed).toBe(false);
      const resolve = currentOffer(input, "resolve_choice");
      expect(decision.actionId).toBe(resolve.actionId);
      expect(decision.selectedChoices?.choiceId).toBe(choice.choiceId);
      expect(
        decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
      ).toBe("corp.defend_servers");
      expect(decision.decisionDebug!.planFirstDecision!.route).toMatchObject({
        actionId: decision.actionId,
        stateVersion: state.stateVersion,
        planInstanceId: portfolio.executorInstanceId,
      });
      const selected = choice.options.find(
        (o) => o.id === selectedOptionId(decision),
      )!;
      const q = selected.forcedIceRezQuote!;
      expect(
        selectedCorpRezOrTrashIceOptionId(
          input,
          resolve,
          choice,
          choice.options,
          portfolio,
        ),
      ).toBe(selected.id);
      const after = apply(state, resolve, decision.selectedChoices),
        view = getPlayerView(after, "corp");
      const card = view.servers
        .flatMap((s) => s.ice)
        .find((c) => c.instanceId === target)!;
      expect(view.own.credits).toBe(q.creditsAfterRez);
      expect(card.rezzed).toBe(true);
      expect(card.definitionId).toBe(definitionId);
      expect(new Set(card.subtypes)).toEqual(new Set(q.effectiveSubtypes));
      const actualRunQuote = card.effectiveRunQuote!;
      expect(actualRunQuote.iceInstanceId).toBe(target);
      expect(actualRunQuote.iceDefinitionId).toBe(definitionId);
      expect(actualRunQuote.effectiveStrength).toBe(q.effectiveRunQuote.effectiveStrength);
      // Variable subtype/trace/ETR effects must actually materialize after rez.
      const effects = (quote: typeof actualRunQuote) =>
        quote.subroutines.map(({ id, type, amount, traceLimit, traceSuccessEffect }) =>
          ({ id, type, amount, traceLimit, traceSuccessEffect }));
      expect(effects(actualRunQuote)).toEqual(effects(q.effectiveRunQuote));
      const replay = replayEvents(initial, after.eventLog.slice(start));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(after));
    },
  );
  it("pays for exactly one ETR when further ETRs add no access protection", () => {
    const input = inputFor(fixture(GATEKEEPER).state),
      decision = chooseAiAction(input);
    const q = input.playerView.pendingChoice!.options.find(
      (o) => o.id === selectedOptionId(decision),
    )!.forcedIceRezQuote!;
    expect(q.rezCredits).toBe(5);
    expect(
      q.effectiveRunQuote.subroutines.filter((s) => s.type === "end_the_run"),
    ).toHaveLength(1);
  });
  it("changes subtype only when the actual visible rig can break the cheaper subtype", () => {
    const input = inputFor(fixture(CARYATID, 20, true).state),
      decision = chooseAiAction(input);
    const q = input.playerView.pendingChoice!.options.find(
      (o) => o.id === selectedOptionId(decision),
    )!.forcedIceRezQuote!;
    expect(q.rezCredits).toBe(8);
    expect(q.effectiveSubtypes).toEqual(["code_gate"]);
  });
  it("does not pay optional trace strength without a known marginal access proof", () => {
    const input = inputFor(fixture(HOMING).state),
      decision = chooseAiAction(input);
    const q = input.playerView.pendingChoice!.options.find(
      (o) => o.id === selectedOptionId(decision),
    )!.forcedIceRezQuote!;
    expect(q.rezCredits).toBe(4);
    expect(q.effectiveRunQuote.effectiveStrength).toBe(0);
  });
  it("keeps a published score floor when considering optional variant upgrades", () => {
    const input = inputFor(fixture(GATEKEEPER, 6).state);
    const projects = [
      {
        projectId: "score-floor",
        serverId: "r1",
        agendaPoints: 1,
        terminalScore: false,
        continuationReserve: {
          serverId: "r1",
          requiredCreditsBeforeNextCorpTurn: 2,
          remainingAdvancementCounters: 1,
        },
      },
    ] as CorpScoreProjectSignal[];
    const candidates = [
      {
        actionId: currentOffer(input, "resolve_choice").actionId,
        semanticActionType: "choice.resolve",
      },
    ] as ActionSemanticCandidate[];
    const resolution = corpRezOrTrashDefenseChoiceSignal(
      input,
      candidates,
      projects,
    )?.choiceResolution;
    const choice = input.playerView.pendingChoice!;
    if (resolution?.kind !== "rez_or_trash_ice")
      throw Error("Expected a rez-or-trash decision");
    const selected = choice.options.find(
      (o) => o.id === resolution.selectedOptionId,
    );
    expect(selected?.forcedIceRezQuote?.creditsAfterRez).toBeGreaterThanOrEqual(
      2,
    );
    expect(
      choice.options.some(
        (o) => o.forcedIceRezQuote && o.forcedIceRezQuote.creditsAfterRez < 2,
      ),
    ).toBe(true);
  });
  it("handles a single affordable variable variant and a native trash-only choice", () => {
    const one = inputFor(fixture(CARYATID, 7).state);
    expect(one.playerView.pendingChoice!.options.map((o) => o.id).sort()).toEqual([
      "rez_ice",
      "trash_ice",
    ]);
    expect(chooseAiAction(one).selectedChoices).toMatchObject({
      selectedOptionIds: ["rez_ice"],
    });
    resetResidentPlanPortfolioMemory();
    const none = inputFor(fixture(CARYATID, 6).state);
    expect(chooseAiAction(none).selectedChoices).toMatchObject({
      selectedOptionIds: ["trash_ice"],
    });
  });
  it.each([
    "missing",
    "stale",
    "ice",
    "option",
    "cost",
    "points",
    "bank",
    "run_identity",
    "missing_run",
    "action_choice",
  ])("fails closed for %s", (defect) => {
    const input = inputFor(fixture(GATEKEEPER).state),
      o = input.playerView.pendingChoice!.options[0]!,
      q = o.forcedIceRezQuote!;
    if (defect === "missing") delete o.forcedIceRezQuote;
    if (defect === "stale") q.stateVersion--;
    if (defect === "ice") q.iceInstanceId = "other";
    if (defect === "option") q.optionId = "other";
    if (defect === "cost") q.rezCredits++;
    if (defect === "points") q.mandatoryAgendaPointCost++;
    if (defect === "bank") q.creditsBeforeRez++;
    if (defect === "run_identity") q.effectiveRunQuote.iceInstanceId = "other";
    if (defect === "missing_run")
      delete (q as Partial<typeof q>).effectiveRunQuote;
    if (defect === "action_choice")
      currentOffer(input, "resolve_choice").choiceRequirements![0]!.choiceId =
        "other";
    expect(() =>
      chooseAiAction({ ...input, ...buildAiDecisionInputDto(input) }),
    ).toThrowError(
      expect.objectContaining({ code: "missing_plan_module_coverage" }),
    );
  });
  it("strips unapproved quote fields and never admits them to a Runner DTO", () => {
    const { state } = fixture(GATEKEEPER);
    const input = inputFor(state);
    const choice = input.playerView.pendingChoice!;
    const quote = choice.options[0]!.forcedIceRezQuote!;
    Object.assign(quote, {
      hiddenRunnerHand: ["secret"],
      rawGameState: { secret: true },
    });
    const dto = buildAiDecisionInputDto(input);
    expect(
      dto.playerView.pendingChoice?.options[0]?.forcedIceRezQuote,
    ).toBeDefined();
    expect(JSON.stringify(dto)).not.toContain("hiddenRunnerHand");
    expect(JSON.stringify(dto)).not.toContain("rawGameState");

    const runnerInput = inputFor(state, "runner");
    expect(runnerInput.playerView.pendingChoice).toBeUndefined();
    runnerInput.playerView.pendingChoice = choice;
    const runnerDto = buildAiDecisionInputDto(runnerInput);
    expect(runnerDto.playerView.pendingChoice?.options).toHaveLength(
      choice.options.length,
    );
    expect(
      runnerDto.playerView.pendingChoice?.options.every(
        (option) => !option.forcedIceRezQuote,
      ),
    ).toBe(true);
  });
});

it.each([5, 4])(
  "binds a forced fixed ICE rez only when the automatic reserve actually funds it (%i)",
  (bits) => {
    const { state, initial, start, target, reserve } = fixture(
      1223,
      0,
      false,
      bits,
    );
    const input = inputFor(state);
    const choice = input.playerView.pendingChoice!;
    const legal = input.legalActions[0]!;
    const option = choice.options.find((o) => o.id === "rez_ice");
    if (bits === 5) {
      expect(option?.forcedIceRezPayment?.payment).toMatchObject({
        stateVersion: state.stateVersion,
        targetCardInstanceId: target,
        creditCost: 5,
        regularCreditsAvailable: 0,
        sources: [{ sourceCardInstanceId: reserve, automaticAmount: 5 }],
      });
      expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
        "forcedIceRezPayment",
      );
      const tampered = structuredClone(input);
      tampered.playerView.pendingChoice!.options.find(
        (o) => o.id === "rez_ice",
      )!.forcedIceRezPayment!.payment.stateVersion--;
      expect(() => chooseAiAction(tampered)).toThrow(
        /missing_plan_module_coverage/,
      );
    } else {
      expect(option).toBeUndefined();
    }
    const decision = chooseAiAction(input);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    expect(decision.actionId).toBe(legal.actionId);
    expect(selectedOptionId(decision)).toBe(
      bits === 5 ? "rez_ice" : "trash_ice",
    );
    const after = apply(state, legal, decision.selectedChoices);
    expect(after.corp.credits).toBe(0);
    expect(after.cardInstances[reserve!]?.counters?.bit ?? 0).toBe(
      bits === 5 ? 0 : bits,
    );
    expect(after.cardInstances[target]!.rezzed).toBe(bits === 5);
    expect(replayEvents(initial, after.eventLog.slice(start))).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(after),
    });
  },
);
