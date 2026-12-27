import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { selectedRunnerOptionalRunChoice } from "../runner/run-window/run-window-optional-choices";
import { successfulRunTagTollSelection } from "../runner/run-window/successful-run-tag-toll";
import { getLegalActions, getPlayerView } from "../../../engine/src/index";
import { publicInstallationOf } from "../../../engine/src/game/state/public-installation";
import type { GameState } from "../../../shared/src/index";
import {
  fixture,
  apply,
  offer,
  assertReplay,
  run,
} from "../../../../tests/maintenance-window/identification-please/fixture";
afterEach(resetResidentPlanPortfolioMemory);
function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "runner" && id !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "identification-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
it.each([
  {
    shield: false,
    credits: 12,
    badPublicity: 0,
    selection: "pay",
    afterCredits: 10,
  },
  {
    shield: true,
    credits: 12,
    badPublicity: 0,
    selection: "take_tag",
    afterCredits: 12,
  },
])(
  "executes the bound toll owner with shield=$shield, normal=$credits, expiring=$badPublicity",
  ({ shield, credits, badPublicity, selection, afterCredits }) => {
    const f = fixture(credits, 1, "rd", shield, true, 373);
    f.state.corp.badPublicity = badPublicity;
    // Only the initial run route is controlled; this verifies its bound continuation.
    f.state.runner.clicks = 1;
    const before = structuredClone(f.state);
    let state = before,
      root: string | undefined,
      executor: string | undefined,
      sawChoice = false;
    for (let n = 0; n < 15 && !state.run?.breach; n++) {
      if (
        getLegalActions(state, "corp").some((a) => a.type === "decline_rez")
      ) {
        state = apply(
          state,
          offer(state, "corp", (a) => a.type === "decline_rez"),
        );
        continue;
      }
      const i = input(state);
      if (!state.run)
        i.legalActions = i.legalActions.filter(
          (a) => a.type === "start_run" && a.payload?.serverId === "rd",
        );
      const d = chooseAiAction(i);
      expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
      const a = i.legalActions.find((a) => a.actionId === d.actionId)!;
      const debug = d.decisionDebug!.planFirstDecision!;
      if (!root) {
        root = debug.rootPlanInstanceId;
        executor = debug.leafExecutorInstanceId;
      }
      if (state.pendingChoice?.source === "successful_run.tag_toll") {
        sawChoice = true;
        const c = i.playerView.pendingChoice!,
          p = residentPlanPortfolioSnapshot(i)!;
        expect(debug.lane).toBe("engine_window");
        expect(debug.rootPlanInstanceId).toBe(root);
        expect(debug.leafExecutorInstanceId).toBe(executor);
        expect(debug.selectedStep).toMatchObject({
          planInstanceId: executor,
          stepId: c.choiceId,
        });
        expect(debug.engineWindowAction).toMatchObject({
          actionId: a.actionId,
          actionType: "resolve_choice",
        });
        expect(debug.executionOrigin).toMatchObject({
          rootPlanInstanceId: root,
          leafPlanInstanceId: executor,
          windowId: c.choiceId,
          stateVersion: state.stateVersion,
        });
        expect(p.runnerOptionalRunChoice).toMatchObject({
          actionId: a.actionId,
          choiceId: c.choiceId,
          stateVersion: state.stateVersion,
          rootPlanInstanceId: root,
          executorInstanceId: executor,
        });
        expect(d.selectedChoices?.selectedOptionIds).toEqual([selection]);
        const quote = c.options.find(
          (o) => o.id === "pay",
        )!.runnerRunPaymentQuote!;
        expect(quote).toMatchObject({
          complete: true,
          amount: 2,
          stateVersion: state.stateVersion,
          payment: {
            badPublicityCreditsSpent: badPublicity,
            normalCreditsSpent: 2 - badPublicity,
          },
        });
        expect(() =>
          selectedRunnerOptionalRunChoice(i, a, c, undefined),
        ).toThrow();
        const stale = structuredClone(i);
        stale.playerView.pendingChoice!.options[0]!.metadata!.creditCost = 9;
        expect(() => successfulRunTagTollSelection(stale, a)).toThrow();
        const missing = structuredClone(i);
        delete missing.playerView.pendingChoice!.options.find(
          (o) => o.id === "pay",
        )!.runnerRunPaymentQuote;
        expect(() => successfulRunTagTollSelection(missing, a)).toThrow();
        const drift = structuredClone(i);
        const q = drift.playerView.pendingChoice!.options.find(
          (o) => o.id === "pay",
        )!.runnerRunPaymentQuote!;
        q.stateVersion--;
        expect(() => successfulRunTagTollSelection(drift, a)).toThrow();
      } else if (state.run && !state.pendingChoice)
        executor = debug.leafExecutorInstanceId;
      state = apply(state, a, d.selectedChoices);
    }
    expect(sawChoice).toBe(true);
    expect(state.run?.breach).toBeDefined();
    expect(state.runner.tags).toBe(0);
    expect(state.runner.credits).toBe(afterCredits);
    if (shield)
      expect(
        state.runner.heap.some(
          (id) => state.cardInstances[id]!.definitionId === 373,
        ),
      ).toBe(selection === "take_tag");
    assertReplay(before, state);
  },
);

