import { describe, expect, it } from "vitest";
import { RULES_FORMAT_IDS } from "@netgrid/shared";
import { createGame, applyAction, getLegalActions } from "../../index";

describe.each(RULES_FORMAT_IDS)(
  "general trash errata in %s",
  (rulesFormatId) => {
    it.each([
      [367, 5],
      [204, 4],
    ])(
      "does not offer Time to Collect against the Corp-paid trash of %s",
      (id, price) => {
        let state = createGame({
          rulesFormatId,
          setupMode: "completed",
          seed: "general-trash-errata",
          runnerDeck: {
            id: "trash-probe",
            name: "Trash probe",
            side: "runner",
            identity: 587,
            cards: [
              { id: id!, quantity: 1 },
              { id: 211, quantity: 1 },
            ],
          },
        });
        state.activeSide = "runner";
        state.phase = "runner_action_phase";
        state.timingPoint = "runner_action.main";
        state.runner.credits = 20;
        state.runner.clicks = 4;
        // Install both through native actions; CVC's HQ prerequisite is represented by its turn flag.
        state.runnerTurnRunHistory.current = ["hq"];
        state.runnerTurnFlags!.successfulHqRunThisTurn = true;
        for (let count = 0; count < 2; count++) {
          const action = getLegalActions(state, "runner").find(
            (action) => action.type === "install_card",
          )!;
          const result = applyAction(state, {
            matchId: state.matchId,
            side: "runner",
            actionId: action.actionId,
            clientKnownStateVersion: state.stateVersion,
          });
          if (!result.ok) throw Error(result.error.message);
          state = result.state;
        }
        state.activeSide = "corp";
        state.phase = "corp_action_phase";
        state.timingPoint = "corp_action.main";
        state.corp.credits = 10;
        state.corp.clicks = 3;
        const sourceId = state.runner.rig.resources.find(
          (cardId) => state.cardInstances[cardId]!.definitionId === id,
        )!;
        const action = getLegalActions(state, "corp").find(
          (action) =>
            action.type === "trigger_ability" &&
            action.payload?.cardId === sourceId,
        )!;
        expect(action).toBeDefined();
        const result = applyAction(state, {
          matchId: state.matchId,
          side: "corp",
          actionId: action.actionId,
          clientKnownStateVersion: state.stateVersion,
        });
        if (!result.ok) throw Error(result.error.message);
        expect(result.state.runner.heap).toContain(sourceId);
        expect(
          result.state.runner.rig.resources.some(
            (cardId) =>
              result.state.cardInstances[cardId]!.definitionId === 211,
          ),
        ).toBe(true);
        expect(result.state.pendingChoice).toBeUndefined();
        expect(result.state.eventModificationWindow).toBeUndefined();
        expect(result.state.corp.credits).toBe(10 - price!);
        expect(result.state.corp.clicks).toBe(2);
      },
    );
  },
);
