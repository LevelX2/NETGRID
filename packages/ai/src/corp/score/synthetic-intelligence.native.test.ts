import { getPlayerView } from "@netgrid/engine";
import { afterEach, expect, it } from "vitest";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";
import { expectScoreCheckpointReplay } from "./score-checkpoint.native.test-support";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { corpSameTurnScoreConversionPaths } from "../../plans/tactical-plan-corp-score-conversion";
import { corpScorelineFeasibilityForDecisionInput } from "../../runtime/corp-scoreline-feasibility";
import { corpNextTurnScoreContinuationProjects } from "./score-project-signals";

afterEach(resetResidentPlanPortfolioMemory);

it("keeps Synthetic Intelligence as a protected next-turn score and later selects its real winning score", () => {
  const game = agendaRiskFixture({
    name: "synthetic-intelligence-native-ai",
    agendaDefinitionId: 1110,
    corpScoreAgendas: 3,
    credits: 30,
  });
  game.installIce("hq");
  game.installIce("rd");
  game.nextCorpTurn();
  game.installIce();
  game.nextCorpTurn();
  const initial = structuredClone(game.state);
  const agenda = game.view().own.gripOrHq.find((c) => c.definitionId === 1110)!;
  let input = game.input();
  const install = input.legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === agenda.instanceId &&
      a.payload?.serverId === "r1",
  )!;
  expect(install.corpScoreDevelopmentQuote).toMatchObject({
    complete: true,
    steps: ["advance_agenda", "advance_agenda"],
    outcome: { kind: "conditional_next_corp_turn", advancementRemaining: 0 },
    after: { agendaPoints: 6 },
  });
  expect(
    buildAiDecisionInputDto(input).legalActions.find(
      (a) => a.actionId === install.actionId,
    )?.payload,
  ).toMatchObject({
    agendaInstallScoreHorizonQuoteScoreTimingBlockedThisTurn: true,
  });
  expect(
    corpScorelineFeasibilityForDecisionInput(input)
      ?.currentTurnClosableActionIds,
  ).not.toContain(install.actionId);
  expect(
    corpSameTurnScoreConversionPaths(input).some(
      (p) => p.agendaCardId === agenda.instanceId,
    ),
  ).toBe(false);
  game.apply(install);
  for (let step = 0; step < 2; step++) {
    input = game.input();
    const advance = input.legalActions.find(
      (a) => a.type === "advance_card" && a.source === agenda.instanceId,
    )!;
    expect(advance.corpScoreDevelopmentQuote).toMatchObject({
      complete: true,
      outcome: { kind: "conditional_next_corp_turn", advancementRemaining: 0 },
    });
    expect(
      corpSameTurnScoreConversionPaths(input).some(
        (p) => p.agendaCardId === agenda.instanceId,
      ),
    ).toBe(false);
    const chosen = game.decide();
    expect(chosen.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
    expect(chosen.action.type).toBe("advance_card");
    expect(chosen.action.source).toBe(agenda.instanceId);
    game.apply(chosen.action, chosen.decision.selectedChoices);
  }
  input = game.input();
  const dto = buildAiDecisionInputDto(input);
  expect(
    dto.playerView.servers.find((s) => s.id === "r1")!.root[0]!
      .scoreContinuationQuote,
  ).toMatchObject({
    complete: true,
    remainingAdvancementCounters: 0,
    scoreTimingBlockedThisTurn: true,
  });
  expect(
    input.legalActions.some(
      (a) => a.type === "score_agenda" && a.source === agenda.instanceId,
    ),
  ).toBe(false);
  const continuation = corpNextTurnScoreContinuationProjects(input, []).find(
    (p) => p.agendaInstanceId === agenda.instanceId,
  );
  expect(continuation).toMatchObject({ sameTurnCloseout: false });
  expect(JSON.stringify(dto)).not.toContain("installedAtTurnSerial");
  expect(JSON.stringify(getPlayerView(game.state, "runner"))).not.toContain(
    "scoreTimingBlockedThisTurn",
  );
  game.nextCorpTurn();
  const chosen = game.decide();
  expect(chosen.trace.selectedPlan?.moduleId).toBe("corp.score_agenda");
  expect(chosen.action.type).toBe("score_agenda");
  expect(chosen.action.source).toBe(agenda.instanceId);
  game.apply(chosen.action, chosen.decision.selectedChoices);
  expect(game.state.winner).toBe("corp");
  expect(game.view().own.agendaPoints).toBe(8);
  expectScoreCheckpointReplay(initial, game.state);
}, 30000);
