import { createGameAfterSetup, validateGameState } from "@netgrid/engine";
import {
  quoteCorpDrawOperationZoneTransition,
  corpZoneTransitionProjectionPayload,
} from "../../../engine/src/game/hidden-zone/corp-zone-transition-projection";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import type {
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { beforeEach, describe, expect, it } from "vitest";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { chooseCorpAction } from "../index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import {
  aiInput,
  attachOwnDeckSnapshot,
  bindSyntheticAgendaInstallQuotes,
  legalAction,
  server,
  visibleCard,
} from "../semantic-ai-runtime-cutover.test-support";
import { visibleSourceDefinitionsByInstanceId } from "./visible-source-definitions";
import {
  corpScoreProjectAssessmentIsUnknown,
  scoreProjectForCandidate,
} from "../corp/score/score-project-signals";

const HOSTILE_TAKEOVER = 415;
const CORPORATE_DOWNSIZING = 406;
const ANNUAL_REVIEWS = 494;
const OVERTIME_INCENTIVES = 509;
const DATA_WALL = 449;
const PRECISION_BRIBERY = 204;
const CORPORATE_GUARD_R_TEMPS = 104;
const VIRAL_BREEDING_GROUND = 67;

function expectSelectedScoreStep(
  portfolio: ReturnType<typeof residentPlanPortfolioSnapshot>,
  actionId: string,
) {
  expect(portfolio?.instances.find(
    (instance) => instance.instanceId === portfolio.executorInstanceId,
  )).toMatchObject({
    moduleId: "corp.score_agenda",
    moduleState: { kind: "score", signal: { actionIds: [actionId] } },
  });
}

