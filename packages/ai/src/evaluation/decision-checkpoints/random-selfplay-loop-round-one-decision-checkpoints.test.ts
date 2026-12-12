import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import type { ScoreState } from "../../plans/corp-core-plan-contracts";
import { isRemoteServerId } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { applyAction, hashGameState } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";

import safeStagedScoreJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-loop-r1-01-safe-staged-score-d138.json";
import terminalRemoteContestJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-loop-r1-02-terminal-remote-contest-d240.json";
import terminalBrokerFundingJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-selfplay-loop-r1-03-terminal-broker-funding-d287.json";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("random standard selfplay loop round one", () => {
  it.each([
    [
      "finds effective protection for the bounded staged score line",
      safeStagedScoreJson,
    ],
    [
      "funds the uncertainty reserve for the reachable terminal remote",
      terminalRemoteContestJson,
    ],
    [
      "funds the terminal remote's visible Trace through its complete bank quote",
      terminalBrokerFundingJson,
    ],
  ])("%s", (_label, json) => {
    const checkpoint = fixture(json);
    const result = runAiDecisionCheckpoint(checkpoint);

    expect(result.ok, diagnostic(result)).toBe(true);
    expect(result.decision?.decisionDebug?.whyNot?.length).toBeGreaterThan(0);
    expect(
      result.decision?.decisionDebug?.detailSections?.some(
        (section) => section.id === "runtime_why_not",
      ),
    ).toBe(true);
    if (json === safeStagedScoreJson) {
      const { root, executor, action, plan } = expectCurrentPlanBinding(
        result.input,
        result.decision!,
        { root: "corp.score_agenda", executor: "corp.defend_servers" },
      );
      const project = (root.moduleState as ScoreState).signal;
      expect(project).toMatchObject({
        agendaDefinitionId: 421,
        protectionNeed: {
          targetServerId: project.serverId,
          observedAtStateVersion: result.input.playerView.stateVersion,
        },
      });
      expect(executor.parentNeedId).toBe(project.protectionNeed!.needId);
      expect(plan.selectedStep?.needId).toBe(project.protectionNeed!.needId);
      expect(action).toMatchObject({
        type: "draw_card",
        source: "basic_action",
        costs: [{ clicks: 1 }],
      });
      expect(result.decision!.evidence).toContain(
        `plan_assessment_evidence:score_plan_requires_effective_ice_draw:${project.projectId}:${project.serverId}`,
      );
      return;
    }
    const server = occupiedRemote(checkpoint);
    const { action } = expectCurrentPlanBinding(
      result.input,
      result.decision!,
      {
        root: "runner.contest_remote",
        executor:
          json === terminalBrokerFundingJson
            ? "runner.credit_bank"
            : "runner.economy",
        target: { kind: "server", id: server },
      },
    );
    if (json === terminalRemoteContestJson) {
      expect(action).toMatchObject({
        type: "gain_credit",
        source: "basic_action",
        costs: [{ clicks: 1 }],
      });
      expect(result.decision!.evidence).toContain(
        `plan_assessment_evidence:runner_run_support_terminal_uncertain_path_liquidity:${server}:1`,
      );
    }
    if (json === terminalBrokerFundingJson) {
      const run = basicRun(result.input, server);
      expect(
        evaluateRunnerRunTargets({ input: result.input }).find(
          (target) => target.actionId === run.actionId,
        ),
      ).toMatchObject({ visibleTraceTagHazardUnavoidable: true });
    }
  });

  it.each(["native", "low_cash_companion"] as const)(
    "keeps the Broker cash-out and actual funded run under their owners: %s",
    (variant) => {
      const checkpoint = fixture(terminalBrokerFundingJson);
      if (variant === "low_cash_companion") {
        checkpoint.engine.testOnlyGameState.runner.credits = 1;
        checkpoint.engine.testOnlyGameState.corp.credits = 0;
        checkpoint.source.kind = "synthetic_companion";
        checkpoint.engine.stateHash = hashGameState(
          checkpoint.engine.testOnlyGameState,
        );
      }
      const result = runAiDecisionCheckpoint(checkpoint);
      expect(result.ok, diagnostic(result)).toBe(true);

      expect(result.decision?.decisionDebug?.planKind).toBe(
        "runner.credit_bank",
      );
      expect(
        result.decision?.decisionDebug?.planFirstDecision?.route?.capabilityId,
      ).toBe("credit_bank_cash_out");
      const before = checkpoint.engine.testOnlyGameState;
      const paid = applyAction(before, {
        matchId: before.matchId,
        side: "runner",
        actionId: result.decision!.actionId!,
        clientKnownStateVersion: before.stateVersion,
      });
      expect(paid.ok).toBe(true);
      if (!paid.ok) throw Error(JSON.stringify(paid.error));
      expect(result.selectedAction).toMatchObject({
        costs: [{ clicks: 1 }],
        payload: { hostedCreditTakeMode: "all", hostedCreditTakeAmount: 6 },
      });
      expect(paid.state.runner.credits).toBe(before.runner.credits + 6);
      expect(paid.state.runner.clicks).toBe(before.runner.clicks - 1);
      const next = buildAiDecisionInput(paid.state, "runner", {
        ownDeckSnapshot: checkpoint.deckSnapshot,
        difficulty: "hard",
      });
      const decision = chooseAiAction(next);
      const server = occupiedRemote(checkpoint);
      const offer = basicRun(next, server);
      expect(decision.actionId).toBe(offer.actionId);
      expectCurrentPlanBinding(next, decision, {
        root: "runner.contest_remote",
        executor: "runner.contest_remote",
        target: { kind: "server", id: server },
      });
      const started = applyAction(paid.state, {
        matchId: paid.state.matchId,
        side: "runner",
        actionId: decision.actionId!,
        clientKnownStateVersion: paid.state.stateVersion,
      });
      if (!started.ok) throw Error(started.error.message);
      expect(started.state.run?.attackedServerId).toBe(server);
      expect(started.state.runner.clicks).toBe(paid.state.runner.clicks - 1);
    },
  );
});

function occupiedRemote(cp: AiDecisionCheckpointV1) {
  const targets = cp.engine.testOnlyGameState.corp.servers.filter(
    (s) => isRemoteServerId(s.id) && s.root.length > 0,
  );
  expect(targets).toHaveLength(1);
  return targets[0]!.id;
}
function basicRun(
  input: ReturnType<typeof runAiDecisionCheckpoint>["input"],
  server: string,
) {
  const runs = input.legalActions.filter(
    (a) => a.type === "start_run" && a.payload?.serverId === server,
  );
  expect(runs).toHaveLength(1);
  return runs[0]!;
}

function fixture(value: unknown): AiDecisionCheckpointV1 {
  return structuredClone(value) as AiDecisionCheckpointV1;
}

function diagnostic(
  result: ReturnType<typeof runAiDecisionCheckpoint>,
): string {
  return [
    result.code ?? "pass",
    result.message,
    result.selectedAction?.actionId ?? "no-action",
    result.decision?.reasonCode ?? "no-reason",
  ].join(" | ");
}
