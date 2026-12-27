import { expectCurrentPlanBinding } from "../test-fixtures/current-plan-binding.test-support";
import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import type {
  AiDecision,
  AiDecisionInput,
  LegalAction,
  VisibleCard,
} from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import type { CorpStrategicIntentProfile } from "../corp-strategic-intent";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import {
  aiInput,
  bindSyntheticAgendaInstallQuotes,
  legalAction,
  server,
  visibleCard,
} from "../semantic-ai-runtime-cutover.test-support";
import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";
import { createSemanticRuntimeDecisionContext } from "./semantic-runtime-decision-context";
import type { SemanticRuntimeDecisionContextDependencies } from "./semantic-runtime-decision-context";

function expectedAmbushKey(card: VisibleCard, serverId: string) {
  // Only an existing fort has a concrete site before installation.
  return serverId === "new_remote"
    ? `ambush:${card.instanceId}`
    : `ambush:${card.instanceId}:${serverId}`;
}

function ambushRootId(card: VisibleCard, serverId: string) {
  return expectedPlanId("corp.ambush_and_bluff", expectedAmbushKey(card, serverId));
}

function scoreId(card: VisibleCard, serverId: "new_remote" | "r1") {
  return expectedPlanId("corp.score_agenda", `agenda:${card.instanceId}:${serverId}`);
}

function expectAmbushSetup(
  input: AiDecisionInput,
  decision: AiDecision,
  trap: VisibleCard,
  install: LegalAction,
) {
  const serverId = install.payload!.serverId;
  if (typeof serverId !== "string") throw Error("Missing Ambush install site");
  const { root, executor, action, portfolio } = expectCurrentPlanBinding(
    input,
    decision,
    { root: "corp.ambush_and_bluff", executor: "corp.ambush_and_bluff" },
  );
  expect(root).toMatchObject({
    instanceId: ambushRootId(trap, serverId),
    target: { kind: "server", id: serverId },
    moduleState: {
      kind: "ambush",
      signal: { sourceInstanceId: trap.instanceId, serverId },
    },
  });
  expect(portfolio.rootForegroundInstanceId).toBe(root.instanceId);
  expect(executor).toMatchObject({
    instanceId: expectedPlanId(
      "corp.ambush_and_bluff",
      `${expectedAmbushKey(trap, serverId)}:setup:${serverId}`,
    ),
    parentInstanceId: root.instanceId,
    target: { kind: "server", id: serverId },
    moduleState: { kind: "ambush_setup" },
  });
  expect(action).toMatchObject({
    actionId: install.actionId,
    source: trap.instanceId,
    type: "install_card",
    payload: { cardId: trap.instanceId, serverId, placement: "root" },
  });
  expect(decision.evidence).toContain(`plan_first_executor:${executor.instanceId}`);
  return root.instanceId;
}

