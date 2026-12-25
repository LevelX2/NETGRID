import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  apply,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { runnerInstallationRewardFixture } from "../../../../engine/src/test-fixtures/runner-installation-reward-fixture";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import { selectedNormalMaintenanceDraw } from "./normal-maintenance-draw";
import { validateRunnerInstallationRewardQuote } from "../../actions/runner-installation-reward-facts";
import type { GameState } from "@netgrid/shared";

afterEach(resetResidentPlanPortfolioMemory);
function decide(state: GameState) {
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances).filter(
    (c) => c.owner === "runner",
  ))
    counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "installation-reward-test",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const executor = portfolio.instances.find(
    (i) => i.instanceId === portfolio.executorInstanceId,
  )!;
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!applied.ok) throw Error(applied.error.message);
  return { input, decision, executor, portfolio, action, state: applied.state };
}
it.each(["draw", "empty"] as const)(
  "natively evaluates and applies each %s choice at the real completion window",
  (mode) => {
    const f = runnerInstallationRewardFixture();
    if (mode === "empty")
      for (const id of f.state.runner.stack.slice()) {
        removeFromAllZones(f.state, id);
        f.state.runner.heap.push(id);
        f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      }
    let state = apply(
      f.state,
      "runner",
      (a) => a.type === "install_card" && a.source === f.target,
    );
    const before = structuredClone(state);
    for (let copy = 0; copy < 2; copy++) {
      const next = decide(state);
      expect(next.executor.moduleId).toBe("runner.develop_board_and_hand");
      expect(next.decision.selectedChoices?.selectedOptionIds).toEqual([
        mode === "draw" ? "draw" : "decline",
      ]);
      const currentOffer = getLegalActions(state, "runner").find(
        (action) =>
          action.type === "resolve_choice" &&
          action.choiceRequirements?.some(
            (requirement) => requirement.choiceId === state.pendingChoice!.choiceId,
          ),
      );
      expect(next.action.actionId).toBe(currentOffer?.actionId);
      expect(() =>
        selectedNormalMaintenanceDraw(
          next.input,
          { ...next.action, actionId: "stale" },
          next.portfolio,
        ),
      ).toThrow();
      state = next.state;
    }
    expect(state.runner.grip.length - before.runner.grip.length).toBe(
      mode === "draw" ? 2 : 0,
    );
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(state));
  },
);

it.each([true, false])(
  "starts before installation and uses a funded receiver: %s",
  (funded) => {
    const f = runnerInstallationRewardFixture(0, false, funded ? 220 : 227);
    const source = moveRunnerCardCopyToGrip(f.state, 1228);
    for (const id of f.state.runner.grip.filter((id) => id !== source)) {
      removeFromAllZones(f.state, id);
      f.state.runner.heap.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    }
    for (const [serverId, definitionId] of [
      ["hq", 490],
      ["rd", 491],
    ] as const) {
      const ice = putCorpIceOnServer(f.state, serverId, definitionId);
      f.state.cardInstances[ice]!.faceup = true;
      f.state.cardInstances[ice]!.rezzed = true;
    }
    for (const card of Object.values(f.state.cardInstances)
      .filter((c) => c.definitionId === 595)
      .slice(0, 3)) {
      removeFromAllZones(f.state, card.instanceId);
      f.state.runner.grip.push(card.instanceId);
      Object.assign(card, {
        faceup: true,
        zone: { side: "runner", zone: "grip" },
      });
    }
    f.state.runner.credits = funded ? 4 : 2;
    f.state.runner.clicks = 3;
    const before = structuredClone(f.state);
    const offered = getLegalActions(f.state, "runner").find(
      (a) => a.type === "install_card" && a.source === source,
    )!;
    expect(offered).toBeDefined();
    const q = validateRunnerInstallationRewardQuote(offered)!;
    expect(q.complete).toBe(true);
    if (!q.complete) throw Error("quote_missing");
    expect(q.options.length > 0).toBe(funded);
    const next = decide(f.state);
    if (!funded) {
      expect(next.action.source).not.toBe(source);
      expect(next.state.runner.rig.resources).not.toContain(source);
      return;
    }
    expect(
      next.input.legalActions.find((a) => a.actionId === offered.actionId)
        ?.runnerInstallationRewardQuote,
    ).toEqual(q);
    expect(next.executor.moduleId).toBe("runner.develop_board_and_hand");
    expect(next.action.source).toBe(source);
    const install = decide(next.state);
    expect(install.action.source).toBe(f.target);
    expect(install.state.pendingChoice?.source).toBe(
      "installation.first_reinstallation_draw",
    );
    const drawn = decide(install.state);
    expect(drawn.decision.selectedChoices?.selectedOptionIds).toEqual(["draw"]);
    expect(drawn.state.runner.grip).toHaveLength(4);
    expect(drawn.state.runner.credits).toBe(3);
    expect(
      replayEvents(before, drawn.state.eventLog.slice(before.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(drawn.state));
  },
);
