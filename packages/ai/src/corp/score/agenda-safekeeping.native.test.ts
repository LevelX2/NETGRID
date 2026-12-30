import { afterEach, expect, it } from "vitest";
import { applyAction, hashState, replayEvents } from "@netgrid/engine";
import {
  sanitizeAiDecisionDebug,
  type LegalAction,
  type PlayerAction,
  type Side,
} from "@netgrid/shared";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import { compareCorpAgendaInstallWindow } from "./score-agenda-window-comparison";
import {
  beginCorpObservation,
  observedCorpProbe,
} from "../../plans/corp-decision-observation";
import {
  explainAgendaExposure,
  summarizeAgendaWindows,
  verifyAgendaOrigins,
} from "../../simulation/corp-agenda-exposure";
import { corpAgendaSafekeepingCreditReserve } from "../defense/agenda-safekeeping-reserve";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { candidatePreservesMandatoryCreditObligation } from "../../plans/turn-remainder-search";
import { readCorpActionRiskProjection } from "../defense/corp-action-risk-projection";
import { corpPunishPreparationCustodyRejection } from "../punish/punish-plan-support";
import type { PunishState } from "../punish/punish-types";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";

afterEach(resetResidentPlanPortfolioMemory);

function position(name: string, credits = 2, hqProtected = false) {
  const game = agendaRiskFixture({
    name,
    credits,
    agendaCount: 1,
    agendasInHq: 1,
    handIceCount: 1,
  });
  game.installIce(hqProtected ? "hq" : "rd");
  game.installIce();
  return game;
}

it("secures the agenda with real rez funding while all three advances remain unfunded", () => {
  const game = position("agenda-safekeeping-native");
  const chosen = game.decide();
  expect(
    chosen.action,
    JSON.stringify(chosen.trace.turnPlanning),
  ).toMatchObject({
    type: "install_card",
    payload: { placement: "root", serverId: "r1" },
  });
  expect(chosen.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(
    sanitizeAiDecisionDebug(chosen.decision.decisionDebug)?.planFirstDecision
      ?.turnPlanning?.agendaComparison,
  ).toEqual(chosen.trace.turnPlanning?.agendaComparison);
  expect(chosen.trace.priority?.effectiveClass).toBe("P4");
  const head = chosen.trace.turnPlanning!.heads.find(
    (head) => head.actionId === chosen.action.actionId && head.selectedInLine,
  );
  expect(head?.scoreWindow).toBeUndefined();
  expect(head?.ownsCurrentTurnScoreBudget).toBeUndefined();
  expect(
    chosen.trace.turnPlanning?.agendaComparison?.lines.some(
      (line) => line.family === "safekeeping" && line.agendaProgress === 0,
    ),
  ).toBe(true);
  const snapshot = structuredClone(game.state);
  const records: PlayerAction[] = [];
  const record = (
    action: LegalAction,
    selectedChoices?: Record<string, unknown>,
  ) =>
    records.push({
      matchId: game.state.matchId,
      side: action.side,
      actionId: action.actionId,
      clientKnownStateVersion: action.expiresAtStateVersion,
      ...(selectedChoices ? { selectedChoices } : {}),
    });
  record(chosen.action, chosen.decision.selectedChoices);
  game.apply(chosen.action, chosen.decision.selectedChoices);
  const play = (
    type: LegalAction["type"],
    side: Side = "corp",
    predicate: (a: LegalAction) => boolean = () => true,
  ) => {
    const action = game.perform(type, predicate, side);
    record(action);
    return action;
  };
  play("end_turn");
  play("start_run", "runner", (action) => action.payload?.serverId === "r1");
  const attackedRunId = game.state.run!.runId;
  let rezzedIceId: string | undefined;
  for (let count = 0; game.state.run && count < 20; count++) {
    if (game.input().legalActions.length) {
      const response = game.decide();
      if (response.action.type === "rez_ice") rezzedIceId = response.action.source;
      record(response.action, response.decision.selectedChoices);
      game.apply(response.action, response.decision.selectedChoices);
    } else play("continue_run", "runner");
  }
  expect(rezzedIceId).toBeDefined();
  expect(game.state.corp.servers.find((server) => server.id === "r1")!.ice)
    .toContain(rezzedIceId);
  expect(game.state.cardInstances[rezzedIceId!]!.rezzed).toBe(true);
  expect(game.state.run).toBeUndefined();
  expect(game.state.lastSuccessfulRunId).not.toBe(attackedRunId);
  expect(game.state.corp.servers.find((server) => server.id === "r1")!.root)
    .toContain(chosen.action.source);
  expect(game.state.corp.scoreArea).not.toContain(chosen.action.source);
  expect(game.view().own.credits).toBe(0);
  expect(game.view().opponent.agendaPoints).toBe(0);
  let replayed = snapshot;
  for (const action of records) {
    const result = applyAction(replayed, action);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.error.message);
    replayed = result.state;
  }
  expect(hashState(replayed)).toBe(hashState(game.state));
  game.perform("end_turn", () => true, "runner");
  game.perform("mandatory_draw");
  const funding = game.decide();
  expect(funding.action.type).toBe("gain_credit");
  expect(funding.trace.rootPlanInstanceId).toBe(
    chosen.trace.rootPlanInstanceId,
  );
  const portfolio = residentPlanPortfolioSnapshot(game.input())!;
  const held = portfolio.instances
    .filter((instance) => instance.moduleId === "corp.score_agenda")
    .map((instance) => instance.moduleState as ScoreState)
    .find((state) => state.signal.agendaInstanceId === chosen.action.source)!;
  expect(held.signal).toMatchObject({
    phase: "hold_safekept_agenda",
    safekeeping: { minimumProtectionCredits: 0 },
    fundingMilestone: {
      targetCredits: 3,
      remainingGap: 3,
      hardness: "soft",
      deadline: "multi_turn",
    },
  });
  expect(
    game.input().legalActions.some((action) => action.type === "advance_card"),
  ).toBe(false);
  game.apply(funding.action, funding.decision.selectedChoices);
  expect(game.view().own.credits).toBe(1);
});

