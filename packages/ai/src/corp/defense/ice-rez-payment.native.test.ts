import {
  printedCard,
  printedRez,
} from "../../test-fixtures/printed-card.test-support";
import { afterEach, describe, expect, it } from "vitest";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { reserveFixture } from "../../../../../tests/cards/rez-reserves/fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { currentDefenseIceRezPayment } from "./ice-rez-payment-current";
import { selectedDefenseIceRezPayment } from "./ice-rez-payment";
import {
  moveCorpCardToHq,
  removeEverywhere,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
  apply,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { CARD_DEFINITIONS } from "../../../../engine/src/card-definitions";

import { knownCorpRdDefinitionCounts } from "./corp-central-defense-facts-adapter";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { corpIceRezReservePreparationAssessment } from "./ice-rez-reserve-preparation";

afterEach(() => resetResidentPlanPortfolioMemory());
function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances).filter(
    (c) =>
      c.owner === "corp" &&
      CARD_DEFINITIONS.find((d) => d.id === c.definitionId)?.type !==
        "identity",
  ))
    counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    profileId: "corp-ai-v1.4.2-normal",
    decisionId: `native-rez-reserve-${state.stateVersion}`,
    actionNumber: state.stateVersion,
    ownDeckSnapshot: {
      deckSnapshotId: "native-rez-reserve-deck",
      side: "corp",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function decide(state: GameState, expectedType: string) {
  const actor = input(state),
    decision = chooseAiAction(actor),
    plan = decision.decisionDebug!.planFirstDecision!;
  const chosen = actor.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(chosen.type).toBe(expectedType);
  expect(plan.route).toMatchObject({
    actionId: chosen.actionId,
    stateVersion: state.stateVersion,
    planInstanceId: plan.selectedStep!.planInstanceId,
    stepId: plan.selectedStep!.stepId,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: chosen.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return { actor, decision, plan, chosen, state: result.state };
}
const reserve = printedCard(657).lifecycle!.on_rez!.find(
  (e) => e.kind === "add_hosted_credits",
)!;
const charge = reserve.amount;
describe("Defense owns finite ICE rez payments", () => {
  it("keeps missing future facts unknown and recognizes free activation but rejects a purposeless reserve setup", () => {
    function setup(cash: number, iceRezzed = false) {
      const f = reserveFixture({ agendas: 0, main: true, cash }),
        node = moveCorpCardToHq(f.state, 657);
      f.state.cardInstances[f.ice]!.rezzed = iceRezzed;
      const actor = input(f.state),
        action = actor.legalActions.find(
          (a) => a.source === node && a.payload?.serverId === "new_remote",
        )!,
        candidate = buildActionSemanticCandidates({
          legalActions: actor.legalActions,
          observerSide: "corp",
          stateVersion: f.state.stateVersion,
          visibleSourceDefinitionsByInstanceId:
            visibleSourceDefinitionsByInstanceId(actor.playerView),
          cardSemanticProfilesByDefinitionId:
            buildActionCardSemanticProfilesByDefinitionId(),
        }).find((c) => c.actionId === action.actionId)!;
      return { actor, action, candidate, iceId: f.ice };
    }
    const free = setup(0);
    expect(free.action.corpIceRezReservePreparationQuote).toMatchObject({
      preparationPayable: true,
      regularCreditsAfterActivation: 0,
    });
    expect(
      corpIceRezReservePreparationAssessment(
        free.actor,
        free.candidate,
        "new_remote",
      ),
    ).toMatchObject({ productive: true, receiverIceInstanceId: free.iceId });
    const noNeed = setup(2, true);
    expect(
      corpIceRezReservePreparationAssessment(
        noNeed.actor,
        noNeed.candidate,
        "new_remote",
      ),
    ).toMatchObject({
      productive: false,
    });
    const unknown = setup(2);
    delete unknown.actor.playerView.servers.find((s) => s.id === "hq")!
      .ice.find((card) => card.instanceId === unknown.iceId)!
      .effectivePostRezRunQuote;
    expect(unknown.action.corpIceRezReservePreparationQuote?.targets)
      .toContainEqual(expect.objectContaining({
        targetCardInstanceId: unknown.iceId,
        serverId: "hq",
      }));
    expect(
      corpIceRezReservePreparationAssessment(
        unknown.actor,
        unknown.candidate,
        "new_remote",
      ),
    ).toBeUndefined();
  });
  it("builds the finite reserve from HQ for its published Defense need, then rezzes and spends it through real fresh steps", () => {
    const extraAgenda = CARD_DEFINITIONS.find(
      (d) => d.type === "agenda" && d.agendaPoints === 3,
    )!;
    const f = reserveFixture({
      agendas: 0,
      main: true,
      cash: 2,
      extraCorpIds: [extraAgenda.id],
    });
    const node = moveCorpCardToHq(f.state, 657),
      exposed = moveCorpCardToHq(f.state, 656);
    const runnerTwo = Object.values(f.state.cardInstances).find(
      (c) =>
        c.definitionId === 656 &&
        c.instanceId !== exposed &&
        !f.agendas.includes(c.instanceId),
    )!;
    const runnerThree = Object.values(f.state.cardInstances).find(
      (c) => c.definitionId === extraAgenda.id,
    )!;
    for (const card of [runnerTwo, runnerThree]) {
      removeEverywhere(f.state, card.instanceId);
      f.state.runner.scoreArea.push(card.instanceId);
      Object.assign(card, {
        zone: { side: "runner", zone: "scoreArea" },
        controller: "runner",
        faceup: true,
        rezzed: false,
        advancementCounters: 0,
      });
    }
    for (const id of [...f.state.corp.hq])
      if (id !== node && id !== exposed) {
        f.state.corp.hq = f.state.corp.hq.filter((c) => c !== id);
        f.state.corp.rd.push(id);
        f.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      }
    f.state.corp.clicks = 1;
    const initial = structuredClone(f.state);
    expect(knownCorpRdDefinitionCounts(input(f.state))).toBeDefined();
    const installed = decide(f.state, "install_card");
    expect(installed.chosen.source).toBe(node);
    expect(installed.state.corp.credits).toBe(2);
    const loaded = decide(installed.state, "rez_card");
    expect(loaded.chosen.source).toBe(node);
    expect(loaded.state.corp.credits).toBe(
      installed.state.corp.credits - printedRez(657),
    );
    expect(loaded.state.cardInstances[node]!.counters?.bit).toBe(charge);
    let state = toRunnerTurnFromCorpMain(loaded.state);
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    );
    const rez = decide(state, "rez_ice"),
      paid = decide(rez.state, "resolve_choice");
    expect(paid.state.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(paid.state.corp.archives).toContain(node);
    expect(paid.state.corp.credits).toBe(loaded.state.corp.credits);
    const replay = replayEvents(
      initial,
      paid.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(paid.state));
  });
  it("scores the normal 4/2 agenda under its existing Score owner without treating its hosted reserve as cash", () => {
    const f = reserveFixture({ agendas: 0, main: true, cash: 0 }),
      agenda = putCorpRootInRemote(f.state, 656);
    f.state.cardInstances[agenda]!.advancementCounters = 4;
    f.state.corpBonusAgendaPoints = 5;
    const initial = structuredClone(f.state),
      actor = input(f.state),
      decision = chooseAiAction(actor),
      plan = decision.decisionDebug!.planFirstDecision!,
      chosen = actor.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
    expect(plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
    expect(chosen.type).toBe("score_agenda");
    expect(plan.route).toMatchObject({
      actionId: chosen.actionId,
      planInstanceId: plan.selectedStep!.planInstanceId,
      stepId: plan.selectedStep!.stepId,
    });
    const result = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: chosen.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.cardInstances[agenda]!.counters?.bit).toBe(5);
    expect(result.state.corp.credits).toBe(0);
    const replay = replayEvents(
      initial,
      result.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  });
  it("keeps Switch It On, Please's future projection unknown and executes its actual payment continuation through Defense", () => {
    const f = reserveFixture({
      agendas: 1,
      station: true,
      main: true,
      extraCorpIds: [649],
      iceTitle: "Cerberus",
      cash: 0,
    });
    moveCorpCardToHq(f.state, 649);
    const initial = structuredClone(f.state),
      actor = input(f.state),
      operation = actor.legalActions.find(
        (a) => a.type === "play_operation" && a.payload?.targetCardId === f.ice,
      )!;
    expect(currentDefenseIceRezPayment(actor, operation)).toMatchObject({
      regularCredits: 0,
      quote: { creditCost: 8 },
    });
    expect(
      JSON.parse(String(operation.payload!.operationPaidRezRunQuoteJson))
        .postRez,
    ).toMatchObject({ complete: false, reason: "rez_payment_choice_required" });
    const started = applyAction(f.state, {
      matchId: f.state.matchId,
      side: "corp",
      actionId: operation.actionId,
      clientKnownStateVersion: f.state.stateVersion,
    });
    if (!started.ok) throw Error(started.error.message);
    expect(started.state.pendingChoice?.corpIceRezPayment?.creditCost).toBe(8);
    const paid = decide(started.state, "resolve_choice");
    expect(paid.state.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(paid.state.corp.credits).toBe(0);
    const replay = replayEvents(
      initial,
      paid.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(paid.state));
  });
  it("retains current payment facts when later run assessment is unknown and refuses an unbound choice executor", () => {
    const f = reserveFixture({ agendas: 0, station: true }),
      actor = input(f.state),
      action = actor.legalActions.find((a) => a.type === "rez_ice")!;
    const ice = actor.playerView.servers.find((s) => s.id === "hq")!.ice[0]!;
    delete ice.effectivePostRezActionRunQuotes;
    delete ice.effectivePostRezRunQuote;
    expect(currentDefenseIceRezPayment(actor, action)?.regularCredits).toBe(0);
    const first = decide(f.state, "rez_ice"),
      pending = input(first.state),
      choiceAction = pending.legalActions.find(
        (a) => a.type === "resolve_choice",
      )!;
    expect(() =>
      selectedDefenseIceRezPayment(pending, choiceAction, undefined),
    ).toThrow();
  });
  it("prepares an actual priced current ICE through the ordinary reserve-source rez and then pays its real Defense route", () => {
    const f = reserveFixture({ agendas: 0, station: true, cash: 2 });
    f.state.cardInstances[f.station!]!.rezzed = false;
    f.state.cardInstances[f.station!]!.faceup = false;
    delete f.state.cardInstances[f.station!]!.counters;
    const initial = structuredClone(f.state);
    const source = decide(f.state, "rez_card");
    expect(source.chosen.source).toBe(f.station);
    expect(source.state.corp.credits).toBe(
      initial.corp.credits - printedRez(657),
    );
    expect(source.state.cardInstances[f.station!]!.counters?.bit).toBe(charge);
    const rez = decide(source.state, "rez_ice");
    const paid = decide(rez.state, "resolve_choice");
    expect(paid.state.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(paid.state.corp.archives).toContain(f.station!);
    expect(paid.state.corp.credits).toBe(source.state.corp.credits);
    const replay = replayEvents(
      initial,
      paid.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(paid.state));
  });
  it("executes the real rez, payment choice and run continuation through the selected Defense steps and replays", () => {
    const f = reserveFixture({ station: true });
    f.state.cardInstances[f.agendas[0]!]!.counters = { bit: 2 };
    const initial = structuredClone(f.state);
    const first = decide(f.state, "rez_ice");
    expect(first.state.cardInstances[f.ice]!.rezzed).toBe(false);
    expect(first.state.corp.credits).toBe(0);
    const paid = decide(first.state, "resolve_choice");
    expect(paid.plan.route?.planInstanceId).toBe(
      first.plan.route?.planInstanceId,
    );
    expect(paid.decision.selectedChoices).toMatchObject({
      selectedOptionIds: [`ice_rez_credit:${f.station}`],
      selectedOptionAmounts: [1],
    });
    expect(paid.state.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(
      paid.state.cardInstances[f.agendas[0]!]!.counters?.bit,
    ).toBeUndefined();
    expect(paid.state.cardInstances[f.station!]!.counters?.bit).toBe(
      charge - 1,
    );
    expect(paid.state.corp.credits).toBe(0);
    const replay = replayEvents(
      initial,
      paid.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(paid.state));
  });
  it("binds sources, target, state, current price and the normal pool without inventing unrestricted money", () => {
    const f = reserveFixture({ station: true, cash: 2 });
    const actor = input(f.state);
    const action = actor.legalActions.find((a) => a.type === "rez_ice")!;
    expect(currentDefenseIceRezPayment(actor, action)).toMatchObject({
      regularCredits: 0,
      selection: [],
    });
    expect(actor.playerView.own.credits).toBe(2);
    for (const changed of [
      {
        ...action,
        corpIceRezPaymentQuote: {
          ...action.corpIceRezPaymentQuote!,
          stateVersion: f.state.stateVersion - 1,
        },
      },
      {
        ...action,
        corpIceRezPaymentQuote: {
          ...action.corpIceRezPaymentQuote!,
          creditCost: 2,
        },
      },
      {
        ...action,
        corpIceRezPaymentQuote: {
          ...action.corpIceRezPaymentQuote!,
          regularCreditsAvailable: 7,
        },
      },
      {
        ...action,
        corpIceRezPaymentQuote: {
          ...action.corpIceRezPaymentQuote!,
          targetCardInstanceId: "wrong",
        },
      },
      {
        ...action,
        corpIceRezPaymentQuote: {
          ...action.corpIceRezPaymentQuote!,
          sources: [
            { ...action.corpIceRezPaymentQuote!.sources[0]!, available: 7 },
          ],
        },
      },
    ])
      expect(currentDefenseIceRezPayment(actor, changed)).toBeUndefined();
  });
  it("natively chooses and applies the compulsory reserve rez without a payment choice", () => {
    const f = reserveFixture({ station: true });
    const initial = structuredClone(f.state);
    const rez = decide(f.state, "rez_ice");
    expect(rez.state.pendingChoice).toBeUndefined();
    expect(rez.decision.selectedChoices).toBeUndefined();
    expect(rez.state.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(rez.state.cardInstances[f.agendas[0]!]!.counters?.bit).toBe(2);
    expect(rez.state.cardInstances[f.station!]!.counters?.bit).toBe(charge);
    expect(rez.state.corp.credits).toBe(0);
    const replay = replayEvents(
      initial,
      rez.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(rez.state));
  });
});
