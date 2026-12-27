import { corpGeneralCredits } from "../plans/corp-credit-obligation";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../engine/src/test-fixtures/index-test-helpers";
import { corpMissingConcreteDefenseDrawNeed } from "./corp-economy/corp-defensive-draw";
import { corpContext } from "./plan-first/corp";
import { domain } from "../plans/corp-core-module-support";
import { economyModule } from "../corp/economy/economy-plan-module";
import { apply as applyWithChoice, assertReplay } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { expectCurrentPlanBinding } from "../test-fixtures/current-plan-binding.test-support";
import { planInstanceIdForProposal } from "../plans/plan-instance";
import {
  applyAction,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  quoteCorpRestrictedCreditRoute,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  CURRENT_RULES_BASELINE,
  type AiDecisionInput,
  type DeckDefinition,
  type GameState,
  type LegalAction,
  type CorpRestrictedCreditRouteRequest,
} from "@netgrid/shared";
import { afterEach, describe, expect, it } from "vitest";
import {
  installRunnerHardwareForTest,
  installRunnerResourceForTest,
  moveCorpCardToHq,
  scoreCorpAgendaForTest,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseCorpAction } from "../index";
import { buildPlanningRulesContext, buildPlanningStateIdentity } from "../plans/turn-planning-contracts";
import { applyCertifiedTurnProjectionDelta, buildProjectedDecisionFrame,
  certifiedTurnProjectionDeltaFromCandidate } from "../plans/turn-projection";
import { candidatePreservesMandatoryCreditObligation } from "../plans/turn-remainder-search";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import standardDeckCatalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { corpRestrictedRezDefenseSignals } from "../corp/defense/corp-restricted-rez-defense";
import { allocateCorpCentralDefenseFromAiFacts } from "../corp/defense/corp-central-defense-facts-adapter";
import { withDecisionDerivedCache } from "../decision-derived-cache";
import {
  corpPayoutExpiresUnused,
  corpRestrictedRezPreparationCandidates,
  hasSingleStoredRezPayment,
  storedCorpRestrictedRezCredits,
} from "./corp-restricted-credit-reserve";
import { corpFundedCentralProtectionReserve } from "../corp/defense/corp-server-protection-reserve";

const CONTRACT = 117;
const WALL = 491;
const CAMPAIGN = 549;
const OPERATION = 514;
const ORIGINAL_ENTRY = standardDeckCatalog.decks.find(
  (deck) =>
    deck.standardDeckId ===
    "standard_proteus_corp_hidden_node_control_2026_05_25",
)!;
const ORIGINAL_DECK: DeckDefinition = {
  id: ORIGINAL_ENTRY.standardDeckId,
  name: ORIGINAL_ENTRY.name,
  side: "corp",
  identity: ORIGINAL_ENTRY.identityCardId,
  cards: ORIGINAL_ENTRY.cards.map((card) => ({
    id: card.cardId,
    quantity: card.quantity,
  })),
};
const CORP_DECK: DeckDefinition = {
  ...DEMO_DECKS.demo_corp_001,
  id: "restricted-credit-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: CONTRACT, quantity: 1 },
    { id: WALL, quantity: 1 },
    { id: CAMPAIGN, quantity: 1 },
    { id: OPERATION, quantity: 1 },
  ],
};