it("does not claim custody when only the free install, but not the real rez, is affordable", () => {
  const game = position("agenda-safekeeping-unfunded-rez", 1);
  const chosen = game.decide();
  expect(
    chosen.action.type === "install_card" &&
      chosen.action.payload?.placement === "root",
  ).toBe(false);
});

it("does not move the agenda out of equally safe HQ just to obtain a custody bonus", () => {
  const game = position("agenda-safekeeping-safe-hq", 2, true);
  const chosen = game.decide();
  expect(
    chosen.action.type === "install_card" &&
      chosen.action.payload?.placement === "root",
  ).toBe(false);
});

it("holds through the next own turn and changes to scoring only after fresh full funding", () => {
  const game = position("agenda-safekeeping-hold");
  const installed = game.decide();
  expect(installed.action).toMatchObject({
    type: "install_card",
    payload: { placement: "root", serverId: "r1" },
  });
  const parent = installed.trace.rootPlanInstanceId;
  game.apply(installed.action, installed.decision.selectedChoices);
  game.nextCorpTurn();
  const steps: string[] = [];
  for (let i = 0; i < 24 && game.view().own.agendaPoints === 0; i++) {
    const chosen = game.decide();
    steps.push(
      `${game.view().own.credits}:${chosen.action.type}:${chosen.trace.selectedPlan?.moduleId}`,
    );
    if (chosen.action.type === "advance_card") {
      const agenda = game
        .view()
        .servers.find((server) => server.id === "r1")!
        .root.find((card) => card.instanceId === installed.action.source)!;
      const remaining =
        agenda.advancementRequirement! - (agenda.advancementCounters ?? 0);
      expect(game.view().own.credits).toBeGreaterThanOrEqual(remaining);
      if (game.view().own.credits < remaining + 2) {
        expect(game.view().own.clicks).toBeGreaterThanOrEqual(remaining);
        expect(
          chosen.trace.turnPlanning!.heads.some(
            (head) =>
              head.actionId === chosen.action.actionId &&
              head.scoreWindow === "same_turn_closeout",
          ),
        ).toBe(true);
      }
      expect(chosen.trace.rootPlanInstanceId).toBe(parent);
    }
    if (chosen.action.type === "score_agenda")
      expect(chosen.trace.rootPlanInstanceId).toBe(parent);
    game.apply(chosen.action, chosen.decision.selectedChoices);
    if (chosen.action.type === "end_turn") {
      game.perform("end_turn", () => true, "runner");
      game.perform("mandatory_draw");
    }
  }
  expect(
    steps.some((step) => step.includes(":advance_card:")),
    JSON.stringify(steps),
  ).toBe(true);
  expect(game.view().own.agendaPoints, JSON.stringify(steps)).toBe(2);
  expect(game.state.corp.scoreArea).toContain(installed.action.source);
});

