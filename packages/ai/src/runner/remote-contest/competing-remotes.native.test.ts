import { expect, it, afterEach } from "vitest";
import { getPlayerView } from "@netgrid/engine";
import { chooseAiAction, releaseAiMatchRuntime } from "../../index";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import {
  applyNativeAuditAction,
  expectComparedRunnerActions,
  nativeRunnerAuditInput,
  nativeRunnerAuditState,
} from "../../test-fixtures/runner-plan-audit.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

function twoForts(visible: boolean) {
  const s = nativeRunnerAuditState();
  RealEngineFixtureBuilder.forState(s)
    .withRunnerGripSize(0)
    .withRunnerCredits(9)
    .withCorpRemoteRoot("r1", 415, 2, { faceup: visible })
    .withCorpRemoteRoot("r2", 426, 2, { faceup: visible });
  return s;
}

function comparedForts(input: ReturnType<typeof nativeRunnerAuditInput>) {
  const runs = ["r1", "r2"].map(
    (server) =>
      input.legalActions.find(
        (a) => a.type === "start_run" && a.payload?.serverId === server,
      )!,
  );
  const decision = chooseAiAction(input);
  const heads = expectComparedRunnerActions(
    decision,
    "runner.contest_remote",
    runs,
  );
  for (const head of heads)
    expect(head.assessment?.effectivePriorityClass).toBe("P2");
  return { runs, decision, heads };
}

it.each([true, false])(
  "compares both advanced forts, then accesses and steals only from the selected one (revealed %s)",
  (visible) => {
    const initial = twoForts(visible);
    const roots = ["r1", "r2"].map(
      (server) => initial.corp.servers.find((s) => s.id === server)!.root[0]!,
    );
    let firstTarget: string | undefined;
    for (const reverse of [false, true]) {
      const s = structuredClone(initial);
      releaseAiMatchRuntime(s.matchId);
      const input = nativeRunnerAuditInput(s);
      if (reverse) {
        input.legalActions = [...input.legalActions].reverse();
        input.playerView.legalActions = [
          ...input.playerView.legalActions,
        ].reverse();
      }
      const { runs, decision: d } = comparedForts(input);
      const { action, plan } = expectCurrentPlanBinding(input, d, {
        root: "runner.contest_remote",
        executor: "runner.contest_remote",
      });
      expect(runs).toContain(action);
      const target = String(action.payload?.serverId);
      if (reverse) expect(target).toBe(firstTarget);
      else firstTarget = target;
      const agenda = s.corp.servers.find((f) => f.id === target)!.root[0]!;
      const other = roots.find((id) => id !== agenda)!;
      let next = applyNativeAuditAction(s, action, d.selectedChoices);
      expect(next.run?.attackedServerId).toBe(target);
      for (const type of ["access_card", "steal_agenda"]) {
        const window = nativeRunnerAuditInput(next);
        const decision = chooseAiAction(window);
        const selected = window.legalActions.find(
          (a) => a.actionId === decision.actionId,
        )!;
        expect(selected.type).toBe(type);
        expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
          rootPlanInstanceId: plan.rootPlanInstanceId,
          selectedPlan: { moduleId: "runner.convert_run_window" },
          route: {
            actionId: selected.actionId,
            stateVersion: next.stateVersion,
          },
        });
        next = applyNativeAuditAction(next, selected, decision.selectedChoices);
      }
      expect(next.runner.scoreArea).toEqual([...s.runner.scoreArea, agenda]);
      expect(
        next.corp.servers.find(
          (f) => f.id !== target && f.root.includes(other),
        ),
      ).toBeDefined();
      expect(next.runner.clicks).toBe(s.runner.clicks - 1);
      expect(next.runner.credits).toBe(s.runner.credits);
      expect(next.run).toBeUndefined();
    }
    releaseAiMatchRuntime(initial.matchId);
  },
);

it("does not use the identity of a concealed agenda to break a tie", () => {
  const s = twoForts(false);
  const swapped = structuredClone(s);
  const [a, b] = ["r1", "r2"].map(
    (server) =>
      swapped.cardInstances[
        swapped.corp.servers.find((f) => f.id === server)!.root[0]!
      ]!,
  );
  expect(a!.definitionId).not.toBe(b!.definitionId);
  [a!.definitionId, b!.definitionId] = [b!.definitionId, a!.definitionId];
  expect(getPlayerView(swapped, "runner")).toEqual(getPlayerView(s, "runner"));
  const compare = (state: typeof s) => {
    releaseAiMatchRuntime(state.matchId);
    const { decision: d, heads } = comparedForts(nativeRunnerAuditInput(state));
    return [
      d.actionId,
      heads.map((h) => [h.actionId, h.assessment!.stepValue]).sort(),
    ];
  };
  expect(compare(swapped)).toEqual(compare(s));
  releaseAiMatchRuntime(s.matchId);
});
