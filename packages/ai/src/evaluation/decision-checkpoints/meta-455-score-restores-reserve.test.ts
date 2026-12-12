import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { expect, it } from "vitest";

import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
const first = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-455-r8-g3-d414.json",
    import.meta.url,
  ),
);
const repeated = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-455-r8-g3-d459.json",
    import.meta.url,
  ),
);
const installed = readCompactReplay(
  new URL(
    "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-455-fix8-g1-d415.json",
    import.meta.url,
  ),
);

it.each([
  [414, first],
  [459, repeated],
] as const)(
  "completes the funded score that restores next-window rez cash (D%s)",
  (_d, checkpoint) => {
    const { input, runtime } = structuredClone(checkpoint);
    resetResidentPlanPortfolioMemory();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    restoreResidentPlanPortfolioMemorySnapshot(
      input,
      runtime.residentPlanPortfolio!,
    );
    const decision = chooseAiAction(input);
    const { action, executor } = expectCurrentPlanBinding(input, decision, {
      root: "corp.score_agenda",
      executor: "corp.score_agenda",
    });
    const project = readyProject(runtime);
    expect(executor.instanceId).toBe(project.instanceId);
    expect(action).toMatchObject({
      type: "install_card",
      source: project.signal.agendaInstanceId,
      payload: { cardId: project.signal.agendaInstanceId, serverId: "r1" },
    });
  },
);

import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import type { CorpGenericDefenseSignal } from "../../plans/corp-defense-contracts";
import { corpScoreRestoresRezReserveBeforeRunnerTurn } from "../../corp/score/score-reserve-restoration";
import { corpDefenseReserveNeeds } from "../../corp/defense/corp-defense-funding-facts";
function readyProject(runtime: AiRuntimeCheckpointV1) {
  const portfolio = runtime.residentPlanPortfolio;
  if (!portfolio) throw Error("Missing captured score portfolio");
  const ready = portfolio.instances
    .filter(
      (p) => p.moduleId === "corp.score_agenda" && p.viability === "ready",
    )
    .map((p) => ({
      instanceId: p.instanceId,
      signal: (p.moduleState as { signal: CorpScoreProjectSignal }).signal,
    }))
    .filter(
      (p) =>
        p.signal.agendaDefinitionId === 415 &&
        p.signal.serverId === "r1" &&
        p.signal.feasible,
    );
  expect(ready).toHaveLength(1);
  expect(ready[0]!.signal.agendaInstanceId).toBeDefined();
  return { ...ready[0]!, portfolio };
}
function facts() {
  const input = structuredClone(first.input);
  const { signal, portfolio } = readyProject(first.runtime);
  const project = structuredClone(signal);
  const defense = structuredClone(
    portfolio.instances.find((x) => x.moduleId === "corp.defend_servers")!
      .moduleState,
  ) as unknown as { signals: CorpGenericDefenseSignal[] };
  return { input, project, reserve: defense.signals[0]! };
}
it("requires the complete score cost now and restores the exact next-window reserve", () => {
  const { input, project, reserve } = facts();
  expect(corpScoreRestoresRezReserveBeforeRunnerTurn(input, [project], 5)).toBe(
    true,
  );
  expect(corpScoreRestoresRezReserveBeforeRunnerTurn(input, [project], 6)).toBe(
    false,
  );
  const funding = input.legalActions
    .filter((a) => a.type === "activated_card_ability")
    .map((a) => a.actionId);
  expect(funding.length).toBeGreaterThan(0);
  expect(
    corpDefenseReserveNeeds(input, [reserve], funding, [], [project]),
  ).toEqual([]);
  expect(
    corpDefenseReserveNeeds(input, [reserve], funding, [], []),
  ).toHaveLength(1);
  reserve.rezReserveNeed = {
    ...reserve.rezReserveNeed!,
    observedAtStateVersion: reserve.rezReserveNeed!.observedAtStateVersion - 1,
  };
  expect(
    corpDefenseReserveNeeds(input, [reserve], funding, [], [project]),
  ).toHaveLength(1);
});
it.each([
  "cash",
  "clicks",
  "stale_cost",
  "stale_action",
  "wrong_timing",
  "expiring_credit_pool",
  "missing_action",
  "no_quote",
  "later_turn",
  "blocked",
  "pending_funding",
  "conditional_payout",
  "ability_income",
  "runner_window",
])("does not defer defense for an unproven score (%s)", (kind) => {
  const { input, project } = facts();
  if (kind === "cash") input.playerView.own.credits = 1;
  if (kind === "clicks") input.playerView.own.clicks = 2;
  if (kind === "stale_cost")
    project.sameTurnConversionResourceCost!.stateVersion--;
  if (kind === "stale_action")
    for (const a of input.legalActions) a.expiresAtStateVersion--;
  if (kind === "wrong_timing")
    for (const a of input.legalActions) a.timingPoint = "run.approach_ice";
  if (kind === "expiring_credit_pool")
    input.playerView.own.installRezOnlyCredits = input.playerView.own.credits;
  if (kind === "missing_action") project.actionIds = [];
  if (kind === "no_quote") delete project.sameTurnConversionProof;
  if (kind === "later_turn") project.sameTurnCloseout = false;
  if (kind === "blocked") project.feasible = false;
  if (kind === "pending_funding") project.fundingGap = 1;
  if (kind === "conditional_payout") project.agendaDefinitionId = 408;
  if (kind === "ability_income") project.agendaDefinitionId = 418;
  if (kind === "runner_window") input.playerView.activeSide = "runner";
  expect(corpScoreRestoresRezReserveBeforeRunnerTurn(input, [project], 4)).toBe(
    false,
  );
});

