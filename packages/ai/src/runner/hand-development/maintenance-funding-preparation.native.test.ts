import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import type { RunnerCoverageGapSignal } from "../../plans/runner-coverage-contracts";
import { runnerActionDispositions } from "../../runtime/plan-first/runner-dispositions";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { currentMaintenanceFundingPreparations } from "../../actions/runner-normal-maintenance-preparation-facts";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
import {
  runnerMaintenancePayment,
  type GameState,
  type LegalAction,
  type DeckDefinition,
} from "@netgrid/shared";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import {
  toRunnerTurnFromCorpMain,
  moveRunnerCardCopyToGrip,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";
import decks from "./fixtures/wartungsfenster-test-decks.json";

afterEach(resetResidentPlanPortfolioMemory);
const runnerDeck = {
  ...decks.decks.runner,
  cards: [
    ...decks.decks.runner.cards,
    ...[715, 701, 694]
      .filter((id) => !decks.decks.runner.cards.some((c) => c.id === id))
      .map((id) => ({ id, quantity: 1 })),
  ].map((c) => (c.id === 715 ? { ...c, quantity: 2 } : c)),
} as DeckDefinition;
function apply(
  state: GameState,
  action: LegalAction,
  choices?: Record<string, unknown>,
) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  if (!r.ok) throw Error(r.error.code);
  expect(validateGameState(r.state).ok).toBe(true);
  return r.state;
}
function fixture(includeReward = true, protectedCentrals = true) {
  let state = createGameAfterSetup({
    seed: "maintenance-funding-preparation",
    runnerDeck,
    corpDeck: decks.decks.corp as DeckDefinition,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  state = toRunnerTurnFromCorpMain(state);
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(30)
    .withRunnerClicks(10)
    .withRunnerGripSize(0)
    .withCorpHqSize(0)
    .withRunnerProgramInstalled(629)
    .withRunnerProgramInstalled(630)
    .withRunnerProgramInstalled(631);
  if (protectedCentrals)
    RealEngineFixtureBuilder.forState(state)
      .withRezzedCorpIceOnServer("hq", 622)
      .withRezzedCorpIceOnServer("rd", 654)
      .withRezzedCorpIceOnServer("archives", 635);
  for (const id of [701, ...(includeReward ? [694] : [])]) {
    const source = moveRunnerCardCopyToGrip(state, id);
    state = apply(
      state,
      getLegalActions(state, "runner").find(
        (a) => a.type === "install_card" && a.source === source,
      )!,
    );
  }
  const target = state.runner.rig.programs.find(
    (id) => state.cardInstances[id]!.definitionId === 701,
  )!;
  state.cardInstances[target]!.maintenance = true;
  const source = moveRunnerCardCopyToGrip(state, 715);
  moveRunnerCardCopyToGrip(state, 629);
  moveRunnerCardCopyToGrip(state, 630);
  state.runner.credits = 1;
  state.runner.clicks = 4;
  return { state, source, target };
}
function input(state: GameState) {
  const i = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "maintenance-funding-preparation",
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  Object.assign(i, buildAiDecisionInputDto(i));
  return i;
}

it("does not prepare a second pool for a repair already fully funded by the installed pool", () => {
  const f = fixture(false, false);
  let state = f.state;
  const installed = f.source;
  state.runner.credits = 3;
  state.runner.clicks = 5;
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "install_card" && a.source === installed,
    )!,
  );
  f.source = moveRunnerCardCopyToGrip(state, 715);
  const i = input(state),
    sourceAction = i.legalActions.find(
      (a) => a.type === "install_card" && a.source === f.source,
    )!;
  expect(sourceAction.runnerNormalMaintenancePreparationQuote).toMatchObject({
    complete: true,
    options: [],
    fundingOptions: [],
  });
  expect(
    evaluateRunnerHandDevelopment({ input: i }).find(
      (e) => e.cardInstanceId === f.source,
    )?.installPreparation,
  ).toBeUndefined();
  const d = chooseAiAction(i),
    head = i.legalActions.find((a) => a.actionId === d.actionId)!;
  expect(head).toMatchObject({ type: "repair_card", source: f.target });
  const after = apply(state, head, d.selectedChoices);
  expect(after.runner.credits).toBe(state.runner.credits);
  expect(after.runner.heap).toContain(installed);
});
it("quotes and executes a normal repair with the last Kit credit without drawing from either source", () => {
  const f = fixture();
  f.state.runner.credits = 0;
  let state = apply(
    f.state,
    getLegalActions(f.state, "runner").find(
      (a) => a.type === "install_card" && a.source === f.source,
    )!,
  );
  const prior = state;
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "repair_card" && a.source === f.target,
    )!,
  );
  expect(state.runner.heap).toContain(f.source);
  expect(state.runner.credits).toBe(0);
  expect(state.runner.grip).toEqual(prior.runner.grip);
  expect(state.pendingChoice).toBeUndefined();
  expect(state.runnerTurnFlags?.bonusRunPending).toBe(true);
  expect(
    replayEvents(prior, state.eventLog.slice(prior.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(state));
});
it.each(["no_consumer", "no_followup_click"])(
  "does not manufacture useful funding setup: %s",
  (mode) => {
    const f = fixture();
    if (mode === "no_consumer")
      delete f.state.cardInstances[f.target]!.maintenance;
    if (mode === "first_used")
      f.state.normalMaintenanceThisTurn = {
        turnSerial: f.state.turnSerial!,
        controllers: ["runner"],
      };
    if (mode === "no_followup_click") f.state.runner.clicks = 1;
    const i = input(f.state),
      e = evaluateRunnerHandDevelopment({ input: i }).find(
        (e) => e.cardInstanceId === f.source,
      )!;
    expect(e.currentNeed).toBe("none");
    expect(e.fundingNeed).toBeUndefined();
    expect(e.installPreparation).toBeUndefined();
    const d = chooseAiAction(i);
    expect(
      i.legalActions.find((a) => a.actionId === d.actionId)?.source,
    ).not.toBe(f.source);
  },
);