it("keeps current protection reserved when the native future scoring window is unknown", () => {
  const game = agendaRiskFixture({
    name: "agenda-safekeeping-unknown-score",
    credits: 2,
    agendaCount: 1,
    agendasInHq: 1,
    handIceCount: 1,
    agendaDefinitionId: 411,
  });
  game.installIce("rd");
  game.installIce();
  const install = game
    .input()
    .legalActions.find(
      (action) =>
        action.type === "install_card" &&
        action.payload?.placement === "root" &&
        action.payload.serverId === "r1",
    )!;
  const observation = beginCorpObservation(game.input());
  expect(
    compareCorpAgendaInstallWindow(game.input(), install, 0, "score", {
      project: install.source!,
      origins: [0],
      notes: new WeakMap(),
      pairs: observation.windowPairs,
      checks: observation.windowChecks,
    }),
  ).toMatchObject({
    knowledge: "unknown",
    reason: "native_score_continuation_not_bounded",
  });
  expect(observation.windowChecks).toMatchObject([
    {
      pair: null,
      projectedSite: "r1",
      purpose: "score",
      stoppedAt: "score",
      reason: "native_score_continuation_not_bounded",
    },
  ]);
  expect(summarizeAgendaWindows(observation)).toBeNull();
  const wrongPurpose = structuredClone(observation);
  wrongPurpose.windowChecks[0]!.purpose = "funded_development";
  expect(() => summarizeAgendaWindows(wrongPurpose)).toThrow(
    "agenda_window_binding",
  );
  const missingTarget = structuredClone(observation);
  missingTarget.windowChecks[0]!.projectedSite = null;
  expect(() => summarizeAgendaWindows(missingTarget)).toThrow(
    "agenda_window_binding",
  );
  const receipt = beginCorpObservation(game.input());
  const strategy = observedCorpProbe(receipt);
  const chosen = game.decide({ strategy });
  expect(chosen.action.actionId).toBe(install.actionId);
  const check = receipt.windowChecks.find((c) => c.purpose === "safekeeping")!;
  expect(check).toMatchObject({
    action: install.actionId,
    source: install.source,
    site: "r1",
    reserve: 0,
    pair: expect.any(Number),
  });
  expect(receipt.safekeeping).toMatchObject([
    {
      action: install.actionId,
      reason: "improves_access_exposure",
      outcome: "offered",
      protection: { rez: 2, reserve: 0, remaining: 0 },
    },
  ]);
  expect(explainAgendaExposure(receipt)?.actions).toBe(1);
  verifyAgendaOrigins(receipt, strategy.discovered!, strategy.reconciled!);
  const removed = structuredClone(receipt);
  removed.safekeeping.pop();
  expect(() => explainAgendaExposure(removed)).toThrow(
    "agenda_safekeeping_binding",
  );
  const inconsistent = structuredClone(receipt);
  inconsistent.safekeeping[0]!.reason = "comparable_contested_window";
  expect(() => explainAgendaExposure(inconsistent)).toThrow(
    "agenda_safekeeping_binding",
  );
  const invalid = structuredClone(receipt);
  invalid.safekeeping[0]!.outcome = "risk";
  expect(() =>
    verifyAgendaOrigins(invalid, strategy.discovered!, strategy.reconciled!),
  ).toThrow("agenda_safekeeping_origin");
  game.apply(chosen.action, chosen.decision.selectedChoices);
  game.nextCorpTurn();
  const held = game.decide();
  const portfolio = residentPlanPortfolioSnapshot(game.input())!;
  const state = portfolio.instances
    .filter((instance) => instance.moduleId === "corp.score_agenda")
    .map((instance) => instance.moduleState as ScoreState)
    .find((state) => state.signal.agendaInstanceId === install.source)!;
  expect(state.signal).toMatchObject({
    phase: "hold_safekept_agenda",
    sameTurnCloseout: false,
    safekeeping: { minimumProtectionCredits: 2 },
  });
  expect(state.signal.safekeeping?.futureScoreCredits).toBeUndefined();
  expect(state.signal.fundingMilestone).toBeUndefined();
  expect(
    corpAgendaSafekeepingCreditReserve(game.input(), [state.signal], "P4"),
  ).toBe(2);
  expect(
    corpAgendaSafekeepingCreditReserve(game.input(), [state.signal], "P2"),
  ).toBeUndefined();
  const input = game.input();
  const paidInstall = input.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.payload?.placement === "ice" &&
      action.payload.serverId === "r1",
  )!;
  const paidCandidate = buildActionSemanticCandidates({
    legalActions: [paidInstall],
    observerSide: "corp",
    stateVersion: input.playerView.stateVersion,
  })[0]!;
  expect(paidCandidate.costProfile.creditCost).toBe(1);
  const afterInstall = readCorpActionRiskProjection(input, paidInstall);
  expect(
    afterInstall.complete &&
      afterInstall.runnerWindow.complete &&
      afterInstall.runnerWindow.projectedView.own.credits,
  ).toBe(1);
  expect(
    candidatePreservesMandatoryCreditObligation(
      paidCandidate,
      input.playerView.own.credits,
      2,
    ),
  ).toBe(false);
  expect(held.action.type).not.toBe("advance_card");
  game.apply(held.action, held.decision.selectedChoices);
  expect(game.view().own.credits).toBeGreaterThanOrEqual(2);
});

