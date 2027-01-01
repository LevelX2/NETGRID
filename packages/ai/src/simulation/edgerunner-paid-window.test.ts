import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { restrictedWindowCompletionCandidates } from "../plans/turn-completion-plan-module";
import { isRestrictedInstallWindowPass } from "../actions/restricted-install-window";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { DeckDefinition, GameState, Side } from "@netgrid/shared";
import { expect, it } from "vitest";
import { chooseAiAction } from "../index";
import {
  buildAiDecisionInput,
  selectAiDecisionSideForState,
} from "../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  apply,
  edgerunnerInstallWindowStart,
  edgerunnerExtendedWindowSequence,
  MECHANIC_SMOKE_DECKS,
  passRestrictedCorpInstallWindow,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { hiddenTwin } from "../../../engine/src/test-fixtures/hidden-information-twin";

function decks(extended = false): Record<Side, DeckDefinition> {
  const ordinary = MECHANIC_SMOKE_DECKS.globalModifiers;
  return {
    corp: {
      ...ordinary.corp,
      cards: [
        { id: 501, quantity: 1 },
        { id: 116, quantity: 1 },
        ...(extended
          ? [
              { id: 566, quantity: 1 },
              { id: 559, quantity: 1 },
              { id: 405, quantity: 1 },
              { id: 424, quantity: 1 },
              { id: 589, quantity: 2 },
            ]
          : []),
        ...ordinary.corp.cards,
      ],
    },
    runner: extended
      ? {
          ...ordinary.runner,
          cards: [{ id: 54, quantity: 1 }, ...ordinary.runner.cards],
        }
      : ordinary.runner,
  };
}

function decide(state: GameState, side: Side, extended = false, reset = true) {
  expect(selectAiDecisionSideForState(state).side).toBe(side);
  if (reset) resetResidentPlanPortfolioMemory();
  const deck = decks(extended)[side];
  const input = buildAiDecisionInput(state, side, {
    ownDeckSnapshot: {
      deckSnapshotId: `u54-${side}`,
      sourceDeckId: deck.id,
      side,
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
    decisionId: `u54:${side}:${state.stateVersion}`,
    profileId: "u54-actual-window",
  });
  const decision = chooseAiAction(input);
  const action = getLegalActions(state, side).find(
    (a) => a.actionId === decision.actionId,
  );
  expect(action).toBeDefined();
  expect(action!.expiresAtStateVersion).toBe(state.stateVersion);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.executionOrigin).toMatchObject({
    side,
    stateVersion: state.stateVersion,
    timingPoint: state.timingPoint,
  });
  if (plan.lane === "engine_window") {
    expect(plan.leafExecutorInstanceId).toBe("rules.window_resolution");
    expect(plan.engineWindowAction?.actionId).toBe(action!.actionId);
    expect(input.legalActions).toHaveLength(1);
  } else {
    expect(plan.route).toMatchObject({
      actionId: action!.actionId,
      stateVersion: state.stateVersion,
      stepId: plan.selectedStep.stepId,
      planInstanceId: plan.leafExecutorInstanceId,
    });
    expect(plan.selectedPlan?.moduleId).toBeDefined();
  }
  return { input, decision, action: action!, plan };
}

function execute(
  state: GameState,
  side: Side,
  choice: ReturnType<typeof decide>,
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: choice.action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(choice.decision.selectedChoices
      ? { selectedChoices: choice.decision.selectedChoices }
      : {}),
  });
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error(result.error.message);
  expect(validateGameState(result.state).ok).toBe(true);
  return result.state;
}
function grant(state: GameState) {
  return state.corpTurnFlags?.restrictedActionGrants?.edgerunner_temps_install;
}
function assertReplay(initial: GameState, final: GameState) {
  const replay = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (!replay.ok) throw Error("Expected native replay");
  expect(hashState(replay.state)).toBe(hashState(final));
  expect(replay.state.randomDrawRecords).toEqual(final.randomDrawRecords);
}