it.each([
  { sources: 1, copies: 1, creditsAfter: 2 },
  { sources: 2, copies: 1, creditsAfter: 2 },
  { sources: 2, copies: 2, creditsAfter: 3 },
])(
  "resolves $copies tolls with $sources actual support sources",
  ({ sources, copies, creditsAfter }) => {
    resetResidentPlanPortfolioMemory();
    const f = fixture(1, copies, "rd", true, true, 191, sources);
    if (sources === 2) {
      const id = [...f.state.runner.grip, ...f.state.runner.stack].find(
        (id) => f.state.cardInstances[id]!.definitionId === 191,
      )!;
      f.state.runner.grip = f.state.runner.grip.filter((x) => x !== id);
      f.state.runner.stack = f.state.runner.stack.filter((x) => x !== id);
      f.state.runner.grip.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
      f.state = apply(
        f.state,
        offer(
          f.state,
          "runner",
          (a) => a.type === "install_card" && a.source === id,
        ),
      );
    }
    f.state.runner.clicks = 1;
    const before = structuredClone(f.state);
    let state = before,
      sawToll = false,
      sawSupport = false,
      root: string | undefined,
      executor: string | undefined;
    for (let n = 0; n < 20 && !state.run?.breach; n++) {
      const decline = getLegalActions(state, "corp").find(
        (a) => a.type === "decline_rez",
      );
      if (decline) {
        state = apply(state, decline);
        continue;
      }
      const i = input(state);
      if (!state.run)
        i.legalActions = i.legalActions.filter(
          (a) => a.type === "start_run" && a.payload?.serverId === "rd",
        );
      const d = chooseAiAction(i),
        a = i.legalActions.find((a) => a.actionId === d.actionId)!;
      if (!state.run) {
        root = d.decisionDebug!.planFirstDecision!.rootPlanInstanceId;
        executor = d.decisionDebug!.planFirstDecision!.leafExecutorInstanceId;
      }
      if (
        state.pendingChoice?.source === "successful_run.tag_toll" &&
        a.type === "resolve_choice"
      ) {
        expect(d.decisionDebug!.planFirstDecision!.rootPlanInstanceId).toBe(
          root,
        );
        expect(d.decisionDebug!.planFirstDecision!.leafExecutorInstanceId).toBe(
          executor,
        );
        sawToll = true;
        const quoted = i.playerView.pendingChoice!.options.find(
          (o) => o.id === "pay",
        )!.runnerRunPaymentQuote!;
        const nativeSource = state.pendingChoice.sourceCardInstanceId!;
        const nativeRun = state.run!.runId;
        expect(f.sources).toContain(nativeSource);
        expect(state.pendingChoice.choiceId).toBe(`successful_run.tag_toll:${nativeRun}:${nativeSource}`);
        const visibleChoiceId = `successful_run.tag_toll:${nativeRun}:${publicInstallationOf(state, nativeSource)}`;
        expect(i.playerView.pendingChoice?.choiceId).toBe(visibleChoiceId);
        expect(quoted).toMatchObject({
          amount: 2,
          choiceId: visibleChoiceId,
          stateVersion: state.stateVersion,
        });
        if (!quoted.complete)
          expect(quoted.reason).toBe("payment_support_response");
        expect(d.selectedChoices?.selectedOptionIds).toEqual(["pay"]);
      }
      if (state.runnerCostPenaltySupportWindow) sawSupport = true;
      expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
      state = apply(state, a, d.selectedChoices);
    }
    expect(sawToll && sawSupport).toBe(true);
    expect(state.run?.breach).toBeDefined();
    expect(state.runner.tags).toBe(0);
    expect(state.runner.credits).toBe(creditsAfter);
    expect(
      state.runner.heap.some(
        (id) => state.cardInstances[id]!.definitionId === 191,
      ),
    ).toBe(true);
    assertReplay(before, state);
  },
);