function restorationFixture() {
  let state = createGameAfterSetup({
    seed: "maintenance-funding-existing-functions",
    runnerDeck,
    corpDeck: decks.decks.corp as DeckDefinition,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  state = toRunnerTurnFromCorpMain(state);
  RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(20)
    .withCorpCredits(10)
    .withRunnerClicks(4)
    .withRunnerGripSize(0)
    .withCorpHqSize(0)
    .withRunnerProgramInstalled(629)
    .withRunnerProgramInstalled(630)
    .withRunnerProgramInstalled(660)
    .withRunnerProgramInstalled(686)
    .withRezzedCorpIceOnServer("rd", 654);
  const target = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]!.definitionId === 660,
    )!,
    derez = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]!.definitionId === 686,
    )!;
  state.cardInstances[target]!.maintenance = true;
  state.cardInstances[derez]!.maintenance = true;
  const source = moveRunnerCardCopyToGrip(state, 715);
  moveRunnerCardCopyToGrip(state, 629);
  moveRunnerCardCopyToGrip(state, 630);
  const top = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === 627,
  )!;
  state.corp.rd.splice(state.corp.rd.indexOf(top), 1);
  state.corp.rd.unshift(top);
  return { state, source, target, derez };
}

it("keeps joint funding witnesses when an existing pool can fund each receiver alone but not their paid prefix", () => {
  const f = restorationFixture();
  let state = f.state;
  const existing = f.source;
  state.runner.clicks = 5;
  state = apply(
    state,
    getLegalActions(state, "runner").find(
      (a) => a.type === "install_card" && a.source === existing,
    )!,
  );
  // Controlled remaining-pool state after an earlier payment.
  state.cardInstances[existing]!.counters!.bit = 2;
  const source = moveRunnerCardCopyToGrip(state, 715);
  const action = getLegalActions(state, "runner").find(
      (a) => a.type === "install_card" && a.source === source,
    )!,
    q = action.runnerNormalMaintenancePreparationQuote!;
  expect(q.complete).toBe(true);
  if (!q.complete) throw Error(q.reason);
  expect(
    q.fundingOptions.some(
      (o) =>
        o.targetCardId === f.target &&
        o.repairTargetIds.includes(f.derez) &&
        o.fundingSourceCredits > 0,
    ),
  ).toBe(true);
});
it("uses the same funding setup for an installed breaker without a draw reward", () => {
  const f = restorationFixture(),
    before = structuredClone(f.state);
  let state = f.state;
  const offered = getLegalActions(state, "runner").find(
    (a) => a.type === "install_card" && a.source === f.source,
  )!;
  expect(offered.runnerNormalMaintenancePreparationQuote).toMatchObject({
    complete: true,
    options: [],
    fundingOptions: expect.arrayContaining([
      expect.objectContaining({ targetCardId: f.target }),
    ]),
  });
  for (const type of ["install_card", "repair_card"]) {
    const i = input(state),
      d = chooseAiAction(i),
      a = i.legalActions.find((a) => a.actionId === d.actionId)!;
    expect(a.type).toBe(type);
    expect(a.source).toBe(type === "install_card" ? f.source : f.target);
    expect(d.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe(
      "runner.rig_and_coverage",
    );
    state = apply(state, a, d.selectedChoices);
  }
  expect(state.cardInstances[f.target]!.maintenance).not.toBe(true);
  expect(state.runner.credits).toBe(20);
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
it("keeps a native Kit install executable for the bound Coverage repair without a Defense need", () => {
  const f = restorationFixture();
  const i = input(f.state);
  const offered = i.legalActions.find(
    (action) => action.type === "install_card" && action.source === f.source,
  )!;
  expect(currentMaintenanceFundingPreparations(i, offered)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ targetCardId: f.target }),
    ]),
  );
  const candidates = buildActionSemanticCandidates({
    legalActions: i.legalActions,
    observerSide: "runner",
    stateVersion: i.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      i.playerView,
    ),
  });
  const gap = {
    gapId: "coverage:exact-maintenance-sentry",
    requiredRole: "breaker_sentry",
    priorityClass: "P4",
    evidenceCode: "native_repair_preparation_test",
    deckHasAnswer: false,
    answerInHand: false,
    preparationActionIds: [offered.actionId],
    fundingActionIds: [],
    directSearchActionIds: [],
    searchEngineSetupActionIds: [],
    drawForAnswerActionIds: [],
  } satisfies RunnerCoverageGapSignal;
  const classify = (currentGap: RunnerCoverageGapSignal) =>
    runnerActionDispositions(
      i,
      candidates,
      {
        creditBanks: [],
        recurringEconomy: [],
        resourceLifecycle: [],
        shellTradersPipelines: [],
        runWindows: [],
        developments: [],
        coverageGaps: [currentGap],
        centralPressure: [],
        remoteContests: [],
        installedAgendaScores: [],
        installedCardLiquidationChoices: [],
        fundingNeeds: [],
        defense: {
          activeTags: 0,
          forgoUnsafeRunCapacity: false,
          handBufferActionIds: [],
          defenseSupportRejectedInstallActionIds: [offered.actionId],
        },
      } as never,
      [],
      [],
      () => undefined,
    ).filter((entry) => entry.actionId === offered.actionId);
  const defenseDeferral = expect.objectContaining({
    ownerModuleId: "runner.defense_and_recovery",
    evidenceCode:
      "runner_defense_support_install_deferred_no_current_need_or_constraint",
  });
  expect(classify(gap)).not.toContainEqual(defenseDeferral);
  expect(classify({ ...gap, preparationActionIds: [] })).toContainEqual(
    defenseDeferral,
  );
  expect(classify({ ...gap, requiredRole: "breaker_wall" })).toContainEqual(
    defenseDeferral,
  );
});

