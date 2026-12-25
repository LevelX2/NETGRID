import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  buildMatchPlayerOffer,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { DeckDefinition, GameState } from "@netgrid/shared";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import {
  toRunnerTurnFromCorpMain,
  moveRunnerCardCopyToGrip,
  removeEverywhere,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { currentMaintenanceDiscountPreparations } from "../../actions/runner-normal-maintenance-preparation-facts";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";
import decks from "./fixtures/wartungsfenster-test-decks.json";

afterEach(resetResidentPlanPortfolioMemory);
const runnerDeck = {
  ...decks.decks.runner,
  cards: [
    ...decks.decks.runner.cards,
    ...[677, 710, 1219, 712]
      .filter((id) => !decks.decks.runner.cards.some((c) => c.id === id))
      .map((id) => ({ id, quantity: 1 })),
  ],
} as DeckDefinition;
const corpDeck = {
  ...decks.decks.corp,
  cards: [
    ...decks.decks.corp.cards.filter((c) => ![622, 1133, 729].includes(c.id)),
    ...[622, 1133, 729].map((id) => ({ id, quantity: 3 })),
  ],
} as DeckDefinition;
function execute(
  state: GameState,
  actionId: string,
  selectedChoices?: Record<string, unknown>,
) {
  const r = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!r.ok) throw Error(r.error.message);
  return r.state;
}
function fixture() {
  let state = createGameAfterSetup({
    seed: "maintenance-discount-native",
    runnerDeck,
    corpDeck,
  });
  const draw = getLegalActions(state, "corp").find(
    (a) => a.type === "mandatory_draw",
  )!;
  const r = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: draw.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!r.ok) throw Error(r.error.message);
  state = toRunnerTurnFromCorpMain(r.state);
  const b = RealEngineFixtureBuilder.forState(state)
    .withRunnerCredits(40)
    .withRunnerClicks(10)
    .withRunnerGripSize(0)
    .withCorpHqSize(0);
  for (const server of ["hq", "rd", "archives"] as const) {
    for (const definitionId of [622, 1133, 729]) {
      const entry = Object.entries(state.cardInstances).find(
        ([, c]) =>
          c.definitionId === definitionId && c.zone.zone !== "serverIce",
      );
      if (!entry) throw Error(`Missing distinct ICE ${definitionId}`);
      const [id, card] = entry;
      removeEverywhere(state, id);
      state.corp.servers.find((s) => s.id === server)!.ice.push(id);
      Object.assign(card, {
        zone: { side: "corp", zone: "serverIce", serverId: server },
        faceup: true,
        rezzed: true,
      });
    }
  }
  b.withCorpHqSize(3);
  const targets: string[] = [];
  for (const id of [710, 1219, 712]) {
    const source = moveRunnerCardCopyToGrip(state, id);
    state = execute(
      state,
      getLegalActions(state, "runner").find(
        (a) => a.type === "install_card" && a.source === source,
      )!.actionId,
    );
    targets.push(source);
  }
  for (const id of targets) state.cardInstances[id]!.maintenance = true;
  const source = moveRunnerCardCopyToGrip(state, 677);
  state.runner.credits = 20;
  state.runner.clicks = 5;
  return { state, source, targets };
}
function input(state: GameState) {
  const i = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "maintenance-discount-native",
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  Object.assign(i, buildAiDecisionInputDto(i));
  return i;
}
it("recognizes the maintenance function and installs it for a break-even paid useful three-receiver prefix", () => {
  const f = fixture(),
    before = structuredClone(f.state),
    i = input(f.state);
  const install = i.legalActions.find(
    (a) => a.type === "install_card" && a.source === f.source,
  )!;
  const options = currentMaintenanceDiscountPreparations(i, install)!;
  expect(
    options.some((o) =>
      o.creditsSaved === 3 &&
      o.repairTargetIds.length === f.targets.length &&
      f.targets.every((id) => o.repairTargetIds.includes(id)),
    ),
  ).toBe(true);
  const evaluation = evaluateRunnerHandDevelopment({ input: i }).find(
    (e) => e.cardInstanceId === f.source,
  )!;
  expect(evaluation.developmentRole).toBe("maintenance_support");
  expect(evaluation.installPreparation).toMatchObject({
    kind: "normal_maintenance_discount",
  });
  const d = chooseAiAction(i);
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  expect(
    d.actionId,
    JSON.stringify(d.decisionDebug?.planFirstDecision?.turnPlanning?.heads),
  ).toBe(install.actionId);
  expect(d.decisionDebug!.planFirstDecision!.selectedPlan!.moduleId).toBe(
    "runner.develop_board_and_hand",
  );
  let state = execute(f.state, d.actionId!, d.selectedChoices);
  // Controlled continuation of the quoted native normal-repair prefix: all
  // competing actions remain legal; only this continuation is not free AI choice.
  for (const id of f.targets) {
    const repair = getLegalActions(state, "runner").find(
      (a) => a.type === "repair_card" && a.source === id,
    )!;
    expect(repair.costs.reduce((n, c) => n + (c.credits ?? 0), 0)).toBe(1);
    state = execute(state, repair.actionId);
  }
  expect(state.runner.credits).toBe(15);
  expect(state.runner.clicks).toBe(1);
  expect(f.targets.every((id) => !state.cardInstances[id]!.maintenance)).toBe(
    true,
  );
  expect(
    JSON.stringify(buildMatchPlayerOffer(getPlayerView(before, "runner"))),
  ).not.toContain("discountOptions");
  // Continue the same explicitly controlled witness through a fresh native
  // run offer. The setup certifies a funded option, not the next free choice.
  const runAction = getLegalActions(state, "runner").find(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  )!;
  expect(runAction).toBeDefined();
  state = execute(state, runAction.actionId);
  expect(state.run).toBeDefined();
  expect(state.runner.clicks).toBe(0);
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
});
it.each(["one_receiver", "no_run_click", "unneeded_receiver"])(
  "does not buy an unproved discount setup: %s",
  (mode) => {
    const f = fixture();
    if (mode === "one_receiver")
      for (const id of f.targets.slice(1))
        delete f.state.cardInstances[id]!.maintenance;
    if (mode === "no_run_click") f.state.runner.clicks = 4;
    if (mode === "unneeded_receiver")
      for (const server of f.state.corp.servers)
        for (const id of server.ice)
          if (f.state.cardInstances[id]!.definitionId === 1133)
            f.state.cardInstances[id]!.definitionId = 622;
    const i = input(f.state),
      d = chooseAiAction(i);
    expect(
      i.legalActions.some(
        (a) => a.type === "install_card" && a.source === f.source,
      ),
    ).toBe(true);
    expect(
      i.legalActions.find((a) => a.actionId === d.actionId)?.source,
    ).not.toBe(f.source);
  },
);
it("fails closed on a shifted restoration target in the transported setup quote", () => {
  const f = fixture(),
    i = input(f.state),
    a = i.legalActions.find(
      (a) => a.source === f.source && a.type === "install_card",
    )!;
  const q = a.runnerNormalMaintenancePreparationQuote!;
  if (!q.complete) throw Error(q.reason);
  q.discountOptions![0]!.repairTargetIds[0] = f.source;
  expect(() => chooseAiAction(i)).toThrow("engine_quote_contract_failed");
});

it("fails closed when the canonical maintenance install loses its Engine quote", () => {
  const f = fixture(),
    i = input(f.state);
  const action = i.legalActions.find(
    (a) => a.source === f.source && a.type === "install_card",
  )!;
  delete action.runnerNormalMaintenancePreparationQuote;
  expect(() => chooseAiAction(i)).toThrow("engine_quote_contract_failed");
});