describe("plan-first Corp ambush preplanning contract", () => {
  it("does not turn an Ambush card role into a plan without strategic intent support [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = vacantSoulkiller();
    const install = installAmbush(trap, "new_remote", "install-trap");
    const gain = gainCredit();
    const end = endTurn();
    const input = corpInput([install, gain, end], [trap]);
    setCorpIntent(input, false);

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: gain.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
  });

  it("rejects the exact Ambush install when Corp intent is absent [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = vacantSoulkiller();
    const install = installAmbush(trap, "new_remote", "install-trap");
    const gain = gainCredit();
    const end = endTurn();
    const input = corpInput([install, gain, end], [trap]);

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: gain.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
  });

  it("rejects an Experimental AI install until it has a visible program payoff [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = experimentalAi();
    const install = installAmbush(
      trap,
      "new_remote",
      "install-experimental-ai",
    );
    const gain = gainCredit();
    const end = endTurn();
    const input = corpInput([install, gain, end], [trap]);
    setCorpIntent(input, true);

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: gain.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });

    input.playerView.opponent.rig = [
      visibleCard("visible-runner-program", "runner", "program", {
        definitionId: 223,
        title: "Cloak",
      }),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: install.actionId,
      reasonCode: "plan_first.corp.ambush_and_bluff",
      fallbackUsed: false,
    });
  });

  it("does not let Ambush own a nonlethal agenda install while its unsafe score parent stays blocked [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = fetalAi();
    const install = installAmbush(trap, "new_remote", "install-fetal-ai");
    const gain = gainCredit();
    const input = corpInput([install, gain, endTurn()], [trap]);
    input.playerView.own.credits = 5;
    setCorpIntent(input, true);

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: gain.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });

    const portfolio = residentPlanPortfolioSnapshot(input);
    expect(
      portfolio?.instances.some(
        (instance) => instance.moduleId === "corp.ambush_and_bluff",
      ),
    ).toBe(false);
    expect(portfolio?.rootForegroundInstanceId).not.toBe(
      ambushRootId(trap, "new_remote"),
    );
    expect(
      portfolio?.instances.find(
        (instance) => instance.instanceId === scoreId(trap, "new_remote"),
      ),
    ).toMatchObject({
      moduleId: "corp.score_agenda",
      viability: "blocked",
      blockers: [
        expect.objectContaining({
          code: "corp_score_route_unavailable",
        }),
      ],
      evidenceRefs: [
        expect.objectContaining({
          code: "corp_score_protection_assessment_unknown:new_remote:agenda_install_projection_unknown",
        }),
      ],
    });
  });

  it("lets Ambush own an agenda install when the exact access damage is lethal [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = fetalAi();
    const install = installAmbush(
      trap,
      "new_remote",
      "install-lethal-fetal-ai",
    );
    const input = corpInput([install, gainCredit(), endTurn()], [trap]);
    input.playerView.own.credits = 5;
    input.playerView.opponent.handCount = 1;
    setCorpIntent(input, true);
    bindSyntheticAgendaInstallQuotes(input);
    install.payload = {
      ...install.payload,
      agendaInstallScoreHorizonQuoteComplete: false,
    };

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: install.actionId,
      reasonCode: "plan_first.corp.ambush_and_bluff",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_assessment_evidence:corp_ambush_preplanned_exact_install:62:new_remote:assigned_domain_plan",
      ]),
    );
    expectAmbushSetup(input, decision, trap, install);
  });

  it("hands a lethal near-term access-punishing agenda deception to the score owner [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = fetalAi();
    const install = installAmbush(
      trap,
      "new_remote",
      "install-fetal-ai-score-deception",
    );
    install.payload = {
      ...install.payload,
      agendaInstallScoreHorizonQuoteSchemaVersion:
        "corp-agenda-install-score-horizon-quote-v1",
      agendaInstallScoreHorizonQuoteComplete: true,
      agendaInstallScoreHorizonQuoteCardId: trap.instanceId,
      agendaInstallScoreHorizonQuoteTargetServerId: "new_remote",
      agendaInstallScoreHorizonQuoteExpiresAtStateVersion: 1,
      agendaInstallScoreHorizonQuoteAdvancementRequirement: 5,
      agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances: 2,
      agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn: 3,
      agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks: 3,
    };
    const input = corpInput([install, gainCredit(), endTurn()], [trap]);
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 3;
    input.playerView.opponent.handCount = 1;
    setCorpIntent(input, true);

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: install.actionId,
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
      decisionDebug: {
        planKind: "corp.score_agenda",
        planFirstDecision: {
          route: { actionId: install.actionId },
        },
      },
    });
    expect(decision.evidence).toContain(
      "plan_assessment_evidence:corp_access_punishing_agenda_deception_score_install:new_remote",
    );
    const portfolio = residentPlanPortfolioSnapshot(input);
    expect(
      portfolio?.instances.some(
        (instance) => instance.moduleId === "corp.ambush_and_bluff",
      ),
    ).toBe(false);
    expect(
      portfolio?.instances.find(
        (instance) => instance.instanceId === scoreId(trap, "new_remote"),
      ),
    ).toMatchObject({
      moduleId: "corp.score_agenda",
      viability: "ready",
      evidenceRefs: [
        expect.objectContaining({
          code: "corp_access_punishing_agenda_deception_score_install:new_remote",
        }),
      ],
    });
  });

  it("does not donate a nonlethal access-punishing agenda through the score owner [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = fetalAi();
    const install = installAmbush(
      trap,
      "new_remote",
      "install-nonlethal-fetal-ai-score-deception",
    );
    install.payload = {
      ...install.payload,
      agendaInstallScoreHorizonQuoteSchemaVersion:
        "corp-agenda-install-score-horizon-quote-v1",
      agendaInstallScoreHorizonQuoteComplete: true,
      agendaInstallScoreHorizonQuoteCardId: trap.instanceId,
      agendaInstallScoreHorizonQuoteTargetServerId: "new_remote",
      agendaInstallScoreHorizonQuoteExpiresAtStateVersion: 1,
      agendaInstallScoreHorizonQuoteAdvancementRequirement: 5,
      agendaInstallScoreHorizonQuoteMaximumCurrentTurnAdvances: 2,
      agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn: 3,
      agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks: 3,
    };
    const credit = gainCredit();
    const input = corpInput([install, credit, endTurn()], [trap]);
    input.playerView.own.credits = 5;
    input.playerView.own.clicks = 3;
    input.playerView.opponent.handCount = 5;
    setCorpIntent(input, true);

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: credit.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    expect(
      portfolio?.instances.some(
        (instance) => instance.moduleId === "corp.ambush_and_bluff",
      ),
    ).toBe(false);
    expect(JSON.stringify(portfolio)).not.toContain(
      "corp_access_punishing_agenda_deception_score_install",
    );
  });

  it("does not let a prepared sibling score parent reject an exact Ambush install [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = fetalAi();
    const installNew = installAmbush(
      trap,
      "new_remote",
      "install-fetal-ai-new",
    );
    const installPrepared = {
      ...installAmbush(trap, "r1", "install-fetal-ai-prepared"),
      payload: {
        cardId: trap.instanceId,
        serverId: "r1",
        placement: "root",
        rootReplacement: "asset_to_agenda",
      },
    } satisfies LegalAction;
    const input = corpInput(
      [installNew, installPrepared, gainCredit(), endTurn()],
      [trap],
    );
    input.playerView.own.credits = 1;
    input.playerView.opponent.handCount = 1;
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [],
        [
          visibleCard("existing-remote-asset", "corp", "asset", {
            definitionId: 521,
            title: "BBS Whispering Campaign",
          }),
        ],
      ),
    ];
    setCorpIntent(input, true);

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});

    expect(decision).toMatchObject({
      actionId: installNew.actionId,
      reasonCode: "plan_first.corp.ambush_and_bluff",
      fallbackUsed: false,
    });
    expect(decision.evidence).toEqual(
      expect.arrayContaining([
        "plan_assessment_evidence:corp_ambush_preplanned_exact_install:62:new_remote:assigned_domain_plan",
      ]),
    );

    const portfolio = residentPlanPortfolioSnapshot(input);
    expectAmbushSetup(input, decision, trap, installNew);
    expect(
      portfolio?.instances.find(
        (instance) => instance.instanceId === scoreId(trap, "r1"),
      ),
    ).toMatchObject({
      moduleId: "corp.score_agenda",
      moduleState: {
        signal: { agendaInstanceId: trap.instanceId, serverId: "r1" },
      },
    });
  });

  it("chooses one exact preplanned server without inventing an install credit cost and retains the exact Ambush sequence [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = vacantSoulkiller();
    const installProtected = installAmbush(
      trap,
      "r1",
      "install-trap-protected",
    );
    const installNew = installAmbush(trap, "new_remote", "install-trap-new");
    const gain = gainCredit();
    const input = corpInput([installNew, installProtected, gain], [trap]);
    setCorpIntent(input, true);
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [
          visibleCard("remote-ice", "corp", "ice", {
            definitionId: 449,
            title: "Data Wall",
            rezzed: false,
          }),
        ],
        [],
      ),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: installProtected.actionId,
      reasonCode: "plan_first.corp.ambush_and_bluff",
      fallbackUsed: false,
    });

    const installedTrap = {
      ...trap,
      advancementCounters: 0,
    };
    input.playerView.stateVersion = 2;
    input.actionNumber = 2;
    input.playerView.own.gripOrHq = [];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [
          visibleCard("remote-ice", "corp", "ice", {
            definitionId: 449,
            title: "Data Wall",
            rezzed: false,
          }),
        ],
        [installedTrap],
      ),
    ];
    const advance = advanceAmbush(installedTrap);
    input.legalActions = [advance, gain].map((action) => ({
      ...action,
      expiresAtStateVersion: input.playerView.stateVersion,
    }));
    input.playerView.legalActions = input.legalActions;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: advance.actionId,
      reasonCode: "plan_first.corp.ambush_and_bluff",
      fallbackUsed: false,
    });
  });

  it("keeps TRAP! exclusively in the Ambush plan instead of also routing it through a generic punish campaign [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = visibleCard("trap", "corp", "asset", {
      definitionId: 557,
      title: "TRAP!",
    });
    const installProtected = installAmbush(
      trap,
      "r1",
      "install-trap-protected",
    );
    const installNew = installAmbush(trap, "new_remote", "install-trap-new");
    const input = corpInput(
      [installNew, installProtected, gainCredit()],
      [trap],
    );
    setCorpIntent(input, true);
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [
          visibleCard("remote-ice", "corp", "ice", {
            definitionId: 449,
            title: "Data Wall",
            rezzed: true,
          }),
        ],
        [],
      ),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: installNew.actionId,
      reasonCode: "plan_first.corp.ambush_and_bluff",
      fallbackUsed: false,
    });
  });

  it("explicitly rejects further advancement after the committed Ambush target has been reached [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = vacantSoulkiller();
    const installProtected = installAmbush(
      trap,
      "r1",
      "install-trap-protected",
    );
    const gain = gainCredit();
    const input = corpInput([installProtected, gain], [trap]);
    setCorpIntent(input, true);
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], []),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: installProtected.actionId,
      reasonCode: "plan_first.corp.ambush_and_bluff",
    });

    const installedTrap = { ...trap, advancementCounters: 0 };
    const advance = advanceAmbush(installedTrap);
    input.playerView.stateVersion = 2;
    input.actionNumber = 2;
    input.playerView.own.gripOrHq = [];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], [installedTrap]),
    ];
    input.legalActions = [advance, gain].map((action) => ({
      ...action,
      expiresAtStateVersion: input.playerView.stateVersion,
    }));
    input.playerView.legalActions = input.legalActions;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: advance.actionId,
      reasonCode: "plan_first.corp.ambush_and_bluff",
    });

    const developedTrap = { ...installedTrap, advancementCounters: 1 };
    input.playerView.stateVersion = 3;
    input.actionNumber = 3;
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], [developedTrap]),
    ];
    const end = endTurn();
    input.legalActions = [advanceAmbush(developedTrap), gain, end].map(
      (action) => ({
        ...action,
        expiresAtStateVersion: input.playerView.stateVersion,
      }),
    );
    input.playerView.legalActions = input.legalActions;

    const decision = liveContext().chooseSemanticRuntimeAction(input, {});
    const actionId = advanceAmbush(developedTrap).actionId;
    expect(decision.actionId).not.toBe(actionId);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.decisionDebug?.planFirstDecision?.dispositions).toContainEqual(
      expect.objectContaining({
        actionId,
        ownerModuleId: "corp.ambush_and_bluff",
        disposition: "explicitly_nonproductive",
        evidenceCode: "corp_ambush_advance_target_already_reached:vacant-soulkiller:1",
      }),
    );
  });

  it("abandons the resident Ambush normally after access or trash moves its source to Archives [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = vacantSoulkiller();
    const installProtected = installAmbush(
      trap,
      "r1",
      "install-trap-protected",
    );
    const gain = gainCredit();
    const input = corpInput([installProtected, gain], [trap]);
    setCorpIntent(input, true);
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], []),
    ];

    const setup = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(setup.reasonCode).toBe("plan_first.corp.ambush_and_bluff");
    const rootInstanceId = expectAmbushSetup(input, setup, trap, installProtected);

    input.playerView.stateVersion = 2;
    input.actionNumber = 2;
    input.playerView.own.gripOrHq = [];
    const scoringAgenda = visibleCard("scoring-agenda", "corp", "agenda", {
      definitionId: 401,
      title: "Artificial Security Directors",
      advancementCounters: 1,
      advancementRequirement: 3,
      agendaPoints: 2,
    });
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives", [], [trap]),
      server("r1", [], []),
      server("r2", [], [scoringAgenda]),
    ];
    const end = endTurn();
    const advanceScore = {
      ...advanceAmbush(scoringAgenda),
      actionId: "advance-scoring-agenda",
      expiresAtStateVersion: input.playerView.stateVersion,
    };
    input.legalActions = [
      advanceScore,
      { ...gain, expiresAtStateVersion: input.playerView.stateVersion },
      { ...end, expiresAtStateVersion: input.playerView.stateVersion },
    ];
    input.playerView.legalActions = input.legalActions;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: advanceScore.actionId,
      reasonCode: "plan_first.corp.score_agenda",
      fallbackUsed: false,
    });
    const portfolio = residentPlanPortfolioSnapshot(input);
    expect(
      portfolio?.instances.some(
        (instance) => instance.moduleId === "corp.ambush_and_bluff",
      ),
    ).toBe(false);
    expect(portfolio?.transitions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          instanceId: rootInstanceId,
          reason: "target_disappeared",
          detailCode: "proposal_missing_target_contract",
        }),
      ]),
    );
  });

  it("retires a resident Ambush commitment when another owner installs it in a different remote [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = vacantSoulkiller();
    const installProtected = installAmbush(
      trap,
      "r1",
      "install-trap-protected",
    );
    const gain = gainCredit();
    const input = corpInput([installProtected, gain], [trap]);
    setCorpIntent(input, true);
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], []),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: installProtected.actionId,
      reasonCode: "plan_first.corp.ambush_and_bluff",
    });

    input.playerView.stateVersion = 2;
    input.actionNumber = 2;
    input.playerView.own.credits = 0;
    input.playerView.own.gripOrHq = [];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], []),
      server("r2", [], [trap]),
    ];
    input.legalActions = [
      { ...gain, expiresAtStateVersion: 2 },
      { ...endTurn(), expiresAtStateVersion: 2 },
    ];
    input.playerView.legalActions = input.legalActions;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: gain.actionId,
      reasonCode: "plan_first.corp.economy",
      fallbackUsed: false,
    });
    expect(
      residentPlanPortfolioSnapshot(input)?.instances.some(
        (instance) => instance.moduleId === "corp.ambush_and_bluff",
      ),
    ).toBe(false);
  });

  it("resolves a sole mandatory draw before revalidating a stale resident Ambush plan [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = vacantSoulkiller();
    const installProtected = installAmbush(
      trap,
      "r1",
      "install-trap-protected",
    );
    const input = corpInput([installProtected, gainCredit()], [trap]);
    setCorpIntent(input, true);
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server(
        "r1",
        [
          visibleCard("remote-ice", "corp", "ice", {
            definitionId: 449,
            title: "Data Wall",
            rezzed: true,
          }),
        ],
        [],
      ),
    ];

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: installProtected.actionId,
      reasonCode: "plan_first.corp.ambush_and_bluff",
    });

    const mandatoryDraw = legalAction(
      "ce",
      "corp",
      "mandatory_draw",
      "Pflichtkarte ziehen",
      { credits: 0, clicks: 0 },
      { source: "game_rule" },
    );
    input.playerView.stateVersion = 2;
    input.playerView.timingPoint = "corp_draw.mandatory_draw";
    input.playerView.own.gripOrHq = [];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], []),
    ];
    input.legalActions = [
      {
        ...mandatoryDraw,
        timingPoint: "corp_draw.mandatory_draw",
        expiresAtStateVersion: 2,
      },
    ];
    input.playerView.legalActions = input.legalActions;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: mandatoryDraw.actionId,
      reasonCode: "plan_first.engine_window",
      fallbackUsed: false,
    });
  });

  it("keeps Lesley install and conversion on the exact resident scalable Ambush root [legacy_compare]", () => {
    resetResidentPlanPortfolioMemory();
    const trap = vacantSoulkiller();
    const lesley = visibleCard("lesley-major", "corp", "upgrade", {
      definitionId: 120,
      title: "Lesley Major",
    });
    const installTrap = installAmbush(
      trap,
      "r1",
      "install-scalable-ambush",
    );
    const gain = gainCredit();
    const input = corpInput([installTrap, gain], [trap, lesley]);
    input.playerView.own.credits = 6;
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], []),
    ];
    setCorpIntent(input, true);

    const setup = liveContext().chooseSemanticRuntimeAction(input, {});
    expect(setup.reasonCode).toBe("plan_first.corp.ambush_and_bluff");
    const rootInstanceId = expectAmbushSetup(input, setup, trap, installTrap);

    const installedTrap = { ...trap, advancementCounters: 0 };
    const installLesley = installAmbush(
      lesley,
      "r1",
      "install-lesley-beside-ambush",
    );
    input.playerView.stateVersion = 2;
    input.actionNumber = 2;
    input.playerView.own.gripOrHq = [lesley];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], [installedTrap]),
    ];
    input.legalActions = [installLesley, gain].map((action) => ({
      ...action,
      expiresAtStateVersion: 2,
    }));
    input.playerView.legalActions = input.legalActions;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: installLesley.actionId,
      reasonCode: "plan_first.corp.ambush_and_bluff",
      decisionDebug: {
        planFirstDecision: {
          route: { planInstanceId: rootInstanceId },
        },
      },
    });

    const installedLesley = { ...lesley, rezzed: true };
    const triggerLesley = legalAction(
      "trigger-lesley-beside-ambush",
      "corp",
      "trigger_ability",
      "Lesley Major: 2 Advancement-Counter auf Vacant Soulkiller",
      { credits: 5, clicks: 0 },
      {
        source: lesley.instanceId,
        payload: {
          cardId: lesley.instanceId,
          sourceDefinitionId: lesley.definitionId!,
          targetCardId: installedTrap.instanceId,
          targetCardDefinitionId: installedTrap.definitionId!,
          serverId: "r1",
          fortRunWindowAbility:
            "add_advancement_counters_after_passing_last_ice_on_this_fort",
        },
      },
    );
    input.playerView.stateVersion = 3;
    input.actionNumber = 3;
    input.playerView.timingPoint = "run.jack_out_window";
    input.playerView.own.gripOrHq = [];
    input.playerView.servers = [
      server("hq"),
      server("rd"),
      server("archives"),
      server("r1", [], [installedTrap, installedLesley]),
    ];
    input.playerView.run = {
      runId: 1,
      attackedServerId: "r1",
      phase: "movement",
      position: { kind: "server", serverId: "r1" },
      successful: false,
    };
    input.legalActions = [triggerLesley].map((action) => ({
      ...action,
      timingPoint: "run.jack_out_window",
      expiresAtStateVersion: 3,
    }));
    input.playerView.legalActions = input.legalActions;

    expect(liveContext().chooseSemanticRuntimeAction(input, {})).toMatchObject({
      actionId: triggerLesley.actionId,
      reasonCode: "plan_first.corp.ambush_and_bluff",
      decisionDebug: {
        planFirstDecision: {
          route: { planInstanceId: rootInstanceId },
        },
      },
    });
  });
});

