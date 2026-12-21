import {
  applyAction,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { beforeEach, expect, it } from "vitest";
import {
  standardDeck,
  deckDefinition,
} from "../simulation/last-call-at-rd.test-support";
import { corpFundedCentralProtectionReserve } from "../corp/defense/corp-server-protection-reserve";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { selectedChoicesForDecision } from "./selected-choices-for-decision";
import { buildAiDecisionInput } from "./ai-decision-input";
import { validateCorpActivatedDrawQuote } from "../actions/corp-activated-draw-facts";
import {
  apply,
  toRunnerTurnFromCorpMain,
  putCorpIceOnServer,
  putCorpRootInRemote,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "./visible-source-definitions";
import { corpHandArchiveFunctionSignals } from "../corp/hand-management/hand-archive-owner";
import { corpActionZoneTransitionProjectionStatus } from "../actions/action-economy-projection";
import {
  access,
  corpDeck,
  fixture,
} from "../../../../tests/maintenance-window/sealed-shipment/fixture";

beforeEach(resetResidentPlanPortfolioMemory);

it.each([
  [1, 0],
  [17, 0],
  [5, 4],
  [6, 4],
] as const)(
  "plans the installed access payment with %i credits and %i reserved for R&D",
  (credits, reserve) => {
    const deck = standardDeck("standard_corp_zoll_oder_zunder");
    const state = apply(
      createGameAfterSetup({
        seed: "shipment-install",
        rulesFormatId: "revised_constructed",
        corpDeck: deckDefinition(deck),
        runnerDeck: deckDefinition(
          standardDeck("standard_runner_restwert_express"),
        ),
      }),
      "corp",
      (a) => a.type === "mandatory_draw",
    );
    const builder = RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpCardInHq(723)
      .withCorpCredits(credits)
      .withRezzedCorpIceOnServer("hq", 703);
    if (reserve) builder.withCorpIceOnServer("rd", 729);
    else builder.withRezzedCorpIceOnServer("rd", 704);
    state.corp.clicks = 1;
    const snapshot = {
      deckSnapshotId: deck.standardDeckId,
      side: "corp" as const,
      cards: deck.cards,
    };
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot,
    });
    const install = input.legalActions.find(
      (a) => a.type === "install_card" && a.source === state.corp.hq[0],
    )!;
    expect(install.payload?.serverId).toBe("new_remote");
    expect(corpFundedCentralProtectionReserve(input, install.source)).toBe(
      reserve,
    );
    expect(input.legalActions.some((a) => a.type === "gain_credit")).toBe(true);
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(decision.fallbackUsed).toBe(false);
    const next = apply(state, "corp", (a) => a.actionId === action.actionId);
    if (credits < reserve + 2) {
      expect(action.type).toBe("gain_credit");
      expect(next.corp.hq).toContain(install.source);
      return;
    }
    expect(action.actionId).toBe(install.actionId);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.ambush_and_bluff");
    expect(next.cardInstances[install.source]!.rezzed).toBe(false);
    // Controlled Runner continuation. Both Corp decisions use the full offer.
    const window = access(toRunnerTurnFromCorpMain(next));
    const payment = chooseAiAction(
      buildAiDecisionInput(window, "corp", {
        difficulty: "hard",
        ownDeckSnapshot: snapshot,
      }),
    );
    expect(payment.selectedChoices?.selectedOptionIds).toEqual(["pay"]);
    const result = applyAction(window, {
      matchId: window.matchId,
      side: "corp",
      actionId: payment.actionId!,
      clientKnownStateVersion: window.stateVersion,
      selectedChoices: payment.selectedChoices!,
    });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.corp.credits).toBe(credits - 2);
    expect(result.state.runner.grip).toHaveLength(
      window.runner.grip.length - 3,
    );
    const replay = replayEvents(
      state,
      result.state.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  },
);