describe("plan-first Corp card variant contracts", () => {
  beforeEach(() => {
    resetResidentPlanPortfolioMemory();
    resetResidentPlanPortfolioMemory();
  });

  it("routes Hostile Takeover through the exact P3 Overtime first step of its prepared-remote parent", () => {
    const fixture = scoreConversionFixture({
      agendaDefinitionId: HOSTILE_TAKEOVER,
      agendaTitle: "Hostile Takeover",
      agendaPoints: 1,
      includeOvertime: true,
    });

    const decision = chooseCorpAction(fixture.input);
    const portfolio = residentPlanPortfolioSnapshot(fixture.input);

    expect(decision.actionId).toBe(fixture.overtime?.actionId);
    expect(decision.decisionDebug?.planKind).toBe("corp.score_agenda");
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P3",
        "plan_assessment_evidence:corp_same_turn_score_conversion:gain_action_capacity",
      ]),
    );
    expectSelectedScoreStep(portfolio, fixture.overtime!.actionId);
    expect(JSON.stringify(portfolio)).not.toContain(fixture.installPrepared.actionId);
  });

  it("keeps Hostile Takeover protection unknown without native after-install facts or Overtime", () => {
    const fixture = scoreConversionFixture({
      agendaDefinitionId: HOSTILE_TAKEOVER,
      agendaTitle: "Hostile Takeover",
      agendaPoints: 1,
      includeOvertime: false,
    });

    expectUnknownInstallWithoutNativeFacts(fixture);
  });

  it("routes Corporate Downsizing through the exact P3 Overtime first step of its prepared-remote parent", () => {
    const fixture = scoreConversionFixture({
      agendaDefinitionId: CORPORATE_DOWNSIZING,
      agendaTitle: "Corporate Downsizing",
      agendaPoints: 2,
      includeOvertime: true,
    });

    const decision = chooseCorpAction(fixture.input);
    const portfolio = residentPlanPortfolioSnapshot(fixture.input);

    expect(decision.actionId).toBe(fixture.overtime?.actionId);
    expect(decision.decisionDebug?.planKind).toBe("corp.score_agenda");
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P3",
        "plan_assessment_evidence:corp_same_turn_score_conversion:gain_action_capacity",
      ]),
    );
    expectSelectedScoreStep(portfolio, fixture.overtime!.actionId);
    expect(JSON.stringify(portfolio)).not.toContain(fixture.installPrepared.actionId);
  });

  it("keeps Corporate Downsizing protection unknown without native after-install facts or Overtime", () => {
    const fixture = scoreConversionFixture({
      agendaDefinitionId: CORPORATE_DOWNSIZING,
      agendaTitle: "Corporate Downsizing",
      agendaPoints: 2,
      includeOvertime: false,
    });

    expectUnknownInstallWithoutNativeFacts(fixture);
  });

  it("retains the net-two Annual Reviews draw under its existing score-protection owner", () => {
    const fixture = annualReviewsFixture({
      startingHandSize: 4,
      includeBlockedScoreParent: true,
    });

    const decision = chooseCorpAction(fixture.input);
    const debug = JSON.stringify(decision.decisionDebug);
    const portfolio = residentPlanPortfolioSnapshot(fixture.input);

    expect(decision.actionId).toBe(fixture.annualReviews.actionId);
    expect(decision.decisionDebug?.planKind).toBe("corp.defend_servers");
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P4",
        expect.stringMatching(
          /^plan_assessment_evidence:score_plan_requires_effective_ice_draw:/,
        ),
      ]),
    );
    expect(decision.consideredActionIds).toContain(
      fixture.annualReviews.actionId,
    );
    const expectSelectedProtectionDraw = (
      snapshot: ReturnType<typeof residentPlanPortfolioSnapshot>,
    ) => expect(snapshot?.instances.find(
      (instance) => instance.instanceId === snapshot.executorInstanceId,
    )).toMatchObject({
      moduleId: "corp.defend_servers",
      moduleState: {
        kind: "defense",
        signals: expect.arrayContaining([
          expect.objectContaining({
            kind: "score_protection_draw",
            actionId: fixture.annualReviews.actionId,
          }),
        ]),
      },
    });
    expectSelectedProtectionDraw(portfolio);
    expect(debug).not.toContain("develop%3Aannual-reviews");
    expect(debug).not.toContain("corp_card_development");
  });

  it("does not create an agenda-search parent just to use a legal draw operation", () => {
    const fixture = annualReviewsFixture({
      startingHandSize: 3,
      includeBlockedScoreParent: false,
    });

    const credit = legalAction(
      "credit",
      "corp",
      "gain_credit",
      "Gain 1 Credit",
      { clicks: 1, credits: 0 },
      { payload: { gainCreditsAmount: 1 } },
    );
    fixture.input.legalActions.push(credit);
    bindCurrentStateVersion(fixture.input);
    const decision = chooseCorpAction(fixture.input);
    expect(decision.actionId).toBe(credit.actionId);
    expect(
      residentPlanPortfolioSnapshot(fixture.input)!.instances.some(
        (p) => p.moduleId === "corp.score_agenda",
      ),
    ).toBe(false);
  });

  it("routes a visible HQ agenda through its exact P4 remote-lock removal step", () => {
    const agenda = corpCard("agenda-lock", VIRAL_BREEDING_GROUND, "agenda", {
      title: "Viral Breeding Ground",
      advancementRequirement: 4,
      agendaPoints: 2,
    });
    const unlock = precisionBriberyUnlock();
    const input = aiInput("corp", [unlock, endTurn()]);
    input.decisionId = "corp-card-variant:precision-bribery:score-parent";
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [agenda];
    input.playerView.servers = [server("hq"), server("rd"), server("archives")];
    bindCurrentStateVersion(input);

    const decision = chooseCorpAction(input);
    const portfolio = residentPlanPortfolioSnapshot(input);

    expect(decision.actionId).toBe(unlock.actionId);
    expect(decision.decisionDebug?.planKind).toBe("corp.score_agenda");
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_priority_class:P4",
        "plan_step_capability:unlock_score_remote_creation",
        "plan_assessment_evidence:corp_score_remote_creation_lock_removal:agenda-lock:new_remote",
      ]),
    );
    expectSelectedScoreStep(portfolio, unlock.actionId);
  });

  it("keeps Viral Breeding Ground program-bounce targeting inside the ambush plan", () => {
    const source = corpCard(
      "viral-breeding-ground",
      VIRAL_BREEDING_GROUND,
      "agenda",
      {
        title: "Viral Breeding Ground",
        advancementCounters: 1,
      },
    );
    const breaker = visibleCard("breaker", "runner", "program", {
      title: "Breaker",
      subtypes: ["Icebreaker"],
      installCost: 3,
      memoryCost: 2,
    });
    const expensiveUtility = visibleCard(
      "expensive-utility",
      "runner",
      "program",
      {
        title: "Expensive Utility",
        installCost: 5,
        memoryCost: 2,
      },
    );
    const cheapUtility = visibleCard("cheap-utility", "runner", "program", {
      title: "Cheap Utility",
      installCost: 1,
      memoryCost: 1,
    });
    const choiceId = "proteus_return_runner_programs_1";
    const options = [breaker, expensiveUtility, cheapUtility].map((card) => ({
      id: `card_${card.instanceId}`,
      label: card.title!,
      value: card.instanceId,
    }));
    const resolve = legalAction(
      "cn",
      "corp",
      "resolve_choice",
      "Resolve Viral Breeding Ground",
      { credits: 0, clicks: 0 },
      { source: "game_rule", visibility: "public" },
    );
    resolve.choiceRequirements = [
      {
        choiceId,
        minSelections: 0,
        maxSelections: 2,
        optionIds: options.map((option) => option.id),
      },
    ];
    const input = aiInput("corp", [resolve]);
    input.decisionId = "corp-card-variant:viral-breeding-ground:access-choice";
    input.playerView.pendingChoice = {
      choiceId,
      side: "corp",
      source: `proteus.return_runner_programs:${source.instanceId}:0:installed:1`,
      prompt: "Viral Breeding Ground: Runner-Programme zurückgeben",
      kind: "select_cards",
      minSelections: 0,
      maxSelections: 2,
      stateVersion: 1,
      visibility: "hidden_info_barrier",
      options,
    };
    input.playerView.opponent.rig = [breaker, expensiveUtility, cheapUtility];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], [source]),
    ];
    bindCurrentStateVersion(input);

    const decision = chooseCorpAction(input);
    const portfolio = residentPlanPortfolioSnapshot(input);
    const executor = portfolio?.instances.find(
      (instance) => instance.instanceId === portfolio.executorInstanceId,
    );

    expect(decision.actionId).toBe(resolve.actionId);
    expect(decision.decisionDebug?.planKind).toBe("corp.ambush_and_bluff");
    expect(decision.selectedChoices).toEqual({
      choiceId,
      selectedOptionIds: ["card_breaker", "card_expensive-utility"],
    });
    expect(executor?.moduleId).toBe("corp.ambush_and_bluff");
    expect(executor?.moduleState).toMatchObject({
      kind: "ambush",
      signal: {
        phase: "trigger",
        actionIds: [resolve.actionId],
        accessProgramTargetChoiceBinding: {
          actionId: resolve.actionId,
          choiceId,
          selectedOptionIds: ["card_breaker", "card_expensive-utility"],
        },
      },
    });
  });

  it("marks remote-lock removal nonproductive without an exact score parent", () => {
    const unlock = precisionBriberyUnlock();
    const gain = legalAction("cb", "corp", "gain_credit", "Gain 1 Credit", {
      credits: 0,
      clicks: 1,
    });
    const input = aiInput("corp", [unlock, gain, endTurn()]);
    input.decisionId = "corp-card-variant:precision-bribery:no-parent";
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [
      corpCard("hq-ice", DATA_WALL, "ice", {
        title: "Data Wall",
      }),
    ];
    input.playerView.servers = [server("hq"), server("rd"), server("archives")];
    bindCurrentStateVersion(input);

    const decision = chooseCorpAction(input);

    expect(decision.actionId).toBe(gain.actionId);
    expect(decision.decisionDebug?.planKind).toBe("corp.economy");
    expect(decision.consideredActionIds).toContain(unlock.actionId);
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_assessment_evidence:corp_non_strategic_residual_capacity_use",
      ]),
    );
  });

  it("marks every unbound future recurring action-capacity variant nonproductive", () => {
    const source = corpCard(
      "guard-temps",
      CORPORATE_GUARD_R_TEMPS,
      "operation",
      {
        title: "Corporate Guard(R) Temps",
        cost: 0,
      },
    );
    const x1 = corporateGuardRTemps(source, 1);
    const x2 = corporateGuardRTemps(source, 2);
    const gain = legalAction("cb", "corp", "gain_credit", "Gain 1 Credit", {
      credits: 0,
      clicks: 1,
    });
    const input = aiInput("corp", [x1, x2, gain, endTurn()]);
    input.decisionId = "corp-card-variant:future-recurring:no-parent";
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 3;
    input.playerView.own.gripOrHq = [source];
    input.playerView.servers = [server("hq"), server("rd"), server("archives")];
    bindCurrentStateVersion(input);
    const guardCandidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: input.side,
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    }).filter((candidate) =>
      [x1.actionId, x2.actionId].includes(candidate.actionId),
    );

    expect(
      guardCandidates.map((candidate) => ({
        actionId: candidate.actionId,
        projection: candidate.actionCapacityProjection,
      })),
    ).toEqual([
      expect.objectContaining({
        actionId: x1.actionId,
        projection: expect.objectContaining({
          kind: "future_recurring_gain",
          durationTurns: 1,
          reliability: "guaranteed",
          source: "legal_action_payload",
        }),
      }),
      expect.objectContaining({
        actionId: x2.actionId,
        projection: expect.objectContaining({
          kind: "future_recurring_gain",
          durationTurns: 2,
          reliability: "guaranteed",
          source: "legal_action_payload",
        }),
      }),
    ]);

    const decision = chooseCorpAction(input);

    expect(decision.actionId).toBe(gain.actionId);
    expect(decision.decisionDebug?.planKind).toBe("corp.economy");
    expect(decision.consideredActionIds).toEqual(
      expect.arrayContaining([x1.actionId, x2.actionId]),
    );
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_assessment_evidence:corp_non_strategic_residual_capacity_use",
      ]),
    );
  });
});

