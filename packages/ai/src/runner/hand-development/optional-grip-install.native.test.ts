import { printedInstall } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it } from "vitest";
import { applyAction, getLegalActions, getPlayerView } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import {
  add,
  fixture,
  play,
  assertReplay,
  apply,
  offer,
} from "../../../../../tests/maintenance-window/look-what-turned-up/fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import { selectedOptionalGripInstall } from "./optional-grip-install";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";
import {
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  passCorpApproachRezWindowIfOpen,
  enterEncounterFromMovementWindow,
  continueRunThroughMovement,
} from "../../../../engine/src/test-fixtures/index-test-helpers";

afterEach(resetResidentPlanPortfolioMemory);

it.each([false, true])(
  "chooses the missing Wall breaker over a cheaper decoder with full native offers, swapped identities: %s",
  (swapIds) => {
    const initial = fixture();
    const ice = putCorpIceOnServer(initial, "rd", 449);
    Object.assign(initial.cardInstances[ice]!, { rezzed: true, faceup: true });
    const wall = swapIds ? "a" : "z",
      decoder = swapIds ? "z" : "a";
    add(initial, 226, decoder, "stack");
    add(initial, "Corrosion", wall, "stack");
    let state = play(initial);
    const input = inputFor(state, initial),
      decision = chooseAiAction(input);
    const option = state.pendingChoice!.options.find(
      (o) =>
        o.id === (decision.selectedChoices!.selectedOptionIds as string[])[0],
    )!;
    expect(option.value).toBe(wall);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.develop_board_and_hand");
    const quote = evaluateRunnerHandDevelopment({
      input,
      installChoiceOptionId: option.id,
    }).find((e) => e.cardInstanceId === wall)!;
    expect(quote).toMatchObject({
      availability: "legal_now",
      currentNeed: "useful_now",
    });
    // The program quote must never claim ownership of the entire resolve_choice action.
    expect(quote.legalActionId).toBeUndefined();
    state = apply(
      state,
      offer(state, "runner", (a) => a.actionId === decision.actionId),
      decision.selectedChoices,
    );
    expect(state.runner.rig.programs).toContain(wall);
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "end_turn"),
    );
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "mandatory_draw"),
    );
    state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "rd",
      ),
    );
    state = enterEncounterFromMovementWindow(
      passCorpApproachRezWindowIfOpen(state),
    );
    for (let n = 0; n < 8; n++) {
      if (
        getLegalActions(state, "runner").some(
          (a) => a.type === "break_subroutine" && a.source === wall,
        )
      )
        break;
      state = apply(
        state,
        offer(
          state,
          "runner",
          (a) => a.type === "pump_breaker" && a.source === wall,
        ),
      );
    }
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "break_subroutine" && a.source === wall,
      ),
    );
    state = continueRunThroughMovement(state);
    expect(state.timingPoint).toBe("access.resolve_card");
    assertReplay(initial, state);
  },
);

it("uses the current discounted installation price instead of a printed-price funding deficit", () => {
  let initial = fixture();
  initial.runner.clicks = 5;
  add(initial, "Dr. Imani’s Backstreet Workshop", "doctor");
  initial = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "install_card" && a.source === "doctor",
    ),
  );
  add(initial, "Corrosion", "discounted", "stack");
  initial.runner.clicks = 1;
  initial.runner.credits = 2;
  const state = play(initial),
    input = inputFor(state, initial);
  const cost = Math.max(
    0,
    printedInstall(state.cardInstances["discounted"]!.definitionId) - 3,
  );
  const option = input.playerView.pendingChoice!.options.find(
    (o) => o.value === "discounted",
  )!;
  expect(
    option.runnerInstallAction!.costs.reduce((n, c) => n + (c.credits ?? 0), 0),
  ).toBe(cost);
  const evaluation = evaluateRunnerHandDevelopment({
    input,
    installChoiceOptionId: option.id,
  }).find((e) => e.cardInstanceId === "discounted")!;
  expect(evaluation.availability).toBe("legal_now");
  expect(cost).toBe(0);
  expect(evaluation.fundingNeed).toBeUndefined();
  const decision = chooseAiAction(input);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual([option.id]);
  const after = apply(
    state,
    offer(state, "runner", (a) => a.actionId === decision.actionId),
    decision.selectedChoices,
  );
  expect(after.runner.credits).toBe(state.runner.credits - cost);
  expect(after.runner.clicks).toBe(0);
  expect(after.runner.rig.programs).toContain("discounted");
  assertReplay(initial, after);
});