it.each([
  "runner_only",
  "corp_after_rez",
  "corp_before_rez",
  "runner_paid_option",
  "corp_paid_options",
] as const)(
  "binds current decision and executes the original Edgerunner case (%s)",
  (which) => {
    // The fixture arranges starting cards only; the paid windows are actual native transitions.
    const { first, asset } = edgerunnerInstallWindowStart();
    const rezzed = apply(
      first,
      "corp",
      (a) => a.type === "rez_card" && a.source === asset,
    );
    const runnerPriority = passRestrictedCorpInstallWindow(rezzed, "corp");
    const extended =
      which === "runner_paid_option" || which === "corp_paid_options"
        ? edgerunnerExtendedWindowSequence()
        : undefined;
    const [state, side] =
      which === "runner_paid_option"
        ? ([extended!.cpass, "runner"] as const)
        : which === "corp_paid_options"
          ? ([extended!.second, "corp"] as const)
          : which === "runner_only"
            ? ([runnerPriority, "runner"] as const)
            : which === "corp_after_rez"
              ? ([rezzed, "corp"] as const)
              : ([first, "corp"] as const);
    const selected = decide(state, side, Boolean(extended));
    const next = execute(state, side, selected);
    expect(grant(next)?.remainingActions).toBe(grant(state)?.remainingActions);
    expect(next.corp.clicks).toBe(state.corp.clicks);
    expect(next.runner.clicks).toBe(state.runner.clicks);
    if (which === "corp_paid_options") {
      // At least the exact ready score or economy payout must win over the pass.
      expect(["score_agenda", "activated_card_ability"]).toContain(
        selected.action.type,
      );
      expect(selected.plan.lane).toBe("plan");
      if (selected.action.type === "score_agenda") {
        expect(selected.action.source).toBe(extended!.agenda2);
        expect(selected.plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
        expect(getPlayerView(next, "corp").own.agendaPoints).toBeGreaterThan(
          getPlayerView(state, "corp").own.agendaPoints,
        );
        expect(next.pendingChoice?.side).toBe("corp");
        expect(getLegalActions(next, "runner")).toEqual([]);
        expect(getLegalActions(next, "corp").map((a) => a.type)).toEqual([
          "resolve_choice",
        ]);
      } else {
        expect(selected.action.source).toBe(extended!.vapor);
        expect(selected.plan.selectedPlan?.moduleId).toBe("corp.economy");
        expect(next.corp.credits).toBe(state.corp.credits + 1);
        expect(next.cardInstances[extended!.vapor]!.advancementCounters).toBe(
          state.cardInstances[extended!.vapor]!.advancementCounters - 1,
        );
      }
      expect(grant(next)?.paidInstallWindow?.priority).toBe("corp");
    } else {
      expect(selected.action.payload?.actionEconomyAbility).toBe(
        "pass_restricted_install_window",
      );
      expect(next.corp.credits).toBe(state.corp.credits);
      expect(next.runner.credits).toBe(state.runner.credits);
      if (which === "runner_only" || which === "corp_after_rez")
        expect(selected.plan.lane).toBe("engine_window");
      else {
        expect(selected.plan.lane).toBe("plan");
        expect(selected.plan.selectedPlan?.moduleId).toBe(
          `${side}.complete_turn`,
        );
        const declined = getLegalActions(state, side).find(
          (a) => a.actionId !== selected.action.actionId,
        )!;
        expect(selected.plan.dispositions).toContainEqual(
          expect.objectContaining({
            actionId: declined.actionId,
            disposition: "explicitly_nonproductive",
            ownerModuleId:
              which === "corp_before_rez"
                ? "corp.economy"
                : "runner.pressure_central",
          }),
        );
      }
      if (which === "corp_before_rez")
        expect(next.cardInstances[asset]!.rezzed).toBe(false);
      if (which === "runner_paid_option")
        expect(next.cardInstances[extended!.sandbox]!.zone).toEqual(
          state.cardInstances[extended!.sandbox]!.zone,
        );
      if (grant(state)?.paidInstallWindow?.opponentPassed) {
        expect(grant(next)?.paidInstallWindow).toBeUndefined();
        expect(
          getLegalActions(next, "corp").some((a) => a.type === "install_card"),
        ).toBe(true);
      } else {
        expect(grant(next)?.paidInstallWindow).toEqual({
          priority: side === "corp" ? "runner" : "corp",
          opponentPassed: true,
        });
        const other = side === "corp" ? "runner" : "corp";
        expect(next.activeSide).toBe(other);
        expect(getLegalActions(next, side)).toEqual([]);
      }
    }
    assertReplay(state, next);
  },
);

it("declines the consuming private look independently of the actual concealed R&D identities", () => {
  const f = edgerunnerExtendedWindowSequence();
  const a = f.cpass.corp.rd[0]!,
    b = f.cpass.corp.rd[1]!;
  const twin = hiddenTwin(f.cpass, a, b);
  const before = decide(f.cpass, "runner", true);
  const after = decide(twin, "runner", true);
  expect(before.input.legalActions).toEqual(after.input.legalActions);
  expect(before.decision.actionId).toBe(after.decision.actionId);
  expect(before.action.payload?.actionEconomyAbility).toBe(
    "pass_restricted_install_window",
  );
  expect(getPlayerView(f.cpass, "runner")).toEqual(
    getPlayerView(twin, "runner"),
  );
  const next = execute(twin, "runner", after);
  expect(next.runner.credits).toBe(twin.runner.credits);
  expect(grant(next)?.paidInstallWindow).toBeUndefined();
  assertReplay(twin, next);
});

it("both bots close the first priority window without consuming either remaining installation", () => {
  const f = edgerunnerInstallWindowStart();
  const corp = decide(f.first, "corp");
  const passed = execute(f.first, "corp", corp);
  expect(grant(passed)?.paidInstallWindow).toEqual({
    priority: "runner",
    opponentPassed: true,
  });
  const runner = decide(passed, "runner", false, false);
  const closed = execute(passed, "runner", runner);
  expect(grant(closed)?.paidInstallWindow).toBeUndefined();
  expect(grant(closed)?.remainingActions).toBe(2);
  expect(closed.corp.clicks).toBe(f.first.corp.clicks);
  expect(
    getLegalActions(closed, "corp").some((a) => a.type === "install_card"),
  ).toBe(true);
  assertReplay(f.first, closed);
});

it("retains the score owner through native choice and closes the second window after assessed options", () => {
  const f = edgerunnerExtendedWindowSequence();
  let state = f.second;
  const first = decide(state, "corp", true);
  expect(first.action.type).toBe("score_agenda");
  expect(first.action.source).toBe(f.agenda2);
  state = execute(state, "corp", first);
  expect(state.pendingChoice?.side).toBe("corp");
  expect(getLegalActions(state, "runner")).toEqual([]);
  const choice = decide(state, "corp", true, false);
  expect(choice.action.type).toBe("resolve_choice");
  expect(choice.decision.selectedChoices?.choiceId).toBe(
    state.pendingChoice?.choiceId,
  );
  state = execute(state, "corp", choice);
  expect(state.pendingChoice).toBeUndefined();
  expect(grant(state)?.remainingActions).toBe(1);
  // Bounded current offers only; no simulated future turns or arbitrary actions.
  for (let n = 0; n < 5 && grant(state)?.paidInstallWindow; n++) {
    const side = selectAiDecisionSideForState(state).side!;
    const selected = decide(state, side, true, false);
    const before = state;
    state = execute(state, side, selected);
    expect(grant(state)?.remainingActions).toBe(1);
    expect(state.corp.clicks).toBe(f.second.corp.clicks);
    expect(state.runner.clicks).toBe(f.second.runner.clicks);
    if (
      selected.action.payload?.actionEconomyAbility ===
      "pass_restricted_install_window"
    ) {
      expect(state.corp.credits).toBe(before.corp.credits);
      expect(state.runner.credits).toBe(before.runner.credits);
    }
  }
  expect(grant(state)?.paidInstallWindow).toBeUndefined();
  expect(
    getLegalActions(state, "corp").some((a) => a.type === "install_card"),
  ).toBe(true);
  assertReplay(f.second, state);
});

it("does not turn unresolved, stale or counterfeit options into an optional pass", () => {
  const f = edgerunnerInstallWindowStart();
  const selected = decide(f.first, "corp");
  const input = selected.input;
  const actionCandidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: input.playerView.stateVersion,
  });
  const recorded = selected.plan.dispositions.find(
    (d) => d.actionId !== selected.action.actionId,
  )!;
  expect(recorded.ownerModuleId).toBe("corp.economy");
  const disposition = { ...recorded, ownerModuleId: "corp.economy" as const };
  // Counterfactual disposition variations are deliberately synthetic; offers
  // themselves are the genuine native first installation window.
  expect(
    restrictedWindowCompletionCandidates({
      input,
      actionCandidates,
      actionDispositions: [disposition],
    }).map((c) => c.actionId),
  ).toEqual([selected.action.actionId]);
  expect(
    restrictedWindowCompletionCandidates({
      input,
      actionCandidates,
      actionDispositions: [],
    }),
  ).toEqual([]);
  expect(
    restrictedWindowCompletionCandidates({
      input,
      actionCandidates,
      actionDispositions: [
        { ...disposition, disposition: "assessment_unknown" },
      ],
    }),
  ).toEqual([]);
  expect(
    restrictedWindowCompletionCandidates({
      input,
      actionCandidates,
      actionDispositions: [
        disposition,
        { ...disposition, disposition: "assessment_unknown" },
      ],
    }),
  ).toEqual([]);
  expect(
    restrictedWindowCompletionCandidates({
      input,
      actionCandidates: actionCandidates.map((c) => ({
        ...c,
        stateVersion: input.playerView.stateVersion - 1,
      })),
      actionDispositions: [disposition],
    }),
  ).toEqual([]);
  expect(
    restrictedWindowCompletionCandidates({
      input,
      actionCandidates: [actionCandidates[0]!, actionCandidates[0]!],
      actionDispositions: [disposition],
    }),
  ).toEqual([]);
  const actual = input.legalActions.find(
    (a) => a.actionId === selected.action.actionId,
  )!;
  expect(isRestrictedInstallWindowPass(actual)).toBe(true);
  expect(
    isRestrictedInstallWindowPass({
      ...actual,
      payload: { ...actual.payload, actionEconomyAbility: "unrelated_ability" },
    }),
  ).toBe(false);
  expect(
    isRestrictedInstallWindowPass({
      ...actual,
      timingPoint: "run.encounter_ice",
    }),
  ).toBe(false);
  expect(
    isRestrictedInstallWindowPass({ ...actual, costs: [{ credits: 1 }] }),
  ).toBe(false);
});