function expectUnknownInstallWithoutNativeFacts(fixture: {
  input: AiDecisionInput;
  installPrepared: LegalAction;
}): void {
  const candidate = buildActionSemanticCandidates({
    legalActions: fixture.input.legalActions,
    observerSide: "corp",
    stateVersion: fixture.input.playerView.stateVersion,
  }).find((action) => action.actionId === fixture.installPrepared.actionId)!;
  const [project] = scoreProjectForCandidate(
    fixture.input,
    candidate,
    undefined,
    undefined,
    false,
    false,
  );
  expect(project).toMatchObject({
    feasible: false,
    routeAssessment: "corp_score_protection_assessment_unknown",
    protectionNeed: {
      agendaInstallProtection: { assessment: { knowledge: "unknown" } },
    },
  });
  expect(corpScoreProjectAssessmentIsUnknown(project!)).toBe(true);
}

function scoreConversionFixture(params: {
  agendaDefinitionId: number;
  agendaTitle: string;
  agendaPoints: number;
  includeOvertime: boolean;
}): {
  input: AiDecisionInput;
  installPrepared: LegalAction;
  overtime?: LegalAction;
} {
  const agenda = corpCard("agenda-1", params.agendaDefinitionId, "agenda", {
    title: params.agendaTitle,
    advancementRequirement: 3,
    agendaPoints: params.agendaPoints,
  });
  const overtime = corpCard("overtime-1", OVERTIME_INCENTIVES, "operation", {
    title: "Overtime Incentives",
    cost: 4,
  });
  const installPrepared = installAgenda(agenda, "r1");
  const installNew = installAgenda(agenda, "new_remote");
  const overtimeAction = params.includeOvertime
    ? playOvertime(overtime)
    : undefined;
  const actions = [
    installNew,
    installPrepared,
    ...(overtimeAction ? [overtimeAction] : []),
    endTurn(),
  ];
  const input = aiInput("corp", actions);
  for (const action of actions) {
    action.expiresAtStateVersion = input.playerView.stateVersion;
  }
  input.decisionId = `corp-card-variant:${params.agendaDefinitionId}:${params.includeOvertime ? "conversion" : "direct"}`;
  input.playerView.own.credits = 8;
  input.playerView.own.clicks = 3;
  input.playerView.own.stackOrRdCount = 10;
  input.playerView.own.gripOrHq = [
    agenda,
    ...(params.includeOvertime ? [overtime] : []),
  ];
  input.playerView.opponent.credits = 10;
  input.playerView.servers = [
    server("hq"),
    server("rd"),
    server("archives"),
    server("r1", [
      preparedDataWall("prepared-wall-1"),
      preparedDataWall("prepared-wall-2"),
    ]),
  ];
  bindSyntheticAgendaInstallQuotes(input);
  return {
    input,
    installPrepared,
    ...(overtimeAction ? { overtime: overtimeAction } : {}),
  };
}

