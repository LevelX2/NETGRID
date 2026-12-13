import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { searchPrefix } from "./panzer-search.test-support";
import { panzerDecision, panzerPosition } from "./panzer-position.test-support";
import {
  installmentHorizon,
  hasActiveCentralStop,
} from "../corp/defense/central-installment-budget";

afterEach(resetResidentPlanPortfolioMemory);

function beforeDraw() {
  return panzerPosition(searchPrefix, 300, "2f40e924");
}
function withAgenda() {
  return panzerPosition(searchPrefix, 312, "7dc30bdd");
}

it("searches once, then rechecks the contract and installs the drawn agenda on the last click", () => {
  const state = beforeDraw();
  const draw = panzerDecision(state);
  expect(
    draw.input.playerView.own.gripOrHq.some((c) => c.type === "agenda"),
  ).toBe(false);
  expect(draw.plan.selectedPlan?.moduleId).toBe(
    "corp.hand_and_agenda_management",
  );
  expect(draw.action.type).toBe("draw_card");
  const drawn = draw.after.corp.hq.find((id) => !state.corp.hq.includes(id))!;
  expect(draw.after.cardInstances[drawn]?.definitionId).toBe(6);
  const remote = state.corp.servers.find((s) => s.id === "r1")!;
  const ice = remote.ice[0]!;
  const contract = panzerDecision(draw.after);
  expect(contract.plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(contract.action).toMatchObject({
    type: "play_operation",
    payload: { targetCardId: ice },
  });
  expect(contract.after.cardInstances[ice]).toMatchObject({
    rezzed: true,
    counters: { term: 17 },
  });
  const install = panzerDecision(contract.after);
  expect(install.plan.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(install.action).toMatchObject({
    type: "install_card",
    source: drawn,
    payload: { serverId: "r1" },
  });
  expect(install.after.corp).toMatchObject({ clicks: 0, credits: 11 });
  expect(install.after.corp.servers.find((s) => s.id === "r1")!.root).toContain(
    drawn,
  );
  expect(installmentHorizon(install.input, 11)).toMatchObject({
    budget: { due: 4, creditsAfter: 7 },
    nextDue: 4,
  });
});

it("makes the same search with a different unseen top card and leaves the contract unused after missing", () => {
  const state = beforeDraw();
  const rd = state.corp.rd;
  [rd[0], rd[1]] = [rd[1]!, rd[0]!];
  const draw = panzerDecision(state);
  expect(draw.action.type).toBe("draw_card");
  const next = panzerDecision(draw.after);
  expect(
    next.input.playerView.own.gripOrHq.some((c) => c.type === "agenda"),
  ).toBe(false);
  const remote = state.corp.servers.find((s) => s.id === "r1")!.ice[0]!;
  expect(
    next.input.legalActions.some(
      (a) => a.type === "play_operation" && a.payload?.targetCardId === remote,
    ),
  ).toBe(true);
  expect(next.action.type).not.toBe("draw_card");
  expect(next.after.cardInstances[remote]!.rezzed).toBe(false);
  const last = panzerDecision(next.after);
  expect(last.action.type).not.toBe("draw_card");
  expect(last.after.cardInstances[remote]!.rezzed).toBe(false);
});

it("uses the first click to search with an empty agenda inventory and both installments covered", () => {
  const state = panzerPosition(searchPrefix, 150, "b92459f1");
  const first = panzerDecision(state);
  expect(hasActiveCentralStop(first.input, "hq")).toBe(false);
  expect(hasActiveCentralStop(first.input, "rd")).toBe(true);
  expect(first.plan.selectedPlan?.moduleId).toBe(
    "corp.hand_and_agenda_management",
  );
  expect(first.action.type).toBe("draw_card");
  const miss = panzerDecision(first.after);
  expect(
    miss.input.playerView.own.gripOrHq.some((c) => c.type === "agenda"),
  ).toBe(false);
  expect(miss.action.type).toBe("gain_credit");
  expect(panzerDecision(miss.after).action.type).toBe("gain_credit");
});

it("retains two payments plus advances for a search while HQ itself is open", () => {
  const state = panzerPosition(searchPrefix, 134, "37d342e5");
  state.corp.credits = 10;
  const first = panzerDecision(state);
  expect(hasActiveCentralStop(first.input, "hq")).toBe(false);
  expect(first.input.legalActions.some((a) => a.type === "draw_card")).toBe(
    true,
  );
  expect(first.action.type).not.toBe("draw_card");
  expect(
    first.plan.portfolio.some((p) =>
      p.evidenceCodes?.some((e) =>
        e.startsWith("corp_search_agenda_for_staged_lease:"),
      ),
    ),
  ).toBe(false);
});

it("keeps saving when a credit is missing for the next payment and development", () => {
  const state = beforeDraw();
  state.corp.credits = 6;
  const first = panzerDecision(state);
  expect(first.input.legalActions.some((a) => a.type === "draw_card")).toBe(
    true,
  );
  expect(first.action.type).toBe("gain_credit");
  expect(first.after.corp.credits).toBe(7);
});

it.each([7, 12, 17])(
  "protects the first agenda instead of reserving 20 credits or starting a bank at %i",
  (credits) => {
    const state = withAgenda();
    state.corp.credits = credits;
    const ice = state.corp.servers.find((s) => s.id === "r1")!.ice[0]!;
    const contract = panzerDecision(state);
    expect(hasActiveCentralStop(contract.input, "rd")).toBe(true);
    expect(hasActiveCentralStop(contract.input, "hq")).toBe(true);
    expect(contract.action).toMatchObject({
      type: "play_operation",
      payload: { targetCardId: ice },
    });
    const install = panzerDecision(contract.after);
    expect(install.action).toMatchObject({
      type: "install_card",
      source: "c1i",
      payload: { serverId: "r1" },
    });
    expect(
      install.input.legalActions.some(
        (a) => a.source === "c3gd" && a.payload?.serverId === "r1",
      ),
    ).toBe(true);
    const advance = panzerDecision(install.after);
    expect(advance.action).toMatchObject({
      type: "advance_card",
      source: "c1i",
    });
    expect(advance.after.cardInstances.c1i!.advancementCounters).toBe(1);
    expect(advance.after.corp).toMatchObject({
      credits: credits - 1,
      clicks: 0,
    });
  },
);

it("does not offer a contract once direct protection and all counter costs fit", () => {
  const state = withAgenda();
  state.corp.credits = 20;
  const remote = state.corp.servers.find((s) => s.id === "r1")!.ice[0]!;
  const decision = panzerDecision(state);
  expect(
    decision.input.legalActions.some(
      (a) => a.type === "play_operation" && a.payload?.targetCardId === remote,
    ),
  ).toBe(true);
  expect(
    decision.plan.portfolio.some((p) =>
      p.evidenceCodes?.some((e) => e.startsWith("corp_financed_score_ice:")),
    ),
  ).toBe(false);
  expect(decision.after.cardInstances[remote]!.counters?.term).toBeUndefined();
});

it("gives the real winning access priority when R&D lacks its active stop", () => {
  const state = withAgenda();
  const rd = state.corp.servers.find((s) => s.id === "rd")!.ice[0]!;
  const remote = state.corp.servers.find((s) => s.id === "r1")!.ice[0]!;
  state.cardInstances[rd]!.rezzed = false;
  delete state.cardInstances[rd]!.counters;
  const defense = panzerDecision(state);
  expect(
    defense.input.legalActions.some(
      (a) => a.type === "play_operation" && a.payload?.targetCardId === remote,
    ),
  ).toBe(true);
  expect(defense.action).toMatchObject({
    type: "play_operation",
    payload: { targetCardId: rd },
  });
  expect(defense.after.cardInstances[rd]!.rezzed).toBe(true);
  expect(defense.after.cardInstances[remote]!.rezzed).toBe(false);
});
