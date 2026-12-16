import { afterEach, expect, it } from "vitest";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { nativeStep } from "../evaluation/decision-checkpoints/terminal-score-horizon.native.test-support";
import type { GameState } from "@netgrid/shared";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { panzerDecision, panzerPosition } from "./panzer-position.test-support";
import { searchPrefix } from "./panzer-search.test-support";

afterEach(resetResidentPlanPortfolioMemory);

// Controlled permutations of the Corp's own cards. The engine creates the
// actual discard options after ending the turn, and the draw stays hidden.
function exchange(state: GameState, handId: string, rdId: string) {
  const { hq, rd } = state.corp;
  const h = hq.indexOf(handId),
    r = rd.indexOf(rdId);
  expect(h).toBeGreaterThanOrEqual(0);
  expect(r).toBeGreaterThanOrEqual(0);
  hq[h] = rdId;
  rd[r] = handId;
  state.cardInstances[handId]!.zone = { side: "corp", zone: "rd" };
  state.cardInstances[rdId]!.zone = { side: "corp", zone: "hq" };
}

it("keeps the only contract for the staged fort when spare ICE and a counter source compete", () => {
  const state = panzerPosition(searchPrefix, 153, "a71b88f8");
  exchange(state, "c63_d", "c43_b");
  exchange(state, "cod", "c43_d");
  const end = panzerDecision(state);
  expect(end.action.type).toBe("end_turn");
  const discard = panzerDecision(end.after);
  expect(discard.action.type).toBe("resolve_choice");
  expect(discard.plan.selectedPlan?.moduleId).toBe(
    "corp.hand_and_agenda_management",
  );
  expect(discard.action.choiceRequirements?.[0]?.optionIds).toContain(
    "card_c63_9",
  );
  expect(discard.after.corp.hq).toContain("c63_9");
  expect(
    state.corp.hq.filter((id) => state.cardInstances[id]!.definitionId === 109),
  ).toEqual(["c63_9"]);
  const discarded = state.corp.hq.filter(
    (id) => !discard.after.corp.hq.includes(id),
  );
  expect(discarded).toHaveLength(1);
  expect(discard.after.corp.archives).toContain(discarded[0]);
  expect(state.cardInstances[discarded[0]!]!.definitionId).toBe(559);
  expect(
    discard.after.corp.hq.filter(
      (id) => state.cardInstances[id]!.definitionId === 73,
    ),
  ).toHaveLength(4);
});

it("does not reserve every contract when two copies can do the same job", () => {
  const state = panzerPosition(searchPrefix, 153, "a71b88f8");
  const discard = panzerDecision(panzerDecision(state).after);
  expect(discard.action.type).toBe("resolve_choice");
  expect(
    discard.after.corp.hq.filter(
      (id) => state.cardInstances[id]!.definitionId === 109,
    ),
  ).toHaveLength(2);
});

function drawAgenda() {
  const state = panzerPosition(searchPrefix, 150, "b92459f1");
  const rd = state.corp.rd;
  const index = rd.indexOf("c1i");
  expect(index).toBeGreaterThan(0);
  [rd[0], rd[index]] = [rd[index]!, rd[0]!];
  const draw = panzerDecision(state);
  expect(draw.plan.selectedPlan?.moduleId).toBe(
    "corp.hand_and_agenda_management",
  );
  expect(draw.action.type).toBe("draw_card");
  expect(draw.after.corp.hq).toContain("c1i");
  return draw.after;
}