it.each([false, true])(
  "resolves the native installed access payment under the ambush owner (rezzed=%s)",
  (rezzed) => {
    const state = access(fixture({ rezzed }).state);
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      decisionId: `sealed-shipment-${state.stateVersion}`,
      profileId: "sealed-shipment",
      ownDeckSnapshot: {
        deckSnapshotId: "sealed-shipment",
        side: "corp",
        cards: corpDeck.cards.map((card) => ({
          cardId: card.id,
          quantity: card.quantity,
        })),
      },
    });
    const before = JSON.stringify(input);
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).not.toBe(true);
    expect(JSON.stringify(input)).toBe(before);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.type).toBe("resolve_choice");
    expect(action.expiresAtStateVersion).toBe(state.stateVersion);
    expect(action.corpAccessDamagePaymentQuote).toMatchObject({
      complete: true,
      paidCredits: 2,
      durableCorpCreditsSpent: 2,
      outcomes: [
        {
          runnerGripCardsLost: 3,
          runnerInstalledCardsLost: 0,
          runnerCreditsSpent: 0,
          visibleFlatline: false,
        },
      ],
    });
    for (const side of ["corp", "runner"] as const) {
      const offer = buildMatchPlayerOffer(getPlayerView(state, side));
      expect(
        offer.legalActions.every(
          (entry) => !("corpAccessDamagePaymentQuote" in entry),
        ),
      ).toBe(true);
    }
    expect(decision.selectedChoices).toMatchObject({
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: ["pay"],
    });
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.ambush_and_bluff");
    expect(plan.stateVersion).toBe(state.stateVersion);
    expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
    expect(plan.executionOrigin?.stateVersion).toBe(state.stateVersion);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    expect(result.ok, !result.ok ? JSON.stringify(result.error) : "").toBe(
      true,
    );
    if (!result.ok) throw new Error(result.error.message);
    expect(result.state.corp.credits).toBe(0);
    expect(result.state.runner.grip).toHaveLength(state.runner.grip.length - 3);
    expect(result.state.pendingChoice).toBeUndefined();
    const replay = replayEvents(
      state,
      result.state.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  },
);

it("declines the affordable access damage when free prevention leaves only a low-value hit", () => {
  const { state: start } = fixture({ credits: 2 });
  RealEngineFixtureBuilder.forState(start).withRunnerProgramInstalled(240);
  const state = access(start);
  const input = drawInput(state);
  const choice = input.playerView.pendingChoice!;
  expect(input.playerView.own.credits).toBe(2);
  expect(
    choice.options.find((option) => option.id === "pay")?.metadata,
  ).toMatchObject({ creditCost: 2, accessPaymentNoOpCertified: false });
  const decision = chooseAiAction(input);
  const offer = input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  )!;
  const plan = decision.decisionDebug?.planFirstDecision;
  expect(plan?.selectedPlan?.moduleId).toBe("corp.ambush_and_bluff");
  expect(plan?.route).toMatchObject({
    actionId: offer.actionId,
    stateVersion: state.stateVersion,
  });
  expect(decision.selectedChoices).toEqual({
    choiceId: choice.choiceId,
    selectedOptionIds: ["decline"],
  });
  expect(offer.corpAccessDamagePaymentQuote).toMatchObject({
    complete: true,
    outcomes: expect.arrayContaining([
      {
        runnerGripCardsLost: 1,
        runnerInstalledCardsLost: 0,
        runnerCreditsSpent: 0,
        visibleFlatline: false,
      },
    ]),
  });
  const changed = structuredClone(input);
  const changedOffer = changed.legalActions.find(
    (action) => action.actionId === offer.actionId,
  )!;
  const changedQuote = changedOffer.corpAccessDamagePaymentQuote!;
  if (!changedQuote.complete) throw Error("Expected current damage outcomes");
  changedQuote.outcomes[0]!.runnerCreditsSpent++;
  expect(() =>
    selectedChoicesForDecision(
      changed,
      changedOffer,
      {} as never,
      residentPlanPortfolioSnapshot(input),
    ),
  ).toThrow(expect.objectContaining({ code: "window_origin_missing" }));

  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: offer.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: decision.selectedChoices!,
  });
  if (!result.ok) throw new Error(result.error.message);
  expect(result.state.corp.credits).toBe(2);
  expect(result.state.runner.grip).toEqual(state.runner.grip);
  expect(result.state.randomCounter).toBe(state.randomCounter);
  expect(result.state.pendingChoice).toBeUndefined();
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
});

function drawInput(
  state: ReturnType<typeof fixture>["state"],
  deck = corpDeck,
) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "sealed-shipment",
      side: "corp",
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
}