it("quotes the restored continuing-derez function after the whole funded repair prefix", () => {
  const f = restorationFixture();
  const action = getLegalActions(f.state, "runner").find(
      (a) => a.type === "install_card" && a.source === f.source,
    )!,
    q = action.runnerNormalMaintenancePreparationQuote!;
  expect(q.complete).toBe(true);
  if (!q.complete) throw Error(q.reason);
  const option = q.fundingOptions.find(
    (o) =>
      o.targetCardId === f.derez &&
      o.repairTargetIds.includes(f.target) &&
      o.derez?.complete,
  );
  expect(option).toBeDefined();
  expect(
    option!.prepared.own.rig?.find((c) => c.instanceId === f.target)
      ?.maintenance,
  ).not.toBe(true);
  expect(JSON.stringify(option)).not.toContain('"actionId"');
  const i = input(f.state),
    e = evaluateRunnerHandDevelopment({ input: i }).find(
      (e) => e.cardInstanceId === f.source,
    )!;
  expect(e.installPreparation?.receiverCardIds).toEqual(
    expect.arrayContaining([f.target, f.derez]),
  );
  expect(e.currentNeed).toBe("useful_now");
});

it("does not add funding setup when the same useful function already has a cheaper current repair route", () => {
  const f = restorationFixture();
  delete f.state.cardInstances[f.target]!.maintenance;
  const installed = f.source;
  f.state = apply(
    f.state,
    getLegalActions(f.state, "runner").find(
      (a) => a.type === "install_card" && a.source === installed,
    )!,
  );
  f.source = moveRunnerCardCopyToGrip(f.state, 715);
  const i = input(f.state),
    e = evaluateRunnerHandDevelopment({ input: i }).find(
      (e) => e.cardInstanceId === f.source,
    )!;
  const direct = i.legalActions.find(
    (a) =>
      a.type === "repair_card" &&
      a.source === f.derez &&
      runnerMaintenancePayment(a)?.poolCredits === 0,
  );
  expect(direct).toBeDefined();
  expect(direct?.costs[0]?.clicks).toBe(1);
  expect(e.installPreparation).toBeUndefined();
  expect(e.currentNeed).toBe("none");
  const d = chooseAiAction(i);
  expect(
    i.legalActions.find((a) => a.actionId === d.actionId)?.source,
  ).not.toBe(f.source);
});

