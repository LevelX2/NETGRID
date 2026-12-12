import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expect, it } from "vitest";
import { applyAction } from "@netgrid/engine";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { corpFreeRezBoardCompanion } from "../corp-free-rez-board.test-support";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

function load(game: number, decision: number, credits?: number) {
  const { input, runtime } = readCompactReplay(
    new URL(
      `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-465-r1-g${game}-d${decision}.json`,
      import.meta.url,
    ),
  );
  if (credits !== undefined) input.playerView.own.credits = credits;
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  return input;
}

it.each([
  [20, 336],
  [40, 262],
])(
  "funds the composite hard ETR in the bound remote contest (game %i)",
  (g, d) => {
    const input = load(g, d),
      result = chooseAiAction(input);
    const pump = input.legalActions.find((a) => a.type === "pump_breaker")!;
    expect(result.actionId).toBe(pump.actionId);
    expect(result.fallbackUsed).toBe(false);
    expect(result.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: expectedPlanId("runner.contest_remote", "remote:r1"),
      route: {
        actionId: pump.actionId,
        stateVersion: input.playerView.stateVersion,
      },
    });
    expect(
      result.decisionDebug?.planFirstDecision?.portfolio.find(
        (instance) =>
          instance.instanceId ===
          result.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
      )?.moduleId,
    ).toBe("runner.convert_run_window");
  },
);

it("does not start four pumps without the full two-break budget", () => {
  const input = load(20, 336, 9),
    result = chooseAiAction(input);
  expect(result.actionId).toBe(
    input.legalActions.find((a) => a.type === "continue_run")!.actionId,
  );
  expect(result.fallbackUsed).toBe(false);
});

it("preserves the bound unknown-ICE reserve after the exact current payment", () => {
  const input = load(40, 262, 13),
    result = chooseAiAction(input);
  expect(result.actionId).toBe(
    input.legalActions.find((a) => a.type === "continue_run")!.actionId,
  );
  expect(result.fallbackUsed).toBe(false);
});

it("resolves the original mandatory placement without inventing a credit head", () => {
  const input = load(38, 353);
  expect(input.playerView.own.clicks).toBe(1);
  expect(input.legalActions.map((a) => a.type)).toEqual(["resolve_choice"]);
  const result = chooseAiAction(input);
  expect(result.actionId).toBe(currentOffer(input, "resolve_choice").actionId);
  expect(result.fallbackUsed).toBe(false);
  expect(result.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: currentOffer(input, "resolve_choice").actionId,
    stateVersion: 352,
  });
  expect(
    result.decisionDebug?.planFirstDecision?.portfolio.find(
      (instance) =>
        instance.instanceId ===
        result.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
    )?.moduleId,
  ).toBe("corp.defend_servers");
});

it("quotes and pays the exact printed X for the current central ICE conversion", () => {
  const { input, state } = corpFreeRezBoardCompanion(load(28, 164), 107);
  const action = input.legalActions.find(
    (a) =>
      a.type === "play_operation" &&
      a.source === "cnx" &&
      a.payload?.targetCardId === "cge" &&
      a.payload.xValue === 3,
  )!;
  expect(action).toMatchObject({
    type: "play_operation",
    source: "cnx",
    costs: [{ clicks: 1, credits: 3 }],
    payload: {
      xValue: 3,
      targetCardId: "cge",
    },
  });
  const candidate = buildActionSemanticCandidates({
    legalActions: input.legalActions,
  }).find((c) => c.actionId === action.actionId)!;
  expect(candidate.costProfile).toMatchObject({ creditCost: 3, clickCost: 1 });
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!applied.ok) throw new Error(applied.error.message);
  expect(applied.state.corp.credits).toBe(state.corp.credits - 3);
  expect(applied.state.cardInstances["cge"]).toMatchObject({
    rezzed: true,
    counters: { kludge: 3 },
  });
});