it.each([723, 533, 534, 1167])(
  "uses native pure activated draw %s under Hand with its own amount and full cost",
  (cardId) => {
    const deck = {
      ...corpDeck,
      cards: [
        ...corpDeck.cards,
        { id: 449, quantity: 1 },
        { id: 491, quantity: 1 },
        { id: 533, quantity: 1 },
        { id: 1167, quantity: 1 },
      ],
    };
    const f = fixture(
      { rezzed: cardId === 723, runnerTurn: false, credits: 10 },
      deck,
    );
    const state = f.state,
      source = cardId === 723 ? f.source : putCorpRootInRemote(state, cardId);
    state.cardInstances[source]!.rezzed = true;
    state.cardInstances[source]!.faceup = true;
    for (const [serverId, definitionId] of [
      ["hq", 449],
      ["rd", 491],
    ] as const) {
      const ice = putCorpIceOnServer(state, serverId, definitionId);
      state.cardInstances[ice]!.faceup = true;
      state.cardInstances[ice]!.rezzed = true;
    }
    for (const id of state.corp.hq.splice(0)) {
      state.corp.rd.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    const before = structuredClone(state);
    const input = drawInput(state, deck);
    const draw = input.legalActions.find(
      (a) => a.source === source && a.type === "activated_card_ability",
    )!;
    const amount = cardId === 723 ? 3 : cardId === 1167 ? 1 : 2;
    expect(draw.corpActivatedDrawQuote).toMatchObject({
      complete: true,
      cost: {
        clicks: 1,
        credits: cardId === 534 ? 1 : 0,
        consumesSource: cardId === 723,
      },
    });
    expect(draw.payload).toMatchObject({
      corpZoneTransitionProjectionSourceHqConsumptionCount: 0,
      corpZoneTransitionProjectionNetHqDelta: amount,
    });
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: state.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    });
    const semantic = candidates.find((c) => c.actionId === draw.actionId)!;
    expect(semantic.functionalEffects?.some((e) => e.kind === "damage")).toBe(
      false,
    );
    expect(
      semantic.conditions.some((c) => c.kind === "requires_accessed_card"),
    ).toBe(false);
    if (cardId === 723) {
      expect(
        semantic.cardContextFunctionalEffects?.some((e) => e.kind === "damage"),
      ).toBe(true);
      const reserved = {
        sourceInstanceId: source,
        affordableOrSupportable: true,
        phase: "trigger",
      } as NonNullable<
        Parameters<typeof corpHandArchiveFunctionSignals>[2]
      >[number];
      expect(
        corpHandArchiveFunctionSignals(input, candidates, [reserved]).some(
          (s) => s.actionIds?.includes(draw.actionId),
        ),
      ).toBe(false);
    }
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(decision.actionId).toBe(draw.actionId);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.hand_and_agenda_management");
    expect(plan.selectedStep?.planInstanceId).toBe(plan.leafExecutorInstanceId);
    expect(plan.executionOrigin?.stateVersion).toBe(state.stateVersion);
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId!,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.corp.hq).toHaveLength(amount);
    if (cardId === 1167)
      expect(result.state.corp.hq).toEqual([state.corp.rd.at(-1)!]);
    expect(result.state.corp.archives.includes(source)).toBe(cardId === 723);
    expect(result.state.corp.credits).toBe(
      state.corp.credits - (cardId === 534 ? 1 : 0),
    );
    expect(result.state.corp.clicks).toBe(state.corp.clicks - 1);
    expect(
      replayEvents(before, result.state.eventLog.slice(before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(result.state));
    const offered = buildMatchPlayerOffer(getPlayerView(state, "corp"));
    expect(JSON.stringify(offered)).not.toContain("corpActivatedDrawQuote");
    expect(() =>
      validateCorpActivatedDrawQuote({ ...draw, actionId: "drift" }),
    ).toThrow();
    expect(() =>
      validateCorpActivatedDrawQuote({ ...draw, costs: [{ clicks: 2 }] }),
    ).toThrow();
    const interrupted = {
      ...draw,
      corpActivatedDrawQuote: {
        ...draw.corpActivatedDrawQuote!,
        complete: false as const,
        reason: "activation_cost_response_required" as const,
        privateUnlistedCard: "must-not-cross-dto",
      },
    };
    expect(corpActionZoneTransitionProjectionStatus(interrupted).status).toBe(
      "unknown",
    );
    expect(
      JSON.stringify(validateCorpActivatedDrawQuote(interrupted)),
    ).not.toContain("must-not-cross-dto");
    const unknownInput = structuredClone(input);
    for (const offered of [
      ...unknownInput.legalActions,
      ...unknownInput.playerView.legalActions,
    ])
      if (offered.actionId === draw.actionId)
        offered.corpActivatedDrawQuote = interrupted.corpActivatedDrawQuote;
    resetResidentPlanPortfolioMemory();
    const unknownDecision = chooseAiAction(unknownInput);
    expect(unknownDecision.fallbackUsed || unknownDecision.timeoutUsed).toBe(
      false,
    );
    expect(unknownDecision.actionId).not.toBe(draw.actionId);
    expect(
      unknownDecision.decisionDebug?.planFirstDecision?.dispositions,
    ).toContainEqual(
      expect.objectContaining({
        actionId: draw.actionId,
        disposition: "assessment_unknown",
        evidenceCode: "corp_activated_draw_cost_response_required",
      }),
    );
  },
);