it.each([
  { shield: true, credits: 0, badPublicity: 2 },
  { shield: true, credits: 1, badPublicity: 1 },
  { shield: false, credits: 0, badPublicity: 2 },
])(
  "prices the exact current toll payment, normal=$credits, expiring=$badPublicity",
  ({ shield, credits, badPublicity }) => {
    const f = fixture(credits, 1, "rd", shield, true, 373);
    f.state.corp.badPublicity = badPublicity;
    const before = structuredClone(f.state),
      state = run(f),
      i = input(state),
      action = i.legalActions.find((a) => a.type === "resolve_choice")!;
    // Controlled current-choice regression. Initial target strategy is tested
    // separately with full legal competitors in successful-run-tag-planning.
    const selected = successfulRunTagTollSelection(i, action);
    expect(selected).toEqual(["pay"]);
    expect(
      i.playerView.pendingChoice!.options.find((o) => o.id === "pay")!
        .runnerRunPaymentQuote,
    ).toMatchObject({
      complete: true,
      amount: 2,
      payment: {
        badPublicityCreditsSpent: badPublicity,
        normalCreditsSpent: credits,
      },
    });
    const after = apply(state, action, {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: selected,
    });
    expect(after.runner.credits).toBe(0);
    expect(after.runner.tags).toBe(0);
    expect(after.run?.breach).toBeDefined();
    if (shield)
      expect(
        after.runner.heap.some(
          (id) => after.cardInstances[id]!.definitionId === 373,
        ),
      ).toBe(false);
    assertReplay(before, after);
  },
);

it.each([
  { credits: 12, expected: "trash_accessed_card", after: 7 },
  { credits: 5, expected: "decline_trash", after: 3 },
])(
  "prices the installed toll after payment while protecting remaining liquidity ($credits)",
  ({ credits, expected, after }) => {
    const f = fixture(credits, 1, "rd");
    f.state.runner.clicks = 1;
    // Controlled entry into an occupied fort, followed by free AI choices.
    const before = structuredClone(f.state);
    let state = before;
    const seen: string[] = [];
    for (let n = 0; (n === 0 || state.run) && n < 14; n++) {
      const decline = getLegalActions(state, "corp").find(
        (a) => a.type === "decline_rez",
      );
      if (decline) {
        state = apply(state, decline);
        continue;
      }
      const current = input(state);
      if (!state.run)
        current.legalActions = current.legalActions.filter(
          (a) => a.type === "start_run" && a.payload?.serverId === "rd",
        );
      const d = chooseAiAction(current);
      const action = current.legalActions.find(
        (a) => a.actionId === d.actionId,
      )!;
      if (action.type === "resolve_choice")
        expect(d.selectedChoices?.selectedOptionIds).toEqual(["pay"]);
      if (action.type === expected && state.run?.breach) {
        expect(
          current.legalActions.some((a) => a.type === "trash_accessed_card"),
        ).toBe(true);
        const plan = d.decisionDebug!.planFirstDecision!;
        expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
        expect(plan.route).toMatchObject({
          actionId: action.actionId,
          stateVersion: state.stateVersion,
          stepId: plan.selectedStep!.stepId,
        });
      }
      seen.push(action.type);
      state = apply(state, action, d.selectedChoices);
      if (action.type === "resolve_choice" || action.type === "trash_accessed_card") {
        const observed = input(state).observedTurnPlanAction!;
        expect(observed.source).toBe(action.source);
        if (action.type === "resolve_choice")
          expect(observed.boundChoices[0]?.choiceId).toBe(
            current.playerView.pendingChoice!.choiceId,
          );
        expect(JSON.stringify(observed)).not.toContain(f.sources[0]!);
      }
    }
    expect(seen).toContain(expected);
    expect(state.run).toBeFalsy();
    expect(state.runner.credits).toBe(after);
    expect(state.corp.archives.includes(f.sources[0]!)).toBe(
      expected === "trash_accessed_card",
    );
    assertReplay(before, state);
  },
);