it.each([2, 4])(
  "keeps the native safekeeping reserve ahead of an optional tag-toll rez with %s credits",
  (credits) => {
    const game = agendaRiskFixture({
      name: `agenda-safekeeping-tag-toll-${credits}`,
      credits: 2,
      agendaCount: 1,
      agendasInHq: 1,
      handIceCount: 1,
      agendaDefinitionId: 411,
      additionalCorpCards: [{ definitionId: 725, zone: "hq" }],
    });
    // Declared initial support; agenda placement and every tested action below
    // use real native offers. The two tails vary only their available budget.
    RealEngineFixtureBuilder.forState(game.state).withCorpRemoteRoot("rd", 725);
    game.installIce("rd");
    game.installIce();
    const install = game.decide();
    expect(install.action).toMatchObject({
      type: "install_card", payload: { placement: "root", serverId: "r1" },
    });
    game.apply(install.action, install.decision.selectedChoices);
    game.nextCorpTurn();
    // Controlled tail after native agenda installation: a declared installed
    // tag-toll competes with the current custody reserve at zero clicks.
    const source = game.state.corp.servers.find(s => s.id === "rd")!.root.find(
      id => game.state.cardInstances[id]!.definitionId === 725,
    )!;
    game.state.corp.clicks = 0;
    game.state.corp.credits = credits;
    const before = structuredClone(game.state);
    const offeredRez = game.input().legalActions.find(a =>
      a.type === "rez_card" && a.source === source,
    );
    expect(offeredRez).toBeDefined();
    const selected = game.decide();
    const portfolio = residentPlanPortfolioSnapshot(game.input())!;
    const held = portfolio.instances
      .filter(p => p.moduleId === "corp.score_agenda")
      .map(p => p.moduleState as ScoreState)
      .find(s => s.signal.agendaInstanceId === install.action.source)!;
    expect(corpAgendaSafekeepingCreditReserve(game.input(), [held.signal], "P5")).toBe(2);
    expect(selected.action.type).toBe(credits === 2 ? "end_turn" : "rez_card");
    expect(selected.trace.selectedPlan?.moduleId).toBe(
      credits === 2 ? "corp.complete_turn" : "corp.defend_servers",
    );
    if (credits === 4) expect(selected.action.actionId).toBe(offeredRez!.actionId);
    game.apply(selected.action, selected.decision.selectedChoices);
    expect(game.state.corp.credits).toBe(2);
    expect(game.state.cardInstances[source]!.rezzed).toBe(credits === 4);
    const replay = replayEvents(before, game.state.eventLog.filter(e =>
      e.stateVersionAfter > before.stateVersion,
    ));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(game.state));
  },
);

