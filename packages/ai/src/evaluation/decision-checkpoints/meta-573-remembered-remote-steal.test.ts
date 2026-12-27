import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { reconstructBeliefState } from "../../belief-state";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import {
  runnerTerminalRemoteLastChanceKnownPathFundingGap,
  runnerTerminalRemoteContestIsDirectlyMandatory,
} from "../../runner/remote-contest/remote-contest-admission";
import { evaluateKnownRemoteAccessPayoff } from "../../known-remote-access-payoff";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
afterEach(resetResidentPlanPortfolioMemory);
function rememberedRun(input: AiDecisionInputWithDeckCapabilities) {
  const basic = input.legalActions.find(
    (a) =>
      a.type === "start_run" &&
      a.source === "basic_action" &&
      a.payload?.serverId === "r3",
  )!;
  expect(basic).toMatchObject({
    costs: [{ clicks: 1 }],
    expiresAtStateVersion: input.playerView.stateVersion,
  });
  return evaluateRunnerRunTargets({ input }).find(
    (t) => t.actionId === basic.actionId,
  )!;
}
function fixture() {
  const f = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta573-r3-g34d371.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  assertReplayFacts(f.validation);
  return f;
}
it("quotes the self-steal price of the still valid reconcealed agenda memory", () => {
  const { input } = fixture();
  expect(
    input.playerView.servers.find((s) => s.id === "r3")!.root[0]!.known,
  ).toBe(false);
  expect(
    reconstructBeliefState(input).runnerOpponentModel!.knownPositionMemory,
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        zone: "r3",
        positionKey: "root:0",
        definitionId: 62,
      }),
    ]),
  );
  const p = evaluateKnownRemoteAccessPayoff(input, "r3");
  expect(p).toMatchObject({
    payoff: "agenda",
    contestable: false,
    accessDecision: "defer_until_funded",
    declineReason: "insufficient_credits",
  });
  expect(p.evidence).toContain("known_remote_agenda_steal_cost:2");
});
it("funds the exact remembered remote before repeating its native unpaid terminal run", () => {
  const f = fixture(),
    input = f.input;
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    f.runtime,
  );
  const before = JSON.stringify(input),
    d = chooseAiAction(input);
  expect(JSON.stringify(input)).toBe(before);
  const { root, executor, action, plan } = expectCurrentPlanBinding(input, d, {
    root: "runner.contest_remote",
    executor: "runner.economy",
    target: { kind: "server", id: "r3" },
  });
  expect(action).toMatchObject({
    type: "gain_credit",
    source: "basic_action",
    costs: [{ clicks: 1 }],
  });
  expect(executor.parentNeedId).toBeDefined();
  expect(root.openNeedIds).toContain(executor.parentNeedId);
  expect(plan.selectedStep?.needId).toBe(executor.parentNeedId);
  expect(executor).toMatchObject({
    parentInstanceId: root.instanceId,
    moduleState: {
      need: {
        needId: executor.parentNeedId,
        parentPlanInstanceId: root.instanceId,
        driver: {
          kind: "contest",
          targetId: "r3",
          reasonCode: "terminal_remote_last_chance_known_path_funding",
        },
        targetCredits: 2,
        currentCreditsAtRevalidation: 1,
        gap: 1,
      },
    },
  });
});
it("does not invent a remembered self-cost after removing its actual observation", () => {
  const { input } = fixture();
  input.eventTail = [];
  input.playerView.publicEvents = [];
  expect(evaluateKnownRemoteAccessPayoff(input, "r3").payoff).toBe("unknown");
});

it.each(["unknown_ice", "lethal", "not_terminal"] as const)(
  "rejects the exceptional whole-route funding with %s evidence",
  (variant) => {
    const { input } = fixture();
    if (variant === "lethal")
      input.playerView.own.gripOrHq = input.playerView.own.gripOrHq.slice(0, 1);
    if (variant === "not_terminal") {
      input.playerView.own.agendaPoints = 0;
      input.playerView.opponent.agendaPoints = 0;
    }
    const target = rememberedRun(input);
    if (variant === "unknown_ice") target.routeQuote!.unknownIceCount = 1;
    expect(
      runnerTerminalRemoteLastChanceKnownPathFundingGap(input, target),
    ).toBeUndefined();
    expect(runnerTerminalRemoteContestIsDirectlyMandatory(input, target)).toBe(
      false,
    );
  },
);
it("retains the already funded nonlethal terminal contest instead of further credit or hand preparation", () => {
  const f = fixture(),
    input = f.input;
  input.playerView.own.credits = 2;
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    f.runtime,
  );
  const target = rememberedRun(input);
  expect(target.routeQuote!.fundingGap).toBe(0);
  expect(runnerTerminalRemoteContestIsDirectlyMandatory(input, target)).toBe(
    true,
  );
  const before = JSON.stringify(input),
    d = chooseAiAction(input);
  expect(JSON.stringify(input)).toBe(before);
  const { root, executor, action } = expectCurrentPlanBinding(input, d, {
    root: "runner.contest_remote",
    target: { kind: "server", id: "r3" },
  });
  expect(executor.instanceId).toBe(root.instanceId);
  expect(action.actionId).toBe(target.actionId);
});