function annualReviewsFixture(params: {
  startingHandSize: 3 | 4;
  includeBlockedScoreParent: boolean;
}): {
  input: AiDecisionInput;
  annualReviews: LegalAction;
  basicDraw: LegalAction;
} {
  const annual = corpCard("annual-reviews", ANNUAL_REVIEWS, "operation", {
    title: "Annual Reviews",
    cost: 0,
  });
  const agenda = corpCard("agenda-score", HOSTILE_TAKEOVER, "agenda", {
    title: "Hostile Takeover",
    advancementRequirement: 3,
    agendaPoints: 1,
  });
  const fillerOne = corpCard("filler-operation-1", 495, "operation");
  const fillerTwo = corpCard("filler-operation-2", 510, "operation");
  const annualReviews = playAnnualReviews(annual);
  const basicDraw = legalAction(
    "c8",
    "corp",
    "draw_card",
    "Draw one card",
    { credits: 0, clicks: 1 },
    { payload: { drawCardsAmount: 1 } },
  );
  const agendaInstall = installAgenda(agenda, "r1");
  const actions = [
    annualReviews,
    basicDraw,
    ...(params.includeBlockedScoreParent ? [agendaInstall] : []),
    endTurn(),
  ];
  const input = aiInput("corp", actions);
  for (const action of actions) {
    action.expiresAtStateVersion = input.playerView.stateVersion;
  }
  input.decisionId = `corp-card-variant:annual-reviews:${params.startingHandSize}`;
  input.playerView.own.credits = 8;
  input.playerView.own.clicks = 3;
  input.playerView.own.stackOrRdCount = 10;
  input.playerView.own.gripOrHq =
    params.startingHandSize === 4
      ? [annual, agenda, fillerOne, fillerTwo]
      : [annual, fillerOne, fillerTwo];
  input.playerView.opponent.credits = 10;
  input.playerView.opponent.rig = [];
  input.playerView.servers = [
    server("hq"),
    server("rd"),
    server("archives"),
    server("r1"),
  ];
  bindSyntheticAgendaInstallQuotes(input);
  attachOwnDeckSnapshot(input, {
    deckSnapshotId: "corp-card-variant-annual-reviews",
    side: "corp",
    cards: [
      { cardId: DATA_WALL, quantity: 3 },
      { cardId: HOSTILE_TAKEOVER, quantity: 3 },
      { cardId: ANNUAL_REVIEWS, quantity: 3 },
      {
        cardId: 495,
        quantity: 3,
      },
      {
        cardId: 510,
        quantity: 3,
      },
    ],
  });
  // Explicit native draw component: the operation is physically in HQ and
  // the declared R&D contains ten ordinary cards, without draw modifiers.
  const state = createGameAfterSetup({
    seed: "annual-reviews-count-component",
    corpDeck: {
      id: "annual-reviews-count-component",
      name: "Declared draw component",
      side: "corp",
      identity: 3,
      cards: [
        { id: ANNUAL_REVIEWS, quantity: 1 },
        { id: 1, quantity: 10 + params.startingHandSize - 1 },
      ],
    },
  });
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(ANNUAL_REVIEWS)
    .withCorpCredits(8);
  while (state.corp.hq.length < params.startingHandSize) {
    const id = state.corp.rd.pop()!;
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
    state.corp.hq.push(id);
  }
  const id = state.corp.hq.find(
    (id) => state.cardInstances[id]!.definitionId === ANNUAL_REVIEWS,
  )!;
  const source = state.cardInstances[id]!;
  delete state.cardInstances[id];
  source.instanceId = annual.instanceId;
  state.cardInstances[source.instanceId] = source;
  state.corp.hq = state.corp.hq.map((c) => (c === id ? source.instanceId : c));
  state.stateVersion = input.playerView.stateVersion;
  state.corp.clicks = input.playerView.own.clicks;
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const quote = quoteCorpDrawOperationZoneTransition(state, annualReviews)!;
  expect(quote).toMatchObject({
    grossDrawCount: 3,
    sourceHqConsumptionCount: 1,
    netHqDelta: 2,
  });
  annualReviews.payload = {
    ...annualReviews.payload,
    ...corpZoneTransitionProjectionPayload(quote),
  };
  return { input, annualReviews, basicDraw };
}