it.each(["frame_version", "receiver", "funding_amount", "function_source"])(
  "rejects damaged conditional funding facts: %s",
  (mode) => {
    const f = restorationFixture(),
      i = input(f.state),
      action = structuredClone(
        i.legalActions.find(
          (a) => a.type === "install_card" && a.source === f.source,
        )!,
      );
    const q = action.runnerNormalMaintenancePreparationQuote!;
    expect(q.complete).toBe(true);
    if (!q.complete) throw Error(q.reason);
    const o = q.fundingOptions.find((o) => o.derez?.complete)!;
    expect(o).toBeDefined();
    if (mode === "frame_version") o.boardStateVersion++;
    if (mode === "receiver") o.repairTargetIds = ["foreign"];
    if (mode === "funding_amount")
      o.fundingSourceCredits = o.repairCost.credits + 1;
    if (mode === "function_source" && o.derez?.complete)
      o.derez.facts.sourceDefinitionId = 660;
    expect(() => currentMaintenanceFundingPreparations(i, action)).toThrow(
      /engine_quote_contract_failed/,
    );
  },
);

it("uses the finite payer to restore a funded multiaccess without a draw reward", () => {
  const f = fixture(false, false);
  f.state.runner.credits = 3;
  f.state.runner.clicks = 4;
  const initial = structuredClone(f.state);
  let state = f.state;
  const first = chooseAiAction(input(state));
  const install = getLegalActions(state, "runner").find(
    (a) => a.actionId === first.actionId,
  )!;
  expect(
    install,
    JSON.stringify(first.decisionDebug?.planFirstDecision?.turnPlanning?.heads),
  ).toMatchObject({ type: "install_card", source: f.source });
  expect(first.decisionDebug!.planFirstDecision!.selectedPlan!.moduleId).toBe(
    "runner.develop_board_and_hand",
  );
  state = apply(state, install, first.selectedChoices);
  const second = chooseAiAction(input(state));
  const repair = getLegalActions(state, "runner").find(
    (a) => a.actionId === second.actionId,
  )!;
  expect(repair).toMatchObject({ type: "repair_card", source: f.target });
  state = apply(state, repair, second.selectedChoices);
  expect(state.cardInstances[f.target]!.maintenance).toBeUndefined();
  expect(state.runner.credits).toBe(3);
  expect(state.runner.heap).toContain(f.source);
  expect(state.runner.grip).toEqual(
    initial.runner.grip.filter((id) => id !== f.source),
  );
  const third = chooseAiAction(input(state));
  const run = getLegalActions(state, "runner").find(
    (a) => a.actionId === third.actionId,
  )!;
  expect(run.source).toBe(f.target);
  state = apply(state, run, third.selectedChoices);
  expect(state.run).toBeDefined();
  expect(state.cardInstances[f.target]!.maintenance).toBe(true);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
