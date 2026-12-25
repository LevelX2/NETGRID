import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { afterEach, expect, it } from "vitest";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { corpScoringProtectionAssessment } from "../defense/agenda-install-risk-projection";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";
import { scoreProjectForCandidate } from "./score-project-signals";

function project(input: AiDecisionInputWithDeckCapabilities, actionId: string) {
  const candidate = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  }).find((offered) => offered.actionId === actionId)!;
  return scoreProjectForCandidate(
    input,
    candidate,
    undefined,
    undefined,
    false,
    false,
  )[0]!;
}

function lastClick(options: {
  name: string;
  credits?: number;
  corpScoreAgendas?: number;
  iceDefinitionId?: number;
  singlePointScore?: boolean;
}) {
  const game = agendaRiskFixture({
    ...options,
    agendaCount: 6,
    handIceCount: 0,
    credits: options.credits ?? 12,
    ...(options.singlePointScore
      ? {
          additionalCorpCards: [
            { definitionId: 401, zone: "scoreArea" as const },
          ],
        }
      : {}),
  });
  game.installIce();
  game.perform("gain_credit");
  expect(game.view().own.clicks).toBe(1);
  const input = game.input();
  const install = input.legalActions.find(
    (action) =>
      action.payload?.placement === "root" && action.payload.serverId === "r1",
  )!;
  return { game, input, install };
}

afterEach(resetResidentPlanPortfolioMemory);

it.each([0, 1, 2, 3])(
  "installs on the last click and completes the native score under the same owner from %i scored agendas",
  (corpScoreAgendas) => {
    const { game, input, install } = lastClick({
      name: `last-click-native-${corpScoreAgendas}`,
      corpScoreAgendas,
    });
    const signal = project(input, install.actionId);
    expect(
      corpScoringProtectionAssessment(signal.protectionNeed),
    ).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
      totalSelectedAgendaPointCost: 0,
      protection: {
        runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
      },
    });
    expect(signal).toMatchObject({
      feasible: true,
      terminalScore: corpScoreAgendas === 3,
      sameTurnCloseout: false,
    });
    const initial = structuredClone(game.state);
    const chosen = game.decide();
    expect(chosen.action.actionId, JSON.stringify(chosen.trace)).toBe(
      install.actionId,
    );
    expect(chosen.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
    expect(chosen.trace.leafExecutorInstanceId).toBe(
      chosen.trace.rootPlanInstanceId,
    );
    expect(chosen.trace.route).toMatchObject({
      actionId: install.actionId,
      stateVersion: input.playerView.stateVersion,
    });
    const parent = chosen.trace.rootPlanInstanceId;
    expect(
      residentPlanPortfolioSnapshot(chosen.input)?.instances.find(
        (instance) => instance.instanceId === parent,
      )?.moduleState,
    ).toMatchObject({ signal: { feasible: true } });
    game.apply(chosen.action, chosen.decision.selectedChoices);
    expect(game.state.corp.clicks).toBe(0);
    expect(game.state.corp.scoreArea).not.toContain(install.source);
    game.nextCorpTurn();
    for (const type of [
      "advance_card",
      "advance_card",
      "advance_card",
      "score_agenda",
    ]) {
      const step = game.decide();
      expect(step.action).toMatchObject({ type, source: install.source });
      expect(step.trace.rootPlanInstanceId).toBe(parent);
      game.apply(step.action, step.decision.selectedChoices);
    }
    expect(game.view().own.agendaPoints).toBe(corpScoreAgendas * 2 + 2);
    expect(game.state.corp.scoreArea).toContain(install.source);
    const replay = replayEvents(
      initial,
      game.state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (!replay.ok) throw new Error("Native score replay rejected");
    expect(hashState(replay.state)).toBe(hashState(game.state));
  },
);

it("does not claim a winning protected last-click route when its native rez consumes the needed agenda point", () => {
  const { game, input, install } = lastClick({
    name: "last-click-native-point-rez",
    corpScoreAgendas: 2,
    singlePointScore: true,
    iceDefinitionId: 15,
  });
  expect(game.view().own.agendaPoints).toBe(5);
  const signal = project(input, install.actionId);
  expect(corpScoringProtectionAssessment(signal.protectionNeed)).toMatchObject({
    knowledge: "known",
    fundedProtection: true,
    agendaPointsAfterDefense: 4,
    totalSelectedAgendaPointCost: 1,
  });
  expect(signal.feasible).toBe(false);
  expect(game.decision().decision.actionId).not.toBe(install.actionId);
});

it("retains the full score funding gap while admitting separately funded last-click safekeeping", () => {
  const { game, input, install } = lastClick({
    name: "last-click-native-unfunded",
    credits: 1,
  });
  const signal = project(input, install.actionId);
  expect(corpScoringProtectionAssessment(signal.protectionNeed)).toMatchObject({
    knowledge: "known",
    fundedProtection: false,
    totalScoreReserveCredits: 3,
  });
  expect(signal.feasible).toBe(false);
  // Ordinary staging can remain useful; it does not certify the funded score.
  expect(signal.fundingGap).toBeGreaterThan(0);
  const actual = game.decision();
  expect(actual.decision.actionId).toBe(install.actionId);
  expect(
    actual.decision.decisionDebug?.planFirstDecision?.selectedPlan
      ?.evidenceCodes,
  ).toContain("corp_agenda_safekeeping_native_exposure_reduced");
  const root = residentPlanPortfolioSnapshot(input)!.instances.find(
    (p) =>
      p.instanceId ===
      actual.decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
  )!;
  expect(root.moduleState).toMatchObject({
    kind: "score",
    signal: {
      agendaInstanceId: install.source,
      serverId: "r1",
      protectionNeed: {
        baseline: { fundedProtection: true, totalScoreReserveCredits: 0 },
      },
    },
  });
  const placed = applyAction(game.state, {
    matchId: game.state.matchId,
    side: "corp",
    actionId: install.actionId,
    clientKnownStateVersion: game.state.stateVersion,
  });
  if (!placed.ok) throw Error(JSON.stringify(placed.error));
  expect(placed.state.cardInstances[install.source]!.zone).toMatchObject({
    side: "corp",
    zone: "serverRoot",
    serverId: "r1",
  });
  expect(placed.state.corp.clicks).toBe(0);
  expect(validateGameState(placed.state)).toEqual({ ok: true, errors: [] });
  const replay = replayEvents(
    game.state,
    placed.state.eventLog.slice(game.state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(placed.state));
});

it.each(["unknown_horizon", "stale_horizon", "insufficient_horizon"])(
  "does not authorize a last-click route with %s",
  (kind) => {
    const { input, install } = lastClick({
      name: `last-click-contract-${kind}`,
    });
    // Deliberately corrupt the current offered contract; this is a rejection
    // test, not a purported native projection for a changed historical state.
    const payload = install.payload!;
    if (kind === "unknown_horizon")
      payload.agendaInstallScoreHorizonQuoteComplete = false;
    if (kind === "stale_horizon")
      payload.agendaInstallScoreHorizonQuoteExpiresAtStateVersion =
        input.playerView.stateVersion - 1;
    if (kind === "insufficient_horizon")
      payload.agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks = 2;
    expect(project(input, install.actionId).feasible).toBe(false);
  },
);
