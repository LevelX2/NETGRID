import type { LegalAction, PlayerAction, Side } from "@netgrid/shared";
import type { CorpFundedScoreProtectionAssessment } from "../../runtime/corp-funded-score-protection";
import { corpFundedScoreProtectionNeed } from "../../corp/score/score-protection-needs";
import { corpFundedCentralProtectionReserve } from "../../corp/defense/corp-server-protection-reserve";
import { afterEach, expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashGameState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { corpShorterTerminalScoreRouteDominates } from "../../corp/score/score-terminal-route-dominance";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import {
  residentPlanPortfolioSnapshot,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  exportAiRuntimeCheckpoint,
} from "./runtime-checkpoint";

import {
  nativeStep,
  terminalScoreHorizonFixture,
  type TerminalScorePosition,
} from "./terminal-score-horizon.native.test-support";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
const matches = new Set<string>();
afterEach(() => {
  for (const matchId of matches) releaseAiMatchRuntime(matchId);
  matches.clear();
});
function fixture(position: TerminalScorePosition, credits?: number) {
  const model = terminalScoreHorizonFixture(position, credits);
  matches.add(model.state.matchId);
  return model;
}

function scoreSignals(
  input: AiDecisionInputWithDeckCapabilities,
): CorpScoreProjectSignal[] {
  return residentPlanPortfolioSnapshot(input)!
    .instances.filter((instance) => instance.moduleId === "corp.score_agenda")
    .map((instance) => {
      const state = instance.moduleState as {
        kind: string;
        signal: CorpScoreProjectSignal;
      };
      expect(state.kind).toBe("score");
      return structuredClone(state.signal);
    });
}

function setInstallProtection(
  signal: CorpScoreProjectSignal,
  assessment: CorpFundedScoreProtectionAssessment,
) {
  const need = signal.protectionNeed!;
  expect(need.agendaInstallProtection).toBeDefined();
  signal.protectionNeed = {
    ...need,
    agendaInstallProtection: { ...need.agendaInstallProtection!, assessment },
  };
}

function currentCandidates(input: AiDecisionInputWithDeckCapabilities) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}

it.each(["rezzed_stop", "rez_reserve"] as const)(
  "displaces a controlled current longer resident parent: %s",
  (position) => {
    const model = fixture(position, position === "rezzed_stop" ? 5 : 7);
    const input = model.readInput();
    chooseAiAction(input);
    const resident = residentPlanPortfolioSnapshot(input)!;
    const longer = resident.instances.find((instance) => {
      const state = instance.moduleState as { signal?: CorpScoreProjectSignal };
      return (
        instance.moduleId === "corp.score_agenda" &&
        state.signal?.agendaInstanceId === model.longer &&
        state.signal.serverId === "r1"
      );
    })!;
    const state = longer.moduleState as { signal: CorpScoreProjectSignal };
    expect(state.signal.protectionNeed!.baseline).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
      minimumAdditionalCreditsToSatisfy: 0,
    });
    expect(corpFundedCentralProtectionReserve(input, model.shorter, 2)).toBe(0);
    expect(state.signal.conversion!.remainingAdvancementClicks).toBeGreaterThan(
      3,
    );
    // Controlled resident premise: the current, fully funded longer proposal
    // was prepared before sibling comparison. No historical plan is restored.
    state.signal.feasible = true;
    for (const instance of resident.instances) {
      instance.portfolioRole = "background";
      instance.executionState = "idle";
    }
    longer.viability = "ready";
    longer.blockers = [];
    longer.portfolioRole = "foreground";
    longer.executionState = "executor";
    resident.rootForegroundInstanceId = longer.instanceId;
    resident.executorInstanceId = longer.instanceId;
    delete resident.turnPlanCommitment;
    delete resident.turnPlanExecutionLease;
    restoreResidentPlanPortfolioMemorySnapshot(input, resident);
    const decision = chooseAiAction(input);
    expect(
      input.legalActions.find((action) => action.actionId === decision.actionId)
        ?.source,
    ).toBe(model.shorter);
    expect(
      scoreSignals(input).find(
        (signal) =>
          signal.agendaInstanceId === model.longer && signal.serverId === "r1",
      ),
    ).toMatchObject({
      conversion: { residentParent: true },
    });
  },
);

