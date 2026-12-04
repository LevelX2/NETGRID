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

afterEach(resetResidentPlanPortfolioMemory);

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
    const action = getLegalActions(state, "runner")[0]!;
    expect(
      input.playerView.pendingChoice?.options[0]?.runnerInstallAction,
    ).toBeDefined();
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