function vacantSoulkiller(): VisibleCard {
  return visibleCard("vacant-soulkiller", "corp", "asset", {
    definitionId: 558,
    title: "Vacant Soulkiller",
  });
}

function experimentalAi(): VisibleCard {
  return visibleCard("experimental-ai", "corp", "asset", {
    definitionId: 535,
    title: "Experimental AI",
  });
}

function fetalAi(): VisibleCard {
  return visibleCard("fetal-ai", "corp", "agenda", {
    definitionId: 62,
    title: "Fetal AI",
    advancementCounters: 0,
    advancementRequirement: 5,
    agendaPoints: 3,
  });
}

function installAmbush(
  card: VisibleCard,
  serverId: "new_remote" | "r1",
  actionId: string,
): LegalAction {
  return legalAction(
    actionId,
    "corp",
    "install_card",
    `Install ${card.title} in ${serverId}`,
    { credits: 0, clicks: 1 },
    {
      source: card.instanceId,
      payload: {
        cardId: card.instanceId,
        serverId,
        placement: "root",
        ...((card.definitionId === 535 || card.definitionId === 557 || card.definitionId === 558)
          ? {
              postInstallRezQuoteCardId: card.instanceId,
              postInstallRezQuoteTargetServerId: serverId,
              postInstallRezQuoteProjectedServerId: serverId === "new_remote" ? "r2" : serverId,
              postInstallRezQuoteExpiresAtStateVersion: 1,
              postInstallRezQuoteComplete: true,
              postInstallRezQuoteCostKind: "fixed",
              postInstallRezQuoteFinalCredits: card.definitionId === 557 ? 0 : 2,
              postInstallRezQuoteMandatoryAgendaPointCost: 0,
            }
          : {}),
      },
    },
  );
}