it("rejects an agenda input without its current Engine risk quote", () => {
  const model = fixture("rezzed_stop", 5);
  const input = model.readInput();
  const install = input.legalActions.find(
    (action) =>
      action.source === model.shorter && action.payload?.serverId === "r1",
  )!;
  expect(install.payload?.corpAgendaInstallRiskProjectionJson).toBeTypeOf(
    "string",
  );
  expect(chooseAiAction(input).actionId).toBe(install.actionId);
  releaseAiMatchRuntime(model.state.matchId);
  delete install.payload!.corpAgendaInstallRiskProjectionJson;
  expect(() => chooseAiAction(input)).toThrowError(
    expect.objectContaining({
      code: "engine_quote_contract_failed",
      context: expect.objectContaining({
        unresolvedActionIds: [install.actionId],
        owner: "rules_contract",
      }),
    }),
  );
});

it.each(["rezzed_stop", "rez_reserve"] as const)(
  "installs, advances and wins natively with the shorter agenda: %s",
  (position) => {
    const model = fixture(position, position === "rezzed_stop" ? 5 : 7);
    const initialHash = hashGameState(model.state);
    const initialCredits = model.state.corp.credits;
    const initialPoints = getPlayerView(model.state, "corp").own.agendaPoints;
    let current = model.state;
    let installed = false;
    let creditActions = 0;
    for (let step = 0; step < 16 && current.winner === null; step++) {
      if (current.activeSide === "runner") {
        const end = getLegalActions(current, "runner").find(
          (action) => action.type === "end_turn",
        )!;
        expect(end).toBeDefined();
        current = nativeStep(current, end);
        continue;
      }
      const input = model.readInput(current);
      const before = hashGameState(current);
      const decision = chooseAiAction(input);
      expect(hashGameState(current)).toBe(before);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const action = input.legalActions.find(
        (candidate) => candidate.actionId === decision.actionId,
      )!;
      expect(action).toBeDefined();
      if (action.type === "gain_credit") {
        creditActions++;
        expect(
          decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
        ).toBe("corp.economy");
        const portfolio = residentPlanPortfolioSnapshot(input)!;
        const plan = decision.decisionDebug!.planFirstDecision!;
        const root = portfolio.instances.find(
          (p) => p.instanceId === plan.rootPlanInstanceId,
        )!;
        const leaf = portfolio.instances.find(
          (p) => p.instanceId === plan.leafExecutorInstanceId,
        )!;
        expect(root.moduleId).toBe("corp.defend_servers");
        expect(leaf.parentInstanceId).toBe(root.instanceId);
        expect(leaf.moduleState).toMatchObject({
          kind: "economy",
          signal: {
            kind: "parent_funding",
            parentPlanInstanceId: root.instanceId,
            parentPlanModuleId: "corp.defend_servers",
            incrementalDefenseReserve: { serverId: "hq" },
          },
        });
      } else if (
        action.type !== "mandatory_draw" &&
        action.type !== "end_turn"
      ) {
        expect(
          decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
        ).toBe("corp.score_agenda");
        expect(action.source).toBe(model.shorter);
      }
      if (!installed) {
        expect(action).toMatchObject({
          type: "install_card",
          source: model.shorter,
          payload: { serverId: "r1" },
        });
        installed = true;
      }
      if (action.type === "score_agenda")
        expect(current.cardInstances[model.shorter]!.advancementCounters).toBe(
          3,
        );
      current = nativeStep(current, action, decision.selectedChoices);
      expect(validateGameState(current)).toEqual({ ok: true, errors: [] });
    }
    expect(current.winner).toBe("corp");
    expect(current.corp.scoreArea).toContain(model.shorter);
    expect(current.corp.credits).toBe(initialCredits + creditActions - 3);
    expect(getPlayerView(current, "corp").own.agendaPoints).toBe(
      initialPoints + 2,
    );
    const replay = replayEvents(
      model.state,
      current.eventLog.slice(model.state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashGameState(current));
    expect(hashGameState(model.state)).toBe(initialHash);
  },
);

it.each([3, 2])(
  "revalidates next-turn financing after the paid rez with %i clicks left",
  (scoreClicks) => {
    const model = fixture("rez_reserve", 4);
    const initialHash = hashGameState(model.state);
    let current = model.state;

    function apply(
      action: LegalAction,
      choices?: PlayerAction["selectedChoices"],
    ) {
      expect(action.expiresAtStateVersion).toBe(current.stateVersion);
      current = nativeStep(current, action, choices);
      expect(validateGameState(current)).toEqual({ ok: true, errors: [] });
    }

    function perform(
      side: Side,
      type: LegalAction["type"],
      matches: (action: LegalAction) => boolean = () => true,
    ) {
      const action = getLegalActions(current, side).find(
        (offered) => offered.type === type && matches(offered),
      );
      expect(action, `${type} in ${current.timingPoint}`).toBeDefined();
      apply(action!);
    }

    function decide() {
      const input = model.readInput(current);
      const decision = chooseAiAction(input);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const trace = decision.decisionDebug!.planFirstDecision!;
      const action = input.legalActions.find(
        (offered) => offered.actionId === decision.actionId,
      )!;
      expect(trace.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: current.stateVersion,
        planInstanceId: trace.leafExecutorInstanceId,
        stepId: trace.selectedStep!.stepId,
      });
      return { action, trace, choices: decision.selectedChoices };
    }

    const install = decide();
    expect([
      install.action.type,
      install.action.source,
      install.action.payload?.serverId,
    ]).toEqual(["install_card", model.shorter, "r1"]);
    expect(install.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
    const scoreParent = install.trace.rootPlanInstanceId;
    apply(install.action, install.choices);

    const firstAdvance = decide();
    expect([firstAdvance.action.type, firstAdvance.action.source]).toEqual([
      "advance_card",
      model.shorter,
    ]);
    expect(firstAdvance.trace.rootPlanInstanceId).toBe(scoreParent);
    apply(firstAdvance.action, firstAdvance.choices);
    expect(current.corp.credits).toBe(3);
    expect(current.cardInstances[model.shorter]!.advancementCounters).toBe(1);

    perform("corp", "end_turn");
    perform(
      "runner",
      "activated_card_ability",
      (action) =>
        action.payload?.cardImplementationAbilityKey === "withdraw_credits",
    );
    perform("runner", "gain_credit");
    perform("runner", "gain_credit");
    expect(current.runner.credits).toBe(8);
    perform(
      "runner",
      "start_run",
      (action) => action.payload?.serverId === "r1",
    );
    const rezzed: string[] = [];
    for (let step = 0; current.run && step < 20; step++) {
      if (getLegalActions(current, "corp").length === 0) {
        perform("runner", "continue_run");
        continue;
      }
      const defense = decide();
      expect(defense.trace.selectedPlan?.moduleId).toBe("corp.defend_servers");
      if (defense.action.type === "rez_ice") rezzed.push(defense.action.source);
      apply(defense.action, defense.choices);
    }
    expect(current.run).toBeUndefined();
    expect(rezzed.map((id) => current.cardInstances[id]!.definitionId)).toEqual(
      [17],
    );
    expect(current.corp.credits).toBe(1);
    expect(
      current.corp.servers.find((fort) => fort.id === "r1")!.root,
    ).toContain(model.shorter);

    perform("runner", "end_turn");
    perform("corp", "mandatory_draw");
    const scoreTurn = current.turnSerial;
    if (scoreClicks === 2) perform("corp", "draw_card");
    expect(current.corp.clicks).toBe(scoreClicks);
    if (scoreClicks === 2) {
      const input = model.readInput(current);
      chooseAiAction(input);
      const lab = scoreSignals(input).filter(
        (signal) =>
          signal.agendaInstanceId === model.shorter && signal.serverId === "r1",
      );
      expect(lab.length).toBeGreaterThan(0);
      expect(lab.some((signal) => signal.sameTurnCloseout)).toBe(false);
      perform(
        "corp",
        "advance_card",
        (action) => action.source === model.shorter,
      );
      perform("corp", "gain_credit");
      expect(current.corp.clicks).toBe(0);
      expect(current.cardInstances[model.shorter]!.advancementCounters).toBe(2);
      expect(
        getLegalActions(current, "corp").some(
          (action) => action.type === "score_agenda",
        ),
      ).toBe(false);
      return;
    }
    const scoreActions: LegalAction["type"][] = [];
    for (let step = 0; current.winner === null && step < 4; step++) {
      const next = decide();
      scoreActions.push(next.action.type);
      expect(next.trace.rootPlanInstanceId).toBe(scoreParent);
      if (next.action.type === "gain_credit") {
        expect(next.trace.selectedPlan?.moduleId).toBe("corp.economy");
        expect(next.trace.leafExecutorInstanceId).not.toBe(scoreParent);
      } else {
        expect(next.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
        expect(next.action.source).toBe(model.shorter);
      }
      apply(next.action, next.choices);
    }
    expect(scoreActions.sort()).toEqual([
      "advance_card",
      "advance_card",
      "gain_credit",
      "score_agenda",
    ]);
    expect(current).toMatchObject({ winner: "corp", turnSerial: scoreTurn });
    expect(current.corp.scoreArea).toContain(model.shorter);
    expect(current.corp.credits).toBe(0);
    expect(
      replayEvents(
        model.state,
        current.eventLog.slice(model.state.eventLog.length),
      ),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashGameState(current) });
    expect(hashGameState(model.state)).toBe(initialHash);
  },
);

it.each([
  { position: "rezzed_stop" as const, warm: false },
  { position: "rez_reserve" as const, warm: false },
  { position: "rezzed_stop" as const, warm: true },
  { position: "rez_reserve" as const, warm: true },
])(
  "chooses the funded shorter native terminal agenda: $position warm=$warm",
  ({ position, warm }) => {
    const model = fixture(position, position === "rezzed_stop" ? 5 : 7);
    const input = model.readInput();
    chooseAiAction(input);
    const runtime = exportAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
    );
    expect(runtime.residentPlanPortfolio!.turnPlanCommitment!.status).toBe(
      "active",
    );
    releaseAiMatchRuntime(model.state.matchId);
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
      { preserveLiveCommitment: warm },
    );
    const result = chooseAiAction(input);
    const install = input.legalActions.find(
      (action) =>
        action.type === "install_card" &&
        action.source === model.shorter &&
        action.payload?.serverId === "r1",
    )!;
    expect(result.actionId).toBe(install.actionId);
    expect(result.fallbackUsed).toBe(false);
    expect(result.timeoutUsed).toBe(false);
    const pf = result.decisionDebug!.planFirstDecision!;
    expect(pf.selectedPlan!.moduleId).toBe("corp.score_agenda");
    expect(pf.leafExecutorInstanceId).toBe(pf.rootPlanInstanceId);
    expect(pf.route).toMatchObject({
      actionId: result.actionId,
      stateVersion: input.playerView.stateVersion,
      planInstanceId: pf.leafExecutorInstanceId,
      stepId: pf.selectedStep!.stepId,
    });
  },
);