it.each([4, 5])(
  "keeps the native safekeeping reserve ahead of an optional Punish preparation rez with %s credits",
  (credits) => {
    const game = agendaRiskFixture({
      name: `agenda-safekeeping-punish-preparation-${credits}`,
      credits: 2,
      agendaCount: 1,
      agendasInHq: 1,
      handIceCount: 1,
      agendaDefinitionId: 411,
      additionalCorpCards: [{ definitionId: 25, zone: "hq" }],
    });
    // Declared initial support; agenda placement and every tested action below
    // use real native offers. The two tails vary only their available budget.
    RealEngineFixtureBuilder.forState(game.state).withCorpRemoteRoot("rd", 25);
    game.installIce("rd");
    game.installIce();
    const install = game.decide();
    expect(install.action).toMatchObject({
      type: "install_card", payload: { placement: "root", serverId: "r1" },
    });
    game.apply(install.action, install.decision.selectedChoices);
    game.nextCorpTurn();
    // Controlled tail after native agenda installation: a declared installed
    // tag source competes with the current custody reserve at zero clicks.
    const source = game.state.corp.servers.find(s => s.id === "rd")!.root.find(
      id => game.state.cardInstances[id]!.definitionId === 25,
    )!;
    game.state.corp.clicks = 0;
    game.state.corp.credits = credits;
    const before = structuredClone(game.state);
    const offeredRez = game.input().legalActions.find(a =>
      a.type === "rez_card" && a.source === source,
    );
    expect(offeredRez).toBeDefined();
    const selected = game.decide();
    const portfolio = residentPlanPortfolioSnapshot(game.input())!;
    const held = portfolio.instances
      .filter(p => p.moduleId === "corp.score_agenda")
      .map(p => p.moduleState as ScoreState)
      .find(s => s.signal.agendaInstanceId === install.action.source)!;
    expect(corpAgendaSafekeepingCreditReserve(game.input(), [held.signal], "P5")).toBe(2);
    expect(selected.action.type).toBe(credits === 4 ? "end_turn" : "rez_card");
    expect(selected.trace.selectedPlan?.moduleId).toBe(
      credits === 4 ? "corp.complete_turn" : "corp.punish_campaign",
    );
    if (credits === 5) expect(selected.action.actionId).toBe(offeredRez!.actionId);
    const input = game.input();
    const candidate = buildActionSemanticCandidates({
      legalActions: [offeredRez!],
      observerSide: "corp",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId: buildActionCardSemanticProfilesByDefinitionId(),
    })[0]!;
    const campaign = portfolio.instances.filter(p => p.moduleId === "corp.punish_campaign")
      .map(p => (p.moduleState as PunishState).signal)
      .find(s => s.actionIds?.includes(offeredRez!.actionId))!;
    const rejection = (i = input, c = candidate, projects = [held.signal]) =>
      corpPunishPreparationCustodyRejection(i, c, campaign, projects);
    expect(rejection()).toBe(credits === 4
      ? "corp_punish_preparation_spends_agenda_custody_reserve" : undefined);
    expect(rejection(input, candidate, [])).toBeUndefined();
    expect(rejection(input, {...candidate, sourceCardInstanceId: "foreign"})).toBeUndefined();
    expect(rejection(input, candidate, [{...held.signal, serverId: "rd"}])).toBeUndefined();
    if (credits === 4) {
      const bad = structuredClone(input);
      const action = bad.legalActions.find(a => a.actionId === offeredRez!.actionId)!;
      const quote = JSON.parse(String(action.payload!.corpActionRiskProjectionJson));
      quote.stateVersion -= 1;
      action.payload!.corpActionRiskProjectionJson = JSON.stringify(quote);
      expect(() => rejection(bad)).toThrow(/engine_quote_contract_failed/);
    }
    game.apply(selected.action, selected.decision.selectedChoices);
    expect(game.state.corp.credits).toBe(credits === 4 ? 4 : 2);
    expect(game.state.cardInstances[source]!.rezzed).toBe(credits === 5);
    const replay = replayEvents(before, game.state.eventLog.filter(e =>
      e.stateVersionAfter > before.stateVersion,
    ));
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(game.state));
  },
);

