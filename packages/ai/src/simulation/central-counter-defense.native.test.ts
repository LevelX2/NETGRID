import { afterEach, expect, it } from "vitest";
import { getLegalActions } from "@netgrid/engine";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { panzerDecision, panzerPosition } from "./panzer-position.test-support";
import { prefix32 } from "./panzer-32.test-support";

afterEach(resetResidentPlanPortfolioMemory);

function position() {
  return panzerPosition(prefix32, 46, "d8b08a08");
}

it.each([
  [33, "e7d0e6c1"],
  [46, "d8b08a08"],
] as const)(
  "protects the actions needed for the ongoing contract at version %i",
  (version, hash) => {
    const initial = panzerPosition(prefix32, version, hash);
    const install = panzerDecision(initial);
    expect(install.input.playerView.runnerNextTurnBasicClicks).toBe(4);
    expect(
      install.input.playerView.opponent.rig?.some(
        (c) => c.definitionId === 157,
      ),
    ).toBe(true);
    expect(
      install.input.legalActions.some((a) => a.type === "gain_credit"),
    ).toBe(true);
    expect(install.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(install.action).toMatchObject({
      type: "install_card",
      payload: { serverId: "rd" },
    });
    const target = install.action.source!;
    expect(install.after.cardInstances[target]!.rezzed).toBe(false);
    const contract = panzerDecision(install.after);
    expect(contract.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
    expect(contract.action).toMatchObject({
      type: "play_operation",
      payload: { targetCardId: target },
    });
    expect(contract.after.cardInstances[target]).toMatchObject({
      rezzed: true,
      counters: { term: 17 },
    });
    expect(contract.after.corp.credits).toBe(initial.corp.credits);
    expect(contract.after.corp.clicks).toBe(1);
    const build = panzerDecision(contract.after);
    expect(build.plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
    expect(build.action.payload?.serverId).toBe("r1");
  },
);

it.each([1, 2])(
  "counts the runner's remaining actions before financing with %i action debt",
  (debt) => {
    const state = position();
    if (!state.runnerTurnFlags) throw Error("Expected current turn flags");
    state.runnerTurnFlags.forgoNextActionsPending = debt;
    const first = panzerDecision(state);
    expect(first.input.playerView.runnerNextTurnBasicClicks).toBe(4 - debt);
    expect(
      first.input.legalActions.some(
        (a) => a.type === "install_card" && a.payload?.serverId === "rd",
      ),
    ).toBe(true);
    if (debt === 1) {
      expect(first.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
      expect(first.action).toMatchObject({
        type: "install_card",
        payload: { serverId: "rd" },
      });
      first.after.runnerTurnFlags!.forgoNextActionsPending = 2;
      const second = panzerDecision(first.after);
      expect(
        second.input.legalActions.some(
          (a) =>
            a.type === "play_operation" &&
            a.payload?.targetCardId === first.action.source,
        ),
      ).toBe(true);
      expect(second.action.type).not.toBe("play_operation");
    } else {
      expect(first.action.type).toBe("gain_credit");
      expect(first.plan.selectedPlan?.moduleId).toBe("corp.economy");
    }
  },
);

it("keeps the affordable saving route when the public conversion source is gone", () => {
  const state = position();
  const programs = state.runner.rig.programs;
  const id = programs.find(
    (k) => state.cardInstances[k]?.definitionId === 157,
  )!;
  programs.splice(programs.indexOf(id), 1);
  state.runner.heap.push(id);
  const card = state.cardInstances[id]!;
  card.zone = { side: "runner", zone: "heap" };
  card.rezzed = false;
  state.runner.memoryUsed--;
  expect(
    getLegalActions(state, "corp").some(
      (a) => a.type === "install_card" && a.payload?.serverId === "rd",
    ),
  ).toBe(true);
  const save = panzerDecision(state);
  expect(save.action.type).toBe("gain_credit");
  expect(save.plan.selectedPlan?.moduleId).toBe("corp.economy");
});
