import { getLegalActions, quoteCorpScoreDevelopment } from "@netgrid/engine";
import { afterEach, expect, it } from "vitest";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { agendaRiskFixture } from "./agenda-risk.native.test-support";
import { expectScoreCheckpointReplay } from "./score-checkpoint.native.test-support";
import { sanitizeCorpScoreDevelopmentQuote } from "./score-development-quote";

afterEach(resetResidentPlanPortfolioMemory);

it.each([2, 3])(
  "keeps the plain advance forecast off a same-turn accelerator route with %i scored agendas",
  (scored) => {
    const game = agendaRiskFixture({
      name: "same-turn-score-development-" + scored,
      agendaDefinitionId: 418,
      credits: 7,
      corpScoreAgendas: scored,
      handIceCount: 1,
      additionalCorpCards: [{ definitionId: 516, zone: "hq" }],
    });
    const initial = game.state;
    const { action, trace } = game.decide();
    expect(action.type).toBe("install_card");
    expect(action.corpScoreDevelopmentQuote).toMatchObject({
      complete: true,
      steps: ["advance_agenda", "advance_agenda"],
      outcome: { kind: "conditional_next_corp_turn" },
    });
    expect(trace.selectedPlan?.evidenceCodes).toContain(
      "corp_same_turn_score_conversion:install_score_target",
    );
    const line = trace.turnPlanning!.selectedLine;
    expect(line.scoreDevelopment).toBeUndefined();
    game.apply(action);
    for (const type of [
      "play_operation",
      "resolve_choice",
      "advance_card",
      "score_agenda",
    ]) {
      const step = game.decide();
      expect(step.action.type).toBe(type);
      game.apply(step.action, step.decision.selectedChoices);
    }
    expect(game.state.corp.scoreArea).toContain(action.source);
    expect(game.state.corp.credits).toBe(1);
    expectScoreCheckpointReplay(initial, game.state);
  },
);

it("does not turn a conditional agenda forecast into a score after the Runner steals it", () => {
  const game = agendaRiskFixture({ name: "stolen-score-development" });
  const initial = game.state;
  const agendaId = game
    .view()
    .own.gripOrHq.find((card) => card.type === "agenda")!.instanceId;
  const install = game
    .input()
    .legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.source === agendaId &&
        a.payload?.serverId === "new_remote",
    )!;
  const quote = install.corpScoreDevelopmentQuote;
  expect(quote).toMatchObject({
    complete: true,
    after: { agendaPoints: 0 },
    outcome: { kind: "conditional_next_corp_turn" },
  });
  if (!quote?.complete) throw Error("missing development");
  game.apply(install);
  for (const step of quote.steps) {
    expect(step).toBe("advance_agenda");
    game.perform("advance_card", (action) => action.source === agendaId);
  }
  game.perform("end_turn");
  game.perform(
    "start_run",
    (action) => action.payload?.serverId === quote.serverId,
    "runner",
  );
  game.perform("access_card", () => true, "runner");
  game.perform("steal_agenda", () => true, "runner");
  game.perform("end_turn", () => true, "runner");
  game.perform("mandatory_draw");
  expect(game.state.runner.scoreArea).toContain(agendaId);
  expect(
    game
      .input()
      .legalActions.some(
        (a) =>
          a.source === agendaId && a.corpScoreDevelopmentQuote !== undefined,
      ),
  ).toBe(false);
  expect(game.view().own.agendaPoints).toBe(0);
  expectScoreCheckpointReplay(initial, game.state);
});

it("stops the next-turn projection when R&D cannot supply the mandatory draw", () => {
  const game = agendaRiskFixture({ name: "deckout-score-development" });
  const state = structuredClone(game.state);
  for (const id of state.corp.rd) {
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    state.corp.archives.push(id);
  }
  state.corp.rd = [];
  const agendaId = game
    .view()
    .own.gripOrHq.find((card) => card.type === "agenda")!.instanceId;
  const install = getLegalActions(state, "corp").find(
    (action) =>
      action.type === "install_card" &&
      action.source === agendaId &&
      action.payload?.serverId === "new_remote",
  )!;
  const quote = quoteCorpScoreDevelopment(state, install);
  expect(quote).toMatchObject({
    complete: true,
    outcome: { kind: "revalidate", reason: "unproved_next_turn" },
    after: { agendaPoints: 0 },
  });
  expect(() =>
    sanitizeCorpScoreDevelopmentQuote({
      ...install,
      corpScoreDevelopmentQuote: {
        ...quote!,
        stateVersion: state.stateVersion - 1,
      },
    }),
  ).toThrow("corp_score_development_quote_binding_invalid");
});

it("budgets a native credit action after the Runner response and rebinds the winning score", () => {
  const game = agendaRiskFixture({
    name: "funded-next-turn-score-development",
    credits: 2,
    corpScoreAgendas: 3,
  });
  const initial = game.state;
  const agendaId = game
    .view()
    .own.gripOrHq.find((card) => card.type === "agenda")!.instanceId;
  const install = game
    .input()
    .legalActions.find(
      (action) =>
        action.type === "install_card" &&
        action.source === agendaId &&
        action.payload?.serverId === "new_remote",
    )!;
  expect(install.corpScoreDevelopmentQuote).toMatchObject({
    complete: true,
    steps: ["advance_agenda", "advance_agenda"],
    after: { advancement: 2, clicks: 0, credits: 0, agendaPoints: 6 },
    outcome: {
      kind: "conditional_next_corp_turn",
      advancementRemaining: 1,
      creditClicks: 1,
      flexibleClicks: 3,
      minimumOpeningCredits: 0,
    },
  });
  const reserved = structuredClone(game.state);
  const grantSource = reserved.corp.scoreArea[0]!;
  reserved.corp.credits += 3;
  reserved.corpTemporaryInstallRezCredits = {
    sourceCardInstanceId: grantSource,
    sourceDefinitionId: reserved.cardInstances[grantSource]!.definitionId,
    remaining: 3,
    usableFor: "corp_install_or_rez",
    returnUnusedAtTurnEnd: true,
  };
  expect(quoteCorpScoreDevelopment(reserved, install)).toMatchObject({
    complete: true,
    after: { credits: 3, liquidCredits: 0 },
    outcome: { kind: "conditional_next_corp_turn", creditClicks: 1 },
  });
  game.apply(install);
  game.perform("advance_card", (action) => action.source === agendaId);
  game.perform("advance_card", (action) => action.source === agendaId);
  game.nextCorpTurn();
  expect(
    getLegalActions(game.state, "corp").some(
      (action) => action.type === "advance_card" && action.source === agendaId,
    ),
  ).toBe(false);
  game.perform("gain_credit");
  const advance = game
    .input()
    .legalActions.find(
      (action) => action.type === "advance_card" && action.source === agendaId,
    )!;
  expect(advance.corpScoreDevelopmentQuote).toMatchObject({
    complete: true,
    actionId: advance.actionId,
    stateVersion: game.state.stateVersion,
    steps: ["score_agenda"],
    outcome: { kind: "scored", wins: true },
  });
  game.apply(advance);
  game.perform("score_agenda", (action) => action.source === agendaId);
  expect(game.state.winner).toBe("corp");
  expectScoreCheckpointReplay(initial, game.state);
});
