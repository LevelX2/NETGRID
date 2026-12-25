import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type DeckDefinition,
  type GameState,
} from "@netgrid/shared";
import {
  apply,
  applyChoices,
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  moveRunnerCardToGrip,
  scoreRunnerAgendaForTest,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
  rememberResidentPlanPortfolio,
} from "../../plans/resident-plan-portfolio-memory";
import { applyNativeAuditAction } from "../../test-fixtures/runner-plan-audit.test-support";
import { instantiatePlanProposal } from "../../plans/plan-instance";
import { runnerTacticalProposal } from "../../plans/runner-tactical-module-support";
import { selectResidentPlanPortfolioExecutor } from "../../plans/resident-plan-portfolio";
import { needsRunWindowOwnerAfterExposeDecline } from "./run-window-expose-trace-handoff";

afterEach(resetResidentPlanPortfolioMemory);

const runnerDeck: DeckDefinition = {
  id: "trace-handoff-fixture",
  name: "Synthetic Trace handoff",
  side: "runner",
  identity: 587,
  cards: [
    { id: 277, quantity: 1 },
    { id: 361, quantity: 1 },
    { id: 303, quantity: 1 },
    { id: 233, quantity: 42 },
  ],
};
const corpDeck: DeckDefinition = {
  ...ORIGINALSET_DEFAULT_DECKS.corp,
  cards: [
    ...ORIGINALSET_DEFAULT_DECKS.corp.cards.filter(
      (c) => ![455, 473, 589, 402, 407].includes(c.id),
    ),
    { id: 455, quantity: 1 },
    { id: 473, quantity: 1 },
    { id: 589, quantity: 1 },
    { id: 402, quantity: 1 },
    { id: 407, quantity: 1 },
  ],
};
const inputFor = (state: GameState) =>
  buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: "trace-handoff-fixture",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