function advanceAmbush(card: VisibleCard): LegalAction {
  return legalAction(
    "advance-trap",
    "corp",
    "advance_card",
    `Advance ${card.title}`,
    { credits: 1, clicks: 1 },
    {
      source: card.instanceId,
      payload: { cardId: card.instanceId },
    },
  );
}

function gainCredit(): LegalAction {
  return legalAction("gain-credit", "corp", "gain_credit", "Gain 1 Credit", {
    credits: 0,
    clicks: 1,
  });
}

function endTurn(): LegalAction {
  return legalAction(
    "end-turn",
    "corp",
    "end_turn",
    "End turn",
    { credits: 0 },
    { source: "game_rule" },
  );
}

function corpInput(
  actions: LegalAction[],
  grip: VisibleCard[],
): AiDecisionInput {
  const input = aiInput("corp", actions);
  input.playerView.own.gripOrHq = grip;
  input.playerView.own.credits = 8;
  input.playerView.own.clicks = 3;
  input.playerView.legalActions = actions;
  input.legalActions = actions;
  return input;
}

function setCorpIntent(input: AiDecisionInput, ambush: boolean): void {
  (input as AiDecisionInputWithDeckCapabilities).ownCorpStrategicIntent =
    corpIntent(ambush);
}

function corpIntent(ambush: boolean): CorpStrategicIntentProfile {
  return {
    schemaVersion: "corp-strategic-intent-profile-v1",
    side: "corp",
    source: {
      deckStrategyProfile: "ai_internal_strategy_profile",
      deckCapabilities: "ai_internal",
      strategicIntentState: "strategic_intent_state_v1",
      plannerEffect: "runtime_projection",
    },
    primaryWinIntent: ambush ? "corp.punish_runner" : "corp.score_agendas",
    scorePlan: ambush ? [] : ["corp.remote_scoreline"],
    defensePlan: [],
    economyPlan: [],
    enginePlan: [],
    punishPlan: ambush ? ["corp.ambush_bluff"] : [],
    riskProfile: [],
    rejectedIntents: ambush ? [] : ["corp.ambush_bluff_blocked"],
    confidence: "high",
    evidence: [
      ambush
        ? "test_corp_ambush_strategy_active"
        : "test_corp_ambush_strategy_blocked",
    ],
  };
}

