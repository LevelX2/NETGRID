import { expect, it, afterEach } from "vitest";
import { validateGameState, hashState } from "@netgrid/engine";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import type {
  CorpOwnerObservation,
  ObservedCorpProbe,
} from "../plans/corp-decision-observation";
import { panzerDecision, panzerPosition } from "./panzer-position.test-support";
import { searchPrefix } from "./panzer-search.test-support";

afterEach(resetResidentPlanPortfolioMemory);

function observe(state: ReturnType<typeof panzerPosition>) {
  expect(validateGameState(state).ok).toBe(true);
  resetResidentPlanPortfolioMemory();
  const control = panzerDecision(state);
  resetResidentPlanPortfolioMemory();
  const rows: CorpOwnerObservation[] = [];
  const strategy: ObservedCorpProbe = { ownerDecisions: rows, exclusions: [] };
  const observed = panzerDecision(state, "corp", strategy);
  expect(observed.action).toEqual(control.action);
  expect(observed.plan.route).toEqual(control.plan.route);
  expect(observed.plan.selectedStep).toEqual(control.plan.selectedStep);
  expect(observed.plan.portfolio).toEqual(control.plan.portfolio);
  expect(hashState(observed.after)).toBe(hashState(control.after));
  return {
    ...observed,
    strategy,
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

// Put the first HQ ICE on Archives instead. Each of the next two
// HQ runs skips the rez and encounter. Bind the discard to its new state version.
function openHq() {
  const { actions } = searchPrefix;
  const branch: typeof searchPrefix = {
    ...searchPrefix,
    actions: [
      ...actions.slice(0, 105),
      ["corp", "cc.c43_7.archives.c43_7.0"],
      ...actions.slice(106, 108),
      ...actions.slice(110, 126),
      ...actions.slice(128, 132),
      [
        "runner",
        "rn",
        { choiceId: "discard_runner_128", selectedOptionIds: ["card_c1rt"] },
      ],
      ["corp", "ce"],
    ],
  };
  return panzerPosition(branch, branch.actions.length);
}

function shorten(state: ReturnType<typeof openHq>, count: number) {
  // Synthetic horizon control from the same played position. Keep the
  // first remaining agenda and the cards following it in the same order.
  const rd = state.corp.rd;
  const first = rd.findIndex(
    (id) => state.cardInstances[id]!.definitionId === 6,
  );
  expect(first).toBeGreaterThanOrEqual(0);
  for (const id of [...rd.splice(0, first), ...rd.splice(count)]) {
    const card = state.cardInstances[id]!;
    state.corp.archives.push(id);
    card.zone = { side: "corp", zone: "archives" };
    card.faceup = true;
  }
}

function searchAndFunding(state: ReturnType<typeof openHq>) {
  const { action, plan, search, strategy, input, after } = observe(state);
  expect(input.playerView.own.clicks).toBe(3);
  const routes = strategy.resources!.installations.filter((r) => r.fort === "hq");
  expect(routes).toHaveLength(2);
  const ids = routes.map((r) => r.actionId).sort();
  expect(new Set(ids).size).toBe(2);
  for (const { actionId, assessment } of routes) {
    expect(assessment).toMatchObject({
      status: "funding_only",
      rezGap: 17 - state.corp.credits,
    });
    const install = input.legalActions.find((a) => a.actionId === actionId)!;
    expect(install.payload).toMatchObject({
      serverId: "hq",
      postInstallRezQuoteFinalCredits: 17,
    });
  }
  expect(search).toMatchObject([
    {
      retained: true,
      reason: "staged",
      site: "r1",
      assessment: { financedSearch: true },
    },
    {
      subject: search[0]!.subject,
      action: search[0]!.action,
      assessment: { stage: "admission" },
    },
  ]);
  const excluded = strategy
    .exclusions!.filter((x) => x.reason === "funded_search_first")
    .map((x) => x.actionId)
    .sort();
  const claims = strategy
    .defense!.filter((d) => d.fort === "hq")
    .map((d) => d.actionId)
    .sort();
  return {
    action,
    plan,
    search,
    ids,
    excluded,
    claims,
    after,
    funding: strategy.resources!.finalFunding,
  };
}

function expectHqFunding(s: ReturnType<typeof searchAndFunding>, gap: number) {
  expect(s.excluded).toEqual([]);
  expect(s.claims).toEqual(s.ids);
  expect(s.action.type).toBe("gain_credit");
  expect(s.after.corp).toMatchObject({ credits: 17 - gap + 1, clicks: 2 });
  expect(s.plan.selectedPlan).toMatchObject({
    instanceId: s.plan.leafExecutorInstanceId,
    moduleId: "corp.economy",
    parentInstanceId: s.plan.rootPlanInstanceId,
    parentNeedId: s.plan.selectedStep!.needId,
  });
  expect(s.funding).toHaveLength(2);
  const selected = s.funding.find(
    (f) => f.id === s.plan.selectedPlan!.dedupeKey,
  )!;
  expect(selected).toMatchObject({
    owner: "corp.defend_servers",
    parent: s.plan.rootPlanInstanceId,
    need: s.plan.selectedStep!.needId,
    gap,
    target: 17,
    head: s.action.actionId,
  });
  expect(s.ids.map((id) => "install:hq:" + id)).toContain(selected.need);
}

it.each([30, 4])(
  "defers lengthy HQ funding for an admitted search with %i cards left",
  (n) => {
    const state = openHq();
    expect(state.corp.credits).toBe(13);
    if (n === 4) shorten(state, n);
    expect(state.corp.rd).toHaveLength(n);
    const s = searchAndFunding(state);
    expect(s.search[1]!.reason).toBe("admitted");
    expect(s.excluded).toEqual(s.ids);
    expect(s.claims).toEqual([]);
    expect(s.funding).toEqual([]);
    expect(s.plan.route?.capabilityId).toBe("search_agenda");
    expect(s.plan.selectedPlan?.dedupeKey).toBe(s.search[0]!.subject);
    expect(s.action.actionId).toBe(s.search[0]!.action);
  },
);

it("keeps funding within three clicks even with an admitted search", () => {
  const state = openHq();
  state.corp.credits = 14;
  const s = searchAndFunding(state);
  expect(s.search[1]!.reason).toBe("admitted");
  expectHqFunding(s, 3);
});

it("keeps HQ funding when the last three cards already rule out the search", () => {
  const state = openHq();
  shorten(state, 3);
  expect(state.corp.rd).toHaveLength(3);
  const s = searchAndFunding(state);
  expect(s.search[1]).toMatchObject({
    reason: "blocked_deckout_horizon",
    retained: false,
  });
  expect(s.action.actionId).not.toBe(s.search[0]!.action);
  expectHqFunding(s, 4);
});
