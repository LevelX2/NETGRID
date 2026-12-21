import { expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  apply,
  toCorpTurnFromRunnerMain,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  RESIDENT_PLAN_PORTFOLIO_SCHEMA_VERSION,
  type ResidentPlanPortfolio,
} from "../../plans/resident-plan-portfolio";
import type { PlanSchedulerContext } from "../../plans/plan-scheduler";
import { corpTacticalProposal } from "../../plans/corp-tactical-module-support";
import {
  deduplicatePlanProposals,
  instantiatePlanProposal,
} from "../../plans/plan-instance";
import type { CorpAmbushSignal } from "../../plans/corp-tactical-plan-contracts";
import { ambushModule } from "./ambush-plan-module";
import { buildCorpAmbushPlanSignals } from "./corp-ambush-plan-signals";
import { corpAccessPaymentChoiceSignal } from "./corp-access-payment-choice";

const trap = 1006;
const deck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "corp-access-payment-window-lifecycle",
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: trap, quantity: 1 }],
};
const inputFor = (state: GameState) =>
  buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side: "corp",
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
function candidatesFor(input: ReturnType<typeof inputFor>) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      input.playerView.own.gripOrHq.flatMap((card) =>
        card.known && card.definitionId !== undefined
          ? [[card.instanceId, card.definitionId]]
          : [],
      ),
    ),
  });
}

it("retires the paid HQ access choice without duplicating the same card's resident install", () => {
  const beginning = toRunnerTurn(
    createGameAfterSetup({ seed: deck.id, corpDeck: deck }),
  );
  RealEngineFixtureBuilder.forState(beginning)
    .withCorpHqSize(0)
    .withCorpCardInHq(trap)
    .withCorpCredits(12);
  const ownTrap = beginning.corp.hq[0]!;
  let state = apply(
    beginning,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  for (let i = 0; i < 10 && !state.pendingChoice; i++) {
    const next = getLegalActions(state, "runner").find(
      (a) => a.type === "access_card" || a.type === "continue_run",
    );
    expect(next, "native HQ access").toBeDefined();
    state = apply(state, "runner", (a) => a.actionId === next!.actionId);
  }
  const accessInput = inputFor(state);
  const payment = corpAccessPaymentChoiceSignal(
    accessInput,
    candidatesFor(accessInput),
  );
  expect(payment?.sourceInstanceId).toBe(ownTrap);
  expect(payment?.accessPaymentChoiceBinding).toMatchObject({
    choiceId: state.pendingChoice?.choiceId,
    observedAtStateVersion: state.stateVersion,
    creditCost: 2,
  });
  const { accessPaymentChoiceBinding: binding, ...paymentSignal } = payment!;
  const ordinary: CorpAmbushSignal = {
    ...paymentSignal,
    ambushId: `ambush:${ownTrap}`,
    serverId: "new_remote",
    phase: "install",
    actionIds: [],
    purposeCode: "establish_remote_ambush",
    evidenceCode: "resident_hq_install",
  };
  const retain = (signal: CorpAmbushSignal) =>
    instantiatePlanProposal(
      corpTacticalProposal(
        "corp.ambush_and_bluff",
        signal.ambushId,
        { kind: "ambush", signal },
        "P3",
        [],
        signal.evidenceCode,
        { kind: "server", id: signal.serverId },
        "sticky_goal",
      ),
      state.stateVersion,
    );
  const previous: ResidentPlanPortfolio = {
    schemaVersion: RESIDENT_PLAN_PORTFOLIO_SCHEMA_VERSION,
    side: "corp",
    stateVersion: state.stateVersion,
    instances: [retain(ordinary), retain(payment!)],
    transitions: [],
    completionHistory: [],
  };
  const before = state.corp.credits;
  const paid = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: binding!.actionId,
    clientKnownStateVersion: state.stateVersion,
    selectedChoices: {
      choiceId: binding!.choiceId,
      selectedOptionIds: binding!.selectedOptionIds,
    },
  });
  if (!paid.ok) throw Error(paid.error.code);
  state = paid.state;
  expect(state.corp.credits).toBe(before - 2);
  for (let i = 0; i < 10 && state.run; i++) {
    const next = getLegalActions(state, "runner").find(
      (a) => a.type === "decline_trash" || a.type === "continue_run",
    );
    expect(next, "native access cleanup").toBeDefined();
    state = apply(state, "runner", (a) => a.actionId === next!.actionId);
  }
  expect(state.run).toBeUndefined();
  expect(state.corp.hq).toContain(ownTrap);
  state = toCorpTurnFromRunnerMain(state);
  const input = inputFor(state);
  const candidates = candidatesFor(input);
  const signals = buildCorpAmbushPlanSignals({ input, candidates, previous });
  expect(signals.filter((s) => s.sourceInstanceId === ownTrap)).toEqual([
    expect.objectContaining({ phase: "install", ambushId: ordinary.ambushId }),
  ]);
  const context: PlanSchedulerContext = {
    input,
    actionCandidates: candidates,
    turnKey: "corp:next",
    domain: {
      ambushes: signals,
      virusPressure: [],
      punishCampaigns: [],
      handManagement: [],
    },
  };
  expect(
    deduplicatePlanProposals(
      ambushModule().discover(context),
      state.stateVersion,
    ),
  ).toContainEqual(expect.objectContaining({ dedupeKey: ordinary.ambushId }));
  const replay = replayEvents(
    beginning,
    state.eventLog.slice(beginning.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});
