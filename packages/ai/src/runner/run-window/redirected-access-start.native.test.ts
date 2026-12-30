import { afterEach, expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type DeckDefinition,
  type GameState,
} from "@netgrid/shared";
import {
  apply,
  installRunnerProgramForTest,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { applyNativeAuditAction } from "../../test-fixtures/runner-plan-audit.test-support";
import { currentRedirectedAccessStart } from "./redirected-access-start";

afterEach(resetResidentPlanPortfolioMemory);
const deck: DeckDefinition = {
  ...ORIGINALSET_DEFAULT_DECKS.runner,
  id: "synthetic-redirected-access",
  cards: [
    ...ORIGINALSET_DEFAULT_DECKS.runner.cards.filter(
      (c) => ![274, 200].includes(c.id),
    ),
    { id: 274, quantity: 1 },
    { id: 200, quantity: 1 },
  ],
};
function inputFor(state: GameState) {
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: deck.id,
      cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
    },
  });
}
function fixture(redirect: boolean, protectArchives = false) {
  // Synthetic initial board, then native install, run, access-start and replay.
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: redirect ? "redirected-access-start" : "ordinary-access-start",
      runnerDeck: deck,
      corpDeck: ORIGINALSET_DEFAULT_DECKS.corp,
    }),
  );
  state.runner.credits = 4;
  const shredder = installRunnerProgramForTest(state, 274);
  const mole = moveRunnerCardToGrip(state, 200);
  if (protectArchives) putCorpIceOnServer(state, "archives", 473);
  const initial = structuredClone(state);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === mole,
  );
  const start = getLegalActions(state, "runner").find((a) =>
    redirect
      ? a.type === "activated_card_ability" && a.source === shredder
      : a.type === "start_run" && a.payload?.serverId === "hq",
  )!;
  expect(start).toBeDefined();
  state = applyNativeAuditAction(state, start);
  if (protectArchives) return { state, initial, mole };
  expect(state.timingPoint).toBe("game.checkpoint");
  expect(state.run?.attackedServerId).toBe(redirect ? "archives" : "hq");
  expect(state.run?.accessCount).toBe(1);
  expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain("HQ Mole");
  return { state, initial, mole };
}
it.each([true, false])(
  "binds the current HQ access destination, not the physical path (redirect=%s)",
  (redirect) => {
    let { state, initial, mole } = fixture(redirect);
    const input = inputFor(state);
    expect(currentRedirectedAccessStart(input)?.serverId).toBe(
      redirect ? "hq" : undefined,
    );
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action.source).toBe(mole);
    const root = residentPlanPortfolioSnapshot(input)!.rootForegroundInstanceId;
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.convert_run_window");
    expect({
      credits: action.costs.reduce((sum, cost) => sum + (cost.credits ?? 0), 0),
      clicks: action.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0),
      otherCosts: action.costs.flatMap(({ credits, clicks, ...other }) =>
        Object.values(other).filter((value) => value !== undefined),
      ),
    }).toEqual({ credits: 4, clicks: 0, otherCosts: [] });
    state = applyNativeAuditAction(state, action, decision.selectedChoices);
    expect(state.runner.credits).toBe(0);
    expect(state.runner.heap).toContain(mole);
    expect(state.run?.attackedServerId).toBe(redirect ? "archives" : "hq");
    expect(state.run?.accessCount).toBe(3);
    const next = inputFor(state);
    const finish = chooseAiAction(next);
    const continuation = next.legalActions.find(
      (a) => a.actionId === finish.actionId,
    )!;
    expect(continuation.type).toBe("continue_run");
    expect(continuation.payload?.serverId).toBe("hq");
    expect(residentPlanPortfolioSnapshot(next)!.rootForegroundInstanceId).toBe(
      root,
    );
    state = applyNativeAuditAction(state, continuation, finish.selectedChoices);
    expect(state.run?.breach?.serverId).toBe("hq");
    expect(
      state.run?.breach?.queue.filter((c) => c.zone === "hq"),
    ).toHaveLength(3);
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  },
);
it("fails closed for mismatched redirect facts and retains unrelated-window semantics", () => {
  const { state } = fixture(true);
  const native = inputFor(state);
  const before = JSON.stringify(native);
  for (const defect of [
    "wrong_target",
    "stale_version",
    "foreign_source",
    "wrong_position",
    "duplicate_continue",
    "foreign_ability",
    "unrelated_offer",
  ] as const) {
    const bad = structuredClone(native);
    const continuation = bad.legalActions.find(
      (a) => a.type === "continue_run",
    )!;
    const ability = bad.legalActions.find(
      (a) => a.type === "activated_card_ability",
    )!;
    switch (defect) {
      case "wrong_target":
        continuation.payload!.serverId = "archives";
        break;
      case "stale_version":
        continuation.expiresAtStateVersion -= 1;
        break;
      case "foreign_source":
        ability.source = "foreign-card";
        break;
      case "wrong_position":
        bad.playerView.run!.position = { kind: "server", serverId: "rd" };
        break;
      case "duplicate_continue":
        bad.legalActions.push({
          ...continuation,
          actionId: "foreign-continue",
        });
        break;
      case "foreign_ability":
        ability.abilityRef!.sourceAbilityId += 1;
        break;
      case "unrelated_offer":
        bad.legalActions.push({
          ...continuation,
          type: "gain_credit",
          actionId: "foreign-offer",
        });
        break;
    }
    expect(() => currentRedirectedAccessStart(bad), defect).toThrow(
      /step_target_mismatch/,
    );
  }
  const otherWindow = structuredClone(native);
  otherWindow.playerView.timingPoint = "run.jack_out_window";
  expect(currentRedirectedAccessStart(otherWindow)).toBeUndefined();
  expect(JSON.stringify(native)).toBe(before);
});

it("does not retarget an actual approach to Archives ICE before the HQ breach", () => {
  const { state } = fixture(true, true);
  expect(state.timingPoint).toBe("run.approach_ice");
  expect(state.run?.position?.kind).toBe("ice");
  expect(state.run?.attackedServerId).toBe("archives");
  expect(state.run?.accessServerOverride).toBe("hq");
  expect(currentRedirectedAccessStart(inputFor(state))).toBeUndefined();
});
