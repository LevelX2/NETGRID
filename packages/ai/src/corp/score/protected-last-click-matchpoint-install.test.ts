import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";
import { scoreProjectForCandidate } from "./score-project-signals";

const actionId = "cc.c1h.r1.c1h";
const parent = "pf3b2cjmou6z1rf60x6n216pqd";

function fixture() {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-475-r2-g20-d355.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(Object.values(cp.validation).every((v) => v === true)).toBe(true);
  const input: AiDecisionInputWithDeckCapabilities = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  };
  return { cp, input };
}

function project(input: AiDecisionInputWithDeckCapabilities, id = actionId) {
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
  const candidate = candidates.find((c) => c.actionId === id)!;
  return scoreProjectForCandidate(
    input,
    candidate,
    undefined,
    undefined,
    false,
    false,
  )[0]!;
}

afterEach(resetResidentPlanPortfolioMemory);

it("admits a funded protected next-turn matchpoint install on the last click under its exact Score owner", () => {
  const { cp, input } = fixture();
  expect(input.playerView.own).toMatchObject({
    credits: 5,
    clicks: 1,
    agendaPoints: 5,
    stackOrRdCount: 7,
  });
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  const signal = project(input);
  expect(signal.protectionNeed?.baseline).toMatchObject({
    knowledge: "known",
    fundedProtection: true,
    totalSelectedAgendaPointCost: 0,
    protection: {
      runnerAccessSuccessProbability: { numerator: 0, denominator: 1 },
    },
  });
  expect(signal.feasible).toBe(true);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const result = chooseAiAction(input);
  expect(result.actionId).toBe(actionId);
  expect(result.fallbackUsed).toBe(false);
  const pf = result.decisionDebug?.planFirstDecision;
  expect(pf?.rootPlanInstanceId).toBe(parent);
  expect(pf?.leafExecutorInstanceId).toBe(parent);
  expect(pf?.route).toMatchObject({
    actionId,
    stateVersion: input.playerView.stateVersion,
  });
  expect(pf?.route?.stepId).toContain(parent);
  expect(
    residentPlanPortfolioSnapshot(input)?.instances.find(
      (i) => i.instanceId === parent,
    )?.moduleState,
  ).toMatchObject({
    signal: {
      terminalScore: true,
      feasible: true,
      routeAssessment: "corp_engine_certified_mature_remote_score_install",
    },
  });
});

it("does not claim matchpoint after the protection route consumes an agenda point", () => {
  const { input } = fixture();
  input.playerView.opponent.credits = 0;
  const signal = project(input, actionId.replace("r1", "r2"));
  expect(signal.protectionNeed?.baseline).toMatchObject({
    knowledge: "known",
    fundedProtection: true,
    agendaPointsAfterDefense: 4,
    totalSelectedAgendaPointCost: 1,
  });
  expect(signal).toMatchObject({
    feasible: false,
    routeAssessment: "corp_last_click_score_install_deferred",
  });
});

it.each([0, 1, 4])(
  "admits a funded next-turn score and retires its unready alternate target at %i points",
  (agendaPoints) => {
    const { cp, input } = fixture();
    input.playerView.own.agendaPoints = agendaPoints;
    const signal = project(input);
    expect(signal.protectionNeed?.baseline).toMatchObject({
      knowledge: "known",
      fundedProtection: true,
      preservesScoreCreditReserve: true,
      protection: { protectsScore: true },
    });
    expect(signal).toMatchObject({ feasible: true, terminalScore: false });
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      cp.runtime,
    );
    const before = JSON.stringify([
      input.playerView,
      input.legalActions,
      input.ownDeckSnapshot,
    ]);
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    expect(
      JSON.stringify([
        input.playerView,
        input.legalActions,
        input.ownDeckSnapshot,
      ]) === before,
    ).toBe(true);
    const portfolio = residentPlanPortfolioSnapshot(input)!;
    const sibling = portfolio.instances.find(
      (instance) => instance.dedupeKey === "agenda:c1h:r2",
    )!;
    expect(sibling).toMatchObject({
      openNeedIds: [],
      moduleState: {
        signal: {
          feasible: false,
          routeAssessment: "corp_ready_score_sibling_dominates_preparation",
        },
      },
    });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.parentInstanceId,
    ).not.toBe(sibling.instanceId);
    if (agendaPoints === 0) {
      expect(decision.actionId).toBe(actionId);
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        rootPlanInstanceId: parent,
        leafExecutorInstanceId: parent,
        selectedPlan: { moduleId: "corp.score_agenda" },
        route: { actionId, stateVersion: input.playerView.stateVersion },
      });
    }
    // Different agendas retain their own strategy. In particular, at four
    // points the five-advance agenda can win while this two-point score cannot.
  },
);

it("keeps the historical unfinished fort blocked despite its three-click next-turn horizon", () => {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-human-buchfuehrung-d74-fort-preparation.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(Object.values(cp.validation).every((value) => value === true)).toBe(
    true,
  );
  const input: AiDecisionInputWithDeckCapabilities = cp.input;
  const agendaInstall = input.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.payload?.serverId === "r1" &&
      input.playerView.own.gripOrHq.some(
        (card) =>
          card.instanceId === action.source && card.definitionId === 406,
      ),
  )!;
  const signal = project(input, agendaInstall.actionId);
  expect(signal.protectionNeed?.baseline).toMatchObject({
    knowledge: "known",
    protection: { protectsScore: false },
  });
  expect(signal.feasible).toBe(false);
});

it.each([
  "unfunded",
  "unknown_horizon",
  "stale_horizon",
  "insufficient_horizon",
  "unprotected",
])("retains the last-click guard for %s", (kind) => {
  const { input } = fixture();
  const payload = input.legalActions.find(
    (a) => a.actionId === actionId,
  )!.payload!;
  if (kind === "unfunded") input.playerView.own.credits = 2;
  if (kind === "unknown_horizon")
    payload.agendaInstallScoreHorizonQuoteComplete = false;
  if (kind === "stale_horizon")
    payload.agendaInstallScoreHorizonQuoteExpiresAtStateVersion =
      input.playerView.stateVersion - 1;
  if (kind === "insufficient_horizon")
    payload.agendaInstallScoreHorizonQuoteNextCorpTurnGuaranteedFlexibleClicks = 2;
  if (kind === "unprotected")
    input.playerView.servers.find((s) => s.id === "r1")!.ice = [];
  expect(project(input)).toMatchObject({
    feasible: false,
    routeAssessment: "corp_last_click_score_install_deferred",
  });
});