it.each(["deckout", "mandatory_horizon", "full_hq"] as const)(
  "keeps the source when activated draw conflicts with %s",
  (mode) => {
    const { state, source } = fixture({
      rezzed: true,
      runnerTurn: false,
      credits: 10,
    });
    if (mode !== "full_hq") {
      for (const id of state.corp.hq.splice(0)) {
        state.corp.rd.push(id);
        state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      }
      for (const id of state.corp.rd.splice(mode === "deckout" ? 2 : 3)) {
        state.corp.archives.push(id);
        state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
        state.cardInstances[id]!.faceup = true;
      }
    }
    const input = drawInput(state);
    const draw = getLegalActions(state, "corp").find(
      (a) => a.source === source && a.type === "activated_card_ability",
    )!;
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(decision.actionId).not.toBe(draw.actionId);
  },
);

it.each([7, 8])(
  "retains the independent next mandatory gross draw after replacement with %s R&D cards",
  (remaining) => {
    const deck = {
      ...corpDeck,
      cards: [
        ...corpDeck.cards,
        { id: 449, quantity: 1 },
        { id: 491, quantity: 1 },
        { id: 29, quantity: 1 },
      ],
    };
    const { state, source } = fixture(
      { rezzed: true, runnerTurn: false, credits: 10 },
      deck,
    );
    for (const [serverId, definitionId] of [
      ["hq", 449],
      ["rd", 491],
    ] as const) {
      const id = putCorpIceOnServer(state, serverId, definitionId);
      state.cardInstances[id]!.faceup = true;
      state.cardInstances[id]!.rezzed = true;
    }
    const replacement = putCorpRootInRemote(state, 29);
    state.cardInstances[replacement]!.faceup = true;
    state.cardInstances[replacement]!.rezzed = true;
    state.purgeableRunnerVirusCounters = {
      corp: { skivviss: remaining === 7 ? 3 : 0 },
    };
    state.corp.clicks = 2;
    for (const id of state.corp.hq.splice(0)) {
      state.corp.rd.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
    for (const id of state.corp.rd.splice(remaining)) {
      state.corp.archives.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
      state.cardInstances[id]!.faceup = true;
    }
    const input = drawInput(state, deck);
    const draw = input.legalActions.find(
      (a) => a.source === source && a.type === "activated_card_ability",
    )!;
    expect(draw.payload).toMatchObject({
      corpZoneTransitionProjectionGrossDrawCount: 4,
      corpZoneTransitionProjectionNetRdConsumption: 3,
      corpZoneTransitionProjectionMandatoryBaseDrawCountAfter:
        remaining === 7 ? 4 : 1,
      corpZoneTransitionProjectionMandatoryGrossDrawCountAfter:
        remaining === 7 ? 5 : 2,
      corpZoneTransitionProjectionMandatoryVirusDrawCountAfter:
        remaining === 7 ? 3 : 0,
    });
    const decision = chooseAiAction(input);
    if (remaining === 7) {
      const candidates = buildActionSemanticCandidates({
        legalActions: input.legalActions,
        observerSide: "corp",
        stateVersion: state.stateVersion,
        visibleSourceDefinitionsByInstanceId:
          visibleSourceDefinitionsByInstanceId(input.playerView),
        cardSemanticProfilesByDefinitionId:
          buildActionCardSemanticProfilesByDefinitionId(),
      });
      expect(
        corpHandArchiveFunctionSignals(input, candidates).some((s) =>
          s.actionIds?.includes(draw.actionId),
        ),
      ).toBe(false);
      expect(decision.actionId).not.toBe(draw.actionId);
      return;
    }
    expect(decision.actionId).toBe(draw.actionId);
    const initial = structuredClone(state);
    let final = apply(state, "corp", (a) => a.actionId === decision.actionId);
    expect(final.pendingChoice?.source).toMatch(
      /^card_implementation\.strategic_planning_group_draw:/,
    );
    const next = chooseAiAction(drawInput(final, deck));
    expect(next.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
      "corp.hand_and_agenda_management",
    );
    const result = applyAction(final, {
      matchId: final.matchId,
      side: "corp",
      actionId: next.actionId!,
      clientKnownStateVersion: final.stateVersion,
      selectedChoices: next.selectedChoices!,
    });
    if (!result.ok) throw Error(result.error.message);
    final = result.state;
    expect(final.corp.hq).toHaveLength(3);
    expect(final.corp.rd).toHaveLength(5);
    expect(
      replayEvents(initial, final.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(final));
  },
);