it.each([
  { position: "rezzed_stop" as const, credits: 2, funded: false },
  { position: "rezzed_stop" as const, credits: 3, funded: true },
  { position: "rez_reserve" as const, credits: 4, funded: false },
  { position: "rez_reserve" as const, credits: 5, funded: true },
])(
  "distinguishes current cash from the next-turn Score budget: $position credits=$credits",
  ({ position, credits, funded }) => {
    const model = fixture(position, credits);
    const input = model.readInput();
    const result = chooseAiAction(input);
    const signals = scoreSignals(input);
    const shorter = signals.find(
      (signal) =>
        signal.serverId === "r1" && signal.agendaInstanceId === model.shorter,
    )!;
    const longer = signals.find(
      (signal) =>
        signal.serverId === "r1" && signal.agendaInstanceId === model.longer,
    )!;
    const candidates = currentCandidates(input);
    const scoreNeed = (signal: CorpScoreProjectSignal) =>
      corpFundedScoreProtectionNeed(
        input,
        candidates.find((c) => c.actionId === signal.actionIds![0])!,
        input.playerView.own.gripOrHq.find(
          (c) => c.instanceId === signal.agendaInstanceId,
        )!,
        signal.projectId,
        signal.serverId!,
        signal.terminalScore === true,
        false,
        "score",
      );
    const fullShorter = scoreNeed(shorter).baseline;
    expect(fullShorter).toMatchObject({
      knowledge: "known",
      fundedProtection: funded,
      minimumAdditionalCreditsToSatisfy: funded ? 0 : 1,
    });
    const fullLonger = scoreNeed(longer).baseline;
    expect(fullLonger).toMatchObject({
      knowledge: "known",
      fundedProtection: false,
    });
    if (!funded) {
      expect(
        shorter.protectionNeed?.agendaInstallProtection?.assessment,
      ).toMatchObject({
        knowledge: "known",
        fundedProtection: true,
        totalSelectedRezCost: position === "rez_reserve" ? 2 : 0,
        minimumAdditionalCreditsToSatisfy: 0,
      });
    }
    if (position === "rez_reserve") {
      expect(
        input.legalActions.find((a) => a.actionId === result.actionId)?.source,
      ).toBe(model.shorter);
    } else if (funded) {
      const portfolio = residentPlanPortfolioSnapshot(input)!;
      const plan = result.decisionDebug!.planFirstDecision!;
      expect(
        input.legalActions.find((a) => a.actionId === result.actionId)?.type,
      ).toBe("gain_credit");
      expect(
        portfolio.instances.find(
          (p) => p.instanceId === plan.rootPlanInstanceId,
        )?.moduleId,
      ).toBe("corp.defend_servers");
      expect(
        portfolio.instances.find(
          (p) => p.instanceId === plan.leafExecutorInstanceId,
        )?.moduleState,
      ).toMatchObject({
        kind: "economy",
        signal: {
          incrementalDefenseReserve: { serverId: "hq", targetCredits: 5 },
          gap: 5 - credits,
        },
      });
    }
    expect(result.fallbackUsed).toBe(false);
  },
);

