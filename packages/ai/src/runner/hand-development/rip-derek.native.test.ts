import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type RunnerTrashCostReductionQuote,
} from "@netgrid/shared";
import {
  derekAction,
  derekFixture,
  installDerekSources,
} from "../../../../engine/src/test-fixtures/rip-derek";
import { moveRunnerCardCopyToGrip } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { currentRunnerTrashCostReductionQuote } from "../../actions/runner-trash-cost-reduction-facts";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";

afterEach(resetResidentPlanPortfolioMemory);
function inputFor(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "rip-derek-ai",
      side: "runner",
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 1258, quantity: 1 },
      ].map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  return Object.assign(input, buildAiDecisionInputDto(input));
}
function perform(
  state: GameState,
  action: LegalAction,
  selectedChoices?: Record<string, unknown>,
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  return result.state;
}
function replay(initial: GameState, state: GameState) {
  const result = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(hashState(result.state)).toBe(hashState(state));
}
function developmentFixture(material = true) {
  const f = derekFixture({ targetDefinitionId: 671, galveston: true });
  Object.assign(f.state.cardInstances[f.targetId]!, {
    faceup: material,
    rezzed: material,
  });
  RealEngineFixtureBuilder.forState(f.state)
    .withRunnerCredits(20)
    .withRunnerClicks(1)
    .withRunnerGripSize(0)
    .withCorpHqSize(0);
  // One action remains on the public temporary run lock. Installing now is a
  // real preparation opportunity; the Engine clears the lock with this action.
  f.state.runnerTurnFlags!.runLockActionsPending = 1;
  moveRunnerCardCopyToGrip(f.state, 1258);
  for (const id of f.state.runner.stack.filter(
    (id) => f.state.cardInstances[id]!.definitionId === 600,
  )) {
    f.state.runner.stack.splice(f.state.runner.stack.indexOf(id), 1);
    f.state.runner.grip.push(id);
    f.state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  }
  moveRunnerCardCopyToGrip(f.state, 595);
  return f;
}

it.each([true, false])(
  "lets native Hand development select the conditional discount only with material public receivers: %s",
  (material) => {
    const f = developmentFixture(material),
      initial = structuredClone(f.state),
      input = inputFor(f.state);
    const install = input.legalActions.find(
      (a) => a.type === "install_card" && a.source === f.sourceIds[0],
    )!;
    const q = currentRunnerTrashCostReductionQuote(input, install)!;
    expect(q).toMatchObject({
      complete: true,
      sourceCost: { clicks: 1, credits: 1 },
    });
    const e = evaluateRunnerHandDevelopment({ input }).find(
      (e) => e.cardInstanceId === f.sourceIds[0],
    )!;
    const decision = chooseAiAction(input),
      action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
    expect(
      input.legalActions.some(
        (a) =>
          a.type === "start_run" ||
          (a.type === "play_event" && a.payload?.serverId),
      ),
    ).toBe(false);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    if (material) {
      expect(e).toMatchObject({
        developmentRole: "access_payoff",
        currentNeed: "useful_now",
        liquidityTiming: "none",
        installPreparation: {
          kind: "access_trash_discount",
          actionId: install.actionId,
          priorityClass: "P5",
        },
      });
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        selectedPlan: { moduleId: "runner.develop_board_and_hand" },
        route: {
          actionId: install.actionId,
          stateVersion: f.state.stateVersion,
        },
      });
      expect(action.actionId).toBe(install.actionId);
    } else {
      expect(e).toMatchObject({
        currentNeed: "none",
        deferReason: "no_current_need",
      });
      expect(e.installPreparation).toBeUndefined();
      expect(action.source).not.toBe(f.sourceIds[0]);
    }
    expect(hashState(f.state)).toBe(hashState(initial));
    const next = perform(f.state, action, decision.selectedChoices);
    if (material) {
      expect(next.runner.rig.resources).toContain(f.sourceIds[0]);
      expect(next.runner.credits).toBe(19);
      expect(next.runnerTurnFlags?.runLockActionsPending).toBe(0);
    } else expect(next.runner.grip).toContain(f.sourceIds[0]);
    replay(initial, next);
  },
);

