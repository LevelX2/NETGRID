import { beforeEach, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { resetStrategicIntentMemory } from "../strategic-intent-memory";
import { buildAiDecisionInput } from "./ai-decision-input";
import {
  apply,
  assertReplay,
  aubrey,
  aubreyFixture,
  aubreyRunnerDeck,
  driveAubreyRun,
} from "../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import type { GameState } from "@netgrid/shared";

beforeEach(() => {
  resetResidentPlanPortfolioMemory();
  resetStrategicIntentMemory();
});
function decision(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: aubreyRunnerDeck.id,
      side: "runner",
      cards: aubreyRunnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const ai = chooseAiAction(input);
  const a = input.legalActions.find(
    (action) => action.actionId === ai.actionId,
  );
  expect(a).toBeDefined();
  expect(ai.fallbackUsed).toBe(false);
  return {
    input,
    action: a!,
    state: apply(state, a!, ai.selectedChoices),
    reason: ai.reasonCode,
  };
}

it("pays at turn-end for visible pressure and selects both newly bound legal fort runs", () => {
  const f = aubreyFixture({
    credits: 8,
    wall: true,
    seed: "aubrey-native-safe",
  });
  const first = decision(f.state);
  expect(first.action.type).toBe("end_turn");
  expect(first.action.payload?.runnerEndRunPairAction).toBe("begin");
  expect(first.state.runner.credits).toBe(6);
  const run1 = decision(first.state);
  expect(run1.action.payload?.runnerEndRunPairOrdinal).toBe(1);
  expect(run1.action.payload?.serverId).not.toBe("rd");
  expect(run1.action.payload?.serverId).toBe("hq");
  expect(run1.state.runnerTurnFlags?.runAttemptsThisTurn).toBe(1);
  const after1 = driveAubreyRun(run1.state);
  expect(after1.runnerTurnFlags?.runnerEndRunPair?.outcomes).toEqual([true]);
  const run2 = decision(after1);
  expect(run2.action.payload?.runnerEndRunPairOrdinal).toBe(2);
  expect(run2.action.payload?.serverId).not.toBe("rd");
  const after2 = driveAubreyRun(run2.state);
  expect(after2.activeSide).toBe("corp");
  expect(after2.runnerTurnFlags?.forgoNextActionsPending).toBe(1);
  assertReplay(f.state, after2);
  const hint = AI_HINTS_BY_CARD.get(aubrey)!;
  expect(hint.functionSignals).toEqual(
    expect.arrayContaining(["run.end_turn_pair", "risk.future_action_debt"]),
  );
  expect(hint.actionCapabilitySemantics).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        capabilityKey: "runner_end_turn_consecutive_run_pair",
        costProfile: { credits: 2 },
        effects: expect.arrayContaining([
          expect.objectContaining({
            target: "consecutive_no_click_runs",
            amount: 2,
          }),
        ]),
      }),
    ]),
  );
});

it("won't buy two high-risk runs into defended forts even though paid activation is legal", () => {
  const f = aubreyFixture({
    credits: 8,
    wall: true,
    seed: "aubrey-native-no-payoff",
  });
  for (const fort of ["hq", "archives"] as const) {
    const ice = Object.values(f.state.cardInstances).find(
      (c) => c.definitionId === 491 && c.zone.zone !== "serverIce",
    )!;
    const id = ice.instanceId;
    removeFromAllZones(f.state, id);
    f.state.corp.servers.find((s) => s.id === fort)!.ice.push(id);
    Object.assign(f.state.cardInstances[id]!, {
      zone: { side: "corp", zone: "serverIce", serverId: fort },
      faceup: true,
      rezzed: true,
    });
  }
  const d = decision(f.state);
  expect(
    d.input.playerView.servers
      .filter((s) => ["hq", "rd", "archives"].includes(s.id))
      .every((s) => s.ice.length > 0),
  ).toBe(true);
  expect(
    d.input.legalActions.some(
      (a) => a.payload?.runnerEndRunPairAction === "begin",
    ),
  ).toBe(true);
  expect(d.action.type).toBe("end_turn");
  expect(d.action.payload?.runnerEndRunPairAction).toBeUndefined();
  expect(d.state.runner.credits).toBe(8);
  expect(d.state.runnerTurnFlags?.runnerEndRunPair).toBeUndefined();
});