it.each([
  { credits: 2, currentClicks: 2, nextAdvances: 2, gap: 3 },
  { credits: 4, currentClicks: 1, nextAdvances: 3, gap: 1 },
])(
  "requires cash for the rez and time for an extra credit action (credits=$credits, current clicks=$currentClicks)",
  ({ credits, currentClicks, nextAdvances, gap }) => {
    const model = fixture("rez_reserve", credits);
    model.state.corp.clicks = currentClicks;
    expect(validateGameState(model.state)).toEqual({ ok: true, errors: [] });
    const input = model.readInput();
    const install = input.legalActions.find(
      (action) =>
        action.type === "install_card" &&
        action.source === model.shorter &&
        action.payload?.serverId === "r1",
    )!;
    expect(install.payload).toHaveProperty(
      "agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks",
      3,
    );
    expect(install.payload).toHaveProperty(
      "agendaInstallScoreHorizonQuoteRemainingAdvancesAfterCurrentTurn",
      nextAdvances,
    );
    const candidate = currentCandidates(input).find(
      (item) => item.actionId === install.actionId,
    )!;
    const agenda = input.playerView.own.gripOrHq.find(
      (card) => card.instanceId === model.shorter,
    )!;
    const need = corpFundedScoreProtectionNeed(
      input,
      candidate,
      agenda,
      "controlled-score",
      "r1",
      true,
      false,
      "score",
    );
    expect(need.agendaInstallProtection?.assessment).toMatchObject({
      knowledge: "known",
      fundedProtection: false,
      minimumSatisfyingRezCost: 2,
      minimumAdditionalCreditsToSatisfy: gap,
    });
  },
);