function corpCard(
  instanceId: string,
  definitionId: number,
  type: NonNullable<VisibleCard["type"]>,
  overrides: Omit<
    Partial<VisibleCard>,
    "instanceId" | "definitionId" | "owner" | "controller" | "type" | "known"
  > = {},
): VisibleCard {
  return visibleCard(instanceId, "corp", type, {
    definitionId,
    ...overrides,
  });
}

function preparedDataWall(instanceId: string): VisibleCard {
  return corpCard(instanceId, DATA_WALL, "ice", {
    title: "Data Wall",
    rezzed: true,
    strength: 0,
    subtypes: ["wall"],
  });
}

function installAgenda(
  agenda: VisibleCard,
  serverId: "r1" | "new_remote",
): LegalAction {
  return legalAction(
    `install-${agenda.instanceId}-${serverId}`,
    "corp",
    "install_card",
    `Install ${agenda.title ?? agenda.instanceId} in ${serverId}`,
    { credits: 0, clicks: 1 },
    {
      source: agenda.instanceId,
      payload: {
        cardId: agenda.instanceId,
        sourceDefinitionId: agenda.definitionId!,
        serverId,
        placement: "root",
      },
    },
  );
}

function playOvertime(overtime: VisibleCard): LegalAction {
  return legalAction(
    "play-overtime",
    "corp",
    "play_operation",
    "Play Overtime Incentives",
    { credits: 4, clicks: 1 },
    {
      source: overtime.instanceId,
      visibility: "private_to_actor",
      payload: {
        cardId: overtime.instanceId,
        sourceDefinitionId: overtime.definitionId!,
        gainActionsAmount: 2,
        actionCapacityTiming: "immediate",
        actionCapacityRestriction: "unrestricted",
        actionCapacityReliability: "guaranteed",
        actionCapacityExpiresAt: "side_turn_end",
        scoreConversionCapability: "gain_action_capacity",
        scoreConversionTiming: "immediate",
      },
    },
  );
}