it("does not offer safekeeping against an installed public breaker that reaches the remote", () => {
  const game = agendaRiskFixture({
    name: "agenda-safekeeping-breaker",
    credits: 4,
    agendaCount: 1,
    agendasInHq: 1,
    handIceCount: 1,
    iceDefinitionId: 491,
    runnerProgramId: 233,
  });
  game.installIce("rd");
  game.installIce();
  game.perform("end_turn");
  game.perform("gain_credit", () => true, "runner");
  game.perform("install_card", () => true, "runner");
  game.perform("end_turn", () => true, "runner");
  game.perform("mandatory_draw");
  const input = game.input();
  const install = input.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.payload?.placement === "root" &&
      action.payload.serverId === "r1",
  )!;
  const receipt = beginCorpObservation(input);
  const strategy = observedCorpProbe(receipt);
  const chosen = game.decide({ strategy });
  expect(receipt.safekeeping).toContainEqual(
    expect.objectContaining({
      action: install.actionId,
      reason: "comparable_contested_window",
      outcome: "risk",
      protection: null,
    }),
  );
  expect(receipt.windowChecks).toContainEqual(
    expect.objectContaining({
      action: install.actionId,
      purpose: "safekeeping",
      reserve: 0,
    }),
  );
  expect(explainAgendaExposure(receipt)).not.toBeNull();
  verifyAgendaOrigins(receipt, strategy.discovered!, strategy.reconciled!);
  // Duplicating a rejected comparison leaves the offer count unchanged.
  const duplicate = structuredClone(receipt);
  const check = duplicate.windowChecks.find(
    (row) => row.action === install.actionId && row.purpose === "safekeeping",
  )!;
  duplicate.windowChecks.push(check);
  duplicate.safekeeping.push(
    receipt.safekeeping.find((row) => row.action === install.actionId)!,
  );
  expect(() =>
    verifyAgendaOrigins(duplicate, strategy.discovered!, strategy.reconciled!),
  ).toThrow("agenda_safekeeping_origin");
  receipt.safekeeping.find((row) => row.action === install.actionId)!.outcome =
    "protection";
  expect(() => explainAgendaExposure(receipt)).toThrow(
    "agenda_safekeeping_binding",
  );
  expect(
    chosen.trace.turnPlanning?.agendaComparison?.lines.some(
      (line) => line.family === "safekeeping",
    ) ?? false,
  ).toBe(false);
  expect(chosen.action.actionId).not.toBe(install.actionId);
});

