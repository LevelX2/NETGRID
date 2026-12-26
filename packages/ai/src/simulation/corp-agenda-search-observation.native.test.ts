import { expect, it, afterEach } from "vitest";
import { validateGameState, hashState } from "@netgrid/engine";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import type { CorpOwnerObservation } from "../plans/corp-decision-observation";
import { panzerDecision, panzerPosition } from "./panzer-position.test-support";
import { searchPrefix } from "./panzer-search.test-support";

afterEach(resetResidentPlanPortfolioMemory);

function observe(state: ReturnType<typeof panzerPosition>) {
  expect(validateGameState(state).ok).toBe(true);
  resetResidentPlanPortfolioMemory();
  const control = panzerDecision(state);
  resetResidentPlanPortfolioMemory();
  const rows: CorpOwnerObservation[] = [];
  const observed = panzerDecision(state, "corp", { ownerDecisions: rows });
  expect(observed.action).toEqual(control.action);
  expect(observed.plan.route).toEqual(control.plan.route);
  expect(observed.plan.selectedStep).toEqual(control.plan.selectedStep);
  expect(observed.plan.portfolio).toEqual(control.plan.portfolio);
  expect(hashState(observed.after)).toBe(hashState(control.after));
  return {
    ...observed,
    search: rows.filter((r) => r.assessment?.purpose === "agenda_search"),
  };
}

it("records the offered draw and its separate admission, before learning the card", () => {
  const state = panzerPosition(searchPrefix, 300);
  const a = observe(state);
  const rd = state.corp.rd;
  [rd[0], rd[1]] = [rd[1]!, rd[0]!];
  const b = observe(state);
  expect(a.after.corp.hq).not.toEqual(b.after.corp.hq);
  expect(a.search).toEqual(b.search);
  expect(a.plan.selectedPlan?.moduleId).toBe("corp.hand_and_agenda_management");
  expect(a.action.type).toBe("draw_card");
  expect(
    a.search
      .filter((r) => r.action === a.action.actionId)
      .map((r) => r.assessment?.stage),
  ).toEqual(["route", "admission"]);
  const route = a.search.find(
    (r) => r.retained && r.assessment?.stage === "route",
  );
  expect(route).toMatchObject({
    site: "r1",
    reason: "staged",
    action: a.action.actionId,
    assessment: {
      category: null,
      financedSearch: true,
      knowledge: "known",
      boundary: "unknown_draw",
    },
  });
  expect(a.search).toContainEqual(
    expect.objectContaining({
      subject: route!.subject,
      action: a.action.actionId,
      reason: "admitted",
      retained: true,
      assessment: expect.objectContaining({
        stage: "admission",
        category: null,
      }),
    }),
  );
});

it("distinguishes an HQ veto from an unfunded search with the draw still legal", () => {
  const state = panzerPosition(searchPrefix, 300);
  state.corp.credits = 6;
  const noAgenda = observe(state);
  expect(noAgenda.action.type).toBe("gain_credit");
  expect(noAgenda.search).toMatchObject([
    { reason: "no_funded_search_or_transfer", retained: false },
  ]);
  const { hq, rd } = state.corp;
  const i = hq.findIndex((id) => state.cardInstances[id]!.definitionId === 73);
  const j = rd.findIndex((id) => state.cardInstances[id]!.definitionId === 406);
  expect(Math.min(i, j)).toBeGreaterThanOrEqual(0);
  const ice = state.cardInstances[hq[i]!]!,
    agenda = state.cardInstances[rd[j]!]!;
  [hq[i], rd[j]] = [rd[j]!, hq[i]!];
  [ice.zone, agenda.zone] = [agenda.zone, ice.zone];
  const blocked = observe(state);
  for (const sample of [noAgenda, blocked]) {
    expect(sample.input.legalActions.some((a) => a.type === "draw_card")).toBe(
      true,
    );
    expect(
      sample.input.legalActions.some((a) => a.type === "score_agenda"),
    ).toBe(false);
  }
  expect(blocked.search).toMatchObject([
    {
      module: "corp.score_agenda",
      reason: "hq_agenda",
      retained: false,
      action: null,
      assessment: {
        stage: "need",
        category: "not_recommended",
        knowledge: "known",
      },
    },
  ]);
  expect(blocked.action.type).toBe("install_card");
});

it("retains a qualified search in the trace when the subsequent draw buffer blocks it", () => {
  const state = panzerPosition(searchPrefix, 300);
  for (const id of state.corp.rd.splice(3)) {
    const card = state.cardInstances[id]!;
    state.corp.archives.push(id);
    card.zone = { side: "corp", zone: "archives" };
    card.faceup = true;
  }
  const { input, search, action } = observe(state);
  expect(input.playerView.corpMandatoryGrossDrawCount).toBe(1);
  const draw = input.legalActions.find((a) => a.type === "draw_card")!;
  expect(draw).toBeDefined();
  const route = search.filter((r) => r.action === draw.actionId);
  expect(route).toMatchObject([
    { retained: true, assessment: { stage: "route", category: null } },
    {
      retained: false,
      reason: "blocked_deckout_horizon",
      assessment: { stage: "admission", category: "not_recommended" },
    },
  ]);
  expect(route[0]!.subject).toBe(route[1]!.subject);
  expect(action.actionId).not.toBe(draw.actionId);
});