describe("Corp restricted install/rez credit real-Engine capability", () => {
  afterEach(resetResidentPlanPortfolioMemory);

  it.each([[0, 1], [1, 1], [1, 2]] as const)(
    "funds the turn deadline from free credits only (free %i, due %i)",
    (free, due) => {
      const state = preparedOriginalCorp();
      state.corp.credits = free;
      state.corp.clicks = 1;
      state.activeObligationDebtCount = due;
      const source = contractId(state);
      state.cardInstances[source]!.advancementCounters = 1;
      const paid = apply(state, getLegalActions(state, "corp").find(
        (a) => a.type === "activated_card_ability" && a.source === source,
      )!);
      const input = decisionInput(paid, ORIGINAL_DECK);
      expect(input.playerView.own).toMatchObject({
        credits: free + 3, installRezOnlyCredits: 3,
        corpEndTurnCreditObligation: { creditsDue: due },
      });
      const { action, plan, root } = expectCurrentPlanBinding(
        input, chooseCorpAction(input), { root: "corp.economy" },
      );
      expect(action.type).toBe("gain_credit");
      if (free < due) {
        expect(plan.priority).toMatchObject({ effectiveClass: "P1" });
        expect(root.moduleState).toMatchObject({
          signal: {
            kind: "reserve", gap: due - free, targetCredits: due,
            mandatoryCreditObligation: { creditsDue: due, stateVersion: paid.stateVersion },
            fundingRouteAssessment: {
              headActionId: action.actionId,
              fundingProgress: { projectedCredits: free + 1, targetCredits: due },
            },
          },
        });
        const lost = apply(paid, input.legalActions.find((a) => a.type === "end_turn")!);
        expect(lost.winner).toBe("runner");
        assertReplay(state, lost);
      } else {
        expect(plan.priority).not.toMatchObject({ effectiveClass: "P1" });
      }
      const funded = apply(paid, action);
      const after = apply(funded, getLegalActions(funded, "corp").find((a) => a.type === "end_turn")!);
      expect(after.winner).toBeNull();
      expect(after.corp.credits).toBe(free + 1 - due);
      expect(after.corpTemporaryInstallRezCredits).toBeUndefined();
      assertReplay(state, after);
    },
  );

  it.each([[64, 1], [64, 2], [60, 1], [60, 2]] as const)(
    "preserves the last general credit before advancing agenda %i with %i free",
    (agenda, free) => {
      const state = preparedOriginalCorp();
      RealEngineFixtureBuilder.forState(state).withCorpRemoteRoot("r2", agenda, 3);
      state.corp.credits = free;
      state.corp.clicks = 1;
      state.activeObligationDebtCount = 1;
      const source = contractId(state);
      state.cardInstances[source]!.advancementCounters = 1;
      const paid = apply(state, getLegalActions(state, "corp").find(
        (a) => a.type === "activated_card_ability" && a.source === source,
      )!);
      const input = decisionInput(paid, ORIGINAL_DECK);
      expect(input.playerView.own.installRezOnlyCredits).toBe(3);
      expect(corpGeneralCredits(input.playerView.own)).toBe(free);
      expect(input.legalActions.some((a) => a.type === "advance_card")).toBe(true);
      let current = paid;
      for (const type of free === 1
        ? ["gain_credit", "end_turn"]
        : ["advance_card", "score_agenda", "end_turn"]) {
        const view = decisionInput(current, ORIGINAL_DECK);
        const decision = chooseCorpAction(view);
        const action = view.legalActions.find((a) => a.actionId === decision.actionId)!;
        expect(action.type).toBe(type);
        current = apply(current, action);
      }
      expect(current.winner).toBeNull();
      expect(current.activeSide).toBe("runner");
      expect(current.corpTemporaryInstallRezCredits).toBeUndefined();
      assertReplay(state, current);
    },
  );

  it("spends only the install pool on HQ and still pays the general deadline", () => {
    const state = preparedInstallWindow();
    state.corp.credits = 1;
    state.corp.clicks = 1;
    state.activeObligationDebtCount = 1;
    const paid = apply(state, getLegalActions(state, "corp").find(
      (a) => a.type === "activated_card_ability" && a.source === contractId(state),
    )!);
    const input = decisionInput(paid);
    const install = hqInstall(paid)!;
    const candidate = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: input.playerView.stateVersion,
    }).find(
      (c) => c.actionId === install.actionId,
    )!;
    const frame = buildProjectedDecisionFrame({
      input,
      stateIdentity: buildPlanningStateIdentity(input),
      turnKey: "corp:1",
      rulesContext: buildPlanningRulesContext({
        rulesBaseline: CURRENT_RULES_BASELINE,
        formatProfileId: "unlimited",
        cardPoolSnapshotId: "test-corp-payment",
      }),
    });
    const delta = certifiedTurnProjectionDeltaFromCandidate({ frame, candidate });
    expect(delta.installRezCreditsSpent).toBe(1);
    expect(candidatePreservesMandatoryCreditObligation(
      candidate, frame.ownCredits.minimum, 0, undefined, undefined,
      { due: 1, restricted: frame.installRezOnlyCredits!, spent: delta.installRezCreditsSpent! },
    )).toBe(true);
    const projected = applyCertifiedTurnProjectionDelta(frame, delta);
    const installed = apply(paid, install);
    expect(projected.ownCredits.minimum).toBe(installed.corp.credits);
    expect(projected.installRezOnlyCredits).toBe(installed.corpTemporaryInstallRezCredits?.remaining);
    expect(projected.installRezOnlyCredits).toBe(2);
    expect(corpGeneralCredits(input.playerView.own)).toBe(1);
    expect(corpGeneralCredits(getPlayerView(installed, "corp").own)).toBe(1);
    expect(() => applyCertifiedTurnProjectionDelta(frame, {
      ...delta, installRezCreditsSpent: 4,
    })).toThrow(/invalid_install_rez_credit_payment/);
    const end = apply(installed, getLegalActions(installed, "corp").find((a) => a.type === "end_turn")!);
    expect(end.winner).toBeNull();
    expect(end.corp.credits).toBe(0);
    assertReplay(state, end);
  });

  it("does not admit a zero-click terminal funding need without an executable head", () => {
    const state = preparedOriginalTerminalReserve(3, 0);
    const input = decisionInput(state, ORIGINAL_DECK);
    const decision = chooseCorpAction(input);
    const { action, root, executor, plan } = expectCurrentPlanBinding(
      input,
      decision,
      { root: "corp.complete_turn" },
    );
    expect(input.legalActions).toHaveLength(1);
    expect(executor.instanceId).toBe(root.instanceId);
    expect(plan.selectedPlan?.moduleId).toBe("corp.complete_turn");
    expect(action).toMatchObject({
      type: "end_turn",
      side: "corp",
      source: "game_rule",
      costs: [],
    });
    const after = apply(state, action);
    expect(after.activeSide).toBe("runner");
    expect(after.corp.credits).toBe(state.corp.credits);
    expect(after.cardInstances[contractId(state)]!.advancementCounters).toBe(0);
  });

  it.each([1, 2])("preserves %i stored counters when every payout prefix expires unused", (count) => {
    const state = preparedOriginalTerminalReserve(3, 0);
    const source = contractId(state);
    state.cardInstances[source]!.advancementCounters = count;
    const before = hashState(state);
    const input = decisionInput(state, ORIGINAL_DECK);
    const payout = input.legalActions.find((a) => a.source === source)!;
    const exit = input.legalActions.find((a) => a.type === "end_turn")!;
    expect(input.legalActions).toHaveLength(2);
    expect(exit.corpTurnCompletionQuote?.payoutOnly).toEqual({
      actionId: payout.actionId, source, ability: payout.abilityRef!.sourceAbilityId,
      counters: count, creditsPerCounter: 3,
    });
    expect(hashState(state)).toBe(before);
    const twin = structuredClone(state);
    twin.runner.stack.reverse();
    expect(decisionInput(twin, ORIGINAL_DECK).legalActions).toEqual(input.legalActions);
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(state, side);
      expect(view.legalActions.some((a) => a.corpTurnCompletionQuote)).toBe(false);
      if (side === "corp") view.legalActions = input.legalActions;
      expect(JSON.stringify(buildMatchPlayerOffer(view))).not.toContain("payoutOnly");
    }
    const clean = buildAiDecisionInputDto(input);
    const decision = chooseCorpAction(input);
    const { action } = expectCurrentPlanBinding(input, decision, { root: "corp.complete_turn" });
    expect(action.actionId).toBe(exit.actionId);
    expect(decision.decisionDebug?.planFirstDecision?.dispositions).toContainEqual({
      actionId: payout.actionId, disposition: "explicitly_nonproductive",
      ownerModuleId: "corp.economy", evidenceCode: "corp_restricted_credit_expires_unused",
    });
    const after = apply(structuredClone(state), action);
    expect(after.cardInstances[source]!.advancementCounters).toBe(count);
    expect(after.activeSide).toBe("runner");
    assertReplay(state, after);

    // Check actual expiry at every prefix, including the last withdrawal.
    let paid = structuredClone(state);
    for (let i = 1; i <= count; i++) {
      paid = apply(paid, getLegalActions(paid, "corp").find((a) => a.source === source)!);
      expect(paid.corp.credits).toBe(3 + 3 * i);
      if (i < count) {
        const partiallyPaid = decisionInput(paid, ORIGINAL_DECK);
        expect(partiallyPaid.playerView.own.installRezOnlyCredits).toBe(3 * i);
        const choice = chooseCorpAction(partiallyPaid);
        expect(expectCurrentPlanBinding(partiallyPaid, choice, {
          root: "corp.complete_turn",
        }).action.type).toBe("end_turn");
      }
      const ended = apply(structuredClone(paid), getLegalActions(paid, "corp").find(
        (a) => a.type === "end_turn",
      )!);
      expect(ended.corp.credits).toBe(3);
      expect(ended.corpTemporaryInstallRezCredits).toBeUndefined();
      assertReplay(state, ended);
    }
    const offer = clean.legalActions.find((a) => a.actionId === payout.actionId)!;
    expect(corpPayoutExpiresUnused(clean, offer)).toBe(true);
    for (const change of [
      { actionId: "foreign" }, { source: "foreign" }, { ability: 9999 },
      { counters: count + 1 }, { creditsPerCounter: 2 },
    ]) {
      const altered = structuredClone(clean);
      const end = altered.legalActions.find((a) => a.type === "end_turn")!;
      Object.assign(end.corpTurnCompletionQuote!.payoutOnly!, change);
      expect(corpPayoutExpiresUnused(altered, offer)).toBe(false);
    }
    const stale = structuredClone(clean);
    stale.playerView.stateVersion++;
    expect(corpPayoutExpiresUnused(stale, offer)).toBe(false);
    delete exit.corpTurnCompletionQuote!.payoutOnly;
    expect(corpPayoutExpiresUnused(input, payout)).toBe(false);
  });

  it("keeps a consumer reached only after the second payout open at zero clicks", () => {
    const state = preparedEconomyWindow();
    state.corp.credits = 0;
    state.corp.clicks = 0;
    const source = contractId(state);
    state.cardInstances[source]!.advancementCounters = 2;
    const input = decisionInput(state);
    expect(input.legalActions).toHaveLength(2);
    const end = input.legalActions.find((a) => a.type === "end_turn")!;
    expect(end.corpTurnCompletionQuote?.transition).toBe("runner_turn_start");
    expect(end.corpTurnCompletionQuote?.payoutOnly).toBeUndefined();
    const [funding] = input.corpRestrictedCreditRouteQuotes!;
    expect(funding).toMatchObject({ payoutCount: 2, consumer: { actionType: "rez_card" } });
    let next = structuredClone(state);
    for (let i = 0; i < 2; i++) {
      expect(getLegalActions(next, "corp").some((a) => a.type === "rez_card")).toBe(false);
      next = apply(next, getLegalActions(next, "corp").find((a) => a.source === source)!);
    }
    next = apply(next, getLegalActions(next, "corp").find(
      (a) => a.type === "rez_card" && a.source === funding!.consumer.sourceCardInstanceId,
    )!);
    expect(next.cardInstances[funding!.consumer.sourceCardInstanceId]!.rezzed).toBe(true);
    assertReplay(state, next);
  });

  it.each([false, true])("stops the exit quote before deferred damage with a draw reward %s", (reward) => {
    const deck: DeckDefinition = {
      ...CORP_DECK,
      cards: [...CORP_DECK.cards, { id: 724, quantity: 1 }, { id: 505, quantity: 1 }],
    };
    const game = createGameAfterSetup({
      seed: "bank-end-damage", corpDeck: deck,
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 1049, quantity: 1 }, { id: 732, quantity: 1 }],
      },
    });
    const state = apply(game, getLegalActions(game, "corp").find((a) => a.type === "mandatory_draw")!);
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpRemoteRoot("r1", CONTRACT, 1, { faceup: true, rezzed: true })
      .withCorpCredits(10);
    scoreCorpAgendaForTest(state, 724);
    state.runner.tags = 1;
    state.corp.clicks = 1;
    installRunnerHardwareForTest(state, 1049);
    if (reward) installRunnerResourceForTest(state, 732);
    const operation = moveCorpCardToHq(state, 505);
    const due = apply(state, getLegalActions(state, "corp").find(
      (a) => a.type === "play_operation" && a.source === operation,
    )!);
    const input = decisionInput(due, deck);
    expect(input.playerView.deferredRunnerDamage?.amount).toBe(2);
    expect(input.legalActions).toHaveLength(2);
    const end = input.legalActions.find((a) => a.type === "end_turn")!;
    expect(end.corpTurnCompletionQuote).toEqual({
      actionId: end.actionId, stateVersion: due.stateVersion, transition: "engine_continuation",
    });
    const paid = apply(due, input.legalActions.find((a) => a.source === contractId(due))!);
    const after = apply(paid, getLegalActions(paid, "corp").find((a) => a.type === "end_turn")!);
    expect(after.activeSide).toBe("runner");
    if (reward) {
      expect(after.pendingChoice?.source).toBe("damage.first_suffered_draw");
      expect(after.turnSerial).toBe(due.turnSerial);
      expect(after.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    } else {
      expect(after.turnSerial).toBe(due.turnSerial! + 1);
      expect(after.corpTemporaryInstallRezCredits).toBeUndefined();
    }
    assertReplay(state, after);
  });

  it("completes a profitable unrezzed bank prefix for the exact Defense consumer", () => {
    let state = preparedOriginalTerminalReserve(3, 1);
    const source = state.cardInstances[contractId(state)]!;
    source.rezzed = false;
    source.faceup = false;
    source.advancementCounters = 1;
    const before = hashState(state);
    const firstInput = decisionInput(state, ORIGINAL_DECK);
    expect(preparationsForOriginal(firstInput)).toMatchObject([
      {
        setupRoute: {
          headKind: "advance_card",
          setupCredits: 3,
          setupClicks: 1,
          targetCounters: 2,
          remainingGeneralCredits: 0,
        },
      },
    ]);
    expect(hashState(state)).toBe(before);
    for (const type of ["advance_card", "rez_card"]) {
      const input = decisionInput(state, ORIGINAL_DECK);
      const decision = chooseCorpAction(input);
      const head = input.legalActions.find(
        (action) => action.actionId === decision.actionId,
      )!;
      expect(
        head,
        JSON.stringify(decision.decisionDebug?.planFirstDecision),
      ).toMatchObject({ type, source: source.instanceId });
      expect(
        decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe("corp.economy");
      expect(
        decision.decisionDebug?.planFirstDecision?.portfolio.find(
          (instance) =>
            instance.instanceId ===
            decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
        )?.moduleId,
      ).toBe("corp.defend_servers");
      state = apply(state, head);
    }
    expect(state.corp.credits).toBe(0);
    expect(state.cardInstances[source.instanceId]).toMatchObject({
      rezzed: true,
      advancementCounters: 2,
    });
    expect(
      preparationsForOriginal(decisionInput(state, ORIGINAL_DECK)),
    ).toEqual([]);
    state = apply(
      state,
      getLegalActions(state, "corp").find(
        (action) => action.type === "end_turn",
      )!,
    );
    state = apply(
      state,
      getLegalActions(state, "runner").find(
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "rd",
      )!,
    );
    const target = state.run!.approachedIceId!;
    expect(state.cardInstances[target]!.definitionId).toBe(91);
    for (const type of [
      "activated_card_ability",
      "activated_card_ability",
      "rez_ice",
    ]) {
      const input = decisionInput(state, ORIGINAL_DECK);
      const decision = chooseCorpAction(input);
      const head = input.legalActions.find(
        (action) => action.actionId === decision.actionId,
      )!;
      expect(
        head.type,
        JSON.stringify(decision.decisionDebug?.planFirstDecision),
      ).toBe(type);
      expect(head.source).toBe(type === "rez_ice" ? target : source.instanceId);
      state = apply(state, head);
    }
    expect(state.cardInstances[target]!.rezzed).toBe(true);
    expect(state.cardInstances[source.instanceId]!.advancementCounters).toBe(0);
    expect(state.corp.credits).toBe(0);
  });

  it("rejects an unprofitable initial investment and a stale setup quote", () => {
    const state = preparedOriginalTerminalReserve(5, 3);
    const source = state.cardInstances[contractId(state)]!;
    source.rezzed = false;
    source.faceup = false;
    expect(
      preparationsForOriginal(decisionInput(state, ORIGINAL_DECK)),
    ).toEqual([]);
    source.advancementCounters = 1;
    state.corp.credits = 3;
    const input = decisionInput(state, ORIGINAL_DECK);
    expect(preparationsForOriginal(input)).toHaveLength(1);
    contractCard(input).restrictedCreditBankQuote!.expiresAtStateVersion--;
    expect(preparationsForOriginal(input)).toEqual([]);
  });

  it.each([
    { credits: 4, clicks: 1 },
    { credits: 3, clicks: 2 },
  ])(
    "reloads an exhausted rezzed Contract for a finite terminal rez need and converts it next turn ($credits credits)",
    ({ credits, clicks }) => {
      const state = preparedOriginalTerminalReserve(credits, clicks);
      const input = decisionInput(state, ORIGINAL_DECK);
      expect(input.playerView.opponent.agendaPoints).toBe(6);
      const allocation = allocateCorpCentralDefenseFromAiFacts({ input });
      expect(allocation).toMatchObject({
        status: "known",
        selectedServerId: "rd",
      });
      const choice = chooseCorpAction(input);
      const head = input.legalActions.find(
        (action) => action.actionId === choice.actionId,
      )!;
      expect(
        head,
        JSON.stringify(choice.decisionDebug?.planFirstDecision),
      ).toMatchObject({ type: "advance_card", source: contractId(state) });
      expect(
        choice.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe("corp.economy");
      expect(
        choice.decisionDebug?.planFirstDecision?.portfolio.find(
          (instance) =>
            instance.instanceId ===
            choice.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
        )?.moduleId,
      ).toBe("corp.defend_servers");
      let next = apply(state, head);
      expect(next.corp.credits).toBe(credits - 1);
      expect(next.cardInstances[contractId(state)]!.advancementCounters).toBe(
        1,
      );
      if (credits === 3) {
        const followupInput = decisionInput(next, ORIGINAL_DECK);
        const followup = chooseCorpAction(followupInput);
        const followupHead = followupInput.legalActions.find(
          (action) => action.actionId === followup.actionId,
        )!;
        expect(
          followupHead.type,
          JSON.stringify(followup.decisionDebug?.planFirstDecision),
        ).toBe("gain_credit");
        expect(
          followup.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
        ).toBe(choice.decisionDebug?.planFirstDecision?.rootPlanInstanceId);
        next = apply(next, followupHead);
        expect(next.corp.credits).toBe(3);
        expect(next.cardInstances[contractId(state)]!.advancementCounters).toBe(
          1,
        );
      }
      next = apply(
        next,
        getLegalActions(next, "corp").find(
          (action) => action.type === "end_turn",
        )!,
      );
      next = apply(
        next,
        getLegalActions(next, "runner").find(
          (action) =>
            action.type === "start_run" && action.payload?.serverId === "rd",
        )!,
      );
      const fundingInput = decisionInput(next, ORIGINAL_DECK);
      const funding = chooseCorpAction(fundingInput);
      expect(funding.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
        choice.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
      );
      const payout = fundingInput.legalActions.find(
        (action) => action.actionId === funding.actionId,
      )!;
      expect(payout.source).toBe(contractId(state));
      expect(payout.payload?.restrictedCreditGainComplete).toBe(true);
      next = apply(next, payout);
      const rezInput = decisionInput(next, ORIGINAL_DECK);
      const rez = chooseCorpAction(rezInput);
      const rezHead = rezInput.legalActions.find(
        (action) => action.actionId === rez.actionId,
      )!;
      expect(rezHead).toMatchObject({type:"rez_ice", source:next.run!.approachedIceId});
      next = apply(next, rezHead);
      expect(next.cardInstances[rezHead.source]!.rezzed).toBe(true);
      expect(next.corp.credits).toBe(0);
      expect(next.cardInstances[contractId(state)]!.advancementCounters).toBe(
        0,
      );
    },
  );

  it("stops loading when one stored counter already closes the bound reserve", () => {
    const state = preparedOriginalTerminalReserve(4, 3);
    const input = decisionInput(state, ORIGINAL_DECK);
    const first = chooseCorpAction(input);
    const head = input.legalActions.find(
      (action) => action.actionId === first.actionId,
    )!;
    expect(head).toMatchObject({
      type: "advance_card",
      source: contractId(state),
    });
    const next = apply(state, head);
    const nextInput = decisionInput(next, ORIGINAL_DECK);
    const nextChoice = chooseCorpAction(nextInput);
    const nextHead = nextInput.legalActions.find(
      (action) => action.actionId === nextChoice.actionId,
    )!;
    expect(
      nextHead.type === "advance_card" && nextHead.source === contractId(state),
    ).toBe(false);
    expect(preparationsForOriginal(nextInput)).toEqual([]);
    expect(
      nextChoice.decisionDebug?.planFirstDecision?.selectedStep?.needId ?? "",
    ).not.toContain("defense-reserve:");
  });

  it.each([0, 1])("keeps the original defense reserve bound after preparation with debt %i", (debt) => {
    const before = preparedOriginalTerminalReserve(3, 2);
    if (debt)
      before.actionEconomy = {
        ...before.actionEconomy,
        corpCreditForfeitDebt: { remaining: debt },
      };
    // Controlled native preparation. The subsequent decision is free.
    const state = apply(before, getLegalActions(before, "corp").find(
      (a) => a.type === "advance_card" && a.source === contractId(before),
    )!);
    const input = decisionInput(state, ORIGINAL_DECK);
    const context = corpContext(input, buildActionSemanticCandidates(input), undefined, undefined);
    const signal = domain(context).economyNeeds.find(
      (s) => s.kind === "parent_funding" && s.incrementalDefenseReserve?.serverId === "rd",
    );
    if (signal?.kind !== "parent_funding") throw Error("Missing R&D reserve");
    const basic = input.legalActions.find((a) => a.type === "gain_credit")!;
    expect(signal.actionIds).toEqual(debt ? [] : [basic.actionId]);
    expect(signal.fundingRouteAssessment).toMatchObject({
      status: debt ? "uncovered" : "covered_guaranteed",
      fundingProgress: { targetCredits: 3, projectedCredits: 3 - debt },
    });
    const owner = economyModule();
    const proposal = () => owner.discover(context).find((p) => p.dedupeKey === signal.needId);
    expect(proposal()).toMatchObject({
      initialViability: debt ? "blocked" : "ready",
      parentNeedId: signal.parentNeedId,
    });
    const decision = chooseCorpAction(input);
    const { action, executor } = expectCurrentPlanBinding(input, decision,
      debt ? { root: expect.any(String) } : { root: "corp.defend_servers", executor: "corp.economy" },
    );
    const fundingId = planInstanceIdForProposal({ moduleId: "corp.economy", dedupeKey: signal.needId });
    if (debt) expect(executor.instanceId).not.toBe(fundingId);
    else {
      expect(executor.instanceId).toBe(fundingId);
      expect(action.actionId).toBe(basic.actionId);
    }
    assertReplay(before, apply(state, action));
    if (!debt) return;
    const original = signal.fundingRouteAssessment!;
    signal.fundingRouteAssessment = { ...original, status: "search_incomplete" };
    expect(proposal()?.initialViability).toBe("blocked");
    for (const change of [
      { headActionId: basic.actionId },
      { routeId: "other-defense:uncovered" },
      { reliability: "guaranteed" as const },
      { fundingProgress: { targetCredits: 3, projectedCredits: 3 } },
      { status: "covered_guaranteed" as const },
      { fundingProgress: { targetCredits: 4, projectedCredits: 2 } },
    ]) {
      signal.fundingRouteAssessment = { ...original, ...change };
      expect(proposal).toThrow(/missing_plan_module_coverage/);
    }
    delete signal.fundingRouteAssessment;
    expect(proposal).toThrow(/missing_plan_module_coverage/);
    signal.fundingRouteAssessment = original;
    signal.parentPlanModuleId = "corp.punish_campaign";
    expect(proposal).toThrow(/missing_plan_module_coverage/);
    signal.parentPlanModuleId = "corp.defend_servers";
    signal.parentNeedId = "foreign";
    expect(proposal).toThrow(/missing_plan_module_coverage/);
  });

  it.each([
    [3, 2, 0, 6], [3, 2, 1, 5], [3, 3, 1, 6], [3, 3, 2, 5], [4, 1, 1, 6],
  ])("prices restricted preparation at %i credits, %i clicks and %i debt", (credits, clicks, debt, total) => {
    const state = preparedOriginalTerminalReserve(credits, clicks);
    if (debt)
      state.actionEconomy = {
        ...state.actionEconomy,
        corpCreditForfeitDebt: { remaining: debt },
      };
    const input = decisionInput(state, ORIGINAL_DECK);
    const contract = contractId(state);
    const advance = input.legalActions.find((a) =>
      a.type === "advance_card" && a.source === contract,
    )!;
    // Controlled line through the Runner's actual approach. The restricted
    // withdrawal funds only the rez, even if a general debt is still open.
    let next = apply(structuredClone(state), advance);
    for (let click = 1; click < clicks; click++)
      next = apply(next, getLegalActions(next, "corp").find((a) => a.type === "gain_credit")!);
    expect(next.corp.credits).toBe(total - 3);
    next = apply(next, getLegalActions(next, "corp").find((a) => a.type === "end_turn")!);
    next = apply(next, getLegalActions(next, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    )!);
    next = apply(next, getLegalActions(next, "corp").find(
      (a) => a.source === contract && a.payload?.restrictedCreditGainComplete === true,
    )!);
    expect(next.corp.credits).toBe(total);
    const rez = getLegalActions(next, "corp").find(
      (a) => a.type === "rez_ice" && a.source === next.run!.approachedIceId,
    );
    expect(!!rez).toBe(total === 6);
    if (rez) {
      next = apply(next, rez);
      expect(next.cardInstances[rez.source]!.rezzed).toBe(true);
      expect(next.corp.credits).toBe(0);
    }
    assertReplay(state, next);
    const preparations = preparationsForOriginal(input);
    expect(preparations.map((p) => p.actionId)).toEqual(rez ? [advance.actionId] : []);
    const decision = chooseCorpAction(input);
    const { action: head } = expectCurrentPlanBinding(input, decision,
      rez ? { root: "corp.defend_servers", executor: "corp.economy" } : { root: expect.any(String) },
    );
    expect(head.actionId === advance.actionId).toBe(!!rez);
    assertReplay(state, apply(structuredClone(state), head));
  });

  it.each([
    { credits: 5, clicks: 1, debt: 0, active: true, basic: 6 },
    { credits: 5, clicks: 1, debt: 1, active: true, basic: 5 },
    { credits: 4, clicks: 2, debt: 0, active: false, basic: 6 },
    { credits: 4, clicks: 2, debt: 1, active: false, basic: 5 },
    { credits: 5, clicks: 2, debt: 1, active: false, basic: 6 },
    { credits: 5, clicks: 2, debt: 2, active: false, basic: 5 },
  ])("compares setup to the same $clicks clicks at $credits credits and $debt debt", ({
    credits, clicks, debt, active, basic,
  }) => {
    const state = preparedOriginalTerminalReserve(credits, clicks);
    const contract = contractId(state);
    if (!active)
      Object.assign(state.cardInstances[contract]!, { rezzed: false, faceup: false });
    if (debt)
      state.actionEconomy = {
        ...state.actionEconomy,
        corpCreditForfeitDebt: { remaining: debt },
      };
    const input = decisionInput(state, ORIGINAL_DECK);
    let cash = structuredClone(state);
    let setup = structuredClone(state);
    for (let i = 0; i < clicks; i++) {
      cash = apply(cash, getLegalActions(cash, "corp").find((a) => a.type === "gain_credit")!);
      setup = apply(setup, getLegalActions(setup, "corp").find(
        (a) => a.type === "advance_card" && a.source === contract,
      )!);
    }
    expect(cash.corp.credits).toBe(basic);
    assertReplay(state, cash);
    if (!active)
      setup = apply(setup, getLegalActions(setup, "corp").find(
        (a) => a.type === "rez_card" && a.source === contract,
      )!);
    setup = apply(setup, getLegalActions(setup, "corp").find((a) => a.type === "end_turn")!);
    setup = apply(setup, getLegalActions(setup, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    )!);
    for (let i = 0; i < clicks; i++)
      setup = apply(setup, getLegalActions(setup, "corp").find(
        (a) => a.source === contract && a.payload?.restrictedCreditGainComplete === true,
      )!);
    const target = setup.run!.approachedIceId!;
    setup = apply(setup, getLegalActions(setup, "corp").find(
      (a) => a.type === "rez_ice" && a.source === target,
    )!);
    expect(setup.cardInstances[target]!.rezzed).toBe(true);
    assertReplay(state, setup);

    // Only the six credits needed by this ICE count. No preference over
    // other funding offers follows from beating the basic action.
    const options = preparationsForOriginal(input);
    if (basic < 6) {
      expect(options).toMatchObject([{
        targetIceInstanceId: target, capacityGain: 6 - credits,
        remainingGeneralCreditGap: 0,
      }]);
      expect(options[0]!.setupRoute?.setupClicks ?? options[0]!.clickCost).toBe(clicks);
      const missing = structuredClone(input);
      missing.legalActions = missing.legalActions.filter((a) => a.type !== "gain_credit");
      expect(preparationsForOriginal(missing)).toEqual([]);
    } else {
      expect(options).toEqual([]);
    }
    const choosesSetup = credits === 4 && debt === 1;
    const { action, root, executor } = expectCurrentPlanBinding(input, chooseCorpAction(input),
      choosesSetup ? { root: "corp.defend_servers", executor: "corp.economy" } : { root: expect.any(String) },
    );
    if (choosesSetup) {
      const context = corpContext(input, buildActionSemanticCandidates(input), undefined, undefined);
      const needId = `defense-reserve:rd:${target}`;
      const signal = domain(context).economyNeeds.find((need) => need.needId === needId);
      expect(signal).toMatchObject({
        kind: "parent_funding",
        parentPlanInstanceId: root.instanceId,
        incrementalDefenseReserve: { serverId: "rd", iceInstanceId: target, targetCredits: 6 },
        restrictedCreditPreparations: options,
      });
      expect(executor.instanceId).toBe(planInstanceIdForProposal({
        moduleId: "corp.economy", dedupeKey: needId,
      }));
      expect(action).toMatchObject({
        actionId: options[0]!.actionId, source: contract, type: "advance_card",
      });
    }
    assertReplay(state, apply(structuredClone(state), action));
  });

  it.each([0, 1])("binds two existing counters to the same eight-credit rez with debt %i", (debt) => {
    const state = preparedOriginalTerminalReserve(1, 1, 98);
    const contract = contractId(state);
    state.cardInstances[contract]!.advancementCounters = 2;
    if (debt)
      state.actionEconomy = {
        ...state.actionEconomy,
        corpCreditForfeitDebt: { remaining: debt },
      };
    const input = decisionInput(state, ORIGINAL_DECK);
    const basic = input.legalActions.find((a) => a.type === "gain_credit")!;
    let next = apply(structuredClone(state), basic);
    next = apply(next, getLegalActions(next, "corp").find((a) => a.type === "end_turn")!);
    next = apply(next, getLegalActions(next, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    )!);
    const ice = next.run!.approachedIceId!;
    for (let i = 0; i < 2; i++)
      next = apply(next, getLegalActions(next, "corp").find(
        (a) => a.source === contract && a.payload?.restrictedCreditGainComplete === true,
      )!);
    expect(next.corp.credits).toBe(8 - debt);
    const rez = getLegalActions(next, "corp").find(
      (a) => a.type === "rez_ice" && a.source === ice,
    );
    expect(!!rez).toBe(!debt);
    if (rez) next = apply(next, rez);
    assertReplay(state, next);

    const context = corpContext(input, buildActionSemanticCandidates(input), undefined, undefined);
    const needId = `defense-reserve:rd:${ice}`;
    const signal = domain(context).economyNeeds.find((need) => need.needId === needId);
    expect(signal).toMatchObject({
      kind: "parent_funding",
      parentPlanModuleId: "corp.defend_servers",
      incrementalDefenseReserve: { serverId: "rd", iceInstanceId: ice, targetCredits: 2 },
      fundingRouteAssessment: {
        status: debt ? "uncovered" : "covered_guaranteed",
        fundingProgress: { targetCredits: 2, projectedCredits: 2 - debt },
      },
    });
    const funding = economyModule().discover(context).find((p) => p.dedupeKey === needId);
    expect(funding?.initialViability).toBe(debt ? "blocked" : "ready");
    const { action, executor } = expectCurrentPlanBinding(input, chooseCorpAction(input),
      debt ? { root: expect.any(String) } : { root: "corp.defend_servers", executor: "corp.economy" },
    );
    const id = planInstanceIdForProposal({ moduleId: "corp.economy", dedupeKey: needId });
    expect(executor.instanceId === id).toBe(!debt);
    if (!debt) expect(action.actionId).toBe(basic.actionId);
    assertReplay(state, apply(structuredClone(state), action));
  });

  it("requires a finite useful capacity delta, exact source, and enough remaining clicks", () => {
    const state = preparedOriginalTerminalReserve(3, 2);
    const input = decisionInput(state, ORIGINAL_DECK);
    expect(preparationsForOriginal(input)).toMatchObject([
      { capacityGain: 2, remainingGeneralCreditGap: 1 },
    ]);
    expect(preparationsForOriginal(input)).toEqual(
      preparationsForOriginal(input),
    );
    const tooLate = structuredClone(input);
    tooLate.playerView.own.clicks = 1;
    expect(preparationsForOriginal(tooLate)).toEqual([]);
    const stale = structuredClone(input);
    contractCard(stale).restrictedCreditBankQuote!.expiresAtStateVersion--;
    expect(preparationsForOriginal(stale)).toEqual([]);
    const missingHead = structuredClone(input);
    missingHead.legalActions = missingHead.legalActions.filter(
      (action) => action.type !== "advance_card",
    );
    expect(preparationsForOriginal(missingHead)).toEqual([]);
    const noBasicCredit = structuredClone(input);
    noBasicCredit.legalActions = noBasicCredit.legalActions.filter(
      (action) => action.type !== "gain_credit",
    );
    expect(preparationsForOriginal(noBasicCredit)).toEqual([]);
    const alreadyFunded = decisionInput(
      preparedOriginalTerminalReserve(6, 2),
      ORIGINAL_DECK,
    );
    expect(preparationsForOriginal(alreadyFunded)).toEqual([]);
  });

  it.each([
    { debt: 0, breaker: false, needsDraw: false },
    { debt: 1, breaker: false, needsDraw: false },
    { debt: 2, breaker: false, needsDraw: true },
    { debt: 1, breaker: true, needsDraw: true },
  ])("checks existing stored funds before a defensive draw, debt $debt breaker $breaker", ({
    debt, breaker, needsDraw,
  }) => {
    const state = preparedOriginalTerminalReserve(3, 3);
    if (debt)
      state.actionEconomy = { ...state.actionEconomy, corpCreditForfeitDebt: { remaining: debt } };
    if (breaker)
      RealEngineFixtureBuilder.forState(state).withRunnerProgramInstalled(248).withRunnerCredits(30);
    const contract = contractId(state);
    const raised = apply(state, getLegalActions(state, "corp").find(
      (a) => a.type === "advance_card" && a.source === contract,
    )!);
    const input = decisionInput(raised, ORIGINAL_DECK);
    const allocation = allocateCorpCentralDefenseFromAiFacts({ input });
    expect(allocation).toMatchObject({ status: "known", selectedServerId: "rd" });
    const check = (view: AiDecisionInput) => corpMissingConcreteDefenseDrawNeed(
      view, view.legalActions.find((a) => a.type === "draw_card")!, undefined,
      allocation, { knowledge: "known", disposition: "effect_missing" },
    );
    expect(preparationsForOriginal(input)).toHaveLength(0);
    expect(check(input)?.serverId).toBe(needsDraw ? "rd" : undefined);
    const stale = structuredClone(input);
    contractCard(stale).restrictedCreditBankQuote!.expiresAtStateVersion--;
    expect(check(stale)?.serverId).toBe("rd");
    const unknown = structuredClone(input);
    const ice = unknown.playerView.servers.find((s) => s.id === "rd")!.ice[0]!;
    delete ice.effectiveRezCostQuote;
    expect(check(unknown)?.serverId).toBe("rd");
    const { action, executor } = expectCurrentPlanBinding(input, chooseCorpAction(input), {
      root: "corp.defend_servers", executor: needsDraw ? "corp.defend_servers" : "corp.economy",
    });
    if (!needsDraw) expect(executor.instanceId).toBe(planInstanceIdForProposal({
      moduleId: "corp.economy", dedupeKey: `defense-reserve:rd:${ice.instanceId}`,
    }));
    expect(action.type).toBe(needsDraw ? "draw_card" : "gain_credit");
    assertReplay(state, apply(raised, action));
  });

  it.each([
    { credits: 0, count: 2, options: 1 },
    { credits: 1, count: 2, options: 2 },
    { credits: 3, count: 1, options: 1 },
  ])("requires a single actual rez after $count withdrawals from $credits starting credits", ({
    credits, count, options,
  }) => {
    const state = preparedOriginalTerminalReserve(credits, 2, 98);
    const contract = contractId(state);
    state.cardInstances[contract]!.advancementCounters = 2;
    const input = decisionInput(state, ORIGINAL_DECK);
    const draw = input.legalActions.find((a) => a.type === "draw_card")!;
    const need = corpMissingConcreteDefenseDrawNeed(
      input, draw, undefined, allocateCorpCentralDefenseFromAiFacts({ input }),
      { knowledge: "known", disposition: "effect_missing" },
    );
    let next = startRdRunAfterTwoGains(state);
    const routes = decisionInput(next, ORIGINAL_DECK).corpRestrictedCreditRouteQuotes ?? [];
    for (let i = 0; i < count; i++) {
      expect(getLegalActions(next, "corp").some((a) => a.type === "rez_ice")).toBe(false);
      next = apply(next, getLegalActions(next, "corp").find(
        (a) => a.source === contract && a.payload?.restrictedCreditGainComplete === true,
      )!);
    }
    const offers = getLegalActions(next, "corp").filter((a) => a.type === "rez_ice");
    expect(offers).toHaveLength(options);
    if (options === 1) {
      expect(routes).toMatchObject([{ payoutCount: count, consumer: { creditCost: 8 } }]);
      expect(need).toBeUndefined();
      next = apply(next, offers[0]!);
    } else {
      expect(routes).toEqual([]);
      expect(need?.serverId).toBe("rd");
    }
    assertReplay(state, next);
  });

  it.each([
    { support: 575, donor: false, options: 2 },
    { support: 671, donor: true, options: 2 },
    { support: 671, donor: false, options: 1 },
  ])("checks fixed-price rez alternatives with support $support and donor $donor", ({
    support, donor, options,
  }) => {
    const state = preparedOriginalTerminalReserve(1, 2);
    const contract = contractId(state);
    state.cardInstances[contract]!.advancementCounters = 1;
    addRezzedCorpRootForTest(state, support, support === 575 ? "rd" : "r2", "support");
    if (donor) addRezzedCorpIceForTest(state, 449, "hq", "donor");
    const deck = {
      ...ORIGINAL_DECK,
      cards: [...ORIGINAL_DECK.cards, { id: support, quantity: 1 },
        ...(donor ? [{ id: 449, quantity: 1 }] : [])],
    };
    const input = decisionInput(state, deck);
    const quote = input.playerView.servers.find((s) => s.id === "rd")!.ice[0]!.effectiveRezCostQuote;
    if (!quote?.complete || quote.costKind !== "fixed") throw Error("missing fixed quote");
    let next = startRdRunAfterTwoGains(state);
    const routes = decisionInput(next, deck).corpRestrictedCreditRouteQuotes ?? [];
    const single = hasSingleStoredRezPayment(input, next.corp.credits, quote);
    next = apply(next, getLegalActions(next, "corp").find(
      (a) => a.source === contract && a.payload?.restrictedCreditGainComplete === true,
    )!);
    expect(getLegalActions(next, "corp").filter((a) => a.type === "rez_ice")).toHaveLength(options);
    expect(routes).toHaveLength(options === 1 ? 1 : 0);
    expect(single).toBe(options === 1);
    assertReplay(state, next);
  });

  it.each([
    { ice: 98, credits: 0, reserve: 657, bits: 3 },
    { ice: 91, credits: 1, reserve: 657, bits: 1 },
    { ice: 91, credits: 1, reserve: 656, bits: 1 },
  ])("keeps a hosted payment separate from an exact payout for ICE $ice and source $reserve", ({
    ice, credits, reserve, bits,
  }) => {
    const state = preparedOriginalTerminalReserve(credits, 2, ice);
    const contract = contractId(state);
    state.cardInstances[contract]!.advancementCounters = 2;
    const source = reserve === 657
      ? addRezzedCorpRootForTest(state, reserve, "r2", "rack")
      : addCorpCardToHqForTest(state, reserve, "agenda");
    if (reserve === 656) {
      expect(scoreCorpAgendaForTest(state, reserve)).toBe(source);
      state.cardInstances[source]!.scoredAtStateVersion = state.stateVersion;
    }
    state.cardInstances[source]!.counters = { bit: bits };
    const deck = { ...ORIGINAL_DECK, cards: [...ORIGINAL_DECK.cards, { id: reserve, quantity: 1 }] };
    let next = startRdRunAfterTwoGains(state);
    const payout = getLegalActions(next, "corp").find(
      (a) => a.source === contract && a.payload?.restrictedCreditGainComplete === true,
    )!;
    const target = next.run!.approachedIceId!;
    const before = hashState(next);
    expect(quoteCorpRestrictedCreditRoute(next, {
      matchId: next.matchId, side: "corp", stateVersion: next.stateVersion,
      timingPoint: next.timingPoint, payoutActionId: payout.actionId,
      consumer: { actionType: "rez_ice", sourceCardInstanceId: target, serverId: "rd" },
    })).toEqual({ status: "unavailable", reason: "consumer_invocation_not_exact" });
    expect(decisionInput(next, deck).corpRestrictedCreditRouteQuotes ?? []).toEqual([]);
    expect(hashState(next)).toBe(before);
    next = apply(next, payout);
    const options = getLegalActions(next, "corp").filter((a) => a.type === "rez_ice");
    expect(options).toHaveLength(1);
    expect(options[0]!.corpIceRezPaymentQuote?.sources).toMatchObject([
      { sourceCardInstanceId: source, available: bits },
    ]);
    next = apply(next, options[0]!);
    if (reserve === 657) {
      expect(next.pendingChoice?.source).toBe("corp.ice_rez_payment");
      next = applyWithChoice(next, getLegalActions(next, "corp").find(
        (a) => a.type === "resolve_choice",
      )!, {
        choiceId: next.pendingChoice!.choiceId,
        selectedOptionIds: [`ice_rez_credit:${source}`],
        selectedOptionAmounts: [bits],
      });
    }
    expect(next.cardInstances[target]!.rezzed).toBe(true);
    expect(next.corp.credits).toBe(ice === 98 ? 0 : 1);
    assertReplay(state, next);
  });

  it.each([
    { credits: 1, remaining: 0, debt: 0, funded: false },
    { credits: 1, remaining: 1, debt: 0, funded: true },
    { credits: 1, remaining: 1, debt: 1, funded: false },
    { credits: 2, remaining: 1, debt: 1, funded: true },
  ])("separates expiring credits from $remaining stored payouts at $credits credits and debt $debt", ({
    credits, remaining, debt, funded,
  }) => {
    const state = preparedOriginalTerminalReserve(credits, 2);
    const contract = contractId(state);
    state.cardInstances[contract]!.advancementCounters = remaining + 1;
    if (debt)
      state.actionEconomy = { ...state.actionEconomy, corpCreditForfeitDebt: { remaining: debt } };
    const payout = (current: GameState) => getLegalActions(current, "corp").find(
      (a) => a.source === contract && a.payload?.restrictedCreditGainComplete === true,
    )!;
    const paid = apply(state, payout(state));
    const input = decisionInput(paid, ORIGINAL_DECK);
    expect(input.playerView.own).toMatchObject({ credits: credits + 3, installRezOnlyCredits: 3 });
    const draw = input.legalActions.find((a) => a.type === "draw_card")!;
    const need = corpMissingConcreteDefenseDrawNeed(
      input, draw, undefined, allocateCorpCentralDefenseFromAiFacts({ input }),
      { knowledge: "known", disposition: "effect_missing" },
    );
    expect(need?.serverId).toBe(funded ? undefined : "rd");
    const choice = chooseCorpAction(input);
    expect(input.legalActions.find((a) => a.actionId === choice.actionId)?.type)
      .toBe(funded ? "gain_credit" : "draw_card");
    let next = startRdRunAfterTwoGains(paid);
    expect(next.corp.credits).toBe(credits + 2 - debt);
    if (remaining) next = apply(next, payout(next));
    const rez = getLegalActions(next, "corp").find((a) => a.type === "rez_ice");
    expect(!!rez).toBe(funded);
    if (rez) next = apply(next, rez);
    assertReplay(state, next);
  });

  it.each([
    { due: 0, rack: 0, early: false, funded: true },
    { due: 0, rack: 0, early: true, funded: true },
    { due: 1, rack: 0, early: true, funded: false },
    { due: 0, rack: 1, early: false, funded: false },
    { due: 0, rack: 3, early: true, funded: false },
  ])("requires an exact future payout for Sumo with due $due, rack $rack and early release $early", ({
    due, rack, early, funded,
  }) => {
    const state = preparedOriginalTerminalReserve(0, 2, 98);
    const contract = contractId(state);
    state.cardInstances[contract]!.advancementCounters = early ? 3 : 2;
    if (due) state.activeObligationDebtCount = due;
    if (rack) {
      const source = addRezzedCorpRootForTest(state, 657, "r2", "rack");
      state.cardInstances[source]!.counters = { bit: rack };
    }
    const deck = rack
      ? { ...ORIGINAL_DECK, cards: [...ORIGINAL_DECK.cards, { id: 657, quantity: 1 }] }
      : ORIGINAL_DECK;
    const payout = (current: GameState) => getLegalActions(current, "corp").find(
      (a) => a.source === contract && a.payload?.restrictedCreditGainComplete === true,
    )!;
    const start = early ? apply(state, payout(state)) : state;
    const input = decisionInput(start, deck);
    const draw = input.legalActions.find((a) => a.type === "draw_card")!;
    const need = corpMissingConcreteDefenseDrawNeed(
      input, draw, undefined, allocateCorpCentralDefenseFromAiFacts({ input }),
      { knowledge: "known", disposition: "effect_missing" },
    );
    expect(need?.serverId).toBe(funded ? undefined : "rd");
    let next = startRdRunAfterTwoGains(start);
    expect(next.corp.credits).toBe(2 - due);
    const routes = decisionInput(next, deck).corpRestrictedCreditRouteQuotes ?? [];
    expect(routes).toHaveLength(funded ? 1 : 0);
    for (let i = 0; i < 2; i++) next = apply(next, payout(next));
    const offers = getLegalActions(next, "corp").filter((a) => a.type === "rez_ice");
    expect(offers).toHaveLength(due ? 0 : rack ? 2 : 1);
    if (funded) next = apply(next, offers[0]!);
    assertReplay(state, next);
  });

  it("does not replace defense draw with a bank preparation for visibly breakable ICE", () => {
    const state = preparedOriginalTerminalReserve(3, 2);
    RealEngineFixtureBuilder.forState(state)
      .withRunnerProgramInstalled(248)
      .withRunnerCredits(30);
    const input = decisionInput(state, ORIGINAL_DECK);
    const choice = chooseCorpAction(input);
    expect(
      input.legalActions.find((action) => action.actionId === choice.actionId)
        ?.type,
    ).toBe("draw_card");
    expect(
      choice.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
  });

  it("reassesses loss of the stored source instead of keeping fictitious rez capacity", () => {
    const state = preparedOriginalTerminalReserve(4, 3);
    const input = decisionInput(state, ORIGINAL_DECK);
    const choice = chooseCorpAction(input);
    const next = apply(
      state,
      input.legalActions.find((action) => action.actionId === choice.actionId)!,
    );
    const source = next.cardInstances[contractId(state)]!;
    // Isolated opponent-removal checkpoint: no claim of a chosen Runner route.
    const remote = next.corp.servers.find((server) => server.id === "r1")!;
    remote.root = remote.root.filter((id) => id !== source.instanceId);
    next.corp.archives.push(source.instanceId);
    source.zone = { side: "corp", zone: "archives" };
    source.rezzed = false;
    source.advancementCounters = 0;
    next.stateVersion++;
    const nextInput = decisionInput(next, ORIGINAL_DECK);
    expect(preparationsForOriginal(nextInput)).toEqual([]);
    const followup = chooseCorpAction(nextInput);
    expect(
      nextInput.legalActions.find(
        (action) => action.actionId === followup.actionId,
      )?.source,
    ).not.toBe(source.instanceId);
  });

  it("counts the largest current single source without carrying a quote into a projection", () => {
    const state = preparedOriginalTerminalReserve(1, 2, 98);
    state.cardInstances[contractId(state)]!.advancementCounters = 2;
    const input = decisionInput(state, ORIGINAL_DECK);
    const server = input.playerView.servers.find((s) => s.id === "r1")!;
    const extra = structuredClone(contractCard(input));
    extra.instanceId = "other";
    extra.advancementCounters = 1;
    // Synthetic projection with the smaller source first.
    Object.assign(extra.restrictedCreditBankQuote!, {
      serverId: "r2", sourceCardInstanceId: "other", advancementCounters: 1,
    });
    input.playerView.servers.unshift({ ...server, id: "r2", root: [extra], ice: [] });
    withDecisionDerivedCache(() => {
      expect(storedCorpRestrictedRezCredits(input)).toBe(6);
      for (const change of [
        { expiresAtStateVersion: input.playerView.stateVersion - 1 },
        { serverId: "rd" }, { sourceCardInstanceId: "other" },
        { advancementCounters: 1 }, { generalCreditsAvailable: 2 },
      ]) {
        const projected = structuredClone(input);
        Object.assign(contractCard(projected).restrictedCreditBankQuote!, change);
        expect(storedCorpRestrictedRezCredits(projected)).toBe(3);
      }
      const later = structuredClone(input);
      later.playerView.stateVersion++;
      expect(storedCorpRestrictedRezCredits(later)).toBe(0);
      expect(storedCorpRestrictedRezCredits(input)).toBe(6);
    });
  });

  it("keeps restricted-bank capacity private, current, source-bound and allowlisted", () => {
    const state = preparedOriginalTerminalReserve(3, 2);
    const input = decisionInput(state, ORIGINAL_DECK);
    const root = contractCard(input);
    const original = structuredClone(root.restrictedCreditBankQuote!);
    expect(original).toMatchObject({
      sourceCardInstanceId: contractId(state),
      serverId: "r1",
      expiresAtStateVersion: state.stateVersion,
    });
    const sanitizedBank = () =>
      contractCard(buildAiDecisionInputDto(input)).restrictedCreditBankQuote;
    Object.assign(root.restrictedCreditBankQuote!, {
      secret: "not-transported",
    });
    expect(sanitizedBank()).toEqual(original);
    for (const invalid of [
      { expiresAtStateVersion: input.playerView.stateVersion - 1 },
      { sourceCardInstanceId: "foreign" },
      { serverId: "rd" },
      { advancementCounters: 1 },
      { payoutGeneralCreditCost: 1 },
      { generalCreditsAvailable: -1 },
    ]) {
      root.restrictedCreditBankQuote = {
        ...original,
        ...invalid,
      } as typeof original;
      expect(sanitizedBank()).toBeUndefined();
    }
    expect(
      getPlayerView(state, "runner")
        .servers.flatMap((server) => server.root)
        .every((card) => !card.restrictedCreditBankQuote),
    ).toBe(true);
  });

  it("projects a rezzed counter bank as stored conditional capacity, not liquid payout", () => {
    const state = preparedInstallWindow();
    state.cardInstances[contractId(state)]!.advancementCounters = 0;
    const bank = contractCard(decisionInput(state)).restrictedCreditBankQuote;
    expect(bank).toMatchObject({
      advancementCounters: 0,
      creditsPerCounter: 3,
      generalCreditsAvailable: 0,
      condition: "source_remains_installed_and_rezzed_at_paid_window",
    });
    expect(
      getLegalActions(state, "corp").some(
        (action) => action.payload?.restrictedCreditGainComplete === true,
      ),
    ).toBe(false);
    state.cardInstances[contractId(state)]!.rezzed = false;
    expect(
      contractCard(decisionInput(state)).restrictedCreditBankQuote,
    ).toMatchObject({ setupRoutes: [] });
  });

  it("funds and hands back Mobile Barricade on the unchanged Hidden Node deck", () => {
    const state = preparedOriginalRun();
    const input = decisionInput(state, ORIGINAL_DECK);
    const funding = input.corpRestrictedCreditRouteQuotes!.find(
      (quote) => quote.consumer.actionType === "rez_ice" &&
        quote.consumer.sourceCardInstanceId === state.run!.approachedIceId,
    )!;
    expect(funding.payoutSourceCardInstanceId).toBe(contractId(state));
    expect(funding.consumer).toMatchObject({
      serverId: "hq",
      restrictedCreditsApplied: 3,
      sourceCardDefinitionId: 91,
      creditCost: 6,
      generalCreditsRequired: 3,
      generalCreditsRemainingAfterConsumer: 0,
    });
    const decision = chooseCorpAction(input);
    expect(decision.actionId).toBe(funding.request.payoutActionId);
    const root = decision.decisionDebug!.planFirstDecision!.rootPlanInstanceId;
    expect(root).toBe(
      planInstanceIdForProposal({
        moduleId: "corp.defend_servers",
        dedupeKey: "server-defense-portfolio",
      }),
    );
    expect(
      decision.decisionDebug!.planFirstDecision!.selectedPlan?.moduleId,
    ).toBe("corp.economy");
    const funded = apply(
      state,
      input.legalActions.find(
        (action) => action.actionId === decision.actionId,
      )!,
    );
    const nextInput = decisionInput(funded, ORIGINAL_DECK);
    const next = chooseCorpAction(nextInput);
    expect(next.decisionDebug!.planFirstDecision!.rootPlanInstanceId).toBe(
      root,
    );
    expect(next.decisionDebug!.planFirstDecision!.leafExecutorInstanceId).toBe(
      root,
    );
    expect(
      next.decisionDebug!.planFirstDecision!.selectedStep?.needId,
    ).toBeUndefined();
    const rez = nextInput.legalActions.find(
      (action) => action.actionId === next.actionId,
    )!;
    expect(rez.type).toBe("rez_ice");
    expect(rez.source).toBe(funding.consumer.sourceCardInstanceId);
    const rezzed = apply(funded, rez);
    expect(rezzed.cardInstances[rez.source]!.rezzed).toBe(true);
    expect(rezzed.corp.credits).toBe(0);
    expect(rezzed.corpTemporaryInstallRezCredits?.remaining ?? 0).toBe(0);
    expect(rezzed.cardInstances[contractId(state)]!.advancementCounters).toBe(1);
    resetResidentPlanPortfolioMemory();
    expect(chooseCorpAction(decisionInput(state, ORIGINAL_DECK)).actionId).toBe(
      decision.actionId,
    );
  });

  it("keeps unknown access evidence local and does not execute unproven restricted defense funding", () => {
    const input = decisionInput(preparedOriginalRun(), ORIGINAL_DECK);
    for (const quote of input.corpRestrictedCreditRouteQuotes ?? [])
      delete quote.consumer.currentRunAccessBlock;
    const decision = chooseCorpAction(input);
    expect(
      input.legalActions.find((action) => action.actionId === decision.actionId)
        ?.type,
    ).toBe("decline_rez");
  });

  it("does not treat an affordable visible break route as an access block", () => {
    const state = preparedOriginalRun();
    RealEngineFixtureBuilder.forState(state)
      .withRunnerProgramInstalled(248)
      .withRunnerCredits(30);
    const input = decisionInput(state, ORIGINAL_DECK);
    expect(input.corpRestrictedCreditRouteQuotes).toHaveLength(1);
    const funding = input.corpRestrictedCreditRouteQuotes!.find(
      (quote) => quote.consumer.actionType === "rez_ice" &&
        quote.consumer.sourceCardInstanceId === state.run!.approachedIceId,
    )!;
    expect(funding.consumer.currentRunAccessBlock).toBeUndefined();
    expect(corpRestrictedRezDefenseSignals(input, [])).toEqual([]);
  });

  it("preserves a separate score reserve and ignores hidden opponent zone permutations", () => {
    const state = preparedOriginalRun();
    const input = decisionInput(state, ORIGINAL_DECK);
    expect(corpRestrictedRezDefenseSignals(input, [])).toHaveLength(1);
    expect(
      corpRestrictedRezDefenseSignals(input, [
        {
          projectId: "agenda:reserve",
          agendaPoints: 2,
          serverId: "r2",
          phase: "advance_agenda",
          sameTurnCloseout: false,
          terminalScore: false,
          feasible: true,
          evidenceCode: "test",
          continuationReserve: {
            agendaCardId: "reserve",
            serverId: "r2",
            requiredCreditsBeforeNextCorpTurn: 1,
            remainingAdvancementCounters: 1,
            nextCorpTurnGuaranteedFlexibleClicks: 3,
            certifiedCreditGainFromFreeClicks: 2,
          },
        },
      ]),
    ).toEqual([]);
    const decision = chooseCorpAction(input);
    resetResidentPlanPortfolioMemory();
    const other = structuredClone(state);
    const a = other.runner.grip[0]!;
    const b = other.runner.stack[0]!;
    other.runner.grip[0] = b;
    other.runner.stack[0] = a;
    other.cardInstances[a]!.zone = { side: "runner", zone: "stack" };
    other.cardInstances[b]!.zone = { side: "runner", zone: "grip" };
    const counterInput = decisionInput(other, ORIGINAL_DECK);
    expect(counterInput.corpRestrictedCreditRouteQuotes).toEqual(
      input.corpRestrictedCreditRouteQuotes,
    );
    expect(chooseCorpAction(counterInput).actionId).toBe(decision.actionId);
  });

  it("offers the prepared payout in the run rez window and funds the actual ICE rez", () => {
    let state = preparedInstallWindow();
    state.cardInstances[contractId(state)]!.advancementCounters = 2;
    RealEngineFixtureBuilder.forState(state).withCorpIceOnServer("hq", WALL);
    state = apply(
      state,
      getLegalActions(state, "corp").find(
        (action) => action.type === "end_turn",
      )!,
    );
    state = apply(
      state,
      getLegalActions(state, "runner").find(
        (action) =>
          action.type === "start_run" && action.payload?.serverId === "hq",
      )!,
    );
    expect(state.timingPoint).toBe("run.approach_ice");
    const payout = getLegalActions(state, "corp").find(
      (action) =>
        action.source === contractId(state) &&
        action.type === "activated_card_ability",
    );
    expect(payout).toBeDefined();
    const iceId = state.run!.approachedIceId!;
    const before = hashState(state);
    const quote = quoteCorpRestrictedCreditRoute(state, {
      matchId: state.matchId,
      side: "corp",
      stateVersion: state.stateVersion,
      timingPoint: state.timingPoint,
      payoutActionId: payout!.actionId,
      consumer: {
        actionType: "rez_ice",
        sourceCardInstanceId: iceId,
        serverId: "hq",
      },
    });
    expect(quote, JSON.stringify(quote)).toMatchObject({
      status: "quoted",
      quote: {
        consumer: {
          availableBeforePayout: false,
          creditCost: 3,
          restrictedCreditsApplied: 3,
          generalCreditsRequired: 0,
        },
      },
    });
    expect(hashState(state)).toBe(before);
    const fundingDecision = chooseCorpAction(decisionInput(state));
    expect(fundingDecision.actionId).toBe(payout!.actionId);
    expect(
      fundingDecision.decisionDebug?.planFirstDecision?.selectedStep,
    ).toMatchObject({
      parentInstanceId:
        fundingDecision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
      needId: expect.stringContaining("restricted-rez:"),
      supportAssignmentId: expect.any(String),
    });
    state = apply(state, payout!);
    const rez = getLegalActions(state, "corp").find(
      (action) => action.type === "rez_ice" && action.source === iceId,
    )!;
    const rezDecision = chooseCorpAction(decisionInput(state));
    expect(rezDecision.actionId).toBe(rez.actionId);
    expect(
      rezDecision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
    ).toBe(
      fundingDecision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
    );
    expect(
      rezDecision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.defend_servers");
    expect(
      rezDecision.decisionDebug?.planFirstDecision?.selectedStep?.needId,
    ).toBeUndefined();
    state = apply(state, rez);
    expect(state.cardInstances[iceId]!.rezzed).toBe(true);
    expect(state.corp.credits).toBe(0);
    expect(state.corpTemporaryInstallRezCredits?.remaining ?? 0).toBe(0);
    expect(state.cardInstances[contractId(state)]!.advancementCounters).toBe(1);
    expect(state.timingPoint).toBe("run.approach_ice");
    expect(state.activeSide).toBe("corp");
    expect(
      getLegalActions(state, "corp").some(
        (action) => action.source === contractId(state),
      ),
    ).toBe(true);
    const pass = getLegalActions(state, "corp").find(
      (action) => action.type === "decline_rez",
    )!;
    expect(pass).toBeDefined();
    state = apply(state, pass);
    expect(state.timingPoint).toBe("run.encounter_ice");
    expect(
      getLegalActions(state, "corp").some(
        (action) => action.source === contractId(state),
      ),
    ).toBe(false);
  });

  it("does not offer a general-credit operation after the actual restricted payout", () => {
    const state = preparedInstallWindow();
    RealEngineFixtureBuilder.forState(state).withCorpCardInHq(OPERATION);
    state.runner.tags = 1;
    const payout = getLegalActions(state, "corp").find(
      (action) => action.payload?.restrictedCreditGainComplete === true,
    )!;
    const funded = apply(state, payout);
    const offeredOperation = (current: GameState) =>
      getLegalActions(current, "corp").find(
        (action) =>
          action.type === "play_operation" &&
          current.cardInstances[action.source]?.definitionId === OPERATION,
      );
    expect(offeredOperation(funded)).toBeUndefined();
    funded.corp.credits += 3;
    expect(offeredOperation(funded)).toBeDefined();
    expect(funded.corpTemporaryInstallRezCredits?.remaining).toBe(3);
  });

  it("selects bound restricted funding, rezzes its economic consumer and uses the new income", () => {
    const state = preparedEconomyWindow();
    state.cardInstances[contractId(state)]!.advancementCounters = 2;
    const input = decisionInput(state);
    const funding = campaignFunding(input);
    const decision = chooseCorpAction(input);
    expect(decision.actionId).toBe(funding.request.payoutActionId);
    const debug = decision.decisionDebug!.planFirstDecision!;
    expect(debug.selectedPlan?.moduleId).toBe("corp.economy");
    expect(debug.rootPlanInstanceId).not.toBe(debug.leafExecutorInstanceId);
    expect(debug.selectedStep).toMatchObject({
      parentInstanceId: debug.rootPlanInstanceId,
      needId: expect.stringContaining("economy-rez-funding:"),
      supportAssignmentId: expect.any(String),
    });
    expect(debug.route).toMatchObject({
      actionId: decision.actionId,
      semanticActionType: "economy.gain_restricted_credit",
      stateVersion: state.stateVersion,
    });
    const funded = apply(
      state,
      input.legalActions.find(
        (action) => action.actionId === decision.actionId,
      )!,
    );
    const fundedInput = decisionInput(funded);
    expect(fundedInput.playerView.own.installRezOnlyCredits).toBe(3);
    expect(funded.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    expect(getPlayerView(funded, "runner").opponent.installRezOnlyCredits).toBe(
      3,
    );
    expect(
      getPlayerView(funded, "runner").own.installRezOnlyCredits,
    ).toBeUndefined();
    expect(corpFundedCentralProtectionReserve(fundedInput)).toBe(0);
    expect(
      (fundedInput.corpRestrictedCreditRouteQuotes ?? []).every(
        (quote) => quote.consumer.availableBeforePayout,
      ),
    ).toBe(true);
    expect(
      fundedInput.legalActions.some(
        (action) => action.payload?.restrictedCreditGainComplete === true,
      ),
    ).toBe(true);
    const next = chooseCorpAction(fundedInput);
    expect(next.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
      debug.rootPlanInstanceId,
    );
    expect(next.decisionDebug?.planFirstDecision?.leafExecutorInstanceId).toBe(
      debug.rootPlanInstanceId,
    );
    expect(
      next.decisionDebug?.planFirstDecision?.selectedStep?.needId,
    ).toBeUndefined();
    expect(
      next.decisionDebug?.planFirstDecision?.turnPlanning?.commitment
        ?.continuation,
    ).toMatchObject({
      status: "retained",
      previousOwnerRootPlanInstanceId: debug.rootPlanInstanceId,
      boundaryKind: "plan_internal_continuation",
    });
    const rez = fundedInput.legalActions.find(
      (action) => action.actionId === next.actionId,
    )!;
    expect(rez).toMatchObject({
      type: "rez_card",
      source: funding.consumer.sourceCardInstanceId,
    });
    const rezzed = apply(funded, rez);
    expect(rezzed.corpTemporaryInstallRezCredits?.remaining ?? 0).toBe(0);
    expect(rezzed.cardInstances[contractId(state)]!.advancementCounters).toBe(
      1,
    );
    const cashoutInput = decisionInput(rezzed);
    const cashoutDecision = chooseCorpAction(cashoutInput);
    const cashout = cashoutInput.legalActions.find(
      (action) => action.actionId === cashoutDecision.actionId,
    )!;
    // Future scoring is not an immediate closeout obligation. The actual
    // income remains a legal economic continuation while Score needs support.
    expect(cashout).toMatchObject({
      type: "activated_card_ability",
      source: rez.source,
    });
    expect(
      cashoutDecision.decisionDebug?.planFirstDecision?.portfolio.find(
        (instance) =>
          instance.instanceId ===
          cashoutDecision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
      )?.moduleId,
    ).toBe("corp.economy");
    const availablePayout = cashoutInput.legalActions.find(
      (action) =>
        action.source === rez.source &&
        action.type === "activated_card_ability",
    )!;
    expect(apply(rezzed, availablePayout).corp.credits).toBe(3);
    const paid = apply(rezzed, cashout);
    expect(paid.corp.credits).toBe(3);
    expect(paid.corpTemporaryInstallRezCredits?.remaining ?? 0).toBe(0);
    expect(
      cashoutDecision.decisionDebug?.planFirstDecision?.route,
    ).toMatchObject({
      actionId: cashout.actionId,
      stateVersion: rezzed.stateVersion,
    });
  });

  it("quotes a currently unaffordable economic root rez with mixed payment", () => {
    const state = preparedEconomyWindow();
    const campaign = state.corp.servers.find((s) => s.id === "r2")!.root.find(
      (id) => state.cardInstances[id]?.definitionId === CAMPAIGN,
    )!;
    const request = fundingRequest(state, {
      actionType: "rez_card",
      sourceCardInstanceId: campaign,
      serverId: "r2",
    });
    expect(quoteCorpRestrictedCreditRoute(state, request)).toMatchObject({
      status: "quoted",
      quote: {
        consumer: {
          availableBeforePayout: false,
          creditCost: 4,
          clickCost: 0,
          restrictedCreditsApplied: 3,
          newlyProvidedCreditsApplied: 3,
          generalCreditsRequired: 1,
        },
        remainingRestrictedCreditsAfterConsumer: 0,
      },
    });
  });

  it("quotes the exact funding prefix without mutating state or inventing a future Action ID", () => {
    const state = preparedInstallWindow();
    const before = hashState(state);
    const request = fundingRequest(state);
    const result = quoteCorpRestrictedCreditRoute(state, request);
    expect(result).toMatchObject({
      status: "quoted",
      quote: {
        payoutCredits: 3,
        payoutClickCost: 0,
        payoutGeneralCreditCost: 0,
        payoutAdvancementCounterCost: 1,
        guarantee: "exact_current_funding_prefix",
        consumer: {
          actionType: "install_card",
          availableBeforePayout: false,
          serverId: "hq",
          clickCost: 1,
          creditCost: 1,
          restrictedCreditsApplied: 1,
          newlyProvidedCreditsApplied: 1,
          generalCreditsRequired: 0,
        },
        remainingRestrictedCreditsAfterConsumer: 2,
        cleanup: "end_of_turn",
      },
    });
    expect(hashState(state)).toBe(before);
    expect(quoteCorpRestrictedCreditRoute(state, request)).toEqual(result);
    if (result.status !== "quoted")
      throw new Error("Expected a complete funding quote");
    expect(result.quote.consumer).not.toHaveProperty("actionId");
    expect(result.quote.request.payoutActionId).toBe(request.payoutActionId);
  });

  it("does not give a free installation, stale request or foreign source a funding claim", () => {
    const state = preparedInstallWindow();
    const request = fundingRequest(state);
    expect(
      quoteCorpRestrictedCreditRoute(state, {
        ...request,
        stateVersion: state.stateVersion - 1,
      }),
    ).toMatchObject({ status: "unavailable", reason: "stale_request" });
    expect(
      quoteCorpRestrictedCreditRoute(state, {
        ...request,
        consumer: { ...request.consumer, serverId: "rd" },
      }),
    ).toMatchObject({
      status: "unavailable",
      reason: "consumer_has_no_restricted_payment",
    });
    expect(
      quoteCorpRestrictedCreditRoute(state, {
        ...request,
        consumer: {
          ...request.consumer,
          sourceCardInstanceId: state.runner.grip[0]!,
        },
      }),
    ).toMatchObject({ status: "unavailable", reason: "consumer_not_owned" });
    expect(
      quoteCorpRestrictedCreditRoute(state, {
        ...request,
        consumer: { ...request.consumer, actionType: "advance_card" as never },
      }),
    ).toMatchObject({
      status: "unavailable",
      reason: "consumer_invocation_not_exact",
    });
  });

  it("does not change funding evidence with opponent hidden-card identities", () => {
    const state = preparedInstallWindow();
    const request = fundingRequest(state);
    const before = quoteCorpRestrictedCreditRoute(state, request);
    const other = structuredClone(state);
    const gripId = other.runner.grip[0]!;
    const stackId = other.runner.stack[0]!;
    other.runner.grip[0] = stackId;
    other.runner.stack[0] = gripId;
    other.cardInstances[gripId]!.zone = { side: "runner", zone: "stack" };
    other.cardInstances[stackId]!.zone = { side: "runner", zone: "grip" };
    expect(quoteCorpRestrictedCreditRoute(other, request)).toEqual(before);
  });

  it("does not spend a second counter when the consumer is already covered by the existing restricted pool", () => {
    const state = preparedInstallWindow();
    state.cardInstances[contractId(state)]!.advancementCounters = 2;
    const payout = getLegalActions(state, "corp").find(
      (action) =>
        action.source === contractId(state) &&
        action.type === "activated_card_ability",
    )!;
    const funded = apply(state, payout);
    expect(
      quoteCorpRestrictedCreditRoute(funded, fundingRequest(funded)),
    ).toMatchObject({
      status: "unavailable",
      reason: "consumer_has_no_restricted_payment",
    });
  });

  it("proves a prepared payout can fund an otherwise unavailable current installation", () => {
    const state = preparedInstallWindow();
    const input = decisionInput(state);
    const payout = input.legalActions.find(
      (action) =>
        action.source === contractId(state) &&
        action.type === "activated_card_ability",
    );
    expect(payout).toBeDefined();
    const projection = buildActionSemanticCandidates({
      legalActions: [payout!],
      observerSide: "corp",
    }).find((candidate) => candidate.actionId === payout!.actionId)?.economyProjection;
    expect(projection).toMatchObject({
      kind: "restricted_credit",
      creditRestriction: "restricted",
      reliability: "guaranteed",
      restrictedCreditPayout: {
        amount: 3,
        usableFor: "corp_install_or_rez",
        cleanup: "end_of_turn",
        sourceAdvancementCounterCost: 1,
      },
    });
    expect(projection?.netLiquidCreditGain).toBeUndefined();
    expect(hqInstall(state)).toBeUndefined();
    const funded = apply(state, payout!);
    expect(funded.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    const install = hqInstall(funded);
    expect(install?.costs).toEqual([{ clicks: 1, credits: 1 }]);
    const installed = apply(funded, install!);
    expect(installed.corpTemporaryInstallRezCredits?.remaining).toBe(2);
    expect(installed.cardInstances[install!.source]?.zone).toMatchObject({
      zone: "serverIce",
      serverId: "hq",
    });
    const ended = apply(
      installed,
      getLegalActions(installed, "corp").find(
        (action) => action.type === "end_turn",
      )!,
    );
    expect(ended.corp.credits).toBe(0);
    expect(ended.corpTemporaryInstallRezCredits?.remaining ?? 0).toBe(0);
  });

  it("does not turn the payout into general advancement credits or a second counter payout", () => {
    const state = preparedInstallWindow();
    const funded = apply(
      state,
      getLegalActions(state, "corp").find(
        (action) =>
          action.type === "activated_card_ability" &&
          action.source === contractId(state),
      )!,
    );
    expect(funded.cardInstances[contractId(state)]?.advancementCounters).toBe(
      0,
    );
    expect(
      getLegalActions(funded, "corp").some(
        (action) => action.type === "advance_card",
      ),
    ).toBe(false);
    expect(
      getLegalActions(funded, "corp").some(
        (action) =>
          action.type === "activated_card_ability" &&
          action.source === contractId(state),
      ),
    ).toBe(false);
  });

  it("keeps an unsupported consumer locally unknown without executing the payout", () => {
    const input = decisionInput(preparedInstallWindow());
    const decision = chooseCorpAction(input);
    const payout = input.legalActions.find(
      (action) => action.payload?.restrictedCreditGainComplete === true,
    )!;
    expect(decision.actionId).not.toBe(payout.actionId);
    expect(
      decision.decisionDebug?.planFirstDecision?.dispositions,
    ).toContainEqual({
      actionId: payout.actionId,
      disposition: "assessment_unknown",
      ownerModuleId: "corp.economy",
      evidenceCode: "corp_restricted_credit_no_admitted_exact_consumer",
    });
    expect(decision.fallbackUsed).toBe(false);
  });

  it("rejects stale or foreign quote bindings locally and strips noncontract fields", () => {
    const input = decisionInput(preparedEconomyWindow());
    const quote = campaignFunding(input);
    const contaminated = {
      ...quote,
      privatePayload: "forbidden",
      consumer: { ...quote.consumer, actionId: "future-forbidden" },
    };
    const sanitized = buildAiDecisionInputDto({
      ...input,
      corpRestrictedCreditRouteQuotes: [
        { ...quote, request: { ...quote.request, stateVersion: 0 } },
        { ...quote, payoutSourceCardInstanceId: "foreign-source" },
        contaminated,
      ],
    });
    expect(sanitized.corpRestrictedCreditRouteQuotes).toEqual([quote]);
    expect(JSON.stringify(sanitized)).not.toContain("forbidden");
    expect(chooseCorpAction({ ...input, ...sanitized }).actionId).toBe(
      quote.request.payoutActionId,
    );
  });

  it("selects the same exact head for an identical full context and hidden-zone counterprobe", () => {
    const state = preparedEconomyWindow();
    const first = chooseCorpAction(decisionInput(state));
    resetResidentPlanPortfolioMemory();
    const repeated = chooseCorpAction(decisionInput(state));
    expect(repeated.actionId).toBe(first.actionId);
    expect(repeated.decisionDebug?.planFirstDecision?.selectedStep).toEqual(
      first.decisionDebug?.planFirstDecision?.selectedStep,
    );
    resetResidentPlanPortfolioMemory();
    const other = structuredClone(state);
    const a = other.runner.grip[0]!;
    const b = other.runner.stack[0]!;
    other.runner.grip[0] = b;
    other.runner.stack[0] = a;
    other.cardInstances[a]!.zone = { side: "runner", zone: "stack" };
    other.cardInstances[b]!.zone = { side: "runner", zone: "grip" };
    const counterprobe = chooseCorpAction(decisionInput(other));
    expect(counterprobe.actionId).toBe(first.actionId);
    expect(counterprobe.decisionDebug?.planFirstDecision?.selectedStep).toEqual(
      first.decisionDebug?.planFirstDecision?.selectedStep,
    );
  });
});

function hqInstall(state: GameState) {
  return getLegalActions(state, "corp").find(
    (action) =>
      action.type === "install_card" && action.payload?.serverId === "hq",
  );
}

function fundingRequest(
  state: GameState,
  consumer: CorpRestrictedCreditRouteRequest["consumer"] = {
    actionType: "install_card",
    serverId: "hq",
    sourceCardInstanceId: state.corp.hq.find(
      (id) => state.cardInstances[id]?.definitionId === WALL,
    )!,
  },
): CorpRestrictedCreditRouteRequest {
  return {
    matchId: state.matchId,
    side: "corp",
    stateVersion: state.stateVersion,
    timingPoint: state.timingPoint,
    payoutActionId: getLegalActions(state, "corp").find(
      (action) =>
        action.type === "activated_card_ability" &&
        action.source === contractId(state),
    )!.actionId,
    consumer,
  };
}

function preparedInstallWindow(): GameState {
  let state = createGameAfterSetup({
    seed: "restricted-credit-rez",
    corpDeck: CORP_DECK,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find(
      (action) => action.type === "mandatory_draw",
    )!,
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", CONTRACT, 1, { faceup: true, rezzed: true })
    .withCorpIceOnServer("hq", 589)
    .withCorpCardInHq(WALL)
    .withCorpCredits(0)
    .withRunnerCredits(0);
  return state;
}

function contractId(state: GameState) {
  const ids = state.corp.servers.find((s) => s.id === "r1")!.root.filter(
    (id) => state.cardInstances[id]?.definitionId === CONTRACT,
  );
  expect(ids).toHaveLength(1);
  return ids[0]!;
}

function contractCard(input: AiDecisionInput) {
  const contract = input.playerView.servers.find((s) => s.id === "r1")!.root.find(
    (card) => card.definitionId === CONTRACT,
  );
  if (!contract) throw Error("Missing installed Contract in r1");
  return contract;
}

function campaignFunding(input: AiDecisionInput) {
  const campaign = input.playerView.servers.find((s) => s.id === "r2")!.root.find(
    (card) => card.definitionId === CAMPAIGN,
  )!;
  expect(input.corpRestrictedCreditRouteQuotes).toHaveLength(1);
  const funding = input.corpRestrictedCreditRouteQuotes!.find(
    (quote) => quote.consumer.sourceCardInstanceId === campaign.instanceId,
  )!;
  expect(funding).toMatchObject({
    payoutSourceCardInstanceId: contractCard(input).instanceId,
    request: { stateVersion: input.playerView.stateVersion },
    consumer: {
      actionType: "rez_card",
      serverId: "r2",
      sourceCardDefinitionId: CAMPAIGN,
      restrictedCreditsApplied: 3,
    },
  });
  return funding;
}

function preparedEconomyWindow(): GameState {
  const state = preparedInstallWindow();
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r2", CAMPAIGN, 0, {
      faceup: false,
      rezzed: false,
    })
    .withCorpCardInHq(588)
    .withCorpCredits(1);
  return state;
}

function decisionInput(state: GameState, deck: DeckDefinition = CORP_DECK) {
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: `restricted-credit:${deck.id}`,
      side: "corp",
      cards: deck.cards.map((card) => ({
        cardId: card.id,
        quantity: card.quantity,
      })),
    },
  });
}

function startRdRunAfterTwoGains(state: GameState): GameState {
  let next = structuredClone(state);
  for (let i = 0; i < 2; i++)
    next = apply(next, getLegalActions(next, "corp").find((a) => a.type === "gain_credit")!);
  next = apply(next, getLegalActions(next, "corp").find((a) => a.type === "end_turn")!);
  next = apply(next, getLegalActions(next, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  )!);
  return next;
}

function preparedOriginalCorp(): GameState {
  let state = createGameAfterSetup({
    seed: "hidden-node-prepared-defense",
    corpDeck: ORIGINAL_DECK,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 248, quantity: 1 }],
    },
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find(
      (action) => action.type === "mandatory_draw",
    )!,
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", CONTRACT, 2, { faceup: true, rezzed: true })
    .withCorpIceOnServer("hq", 91)
    .withCorpCredits(3)
    .withRunnerCredits(0);
  return state;
}

