import { afterEach, expect, it } from "vitest";
import { createGameAfterSetup, getLegalActions } from "@netgrid/engine";
import { buildEngineDeck } from "@netgrid/decks";
import { standardSnapshot } from "./rd-express.test-support";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import {
  apply,
  assertReplay,
} from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  beginCorpObservation,
  observedCorpProbe,
} from "../plans/corp-decision-observation";
import { agendaRiskFixture } from "../corp/score/agenda-risk.native.test-support";
import { requireCorpDomain } from "./corp-ice-competition";
import { priorityCause } from "./corp-priority-explanation";

afterEach(resetResidentPlanPortfolioMemory);

function inspect(game: ReturnType<typeof agendaRiskFixture>) {
  const strategy = observedCorpProbe(beginCorpObservation(game.input()));
  const step = game.decide({ strategy });
  const d = requireCorpDomain(strategy);
  const h = d.search.heads.find((h) => h.candidate === d.search.selected)!;
  const version = step.input.playerView.stateVersion;
  expect(h.actionId).toBe(step.action.actionId);
  return { d, h, step, read: () => priorityCause(d, h, version) };
}

it("binds a winning P1 to the advance of the protected winning agenda", () => {
  const game = agendaRiskFixture({
    name: "priority-win",
    credits: 20,
    agendaCount: 4,
    corpScoreAgendas: 3,
    handIceCount: 0,
  });
  game.installIce();
  game.perform(
    "install_card",
    (a) => a.payload?.placement === "root" && a.payload.serverId === "r1",
  );
  game.perform("gain_credit");
  game.nextCorpTurn();
  const { h, step, read } = inspect(game);
  expect(h.priority).toBe("P1");
  expect(step.action.type).toBe("advance_card");
  expect(read()).toMatchObject({ category: "win", reason: "win", fort: "r1" });
  game.apply(step.action);
  for (const type of ["advance_card", "advance_card", "score_agenda"]) {
    const next = game.decide();
    expect(next.action.type).toBe(type);
    game.apply(next.action, next.decision.selectedChoices);
  }
  expect(game.state.winner).toBe("corp");
});

it("reports an unpaid obligation as a loss threat even at P1", () => {
  const game = agendaRiskFixture({
    name: "priority-debt",
    credits: 0,
    handIceCount: 0,
  });
  game.state.activeObligationDebtCount = 1;
  const { d, h, step, read } = inspect(game);
  expect(h.priority).toBe("P1");
  expect(step.action.type).toBe("gain_credit");
  expect(read()).toEqual({
    category: "loss",
    reason: "end_turn_payment",
    free: 0,
    due: 1,
  });
  d.resources.payment!.version++;
  expect(read).toThrow("obligation_binding");
  game.apply(step.action);
  game.perform("end_turn");
  expect(game.state.winner).toBeNull();
});

it.each([0, 2])(
  "preserves the last draw window even with %i counters on the agenda",
  (counters) => {
    const snapshot = standardSnapshot(
      "standard_proteus_corp_hidden_node_control_2026_05_25",
    );
    const start = createGameAfterSetup({
      seed: "hidden-node-prepared-defense",
      corpDeck: buildEngineDeck(snapshot),
    });
    const state = apply(
      start,
      getLegalActions(start, "corp").find((a) => a.type === "mandatory_draw")!,
    );
    RealEngineFixtureBuilder.forState(state)
      .withCorpHqSize(0)
      .withCorpRemoteRoot("r1", 117, 1, { faceup: true, rezzed: true })
      .withCorpIceOnServer("hq", 91)
      .withCorpRemoteRoot("r2", 64, counters)
      .withCorpCredits(10)
      .withRunnerCredits(0);
    state.corp.clicks = 2;
    for (const id of state.corp.rd.splice(1)) {
      state.corp.archives.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    }
    const input = buildAiDecisionInput(state, "corp", {
      difficulty: "hard",
      ownDeckSnapshot: snapshot,
    });
    const strategy = observedCorpProbe(beginCorpObservation(input));
    const choice = chooseAiAction(input, { corpAgendaProbe: { strategy } });
    const d = requireCorpDomain(strategy);
    const h = d.search.heads.find((h) => h.candidate === d.search.selected)!;
    const read = () => priorityCause(d, h, state.stateVersion);
    const action = input.legalActions.find(
      (a) => a.actionId === choice.actionId,
    )!;
    expect(action.actionId).toBe(h.actionId);
    expect(d.final.find((p) => p.project === h.rootKey)?.closeout).toBe(
      counters === 2,
    );
    expect(h.priority).toBe("P3");
    expect(action.type).toBe("advance_card");
    expect(read()).toMatchObject({
      category: "deadline",
      reason: "last_draw_window",
      origin: h.actionId,
    });
    const u = d.final.find((p) => p.project === h.rootKey)!.urgency!;
    u.causes[0]!.version++;
    expect(read).toThrow("score_binding");
    u.causes.length = 0;
    expect(read()).toEqual({
      category: "unproven",
      reason: "missing_evidence",
    });
    assertReplay(state, apply(state, action));
  },
);