it("moves the sole agenda out of an open HQ behind the financed stop in the last two actions", () => {
  const state = drawAgenda();
  const contract = panzerDecision(state);
  const remote = state.corp.servers.find((s) => s.id === "r1")!.ice[0]!;
  const hq = state.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
  expect(
    contract.input.legalActions.some(
      (a) => a.type === "play_operation" && a.payload?.targetCardId === hq,
    ),
  ).toBe(true);
  expect(contract.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(contract.action).toMatchObject({
    type: "play_operation",
    payload: { targetCardId: remote },
  });
  expect(contract.after.cardInstances[remote]).toMatchObject({
    rezzed: true,
    counters: { term: 17 },
  });
  const install = panzerDecision(contract.after);
  expect(install.plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(install.action).toMatchObject({
    type: "install_card",
    source: "c1i",
    payload: { serverId: "r1" },
  });
  expect(install.after.corp.clicks).toBe(0);
  expect(install.after.corp.hq).not.toContain("c1i");
  expect(install.after.cardInstances[hq]?.rezzed).toBe(false);
});

it("keeps the affordable install after the agenda is known when the next steal cannot end the game", () => {
  const state = drawAgenda();
  state.agendaPointsToWin = 9;
  state.corp.credits = 8;
  const remote = state.corp.servers.find((s) => s.id === "r1")!.ice[0]!;
  const defense = panzerDecision(state);
  expect(defense.input.playerView.opponent.agendaPoints).toBe(6);
  expect(defense.action).toMatchObject({
    type: "play_operation",
    payload: { targetCardId: remote },
  });
  const install = panzerDecision(defense.after);
  expect(install.action).toMatchObject({
    type: "install_card",
    source: "c1i",
    payload: { serverId: "r1" },
  });
});

it("retains the winning HQ defense if another agenda would remain", () => {
  const state = drawAgenda();
  exchange(state, "c43_6", "c1j");
  const defense = panzerDecision(state);
  const hq = state.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
  expect(defense.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(defense.action).toMatchObject({
    type: "play_operation",
    payload: { targetCardId: hq },
  });
  expect(defense.after.cardInstances[hq]?.rezzed).toBe(true);
});

// Only the intervening Runner pass and mandatory draw are controlled.
function nextTurn(state: GameState) {
  const end = panzerDecision(state);
  expect(end.action.type).toBe("end_turn");
  const ready = end.after.pendingChoice
    ? panzerDecision(end.after).after
    : end.after;
  const runner = nativeStep(
    ready,
    getLegalActions(ready, "runner").find((a) => a.type === "end_turn")!,
  );
  return nativeStep(
    runner,
    getLegalActions(runner, "corp").find((a) => a.type === "mandatory_draw")!,
  );
}
function scoredPosition() {
  const contract = panzerDecision(drawAgenda());
  const install = panzerDecision(contract.after);
  let state = nextTurn(install.after);
  expect(state.corp.credits).toBe(10);
  for (let i = 0; i < 3; i++) {
    const advance = panzerDecision(state);
    expect(advance.action).toMatchObject({
      type: "advance_card",
      source: "c1i",
    });
    state = advance.after;
  }
  const score = panzerDecision(state);
  expect(score.action).toMatchObject({ type: "score_agenda", source: "c1i" });
  expect(getPlayerView(score.after, "corp").own.agendaPoints).toBe(2);
  return nextTurn(score.after);
}

it.each([false, true])(
  "keeps the leased slot for an agenda only without an independent HQ stop (upgrade present: %s)",
  (upgrade) => {
    const state = scoredPosition();
    const remote = state.corp.servers.find((s) => s.id === "r1")!;
    // Controlled board variant. A region and an agenda can share the fort.
    if (upgrade) {
      const region = state.corp.servers.find((s) => s.id === "hq")!.root.pop()!;
      expect(state.cardInstances[region]?.definitionId).toBe(579);
      state.cardInstances[region]!.zone = {
        side: "corp",
        zone: "serverRoot",
        serverId: "r1",
      };
      remote.root.push(region);
    }
    const originalRoot = [...remote.root];
    expect(state.corp.credits).toBe(3);
    const withContract = panzerDecision(state);
    expect(withContract.action).toMatchObject({
      type: "install_card",
      source: "c3gd",
      payload: { serverId: "r1" },
    });
    resetResidentPlanPortfolioMemory();
    const spares = state.corp.rd.filter(
      (id) => state.cardInstances[id]!.definitionId === 73,
    );
    for (const id of state.corp.hq.filter(
      (id) => state.cardInstances[id]!.definitionId === 109,
    ))
      exchange(state, id, spares.shift()!);
    const rd = state.corp.rd;
    const target = rd.indexOf("c1j");
    expect(target).toBeGreaterThanOrEqual(0);
    [rd[0], rd[target]] = [rd[target]!, rd[0]!];
    const search = panzerDecision(state);
    expect(
      search.input.legalActions.some(
        (a) => a.source === "c3gd" && a.payload?.serverId === "r1",
      ),
    ).toBe(true);
    expect(search.plan.selectedPlan?.moduleId).toBe(
      "corp.hand_and_agenda_management",
    );
    expect(search.action.type).toBe("draw_card");
    expect(search.after.corp.servers.find((s) => s.id === "r1")!.root).toEqual(
      originalRoot,
    );
    const install = panzerDecision(search.after);
    expect(install.plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
    expect(install.action).toMatchObject({
      type: "install_card",
      source: "c1j",
      payload: { serverId: "r1" },
    });
    expect(
      install.after.corp.servers.find((s) => s.id === "r1")!.root,
    ).toContain("c1j");
  },
);