it.each([
  "current admitted routes",
  "missing current head",
  "stale install quote",
  "wrong install target",
  "different remote",
  "installed agenda",
  "blocked shorter route",
  "nonterminal shorter route",
  "more expensive shorter route",
  "insufficient defense reserve",
  "defense spends winning agenda point",
  "higher access risk",
])(
  "bounds terminal route comparison using native current facts: %s",
  (scenario) => {
    const model = fixture("rez_reserve", 7);
    const input = model.readInput();
    chooseAiAction(input);
    const signals = scoreSignals(input);
    const shorter = signals.find(
      (signal) =>
        signal.serverId === "r1" && signal.agendaInstanceId === model.shorter,
    )!;
    const longer = signals.find(
      (signal) =>
        signal.serverId === "r1" && signal.agendaInstanceId === model.longer,
    )!;
    // Re-enter the comparison before it marks the funded route blocked.
    longer.feasible = true;
    expect(
      corpShorterTerminalScoreRouteDominates(
        input,
        currentCandidates(input),
        shorter,
        longer,
      ),
    ).toBe(true);
    const head = input.legalActions.find(
      (action) => action.actionId === shorter.actionIds![0],
    )!;
    const baseline =
      shorter.protectionNeed!.agendaInstallProtection!.assessment;
    if (baseline.knowledge !== "known")
      throw new Error("expected native known protection");
    if (scenario === "missing current head")
      input.legalActions = input.legalActions.filter(
        (action) => action !== head,
      );
    if (scenario === "stale install quote")
      head.payload!.agendaInstallScoreHorizonQuoteExpiresAtStateVersion =
        input.playerView.stateVersion - 1;
    if (scenario === "wrong install target")
      head.payload!.agendaInstallScoreHorizonQuoteTargetServerId = "r2";
    if (scenario === "different remote") longer.serverId = "r2";
    if (scenario === "installed agenda") longer.phase = "advance_agenda";
    if (scenario === "blocked shorter route") shorter.feasible = false;
    if (scenario === "nonterminal shorter route") shorter.terminalScore = false;
    if (scenario === "more expensive shorter route")
      head.costs = [{ clicks: 1, credits: 1 }];
    if (scenario === "insufficient defense reserve")
      setInstallProtection(shorter, {
        ...baseline,
        minimumAdditionalCreditsToSatisfy: 1,
      });
    if (scenario === "defense spends winning agenda point")
      setInstallProtection(shorter, {
        ...baseline,
        agendaPointsAfterDefense: 4,
      });
    if (scenario === "higher access risk") {
      setInstallProtection(shorter, {
        ...baseline,
        protection: {
          ...baseline.protection,
          runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
        },
      });
      const previous =
        longer.protectionNeed!.agendaInstallProtection!.assessment;
      if (previous.knowledge !== "known")
        throw new Error("expected known competitor protection");
      setInstallProtection(longer, {
        ...previous,
        protection: {
          ...previous.protection,
          runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
        },
      });
    }
    const candidates = currentCandidates(input);
    expect(
      corpShorterTerminalScoreRouteDominates(
        input,
        candidates,
        shorter,
        longer,
      ),
    ).toBe(scenario === "current admitted routes");
  },
);

