import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";
import { scoreProjectForCandidate } from "./score-project-signals";
import { readCorpScoreSites } from "./score-site-facts";

afterEach(resetResidentPlanPortfolioMemory);

function pressured(
  credits: number,
  resource: number,
  agendas = 2,
  ice = 3,
  iceId = 729,
) {
  return agendaRiskFixture({
    name: "score-pressure-hidden-rig",
    credits,
    runnerDeckCards: [{ id: resource, quantity: 40 }],
    agendaDefinitionId: 724,
    agendasInHq: agendas,
    handIceCount: ice,
    iceDefinitionId: iceId,
    initializeRunner(state) {
      const id = state.runner.grip.pop()!;
      state.runner.rig.resources.push(id);
      Object.assign(state.cardInstances[id]!, {
        faceup: false,
        rezzed: false,
        zone: { side: "runner", zone: "rig" },
      });
    },
  });
}

it("stages one affordable layer for a blocked score without claiming protection", () => {
  const game = pressured(20, 54);
  const step = game.decide();
  expect(step.trace.selectedPlan?.evidenceCodes.join()).toContain(
    "concealed_rig_access_unknown",
  );
  expect(step.trace.route).toMatchObject({
    actionId: step.action.actionId,
    stateVersion: step.input.playerView.stateVersion,
    planInstanceId: step.trace.leafExecutorInstanceId,
  });
  expect(
    step.trace.portfolio.find(
      (p) => p.instanceId === step.trace.rootPlanInstanceId,
    )?.moduleId,
  ).toBe("corp.score_agenda");
  expect(step.trace.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect({
    placement: step.action.payload?.placement,
    serverId: step.action.payload?.serverId,
  }).toMatchObject({
    placement: "ice",
    serverId: "new_remote",
  });
  game.apply(step.action, step.decision.selectedChoices);
  expect(game.state.corp.servers.find((server) => server.id === "r1")?.ice).toContain(
    step.action.source,
  );
  expect(game.state.corp.servers.find((server) => server.id === "r1")?.root).toHaveLength(0);
  expect(game.state.corp.hq).toHaveLength(5);
  expect(game.decide().action.payload?.serverId).not.toBe("new_remote");
});
function preparedFort() {
  const game = agendaRiskFixture({
    name: "score-sites",
    credits: 30,
    agendaDefinitionId: 724,
    iceDefinitionId: 729,
    handIceCount: 3,
    agendasInHq: 1,
  });
  game.installIce("hq");
  game.installIce("rd");
  game.perform("gain_credit");
  game.nextCorpTurn();
  game.installIce();
  game.installIce("r1");
  game.perform("gain_credit");
  game.nextCorpTurn();
  return game;
}

it("binds a fresh requote to the exact install even at the same prepared fort", () => {
  const input = preparedFort().input();
  const projects = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    stateVersion: input.playerView.stateVersion,
    observerSide: "corp",
  }).flatMap((candidate) =>
    scoreProjectForCandidate(input, candidate, undefined, undefined, false, false),
  );
  const current = projects.find(
    (p) => p.phase === "install_agenda" && p.serverId === "r1",
  )!;
  const fresh = current.protectionNeed!;
  const stale = {
    ...current,
    protectionNeed: {
      ...fresh,
      observedAtStateVersion: fresh.observedAtStateVersion - 1,
    },
  };
  const alternative = projects.find(
    (p) =>
      p.agendaInstanceId === current.agendaInstanceId &&
      p.serverId === "new_remote",
  )!;
  expect(alternative).toBeDefined();
  const agenda = current.agendaInstanceId!;
  const facts = readCorpScoreSites(
    input,
    [stale, alternative, current],
    new Set(["r1"]),
    new Set([agenda]),
  );
  expect([...facts.needsRequote]).toEqual([stale]);
  expect(facts.preparedInstalls).toEqual([current]);
  expect([...facts.preparedAgendas]).toEqual([agenda]);
  expect([...facts.agendasWithReusableIce]).toEqual([agenda]);
});

