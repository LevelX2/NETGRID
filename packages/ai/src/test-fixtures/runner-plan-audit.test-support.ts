import {
  applyAction,
  createGameAfterSetup,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type AiDecision,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { expect } from "vitest";
import { toRunnerTurn } from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../runtime/visible-source-definitions";
import { instantiatePlanProposal } from "../plans/plan-instance";
import type { PlanModule, PlanSchedulerContext } from "../plans/plan-scheduler";
import type { ResidentPlanPortfolio } from "../plans/resident-plan-portfolio";

export const auditRunnerDeck = {
  ...ORIGINALSET_DEFAULT_DECKS.runner,
  cards: [
    { id: 396, quantity: 2 },
    { id: 169, quantity: 1 },
    { id: 304, quantity: 1 },
    { id: 266, quantity: 1 },
    { id: 595, quantity: 12 },
  ],
};
export function nativeRunnerAuditState() {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "runner-plan-audit",
      runnerDeck: auditRunnerDeck,
      corpDeck: ORIGINALSET_DEFAULT_DECKS.corp,
    }),
  );
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(20)
    .withRunnerClicks(4)
    .withRunnerGripSize(0)
    .withRunnerCardInGrip(396)
    .withRunnerCardInGrip(169)
    .withRunnerCardInGrip(304)
    .withRunnerCardInGrip(266);
  expect(validateGameState(state).ok).toBe(true);
  return state;
}
export function nativeRunnerAuditInput(
  state: GameState,
  deck = auditRunnerDeck,
) {
  return buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: "runner-plan-audit",
      cards: deck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}
export function nativeRunnerAuditFrame(
  state = nativeRunnerAuditState(),
  deck = auditRunnerDeck,
) {
  const input = nativeRunnerAuditInput(state, deck);
  const actionCandidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: state.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  return { state, input, actionCandidates };
}
/** A listed proposal alone does not establish that the planner compared it. */
export function expectComparedRunnerActions(
  decision: AiDecision,
  moduleId: string,
  actions: readonly LegalAction[],
) {
  const planning = decision.decisionDebug!.planFirstDecision!.turnPlanning!;
  const heads = actions.map(({ actionId }) => {
    const matches = planning.heads.filter(
      (head) => head.moduleId === moduleId && head.actionId === actionId,
    );
    expect(matches, actionId).toHaveLength(1);
    const head = matches[0]!;
    expect(head.witnessValid).toBe(true);
    expect(
      planning.consideredLines?.some(
        (line) =>
          line.firstActionId === actionId &&
          line.rootPlanInstanceId === head.rootPlanInstanceId &&
          line.steps[0]?.candidateId === head.candidateId,
      ),
      actionId,
    ).toBe(true);
    return head;
  });
  expect(new Set(heads.map((head) => head.candidateId)).size).toBe(
    actions.length,
  );
  return heads;
}

export function runnerAuditContext(
  frame: ReturnType<typeof nativeRunnerAuditFrame>,
  domain: Record<string, unknown>,
): PlanSchedulerContext {
  return {
    input: frame.input,
    actionCandidates: frame.actionCandidates,
    turnKey: "runner:audit",
    domain: {
      fundingNeeds: [],
      coverageGaps: [],
      terminalWins: [],
      centralPressure: [],
      remoteContests: [],
      developments: [],
      runWindows: [],
      ...domain,
    },
  };
}
export function auditMaterialization(
  module: PlanModule,
  context: PlanSchedulerContext,
  dedupeKey?: string,
) {
  const proposals = module.discover(context);
  const proposal =
    dedupeKey === undefined
      ? proposals[0]
      : proposals.find((p) => p.dedupeKey === dedupeKey);
  expect(proposal).toBeDefined();
  const instance = instantiatePlanProposal(
    proposal!,
    context.input.playerView.stateVersion,
  );
  const portfolio: ResidentPlanPortfolio = {
    schemaVersion: "resident-plan-portfolio-v2",
    side: "runner",
    stateVersion: context.input.playerView.stateVersion,
    instances: [instance],
    completionHistory: [],
    transitions: [],
  };
  const assessment = module.assess(instance, context, portfolio);
  const materialized = module.materialize(
    instance,
    assessment as never,
    context,
  );
  return { module, instance, portfolio, assessment, materialized };
}
export function applyNativeAuditAction(
  state: GameState,
  action: LegalAction,
  selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(validateGameState(result.state).ok).toBe(true);
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(result.state));
  return result.state;
}