function playAnnualReviews(annual: VisibleCard): LegalAction {
  return legalAction(
    "play-annual-reviews",
    "corp",
    "play_operation",
    "Play Annual Reviews",
    { credits: 0, clicks: 1 },
    {
      source: annual.instanceId,
      visibility: "private_to_actor",
      payload: {
        cardId: annual.instanceId,
        sourceDefinitionId: annual.definitionId!,
        drawCardsAmount: 3,
      },
    },
  );
}

function precisionBriberyUnlock(): LegalAction {
  const action = legalAction(
    "trash-remote-creation-lock",
    "corp",
    "trigger_ability",
    "Precision Bribery trashen",
    { credits: 4, clicks: 1 },
    {
      source: "runner-precision-bribery",
      payload: {
        cardId: "runner-precision-bribery",
        sourceDefinitionId: PRECISION_BRIBERY,
      },
    },
  );
  action.targetRequirements = [
    {
      id: "newDataFortCreationLockSource",
      kind: "card",
      zoneScope: ["runner.rig.resources"],
      side: "runner",
      visibility: "public",
    },
  ];
  return action;
}

function corporateGuardRTemps(source: VisibleCard, xValue: 1 | 2): LegalAction {
  return legalAction(
    `play-guard-temps-${xValue}`,
    "corp",
    "play_operation",
    `Corporate Guard(R) Temps: X=${xValue}`,
    { credits: xValue * 2, clicks: 1 },
    {
      source: source.instanceId,
      visibility: "private_to_actor",
      payload: {
        cardId: source.instanceId,
        xValue,
        actionCapacityTiming: "future_turn_start",
        actionCapacityRestriction: "unrestricted",
        actionCapacityReliability: "guaranteed",
        actionCapacityExpiresAt: "duration_end",
        actionCapacityGainAmountPerTurn: 1,
        actionCapacityDurationTurns: xValue,
      },
    },
  );
}

function bindCurrentStateVersion(input: AiDecisionInput): void {
  for (const action of input.legalActions) {
    action.expiresAtStateVersion = input.playerView.stateVersion;
  }
  bindSyntheticAgendaInstallQuotes(input);
}

function endTurn(): LegalAction {
  return legalAction(
    "end-turn",
    "corp",
    "end_turn",
    "End turn",
    { credits: 0, clicks: 0 },
    { source: "game_rule" },
  );
}