it.each([
  { agendaDefinitionId: 411, requirement: 4 },
  { agendaDefinitionId: 403, requirement: 5 },
])(
  "resumes a funded $requirement-advance route even while the one-turn continuation stays unknown",
  ({ agendaDefinitionId, requirement }) => {
    const game = agendaRiskFixture({
      name: `agenda-safekeeping-${requirement}-advance`,
      credits: 2,
      agendaCount: 1,
      agendasInHq: 1,
      handIceCount: 1,
      agendaDefinitionId,
    });
    game.installIce("rd");
    game.installIce();
    const installed = game.decide();
    expect(installed.action).toMatchObject({
      type: "install_card",
      payload: { placement: "root", serverId: "r1" },
    });
    game.apply(installed.action, installed.decision.selectedChoices);
    game.nextCorpTurn();
    for (let i = 0; i < 3; i++) game.perform("gain_credit");
    game.nextCorpTurn();
    for (let i = 0; i < requirement - 3; i++) game.perform("gain_credit");
    expect(game.view().own.credits).toBe(requirement + 2);
    const agenda = game
      .view()
      .servers.find((server) => server.id === "r1")!
      .root.find((card) => card.instanceId === installed.action.source)!;
    expect(agenda.scoreContinuationQuote).toMatchObject({
      complete: false,
      reason: "not_completable_next_corp_turn",
    });
    const next = game.decide();
    expect(next.action).toMatchObject({
      type: "advance_card",
      source: installed.action.source,
    });
    expect(next.trace.rootPlanInstanceId).toBe(
      installed.trace.rootPlanInstanceId,
    );
    game.apply(next.action, next.decision.selectedChoices);
    expect(game.view().own.credits).toBe(requirement + 1);
  },
);

it("keeps the remaining HQ agenda and its shared-window exposure visible", () => {
  const game = agendaRiskFixture({
    name: "agenda-safekeeping-rest-exposure",
    credits: 2,
    agendaCount: 2,
    agendasInHq: 2,
    handIceCount: 1,
  });
  game.installIce("rd");
  game.installIce();
  const input = game.input();
  const install = input.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.payload?.placement === "root" &&
      action.payload.serverId === "r1",
  )!;
  const risk = compareCorpAgendaInstallWindow(input, install, 0, "safekeeping");
  expect(risk).toMatchObject({
    knowledge: "known",
    disposition: "improves_access_exposure",
    after: { maximumAccessiblePoints: 2 },
  });
  if (risk.knowledge !== "known") throw new Error(risk.reason);
  expect(risk.after.conditionalPointExposure).toBeGreaterThan(0);
});

it("uses a real P2 survival claim when safekeeping removes a terminal HQ exposure", () => {
  const game = agendaRiskFixture({
    name: "agenda-safekeeping-survival",
    credits: 2,
    agendaCount: 4,
    agendasInHq: 1,
    runnerScoreAgendas: 3,
    handIceCount: 1,
  });
  game.installIce("rd");
  game.installIce();
  const chosen = game.decide();
  expect(chosen.action).toMatchObject({
    type: "install_card",
    payload: { placement: "root", serverId: "r1" },
  });
  expect(chosen.trace.priority?.effectiveClass).toBe("P2");
  expect(
    chosen.trace.turnPlanning!.heads.find(
      (head) => head.actionId === chosen.action.actionId && head.selectedInLine,
    )?.scoreWindow,
  ).toBeUndefined();
  game.apply(chosen.action, chosen.decision.selectedChoices);
  game.nextCorpTurn();
  game.decide();
  const portfolio = residentPlanPortfolioSnapshot(game.input())!;
  const state = portfolio.instances
    .filter((instance) => instance.moduleId === "corp.score_agenda")
    .map((instance) => instance.moduleState as ScoreState)
    .find((state) => state.signal.agendaInstanceId === chosen.action.source)!;
  expect(
    corpAgendaSafekeepingCreditReserve(game.input(), [state.signal], "P3"),
  ).toBe(2);
  expect(
    corpAgendaSafekeepingCreditReserve(game.input(), [state.signal], "P1"),
  ).toBeUndefined();
});