it("declines an affordable duplicate without additional capability", () => {
  let initial = fixture();
  initial.runner.clicks = 2;
  add(initial, "Corrosion", "installed");
  initial = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "install_card" && a.source === "installed",
    ),
  );
  add(initial, "Corrosion", "duplicate", "stack");
  initial.runner.clicks = 1;
  const state = play(initial),
    input = inputFor(state, initial);
  const option = state.pendingChoice!.options.find(
    (o) => o.value === "duplicate",
  )!;
  expect(
    option.runnerInstallAction!.costs.reduce((n, c) => n + (c.credits ?? 0), 0),
  ).toBeLessThanOrEqual(state.runner.credits);
  const evaluation = evaluateRunnerHandDevelopment({
    input,
    installChoiceOptionId: option.id,
  }).find((e) => e.cardInstanceId === "duplicate")!;
  expect(
    evaluation.persistentInstallEvaluation!.finalInstallFit,
  ).toBeLessThanOrEqual(0);
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual([]);
  const after = apply(
    state,
    offer(state, "runner", (a) => a.actionId === decision.actionId),
    decision.selectedChoices,
  );
  expect(after.runner.credits).toBe(state.runner.credits);
  expect(after.runner.grip).toContain("duplicate");
  expect(after.runner.rig.programs).toEqual(["installed"]);
  assertReplay(initial, after);
});

it("completes the private draw window without an installable target", () => {
  const initial = fixture();
  add(initial, 633, "second_filler", "stack");
  const state = play(initial);
  expect(state.pendingChoice?.options).toEqual([]);
  const decision = chooseAiAction(inputFor(state, initial));
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual([]);
  const after = apply(
    state,
    offer(state, "runner", (a) => a.actionId === decision.actionId),
    decision.selectedChoices,
  );
  expect(after.pendingChoice).toBeUndefined();
  assertReplay(initial, after);
});

function inputFor(state: GameState, initial: GameState) {
  const cards = Object.values(initial.cardInstances).filter(
    (c) => c.owner === "runner",
  );
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "draw-install-native",
      side: "runner",
      cards: [...new Set(cards.map((c) => c.definitionId))].map((cardId) => ({
        cardId,
        quantity: cards.filter((c) => c.definitionId === cardId).length,
      })),
    },
  });
}

it.each(["direct", "memory"] as const)(
  "natively chooses and installs after the last click: %s",
  (mode) => {
    let initial = fixture();
    if (mode === "memory") {
      initial.runner.clicks = 5;
      initial.runner.credits = 40;
      for (let i = 0; i < 4; i++) {
        add(initial, "Clown", `installed_${i}`);
        initial = apply(
          initial,
          offer(
            initial,
            "runner",
            (a) =>
              a.type === "install_card" &&
              a.source === `installed_${i}` &&
              !a.payload?.runnerProgramTrashBeforeInstall,
          ),
        );
      }
    }
    add(initial, "Corrosion", "drawn_program", "stack");
    let state = play(initial);
    const input = inputFor(state, initial);
    const action = getLegalActions(state, "runner").find(
      (offered) =>
        offered.type === "resolve_choice" &&
        offered.choiceRequirements?.some(
          (requirement) => requirement.choiceId === state.pendingChoice!.choiceId,
        ),
    )!;
    const installOption = input.playerView.pendingChoice?.options.find(
      (option) => option.value === "drawn_program",
    );
    expect(installOption?.runnerInstallAction).toBeDefined();
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(decision.actionId).toBe(action.actionId);
    expect(decision.selectedChoices?.selectedOptionIds).toHaveLength(1);
    const selection = decision.selectedChoices as {
      choiceId: string;
      selectedOptionIds: string[];
    };
    const selected = state.pendingChoice!.options.find(
      (o) => o.id === selection.selectedOptionIds[0],
    )!;
    expect(selected.value).toBe("drawn_program");
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    expect(
      portfolio.instances.find(
        (i) => i.instanceId === portfolio.executorInstanceId,
      )?.moduleId,
    ).toBe("runner.develop_board_and_hand");
    expect(() =>
      selectedOptionalGripInstall(
        input,
        { ...action, actionId: "stale" },
        portfolio,
      ),
    ).toThrow();
    expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
      "drawn_program",
    );
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: decision.actionId!,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
    if (mode === "memory") {
      expect(state.pendingChoice?.continuation?.family).toBe(
        "runner_program_trash_before_install",
      );
      const memoryInput = inputFor(state, initial);
      const memoryDecision = chooseAiAction(memoryInput);
      expect(memoryDecision.fallbackUsed || memoryDecision.timeoutUsed).toBe(
        false,
      );
      expect(memoryDecision.selectedChoices?.selectedOptionIds).toHaveLength(1);
      expect(
        memoryDecision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
      ).toBe(portfolio.executorInstanceId);
      const applied = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: memoryDecision.actionId!,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: memoryDecision.selectedChoices!,
      });
      if (!applied.ok) throw Error(applied.error.message);
      state = applied.state;
    }
    expect(state.runner.rig.programs).toContain("drawn_program");
    expect(state.runner.clicks).toBe(0);
    expect(state.pendingRunnerDrawInstall).toBeUndefined();
    assertReplay(initial, state);
  },
);