function fixture() {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "trace-handoff",
      runnerDeck,
      corpDeck,
      traceRulesProfile: "modern_open",
    }),
  );
  state.runner.credits = 4;
  scoreRunnerAgendaForTest(state, 402);
  scoreRunnerAgendaForTest(state, 407);
  state.corp.credits = 6;
  state.runner.clicks = 2;
  installRunnerProgramForTest(state, 277);
  const baseLink = installRunnerResourceForTest(state, 361);
  const ice = putCorpIceOnServer(state, "hq", 455);
  for (const [server, definitionId] of [
    ["rd", 473],
    ["archives", 589],
  ] as const) {
    // Fixture owns the initial placement; a real run then witnesses all effects.
    const wall = putCorpIceOnServer(state, server, definitionId);
    state.cardInstances[wall]!.rezzed = true;
    state.cardInstances[wall]!.faceup = true;
  }
  RealEngineFixtureBuilder.forState(state).withRunnerGripSize(4);
  const expose = moveRunnerCardToGrip(state, 303);
  const initial = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "play_event" && a.source === expose,
  );
  const observed = getPlayerView(state, "runner").servers.find(
    (s) => s.id === "hq",
  )!.ice[0]!;
  state = applyChoices(state, "runner", [`card_${observed.instanceId}`]);
  expect(
    getPlayerView(state, "runner").servers.find((s) => s.id === "hq")!.ice[0]!
      .known,
  ).toBe(true);
  return { state, baseLink, ice, initial };
}
function decide(state: GameState) {
  const input = inputFor(state);
  const decision = chooseAiAction(input);
  const offer = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(offer).toBeDefined();
  return {
    input,
    decision,
    offer,
    portfolio: residentPlanPortfolioSnapshot(input)!,
  };
}
it("returns the completed expose child to a native Trace run-window executor", () => {
  const { state: starting, baseLink, ice, initial } = fixture();
  let state = starting;
  // Controlled initial resident binding: strategy selection is not this
  // test's contract. The start and every later action are actual Engine offers.
  const input = inputFor(state);
  const start = input.legalActions.find(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  )!;
  expect(start).toBeDefined();
  const parent = instantiatePlanProposal(
    runnerTacticalProposal(
      "runner.pressure_central",
      "central:hq",
      {
        kind: "central_pressure",
        signal: {
          pressureId: "central:hq",
          serverId: "hq",
          purpose: "information",
          strategyLineIds: [],
          priorityClass: "P4",
          reachable: true,
          marginalValue: 60,
          evidenceCode: "synthetic_initial_run_binding",
          runActionIds: [start.actionId],
        },
      },
      "P4",
      [],
      { kind: "server", id: "hq" },
      true,
      "synthetic_initial_run_binding",
    ),
    state.stateVersion,
  );
  const root = parent.instanceId;
  const portfolio = selectResidentPlanPortfolioExecutor({
    portfolio: {
      schemaVersion: "resident-plan-portfolio-v2",
      side: "runner",
      stateVersion: state.stateVersion,
      instances: [parent],
      completionHistory: [],
      transitions: [],
      selectedActionOrigin: {
        rootPlanInstanceId: root,
        executorInstanceId: root,
        selectedActionId: start.actionId,
        selectedAtStateVersion: state.stateVersion,
        continuedThroughStateVersion: state.stateVersion,
        immediateChoicePolicy: "resolve_runner_run_start_order",
        sourceActionType: "start_run",
        sourceStepId: `${root}:pressure:hq`,
      },
    },
    selectedExecutorInstanceId: root,
    timingPoint: state.timingPoint,
    reason: "executor_selected",
  });
  rememberResidentPlanPortfolio(input, portfolio);
  state = applyNativeAuditAction(state, start);
  let d = decide(state);
  expect(d.offer.payload?.approachIceExposeDecision).toBe("decline");
  const child = d.portfolio.executorInstanceId;
  expect(child).not.toBe(root);
  state = applyNativeAuditAction(state, d.offer, d.decision.selectedChoices);
  state = apply(state, "corp", (a) => a.type === "rez_ice" && a.source === ice);
  const encounter = inputFor(state);
  const previous = residentPlanPortfolioSnapshot(encounter)!;
  expect(needsRunWindowOwnerAfterExposeDecline(encounter, previous)).toBe(true);
  // The actual complete native input and resident portfolio are immutable.
  // Counterprobes alter exactly one projected fact without applying anything.
  const before = JSON.stringify({ encounter, previous });
  for (const defect of [
    "foreign_root",
    "foreign_source",
    "foreign_run",
    "wrong_receipt_actor",
    "wrong_rez_server",
    "wrong_rez_source",
    "receipt_gap",
    "wrong_turn",
    "unrelated_window",
    "wrong_ice",
  ]) {
    const bad = structuredClone(encounter),
      stale = structuredClone(previous);
    const childState = stale.instances.find(
      (p) => p.instanceId === stale.executorInstanceId,
    )!;
    const signal = (
      childState.moduleState as import("../expose-information/expose-information-types").ExposeInformationState
    ).signal;
    const decline = bad.eventTail!.find(
      (e) => e.stateVersionBefore === stale.stateVersion,
    )!;
    const rez = bad.eventTail!.find(
      (e) => e.stateVersionAfter === bad.playerView.stateVersion,
    )!;
    switch (defect) {
      case "foreign_root":
        stale.rootForegroundInstanceId = "foreign-root";
        break;
      case "foreign_source":
        signal.sourceCardInstanceId = "foreign-source";
        break;
      case "foreign_run":
        signal.runId = Number(signal.runId) + 1;
        break;
      case "wrong_receipt_actor":
        decline.publicPayload.actor = "corp";
        break;
      case "wrong_rez_server":
        rez.publicPayload.serverId = "rd";
        break;
      case "wrong_rez_source":
        rez.publicPayload.cardDefinitionId = 473;
        break;
      case "receipt_gap":
        bad.eventTail = bad.eventTail!.filter((e) => e !== decline);
        break;
      case "wrong_turn":
        rez.turnSerial = (rez.turnSerial ?? 0) + 1;
        break;
      case "unrelated_window":
        bad.playerView.timingPoint = "runner_action.main";
        break;
      case "wrong_ice":
        signal.targetIceInstanceId = "foreign-ice";
        break;
    }
    expect(needsRunWindowOwnerAfterExposeDecline(bad, stale), defect).toBe(
      false,
    );
  }
  expect(JSON.stringify({ encounter, previous })).toBe(before);

  d = decide(state);
  expect(d.offer.type).toBe("continue_run");
  const leaf = d.portfolio.executorInstanceId;
  expect(leaf).not.toBe(child);
  expect(d.portfolio.rootForegroundInstanceId).toBe(root);
  expect(
    d.portfolio.instances.find((p) => p.instanceId === leaf)?.moduleId,
  ).toBe("runner.convert_run_window");
  state = applyNativeAuditAction(state, d.offer, d.decision.selectedChoices);
  state = applyChoices(state, "corp", ["bid_0"]);
  const credits = state.runner.credits;
  d = decide(state);
  expect(d.decision.selectedChoices?.selectedOptionIds).toEqual([
    `trace_base_link_${baseLink}`,
  ]);
  expect(
    d.decision.decisionDebug?.planFirstDecision?.executionOrigin
      ?.rootPlanInstanceId,
  ).toBe(root);
  expect(
    d.decision.decisionDebug?.planFirstDecision?.executionOrigin
      ?.leafPlanInstanceId,
  ).toBe(leaf);
  state = applyNativeAuditAction(state, d.offer, d.decision.selectedChoices);
  expect(state.runner.credits).toBe(credits - 2);
  expect(state.trace?.baseLinkSourceId).toBe(baseLink);
  expect(state.trace?.runnerLink).toBe(4);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});
