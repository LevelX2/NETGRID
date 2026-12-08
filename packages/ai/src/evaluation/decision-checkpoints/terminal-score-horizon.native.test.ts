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
  "requires the complete current score and defense reserve: $position credits=$credits",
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
    // Safe installation is independently admissible even when the complete
    // scoring budget is not: it cannot stand in for the full score certificate.
    if (!funded)
      expect(shorter.routeAssessment).toBe("corp_agenda_safekeeping");
    if (funded && position === "rez_reserve") {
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
    const baseline = shorter.protectionNeed!.baseline;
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
      shorter.protectionNeed = {
        ...shorter.protectionNeed!,
        baseline: { ...baseline, minimumAdditionalCreditsToSatisfy: 1 },
      };
    if (scenario === "defense spends winning agenda point")
      shorter.protectionNeed = {
        ...shorter.protectionNeed!,
        baseline: { ...baseline, agendaPointsAfterDefense: 4 },
      };
    if (scenario === "higher access risk") {
      shorter.protectionNeed = {
        ...shorter.protectionNeed!,
        baseline: {
          ...baseline,
          protection: {
            ...baseline.protection,
            runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
          },
        },
      };
      const previous = longer.protectionNeed!.baseline;
      if (previous.knowledge !== "known")
        throw new Error("expected known competitor protection");
      longer.protectionNeed = {
        ...longer.protectionNeed!,
        baseline: {
          ...previous,
          protection: {
            ...previous.protection,
            runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
          },
        },
      };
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
  expect(shorter.protectionNeed!.baseline.knowledge).toBe("known");
  for (const signal of [shorter, longer]) {
    const need = signal.protectionNeed!,
      baseline = need.baseline;
    signal.protectionNeed = {
      ...need,
      baseline: {
        knowledge: "unknown",
        fundedProtection: false,
        availableCorpCredits: baseline.availableCorpCredits,
        availableCorpClicks: baseline.availableCorpClicks,
        availableCorpAgendaPoints: baseline.availableCorpAgendaPoints,
        totalScoreReserveCredits: baseline.totalScoreReserveCredits,
        hardClickReserve: baseline.hardClickReserve,
        unknownReason: "subset_assessment_unknown",
        evidence: ["authored_unknown_comparison_control"],
      },
    };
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