it("keeps a certified two-layer fort when the existing site is executable", () => {
  const game = preparedFort();
  const step = game.decide();
  expect({
    placement: step.action.payload?.placement,
    serverId: step.action.payload?.serverId,
  }).toMatchObject({
    placement: "root",
    serverId: "r1",
  });
  expect(step.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
  game.apply(step.action, step.decision.selectedChoices);
  expect(game.state.corp.servers.find((s) => s.id === "r1")?.root).toContain(
    step.action.source,
  );
});
it("does not reserve speculative future credits for concealed staging", () => {
  const game = pressured(1, 54);
  const { action, input } = game.decide();
  expect(
    input.legalActions.some(
      (a) =>
        a.payload?.placement === "ice" && a.payload.serverId === "new_remote",
    ),
  ).toBe(true);
  expect(action.payload?.placement).not.toBe("ice");
});

it("takes an exposed, funded attempt before mixed HQ loses its remaining capacity", () => {
  const game = pressured(20, 54, 4, 1, 658);
  game.installIce();
  game.nextCorpTurn();
  const step = game.decide();
  expect({
    placement: step.action.payload?.placement,
    serverId: step.action.payload?.serverId,
  }).toMatchObject({
    placement: "root",
    serverId: "r1",
  });
  expect(game.state.cardInstances[step.action.source!]!.definitionId).toBe(724);
  game.apply(step.action, step.decision.selectedChoices);
  expect(game.state.corp.servers.find((server) => server.id === "r1")?.root).toContain(
    step.action.source,
  );
  expect(game.state.corp.scoreArea).not.toContain(step.action.source);
  expect(game.state.corp.hq).toHaveLength(5);
});
it.each(["free", "controlled defense"] as const)("keeps new-site Defense available alongside last-click custody (%s)", (mode) => {
  const game = agendaRiskFixture({
    name: "score-blocked-existing",
    credits: 18,
    agendaDefinitionId: 724,
    iceDefinitionId: 703,
    handIceCount: 3,
    agendasInHq: 1,
    additionalCorpCards: [{ definitionId: 704, zone: "hq" }],
  });
  game.installIce("hq");
  game.installIce("rd");
  game.perform("gain_credit");
  game.nextCorpTurn();
  game.perform(
    "install_card",
    (a) =>
      a.payload?.serverId === "new_remote" &&
      game.state.cardInstances[a.source!]!.definitionId === 704,
  );
  game.perform("gain_credit");
  const step = game.decision();
  const offered = step.input.legalActions.find(
    (a) =>
      a.payload?.placement === "ice" &&
      a.payload.serverId === "new_remote" &&
      step.trace.turnPlanning?.heads.some(
        (h) =>
          h.actionId === a.actionId && h.moduleId === "corp.defend_servers",
      ),
  );
  expect(offered).toBeDefined();
  expect(game.state.corp.clicks).toBe(1);
  if (mode === "free") {
    const custody = step.input.legalActions.find(a => a.actionId === step.decision.actionId)!;
    expect(custody).toMatchObject({ type: "install_card", payload: { placement: "root", serverId: "r1" } });
    expect(step.trace.selectedPlan).toMatchObject({
      moduleId: "corp.score_agenda",
      evidenceCodes: expect.arrayContaining(["corp_agenda_safekeeping_equal_safe_window_later_score_unproved"]),
    });
    expect(step.trace.route).toMatchObject({ actionId: custody.actionId, stateVersion: game.state.stateVersion });
    game.apply(custody, step.decision.selectedChoices);
    expect(game.state.corp.servers.find(s => s.id === "r1")?.root).toContain(custody.source);
    expect(game.state.corp.scoreArea).not.toContain(custody.source);
    return;
  }
  // Exercise the competing Defense offer on the identical board, without
  // borrowing the selected agenda's choice payload.
  expect(offered).toMatchObject({
    expiresAtStateVersion: step.input.playerView.stateVersion,
    type: "install_card",
  });
  game.apply(offered!);
  expect(game.state.corp.servers.find((s) => s.id === "r2")?.ice).toContain(
    offered!.source,
  );
});

it("does not claim the same five-advance window with only two clicks left", () => {
  const game = pressured(20, 54, 4, 2, 658);
  game.installIce();
  const step = game.decide();
  expect(
    step.input.legalActions.some(
      (a) => a.payload?.placement === "root" && a.payload.serverId === "r1",
    ),
  ).toBe(true);
  expect(step.action.payload?.placement).not.toBe("root");
});

it("keeps the same offer and decision for indistinguishable hidden resource identities", () => {
  const game = pressured(20, 54);
  const before = game.decision();
  resetResidentPlanPortfolioMemory();
  const twin = structuredClone(game.state);
  twin.cardInstances[twin.runner.rig.resources[0]!]!.definitionId = 50;
  const after = game.decision(twin);
  expect(after.input.playerView.opponent.rig).toEqual(
    before.input.playerView.opponent.rig,
  );
  expect(after.trace.turnPlanning?.heads.map((h) => h.actionId)).toEqual(
    before.trace.turnPlanning?.heads.map((h) => h.actionId),
  );
  expect(after.decision.actionId).toBe(before.decision.actionId);
});

it("does not mistake affordable tax alone for a possible stop under concealment", () => {
  const game = pressured(20, 54, 2, 3, 658);
  const { action, input, trace } = game.decide();
  const newSite = input.legalActions.filter(
    (a) =>
      a.payload?.placement === "ice" && a.payload.serverId === "new_remote",
  );
  expect(newSite.length).toBeGreaterThan(0);
  expect(
    newSite.every(
      (a) =>
        a.payload?.postInstallRezQuoteComplete === true &&
        Number(a.payload?.postInstallRezQuoteFinalCredits) <
          input.playerView.own.credits,
    ),
  ).toBe(true);
  expect(
    trace.turnPlanning?.heads.some((h) =>
      newSite.some((a) => a.actionId === h.actionId),
    ),
  ).toBe(false);
  expect(action.payload?.placement).not.toBe("ice");
});

it("does not start an extra empty site without overflow or a deadline", () => {
  const game = pressured(20, 54, 1, 3);
  const step = game.decide();
  expect(step.input.playerView.own.gripOrHq).toHaveLength(5);
  expect(
    step.input.legalActions.some(
      (a) =>
        a.payload?.serverId === "new_remote" && a.payload.placement === "ice",
    ),
  ).toBe(true);
  expect(
    step.action.payload?.serverId === "new_remote" &&
      step.action.payload?.placement === "ice",
  ).toBe(false);
});