it("retains the complete cost certificate after installing the score target", () => {
  const input = structuredClone(installed.input);
  const runtime = structuredClone(installed.runtime);
  resetResidentPlanPortfolioMemory();
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    runtime,
  );
  restoreResidentPlanPortfolioMemorySnapshot(
    input,
    runtime.residentPlanPortfolio!,
  );
  const { action, executor } = expectCurrentPlanBinding(
    input,
    chooseAiAction(input),
    { root: "corp.score_agenda", executor: "corp.score_agenda" },
  );
  const project = readyProject(runtime);
  expect(action).toMatchObject({
    type: "advance_card",
    source: project.signal.agendaInstanceId,
  });
  expect(executor.instanceId).toBe(project.instanceId);
  expect(executor.moduleState).toMatchObject({
    signal: {
      sameTurnConversionResourceCost: {
        stateVersion: input.playerView.stateVersion,
        credits: 2,
        clicks: 2,
      },
    },
  });
});

import { corpInstalledScoreResourceCost } from "../../corp/score/score-reserve-restoration";
import { corpConditionalScoreCreditProfile } from "../../runtime/corp-canonical-credit-facts";

it("uses real conditional-card semantics in the payout contrast", () => {
  expect(corpConditionalScoreCreditProfile(408)).toMatchObject({
    threshold: 12,
  });
});
it.each([
  "current",
  "stale",
  "wrong_server",
  "wrong_agenda",
  "incomplete",
  "missing",
  "negative",
])("binds installed score costs to the exact Engine quote (%s)", (kind) => {
  const input = structuredClone(installed.input);
  const agenda = input.playerView.servers
    .find((s) => s.id === "r1")!
    .root.find(
      (c) =>
        c.instanceId ===
        readyProject(installed.runtime).signal.agendaInstanceId,
    )!;
  const q = agenda.scoreContinuationQuote!;
  if (!q.complete)
    throw new Error("Expected a complete installed score fixture quote");
  expect(q.creditsRequiredBeforeNextCorpTurn).toBe(1);
  if (kind === "stale") q.expiresAtStateVersion--;
  if (kind === "wrong_server") q.serverId = "rd";
  if (kind === "wrong_agenda") q.agendaCardId = "another_agenda";
  if (kind === "incomplete")
    agenda.scoreContinuationQuote = {
      ...q,
      complete: false,
      reason: "not_completable_next_corp_turn",
    };
  if (kind === "missing") delete agenda.scoreContinuationQuote;
  if (kind === "negative")
    Object.assign(q, { advancementCreditCostPerCounter: -1 });
  const cost = corpInstalledScoreResourceCost(input, agenda, "r1");
  if (kind === "current")
    expect(cost).toEqual({
      stateVersion: input.playerView.stateVersion,
      credits: 2,
      clicks: 2,
    });
  else expect(cost).toBeUndefined();
});
