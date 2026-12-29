import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  runnerDirectInstallActionIdMatches,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  apply,
  installRunnerResourceForTest,
  installRunnerProgramForTest,
  installRunnerHardwareForTest,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  nativeInput,
  apply as applyNative,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { simulationEngineRuntimeOptions } from "../../simulation/engine-selection";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { currentBoundRunnerSelfCoveragePaymentInstallGap } from "../run-window/run-window-cost-offers";
import type { CoverageState } from "./coverage-types";

afterEach(resetResidentPlanPortfolioMemory);
function fixture() {
  const runnerDeck = {
    ...DEMO_DECKS.demo_runner_001,
    cards: [
      ...[
        248, 185, 191, 252, 335, 374, 297, 170, 298, 320, 288, 306, 310, 323,
        324,
      ].map((id) => ({ id, quantity: 3 })),
    ],
  };
  const corpDeck = {
    ...DEMO_DECKS.demo_corp_001,
    cards: [
      ...DEMO_DECKS.demo_corp_001.cards,
      ...[91, 75, 98, 667].map((id) => ({ id, quantity: 1 })),
    ],
  };
  let state = createGameAfterSetup({
    seed: "native-self-coverage-install-payment",
    runnerDeck,
    corpDeck,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 14;
  putCorpRootInRemote(state, 667);
  const wall = putCorpIceOnServer(state, "r1", 91);
  state.cardInstances[wall]!.faceup = true;
  state.cardInstances[wall]!.rezzed = true;
  putCorpIceOnServer(state, "hq", 75);
  putCorpIceOnServer(state, "rd", 98);
  state = toRunnerTurnFromCorpMain(state);
  const bank = installRunnerResourceForTest(state, 191);
  installRunnerResourceForTest(state, 374);
  installRunnerProgramForTest(state, 252);
  installRunnerHardwareForTest(state, 335);
  for (const id of [...state.runner.grip]) {
    state.runner.grip.splice(state.runner.grip.indexOf(id), 1);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const breaker = moveRunnerCardToGrip(state, 248);
  const otherBreaker = Object.entries(state.cardInstances).find(
    ([id, c]) =>
      id !== breaker && c.definitionId === 248 && c.zone.zone === "stack",
  )![0] as typeof breaker;
  state.runner.stack.splice(state.runner.stack.indexOf(otherBreaker), 1);
  state.runner.grip.push(otherBreaker);
  state.cardInstances[otherBreaker]!.zone = { side: "runner", zone: "grip" };
  for (const id of [185, 297, 170, 298, 320]) moveRunnerCardToGrip(state, id);
  state.runner.credits = 6;
  state.runner.clicks = 2;
  return { state, bank, breaker, otherBreaker };
}
function choose(state: GameState, initialBreaker?: string, bankOnly?: string) {
  const input = {
    ...nativeInput(state, "runner"),
    difficulty: "normal" as const,
  };
  if (initialBreaker)
    input.legalActions = input.legalActions.filter(
      (a) =>
        (a.type !== "play_event" ||
          state.cardInstances[String(a.source)]?.definitionId === 185) &&
        (a.type !== "install_card" || a.source === initialBreaker),
    );
  if (bankOnly)
    input.legalActions = input.legalActions.filter(
      (a) => a.source === bankOnly,
    );
  const decision = chooseAiAction(
    input,
    simulationEngineRuntimeOptions(state, "runner"),
  );
  expect(decision.fallbackUsed).toBe(false);
  return { input, decision, portfolio: residentPlanPortfolioSnapshot(input)! };
}
it.each([false, true] as const)(
  "keeps the self-owned coverage install through the actual bank window (controlled bank=%s)",
  (bankUsed) => {
    let { state, bank, breaker, otherBreaker } = fixture();
    const initial = structuredClone(state);
    const first = choose(state, breaker);
    const selected = first.input.legalActions.find(
      (a) => a.actionId === first.decision.actionId,
    )!;
    expect(selected).toMatchObject({ type: "install_card", source: breaker });
    const origin = first.portfolio.pendingRunnerCostPenaltySupportOrigin!;
    expect(origin.rootPlanInstanceId).toBe(origin.executorInstanceId);
    const old = first.portfolio.instances.find(
      (i) => i.instanceId === origin.executorInstanceId,
    )!.moduleState as CoverageState;
    expect(old).toMatchObject({
      kind: "coverage",
      phase: "install_answer",
      gap: { requiredRole: "breaker_wall", handAnswerDefinitionId: 248 },
    });
    state = applyNative(state, selected, first.decision.selectedChoices);
    expect(state.runner.credits).toBe(6);
    expect(state.runner.clicks).toBe(2);
    expect(getLegalActions(state, "runner")).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ source: bank }),
        expect.objectContaining({
          actionId: selected.actionId,
          payload: expect.objectContaining({
            runnerCostPenaltySupportContinuation: true,
          }),
        }),
      ]),
    );
    const boundInput = {
      ...nativeInput(state, "runner"),
      difficulty: "normal" as const,
    };
    expect(
      runnerDirectInstallActionIdMatches(
        boundInput.legalActions.find((a) => a.actionId === selected.actionId)!,
      ),
    ).toBe(true);
    const retained = currentBoundRunnerSelfCoveragePaymentInstallGap(
      boundInput,
      first.portfolio,
    );
    expect(retained).toMatchObject({
      gapId: old.gap.gapId,
      requiredRole: "breaker_wall",
      handAnswerDefinitionId: 248,
      installActionIds: [selected.actionId],
      fundingActionIds: [],
      directSearchActionIds: [],
      searchEngineSetupActionIds: [],
      drawForAnswerActionIds: [],
    });
    expect(retained?.targetRunActionId).toBeUndefined();
    expect(retained?.installActionValues).toBeUndefined();
    expect(retained?.sameTurnRunConversion).toBeUndefined();
    expect(retained?.preInstallIncome).toBeUndefined();
    expect(retained?.installCreditPreparation).toBeUndefined();
    expect(retained?.heapRecoveryPreparation).toBeUndefined();
    if (!bankUsed) {
      for (const kind of [
        "foreign-parent",
        "foreign-requester",
        "wrong-role",
        "wrong-source",
        "wrong-source-copy",
        "wrong-variant",
        "encounter-target",
        "missing-install",
        "wrong-step",
        "wrong-window",
        "stale-version",
        "duplicate-opening",
        "missing-opening",
        "unrelated-offer",
        "missing-executor",
        "wrong-lease",
      ] as const) {
        const p = structuredClone(first.portfolio),
          i = structuredClone(boundInput);
        const leaf = p.instances.find(
          (e) => e.instanceId === origin.executorInstanceId,
        )!;
        const g = (leaf.moduleState as CoverageState).gap;
        const a = i.legalActions.find((e) => e.actionId === selected.actionId)!;
        switch (kind) {
          case "foreign-parent":
            leaf.parentInstanceId = "foreign";
            break;
          case "foreign-requester":
            g.requesterPlanInstanceId = "foreign";
            break;
          case "wrong-role":
            g.requiredRole = "breaker_sentry";
            break;
          case "wrong-source":
            a.payload!.cardId = bank;
            break;
          case "wrong-source-copy": {
            expect(
              i.playerView.own.gripOrHq.some(
                (c) =>
                  c.instanceId === otherBreaker &&
                  c.known &&
                  c.definitionId === 248,
              ),
            ).toBe(true);
            a.source = otherBreaker;
            a.payload!.cardId = otherBreaker;
            break;
          }
          case "wrong-variant":
            a.payload!.runnerProgramTrashBeforeInstall = true;
            break;
          case "encounter-target":
            a.subroutineIndexes = [0];
            expect(runnerDirectInstallActionIdMatches(a)).toBe(false);
            break;
          case "missing-install":
            g.installActionIds = [];
            break;
          case "wrong-step":
            p.pendingRunnerCostPenaltySupportOrigin = {
              ...p.pendingRunnerCostPenaltySupportOrigin!,
              sourceStepId: "foreign",
            };
            break;
          case "wrong-window":
            a.payload!.runnerCostPenaltySupportWindowId =
              state.stateVersion + 1;
            break;
          case "stale-version":
            a.expiresAtStateVersion -= 1;
            break;
          case "duplicate-opening":
            i.eventTail = [
              ...i.eventTail!,
              structuredClone(i.eventTail!.at(-1)!),
            ];
            break;
          case "missing-opening":
            i.eventTail = [];
            break;
          case "unrelated-offer":
            i.legalActions.push({
              ...first.input.legalActions.find(
                (a) => a.type === "gain_credit",
              )!,
              expiresAtStateVersion: state.stateVersion,
            });
            break;
          case "missing-executor":
            p.instances = p.instances.filter(
              (e) => e.instanceId !== leaf.instanceId,
            );
            break;
          case "wrong-lease":
            p.turnPlanExecutionLease!.currentBinding.actionId = "foreign";
            break;
        }
        expect(
          currentBoundRunnerSelfCoveragePaymentInstallGap(i, p),
          kind,
        ).toBeUndefined();
      }
    }
    const wrongPhysicalCopy = (
      input: typeof boundInput,
      portfolio: typeof first.portfolio,
    ) => {
      const i = structuredClone(input),
        p = structuredClone(portfolio);
      delete p.turnPlanExecutionLease;
      const a = i.legalActions.find((e) => e.actionId === selected.actionId)!;
      expect(
        i.playerView.own.gripOrHq.some(
          (c) =>
            c.instanceId === otherBreaker && c.known && c.definitionId === 248,
        ),
      ).toBe(true);
      a.source = otherBreaker;
      a.payload!.cardId = otherBreaker;
      expect(runnerDirectInstallActionIdMatches(a)).toBe(false);
      expect(
        currentBoundRunnerSelfCoveragePaymentInstallGap(i, p),
      ).toBeUndefined();
    };
    wrongPhysicalCopy(boundInput, first.portfolio);
    let next = choose(state, undefined, bankUsed ? bank : undefined);
    if (bankUsed) {
      const funding = next.input.legalActions.find(
        (a) => a.actionId === next.decision.actionId,
      )!;
      expect(funding.source).toBe(bank);
      expect(
        next.portfolio.pendingRunnerCostPenaltySupportOrigin,
      ).toMatchObject(origin);
      state = applyNative(state, funding, next.decision.selectedChoices);
      expect(state.runner.credits).toBe(9);
      expect(state.runner.clicks).toBe(2);
      expect(state.runner.heap).toContain(bank);
      expect(
        currentBoundRunnerSelfCoveragePaymentInstallGap(
          nativeInput(state, "runner"),
          next.portfolio,
        )?.installActionIds,
      ).toEqual([selected.actionId]);
      wrongPhysicalCopy(
        { ...nativeInput(state, "runner"), difficulty: "normal" as const },
        next.portfolio,
      );
      next = choose(state);
    }
    expect(next.decision.actionId).toBe(selected.actionId);
    expect(next.portfolio.rootForegroundInstanceId).toBe(
      origin.rootPlanInstanceId,
    );
    expect(next.portfolio.executorInstanceId).toBe(origin.executorInstanceId);
    state = applyNative(
      state,
      next.input.legalActions.find(
        (a) => a.actionId === next.decision.actionId,
      )!,
      next.decision.selectedChoices,
    );
    expect(state.runner.rig.programs).toContain(breaker);
    expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(
      currentBoundRunnerSelfCoveragePaymentInstallGap(
        nativeInput(state, "runner"),
        next.portfolio,
      ),
    ).toBeUndefined();
    expect(state.runner.credits).toBe(5 + (bankUsed ? 3 : 0));
    expect(state.runner.clicks).toBe(1);
    expect(
      replayEvents(initial, state.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  },
);