function liveContext() {
  const dependencies = {
    buildActionSemanticCandidates,
    deckCapabilitiesForInput: () => ({}),
    runnerStrategicIntentForInput: () => ({
      primaryWinIntent: "runner.access_agendas",
    }),
    evaluateRunnerHandDevelopment: () => [],
    buildRunnerEconomyPosture: () => ({
      minimumCreditFloor: 3,
      desiredCreditReserve: 5,
      fundingNeed: true,
      evidence: ["test_visible_funding_need"],
    }),
    evaluateRunnerRunTargets: () => [],
    runnerEncounterActionExclusion: () => undefined,
    semanticRuntimeChoices: () => [],
    selectedChoicesForDecision: () => undefined,
    practicalMicroRuntimeCandidates: () => [],
  } as unknown as SemanticRuntimeDecisionContextDependencies;
  const context = createSemanticRuntimeDecisionContext(dependencies);
  return {
    chooseSemanticRuntimeAction: (
      input: Parameters<typeof context.chooseSemanticRuntimeAction>[0],
      options: Parameters<typeof context.chooseSemanticRuntimeAction>[1],
    ) => {
      bindSyntheticAgendaInstallQuotes(input);
      return context.chooseSemanticRuntimeAction(input, {
        corpTurnPlannerMode: "legacy_compare",
        ...options,
      });
    },
  };
}