it("resumes a second distinct toll after a disposable prevention interrupts the first", () => {
  const f = fixture(12, 2, "rd", true, true, 373);
  f.state.runner.clicks = 1;
  const before = structuredClone(f.state);
  let state = before;
  const tolls: string[] = [];
  const selections: string[][] = [];
  let root: string | undefined;
  let preventionExecutor: string | undefined;
  for (let n = 0; n < 20 && !state.run?.breach; n++) {
    const decline = getLegalActions(state, "corp").find(
      (a) => a.type === "decline_rez",
    );
    if (decline) {
      state = apply(state, decline);
      continue;
    }
    const i = input(state);
    if (!state.run)
      i.legalActions = i.legalActions.filter(
        (a) => a.type === "start_run" && a.payload?.serverId === "rd",
      );
    if (
      i.playerView.pendingChoice?.source === "successful_run.tag_toll" &&
      tolls.length === 1
    ) {
      const current = i.playerView.stateVersion;
      const noReceipt = {
        ...i,
        eventTail:
          i.eventTail?.filter((e) => e.stateVersionAfter !== current) ?? [],
      };
      expect(() => chooseAiAction(noReceipt)).toThrow(/window_origin_missing/);
    }
    const decision = chooseAiAction(i);
    const debug = decision.decisionDebug!.planFirstDecision!;
    const action = i.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    root ??= debug.rootPlanInstanceId;
    if (state.pendingChoice?.source === "v120.event_modification.avoid")
      preventionExecutor = debug.leafExecutorInstanceId;
    if (state.pendingChoice?.source === "successful_run.tag_toll") {
      tolls.push(state.pendingChoice.choiceId);
      const ids = decision.selectedChoices?.selectedOptionIds;
      if (
        !Array.isArray(ids) ||
        !ids.every((id): id is string => typeof id === "string")
      )
        throw Error("missing toll selection");
      selections.push(ids);
      expect(debug.rootPlanInstanceId).toBe(root);
      if (tolls.length === 2) {
        expect(preventionExecutor).toBeTruthy();
        expect(debug.leafExecutorInstanceId).toBe(preventionExecutor);
      }
    }
    const tollChoice = state.pendingChoice?.source === "successful_run.tag_toll"
      ? state.pendingChoice : undefined;
    const visibleChoice = i.playerView.pendingChoice?.choiceId;
    state = apply(state, action, decision.selectedChoices);
    if (tollChoice) {
      expect(visibleChoice).toBeDefined();
      const nativeSource = tollChoice.sourceCardInstanceId!;
      expect(visibleChoice).not.toContain(nativeSource);
      expect(state.eventLog.at(-1)?.publicPayload.choiceId).toBe(visibleChoice);
      for (const side of ["runner", "corp"] as const) {
        expect(getPlayerView(state, side).publicEvents.at(-1)?.publicPayload.choiceId).toBe(visibleChoice);
      }
    }
  }
  expect(new Set(tolls).size).toBe(2);
  expect(selections).toEqual([["take_tag"], ["pay"]]);
  expect(state.run?.breach).toBeDefined();
  expect(state.runner.tags).toBe(0);
  expect(state.runner.credits).toBe(10);
  expect(
    state.runner.heap.some(
      (id) => state.cardInstances[id]?.definitionId === 373,
    ),
  ).toBe(true);
  assertReplay(before, state);
});
