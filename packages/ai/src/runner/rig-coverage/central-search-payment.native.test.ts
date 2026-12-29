import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  apply,
  installRunnerHardwareForTest,
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  scoreRunnerAgendaForTest,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  nativeInput,
  apply as applyNative,
} from "../../../../../tests/maintenance-window/final-support/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { simulationEngineRuntimeOptions } from "../../simulation/engine-selection";
import { currentBoundRunnerCentralCoveragePayment } from "../run-window/run-window-cost-offers";
import type { CoverageState } from "./coverage-types";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);
function fixture(credits: number) {
  const runnerDeck = {
    ...DEMO_DECKS.demo_runner_001,
    cards: [
      { id: 326, quantity: 2 },
      { id: 226, quantity: 3 },
      { id: 191, quantity: 1 },
      { id: 351, quantity: 1 },
      { id: 293, quantity: 2 },
      { id: 297, quantity: 2 },
      { id: 320, quantity: 3 },
      { id: 248, quantity: 2 },
      ...[288, 306, 310, 323, 324].map((id) => ({ id, quantity: 3 })),
    ],
  };
  const corpDeck = {
    ...DEMO_DECKS.demo_corp_001,
    cards: [
      ...DEMO_DECKS.demo_corp_001.cards,
      { id: 468, quantity: 1 },
      { id: 449, quantity: 1 },
    ],
  };
  let state = createGameAfterSetup({
    seed: `native-central-search-payment-${credits}`,
    runnerDeck,
    corpDeck,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 27;
  const ice = putCorpIceOnServer(state, "rd", 468);
  state.cardInstances[ice]!.faceup = true;
  state.cardInstances[ice]!.rezzed = true;
  const wall = putCorpIceOnServer(state, "hq", 449);
  state.cardInstances[wall]!.faceup = true;
  state.cardInstances[wall]!.rezzed = true;
  state = toRunnerTurnFromCorpMain(state);
  scoreRunnerAgendaForTest(state, 588);
  scoreRunnerAgendaForTest(state, 588);
  const bank = installRunnerResourceForTest(state, 191);
  installRunnerHardwareForTest(state, 351);
  installRunnerProgramForTest(state, 248);
  // Leave the actual code-gate answer in the known own deck, never in the grip.
  for (const id of [...state.runner.grip]) {
    state.runner.grip.splice(state.runner.grip.indexOf(id), 1);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const temple = moveRunnerCardToGrip(state, 326);
  moveRunnerCardToGrip(state, 293);
  moveRunnerCardToGrip(state, 297);
  moveRunnerCardToGrip(state, 320);
  state.runner.credits = credits;
  state.runner.clicks = 3;
  return { state, bank, temple };
}
function choose(
  state: GameState,
  initialControlled = false,
  bankOnly?: string,
) {
  const input = {
    ...nativeInput(state, "runner"),
    difficulty: "normal" as const,
  };
  if (initialControlled)
    input.legalActions = input.legalActions.filter(
      (a) =>
        !(a.type === "start_run" && a.payload?.serverId === "rd") &&
        (a.type !== "play_event" ||
          [326, 293].includes(
            state.cardInstances[String(a.source)]?.definitionId ?? 0,
          )),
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
  "retains a delegated Central search through its actual bank window and private target choice (controlled bank=%s)",
  (useBank) => {
    const credits = 5;
    let { state, bank, temple } = fixture(credits);
    const initial = structuredClone(state);
    // Initial setup is controlled: exclude the separate basic R&D route and
    // unrelated events. All actual payment and target offers remain native.
    const first = choose(state, true);
    const play = first.input.legalActions.find(
      (a) => a.actionId === first.decision.actionId,
    )!;
    expect(play).toMatchObject({ type: "play_event", source: temple });
    const origin = first.portfolio.pendingRunnerCostPenaltySupportOrigin!;
    expect(
      first.portfolio.instances.find(
        (i) => i.instanceId === origin.rootPlanInstanceId,
      )?.moduleId,
    ).toBe("runner.pressure_central");
    expect(origin.executorInstanceId).not.toBe(origin.rootPlanInstanceId);
    state = applyNative(state, play, first.decision.selectedChoices);
    expect(getLegalActions(state, "runner")).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ source: bank }),
        expect.objectContaining({
          actionId: play.actionId,
          payload: expect.objectContaining({
            runnerCostPenaltySupportContinuation: true,
          }),
        }),
      ]),
    );
    expect(state.runner.credits).toBe(credits);
    expect(state.runner.clicks).toBe(3);
    const paymentInput = {
      ...nativeInput(state, "runner"),
      difficulty: "normal" as const,
    };
    const retained = currentBoundRunnerCentralCoveragePayment(
      paymentInput,
      first.portfolio,
    );
    const old = first.portfolio.instances.find(
      (i) => i.instanceId === origin.executorInstanceId,
    )!.moduleState as CoverageState;
    expect(retained?.coverageGap).toMatchObject({
      gapId: old.gap.gapId,
      requesterPlanInstanceId: origin.rootPlanInstanceId,
      requesterNeedId: old.gap.requesterNeedId,
      directSearchActionIds: [play.actionId],
      directSearchChoiceBindings: old.gap.directSearchChoiceBindings,
    });
    expect(retained?.signal).toMatchObject({
      supportNeedId: old.gap.gapId,
      reachable: false,
      runActionIds: [],
    });
    expect(retained?.signal.runRiskContract).toBeUndefined();
    if (!useBank) {
      // Change only one received binding at a time; the actual current legal
      // actions and original resident memory remain untouched.
      const invalid = [
        "missing-parent",
        "closed-need",
        "wrong-requester",
        "wrong-server",
        "wrong-target-run",
        "wrong-target",
        "wrong-source",
        "wrong-selection-version",
        "wrong-step",
        "wrong-capability",
        "wrong-window",
        "duplicate-opening",
        "unrelated-offer",
        "missing-opening",
      ] as const;
      for (const change of invalid) {
        const p = structuredClone(first.portfolio),
          input = structuredClone(paymentInput);
        const parent = p.instances.find(
          (i) => i.instanceId === origin.rootPlanInstanceId,
        )!;
        const leaf = p.instances.find(
          (i) => i.instanceId === origin.executorInstanceId,
        )!;
        const m = leaf.moduleState as CoverageState;
        const binding = m.gap.directSearchChoiceBindings![0]!;
        const action = input.legalActions.find(
          (a) => a.actionId === play.actionId,
        )!;
        switch (change) {
          case "missing-parent":
            p.instances = p.instances.filter((i) => i !== parent);
            break;
          case "closed-need":
            parent.openNeedIds = [];
            break;
          case "wrong-requester":
            m.gap.requesterPlanInstanceId = "foreign";
            break;
          case "wrong-server":
            m.gap.targetServerId = "hq";
            break;
          case "wrong-target-run":
            m.gap.targetRunActionId = "foreign";
            break;
          case "wrong-target":
            binding.targetDefinitionId = 248;
            break;
          case "wrong-source":
            binding.sourceCardInstanceId = bank;
            break;
          case "wrong-selection-version":
            if ("selectedSearchStateVersion" in m)
              m.selectedSearchStateVersion! -= 1;
            break;
          case "wrong-step":
            p.pendingRunnerCostPenaltySupportOrigin = {
              ...p.pendingRunnerCostPenaltySupportOrigin!,
              sourceStepId: "foreign",
            };
            break;
          case "wrong-capability":
            action.payload!.cardImplementationAbilityKey = "foreign";
            break;
          case "wrong-window":
            action.payload!.runnerCostPenaltySupportWindowId =
              state.stateVersion + 1;
            break;
          case "duplicate-opening":
            input.eventTail = [
              ...input.eventTail!,
              structuredClone(input.eventTail!.at(-1)!),
            ];
            break;
          case "unrelated-offer":
            input.legalActions.push({
              ...first.input.legalActions.find(
                (a) => a.type === "gain_credit",
              )!,
              expiresAtStateVersion: state.stateVersion,
            });
            break;
          case "missing-opening":
            input.eventTail = [];
            break;
        }
        expect(
          currentBoundRunnerCentralCoveragePayment(input, p),
          change,
        ).toBeUndefined();
      }
    }
    // For the paid variation the bank selection is controlled, but the Engine
    // validates and actually executes it. All offers return for continuation.
    let next = choose(state, false, useBank ? bank : undefined);
    let bankUsed = false;
    if (next.decision.actionId !== play.actionId) {
      const funding = next.input.legalActions.find(
        (a) => a.actionId === next.decision.actionId,
      )!;
      expect(funding.source).toBe(bank);
      bankUsed = true;
      expect(
        next.portfolio.pendingRunnerCostPenaltySupportOrigin,
      ).toMatchObject(origin);
      state = applyNative(state, funding, next.decision.selectedChoices);
      expect(state.runner.credits).toBe(credits + 3);
      expect(state.runner.clicks).toBe(3);
      expect(state.runner.heap).toContain(bank);
      const fundedInput = {
        ...nativeInput(state, "runner"),
        difficulty: "normal" as const,
      };
      expect(
        currentBoundRunnerCentralCoveragePayment(
          fundedInput,
          next.portfolio,
        )?.coverageGap.directSearchActionIds,
      ).toEqual([play.actionId]);
      next = choose(state);
    }
    expect(bankUsed).toBe(useBank);
    expect(next.decision.actionId).toBe(play.actionId);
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
    expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
    expect(state.pendingChoice).toBeDefined();
    expect(
      next.portfolio.pendingRunnerCostPenaltySupportOrigin,
    ).toBeUndefined();
    expect(
      currentBoundRunnerCentralCoveragePayment(
        nativeInput(state, "runner"),
        next.portfolio,
      ),
    ).toBeUndefined();
    const target = choose(state);
    expect(target.portfolio.rootForegroundInstanceId).toBe(
      origin.rootPlanInstanceId,
    );
    expect(target.portfolio.executorInstanceId).toBe(origin.executorInstanceId);
    state = applyNative(
      state,
      target.input.legalActions.find(
        (a) => a.actionId === target.decision.actionId,
      )!,
      target.decision.selectedChoices,
    );
    expect(
      state.runner.grip.some(
        (id) => state.cardInstances[id]!.definitionId === 226,
      ),
    ).toBe(true);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.credits).toBe(credits - 1 + (bankUsed ? 3 : 0));
    expect(state.runner.clicks).toBe(2);
    if (!useBank) {
      // The selected search answer now needs its own native payment window.
      const install = choose(state, true);
      const offer = install.input.legalActions.find(
        (a) => a.actionId === install.decision.actionId,
      )!;
      expect(offer.type).toBe("install_card");
      const order = install.portfolio.pendingRunnerCostPenaltySupportOrigin!;
      expect(order.rootPlanInstanceId).not.toBe(order.executorInstanceId);
      state = applyNative(state, offer, install.decision.selectedChoices);
      const payment = nativeInput(state, "runner");
      const bound = currentBoundRunnerCentralCoveragePayment(
        payment,
        install.portfolio,
      );
      expect(bound?.coverageGap.installActionIds).toEqual([offer.actionId]);
      expect(bound?.coverageGap.directSearchActionIds).toEqual([]);
      expect(bound?.coverageGap.requesterPlanInstanceId).toBe(order.rootPlanInstanceId);
      const detached = structuredClone(install.portfolio);
      detached.instances.find(i => i.instanceId === order.rootPlanInstanceId)!.openNeedIds = [];
      expect(currentBoundRunnerCentralCoveragePayment(payment, detached)).toBeUndefined();
      const follow = choose(state);
      expect(follow.decision.actionId).toBe(offer.actionId);
      expect(follow.portfolio.executorInstanceId).toBe(order.executorInstanceId);
      expect(follow.portfolio.rootForegroundInstanceId).toBe(order.rootPlanInstanceId);
      state = applyNative(state, follow.input.legalActions.find(
        a => a.actionId === offer.actionId,
      )!, follow.decision.selectedChoices);
      expect(state.runner.rig.programs).toContain(offer.source);
      expect(state.runnerCostPenaltySupportWindow).toBeUndefined();
      expect(state.runner.credits).toBe(credits - 3);
      expect(state.runner.clicks).toBe(1);
    }
    expect(
      replayEvents(initial, state.eventLog.slice(initial.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  },
);