it.each([
  "already admitted rezzed topology",
  "unrezzed layer",
  "missing score credits",
  "terminal steal",
  "blocked route",
])("does not turn unknown protection into a new admission: %s", (scenario) => {
  const model = fixture("unknown_rezzed_topology");
  const input = model.readInput();
  chooseAiAction(input);
  const signals = scoreSignals(input);
  const shorter = signals.find(
    (s) => s.serverId === "r1" && s.agendaInstanceId === model.superserum,
  )!;
  const longer = signals.find(
    (s) => s.serverId === "r1" && s.agendaInstanceId === model.longer,
  )!;
  // Today's native evaluator resolves this old complex topology. Unknown
  // protection is a separate declared unit premise, never a native result.
  expect(
    shorter.protectionNeed!.agendaInstallProtection!.assessment.knowledge,
  ).toBe("known");
  for (const signal of [shorter, longer]) {
    const baseline = signal.protectionNeed!.agendaInstallProtection!.assessment;
    setInstallProtection(signal, {
      knowledge: "unknown",
      fundedProtection: false,
      availableCorpCredits: baseline.availableCorpCredits,
      availableCorpClicks: baseline.availableCorpClicks,
      availableCorpAgendaPoints: baseline.availableCorpAgendaPoints,
      totalScoreReserveCredits: baseline.totalScoreReserveCredits,
      hardClickReserve: baseline.hardClickReserve,
      unknownReason: "subset_assessment_unknown",
      evidence: ["authored_unknown_comparison_control"],
    });
    signal.feasible = false;
  }
  expect(
    corpShorterTerminalScoreRouteDominates(
      input,
      currentCandidates(input),
      shorter,
      longer,
    ),
  ).toBe(false);
  shorter.feasible = true;
  longer.feasible = true;
  expect(
    corpShorterTerminalScoreRouteDominates(
      input,
      currentCandidates(input),
      shorter,
      longer,
    ),
  ).toBe(true);
  if (scenario === "unrezzed layer")
    input.playerView.servers.find((s) => s.id === "r1")!.ice[0]!.rezzed = false;
  if (scenario === "missing score credits") input.playerView.own.credits = 2;
  if (scenario === "terminal steal")
    shorter.conversion!.runnerStealIsMatchpoint = true;
  if (scenario === "blocked route") shorter.feasible = false;
  const candidates = currentCandidates(input);
  expect(
    corpShorterTerminalScoreRouteDominates(input, candidates, shorter, longer),
  ).toBe(scenario === "already admitted rezzed topology");
});