it("uses the native Run-window owner to pay the actual reduced trash cost", () => {
  const f = derekFixture({ targetDefinitionId: 671, location: "hq" });
  f.state.runner.credits = 5;
  let state = installDerekSources(f.state, f.sourceIds);
  state = derekAction(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  state = derekAction(state, "runner", (a) => a.type === "access_card");
  const initial = structuredClone(state),
    input = inputFor(state);
  const trash = input.legalActions.find(
    (a) => a.type === "trash_accessed_card",
  )!;
  expect(trash.costs).toEqual(
    expect.arrayContaining([expect.objectContaining({ credits: 2 })]),
  );
  expect(trash.payload).toMatchObject({
    accessTrashBaseCost: 3,
    accessTrashCostModifier: -1,
    accessTrashTotalCost: 2,
  });
  const decision = chooseAiAction(input);
  expect(decision).toMatchObject({
    actionId: trash.actionId,
    fallbackUsed: false,
    timeoutUsed: false,
  });
  expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
    selectedPlan: { moduleId: "runner.convert_run_window" },
    route: { actionId: trash.actionId, stateVersion: state.stateVersion },
  });
  state = perform(state, trash, decision.selectedChoices);
  expect(state.runner.credits).toBe(2);
  expect(state.corp.archives).toContain(f.targetId);
  replay(initial, state);
});

it.each(["missing", "version", "source", "cost", "receiver"])(
  "rejects a broken current install quote: %s",
  (mode) => {
    const f = developmentFixture(),
      input = inputFor(f.state);
    const install = structuredClone(
      input.legalActions.find(
        (a) => a.type === "install_card" && a.source === f.sourceIds[0],
      )!,
    );
    const q = JSON.parse(
      String(install.payload?.runnerTrashCostReductionQuoteJson),
    ) as Extract<RunnerTrashCostReductionQuote, { complete: true }>;
    if (mode === "missing")
      delete install.payload!.runnerTrashCostReductionQuoteJson;
    else {
      if (mode === "version") q.stateVersion++;
      if (mode === "source") q.sourceCardInstanceId = "foreign";
      if (mode === "cost") q.sourceCost.credits++;
      if (mode === "receiver") q.receivers[0]!.cardId = "foreign";
      install.payload!.runnerTrashCostReductionQuoteJson = JSON.stringify(q);
    }
    expect(() => currentRunnerTrashCostReductionQuote(input, install)).toThrow(
      /engine_quote_contract_failed/,
    );
  },
);

it("copies only positive quote data into the AI input DTO", () => {
  const f = developmentFixture(),
    input = inputFor(f.state);
  const install = input.legalActions.find(
    (a) => a.type === "install_card" && a.source === f.sourceIds[0],
  )!;
  const q = JSON.parse(
    String(install.payload?.runnerTrashCostReductionQuoteJson),
  );
  q.privateOpponentHand = [671];
  q.receivers[0].privateLabel = "untrusted";
  install.payload!.runnerTrashCostReductionQuoteJson = JSON.stringify(q);
  const dto = buildAiDecisionInputDto(input);
  expect(JSON.stringify(dto)).not.toContain("privateOpponentHand");
  expect(JSON.stringify(dto)).not.toContain("privateLabel");
  const boundInstall = dto.legalActions.find((a) => a.runnerInitialPoolInstallQuote);
  expect(boundInstall?.runnerInitialPoolInstallQuote?.options).toEqual(boundInstall?.payload);
  expect(() => buildAiDecisionInputDto({ ...input, legalActions: dto.legalActions })).not.toThrow();
  const positive = JSON.parse(
    String(dto.legalActions.find((a) => a.actionId === install.actionId)?.payload
      ?.runnerTrashCostReductionQuoteJson),
  ) as RunnerTrashCostReductionQuote;
  expect(positive.complete).toBe(true);
  if (!positive.complete) throw Error("complete public quote missing");
  const targetRef = f.state.cardInstances[f.targetId]!.publicInstallation;
  expect(targetRef).toBeDefined();
  expect(targetRef).not.toBe(f.targetId);
  const receiver = (q as Extract<RunnerTrashCostReductionQuote, { complete: true }>).receivers
    .find((entry) => entry.cardId === targetRef);
  if (!receiver) throw Error("native public receiver missing");
  expect(positive.receivers.find((entry) => entry.cardId === targetRef))
    .toMatchObject({ beforeCredits: receiver.beforeCredits, afterCredits: receiver.afterCredits });
});