it("revalidates custody after the Runner installs a decoder instead of retaining a safe quote", () => {
  const game = agendaRiskFixture({
    name: "agenda-safekeeping-new-breaker",
    credits: 2,
    agendaCount: 1,
    agendasInHq: 1,
    handIceCount: 1,
    runnerProgramId: 226,
  });
  game.installIce("rd");
  game.installIce();
  const installed = game.decide();
  expect(installed.action).toMatchObject({
    type: "install_card",
    payload: { placement: "root", serverId: "r1" },
  });
  game.apply(installed.action, installed.decision.selectedChoices);
  game.perform("end_turn");
  game.perform("install_card", () => true, "runner");
  game.perform("end_turn", () => true, "runner");
  game.perform("mandatory_draw");
  const next = game.decide();
  const portfolio = residentPlanPortfolioSnapshot(game.input())!;
  const held = portfolio.instances
    .filter((instance) => instance.moduleId === "corp.score_agenda")
    .map((instance) => instance.moduleState as ScoreState)
    .find(
      (state) => state.signal.agendaInstanceId === installed.action.source,
    )!;
  expect(held.signal.safekeeping).toMatchObject({
    observedAtStateVersion: game.state.stateVersion,
    protection: {
      fundedProtection: false,
      protection: { protectsScore: false },
    },
  });
  expect(next.action.type).not.toBe("advance_card");
});

it.each([9, 10])(
  "keeps the native agenda custody reserve ahead of optional delayed campaign income with %s credits",
  (credits) => {
    const game = agendaRiskFixture({
      name: `agenda-safekeeping-campaign-${credits}`,
      credits: 6,
      agendaCount: 1,
      agendasInHq: 1,
      handIceCount: 1,
      agendaDefinitionId: 405,
      iceDefinitionId: 445,
      additionalCorpCards: [{ definitionId: 538, zone: "hq" }],
    });
    // Controlled starting asset; actual installation, window and payment are native.
    game.installIce("rd");
    game.installIce();
    const protectedFort = game.state.corp.servers.find(
      (s) =>
        s.id !== "rd" &&
        s.id !== "hq" &&
        s.id !== "archives" &&
        s.ice.length > 0,
    )!;
    const install = game.decide();
    expect(install.action).toMatchObject({
      type: "install_card",
      payload: { placement: "root", serverId: protectedFort.id },
    });
    game.apply(install.action, install.decision.selectedChoices);
    game.nextCorpTurn();
    // Controlled tail adds the rezzable campaign only after the actual mandatory draw.
    RealEngineFixtureBuilder.forState(game.state).withCorpRemoteRoot("r2", 538);
    const source = game.state.corp.servers
      .find((s) => s.id === "r2")!
      .root.find((id) => game.state.cardInstances[id]!.definitionId === 538)!;
    game.state.corp.clicks = 0;
    game.state.corp.credits = credits;
    game.state.runner.credits = 1;
    const before = structuredClone(game.state);
    const rez = game
      .input()
      .legalActions.find((a) => a.type === "rez_card" && a.source === source)!;
    expect(rez.costs).toEqual([{ credits: 4 }]);
    const selected = game.decide();
    const portfolio = residentPlanPortfolioSnapshot(game.input())!;
    const held = portfolio.instances
      .filter((p) => p.moduleId === "corp.score_agenda")
      .map((p) => p.moduleState as ScoreState)
      .find((s) => s.signal.agendaInstanceId === install.action.source)!;
    expect(
      corpAgendaSafekeepingCreditReserve(game.input(), [held.signal], "P4"),
    ).toBe(6);
    expect(selected.action.type).toBe(credits === 9 ? "end_turn" : "rez_card");
    expect(selected.trace.selectedPlan?.moduleId).toBe(
      credits === 9 ? "corp.complete_turn" : "corp.economy",
    );
    if (credits === 10) expect(selected.action.actionId).toBe(rez.actionId);
    game.apply(selected.action, selected.decision.selectedChoices);
    expect(game.state.corp.credits).toBe(credits === 9 ? 9 : 6);
    expect(game.state.cardInstances[source]!.rezzed).toBe(credits === 10);
    const replay = replayEvents(
      before,
      game.state.eventLog.filter(
        (e) => e.stateVersionAfter > before.stateVersion,
      ),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(game.state));
  },
);