function preparedOriginalTerminalReserve(
  credits: number,
  clicks: number,
  rdIce = 91,
): GameState {
  const state = preparedOriginalCorp();
  RealEngineFixtureBuilder.forState(state)
    .withCorpIceOnServer("rd", rdIce)
    .withCorpCardInHq(493)
    .withCorpCredits(credits);
  state.cardInstances[contractId(state)]!.advancementCounters = 0;
  state.corp.clicks = clicks;
  const stolen = state.corp.rd.filter(
    (id) => state.cardInstances[id]!.definitionId === 62,
  );
  expect(stolen).toHaveLength(2);
  state.corp.rd = state.corp.rd.filter((id) => !stolen.includes(id));
  for (const id of stolen) {
    state.runner.scoreArea.push(id);
    state.cardInstances[id] = {
      ...state.cardInstances[id]!,
      controller: "runner",
      faceup: true,
      rezzed: true,
      zone: { side: "runner", zone: "scoreArea" },
    };
  }
  return state;
}

function preparationsForOriginal(input: ReturnType<typeof decisionInput>) {
  return corpRestrictedRezPreparationCandidates(
    input,
    buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
    }),
    {
      targetIceInstanceId: input.playerView.servers.find(
        (server) => server.id === "rd",
      )!.ice.find((ice) => ice.definitionId === 91)!.instanceId,
      targetServerId: "rd",
      requiredRezCredits: 6,
    },
  );
}

function preparedOriginalRun(): GameState {
  let state = preparedOriginalCorp();
  state = apply(
    state,
    getLegalActions(state, "corp").find(
      (action) => action.type === "end_turn",
    )!,
  );
  return apply(
    state,
    getLegalActions(state, "runner").find(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "hq",
    )!,
  );
}

function apply(state: GameState, action: LegalAction) {
  if (!action)
    throw new Error(`Missing fixture action at ${state.timingPoint}`);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `restricted-credit:${state.stateVersion}`,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}
