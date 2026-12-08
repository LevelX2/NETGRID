import { afterEach, describe, expect, it } from "vitest";
import { getLegalActions } from "@netgrid/engine";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import { runnerTerminalRemoteContestIsDirectlyMandatory } from "../runner/remote-contest/remote-contest-admission";
import type { RunnerRemoteContestSignal } from "../plans/runner-tactical-plan-contracts";
import {
  morphLedgerPosition,
  releaseRunWindowFixtures,
} from "../test-fixtures/morph-access-decoy.native.test-support";

afterEach(releaseRunWindowFixtures);
describe("Morphing Tool preparation uses one general-credit ledger", () => {
  for (const dto of [false, true]) {
    it.each([
      { before: "wall", after: "code_gate", credits: 3, badPublicity: 0 },
      { before: "code_gate", after: "wall", credits: 9, badPublicity: 0 },
      { before: "wall", after: "code_gate", credits: 1, badPublicity: 2 },
    ] as const)(
      "pays preparation once and completes $before to $after with $credits general credits and $badPublicity Run credits (DTO=" +
        dto +
        ")",
      (options) => {
        const f = morphLedgerPosition(options),
          first = f.decide("runner", dto);
        expect(first.action).toMatchObject({
          type: "trigger_ability",
          source: f.morph,
          payload: {
            runnerAbility: "change_icebreaker_subtype",
            selectedSubtype: options.after,
          },
        });
        expect(
          first.decision.decisionDebug?.planFirstDecision?.selectedPlan
            ?.moduleId,
        ).toBe("runner.rig_and_coverage");
        expect(
          first.portfolio!.instances.find(
            (plan) =>
              plan.instanceId ===
              first.decision.decisionDebug?.planFirstDecision
                ?.rootPlanInstanceId,
          )?.moduleId,
        ).toBe("runner.contest_remote");
        expect(
          first.decision.decisionDebug?.planFirstDecision?.route,
        ).toMatchObject({
          actionId: first.action.actionId,
          stateVersion: f.state.stateVersion,
        });
        f.applyDecision(first);
        expect(f.state.cardInstances[f.morph]!.selectedSubtype).toBe(
          options.after,
        );
        expect(f.state.runner.credits).toBe(options.credits - 1);
        expect(f.state.runner.clicks).toBe(1);
        const turn = f.state.turnSerial;
        let runId: number | undefined;
        for (let steps = 0; steps < 24 && !f.state.winner; steps++) {
          const current = f.decide(
            f.state.pendingChoice?.side ?? f.state.activeSide,
            dto,
          );
          expect(f.state.turnSerial).toBe(turn);
          expect(current.action.type).not.toBe("gain_credit");
          expect(current.action.type).not.toBe("end_turn");
          if (current.action.type === "start_run")
            expect(current.action.payload?.serverId).toBe("r1");
          f.applyDecision(current);
          if (f.state.run) {
            if (runId === undefined) {
              runId = f.state.run.runId;
              expect(f.state.run.badPublicityCredits).toBe(
                options.badPublicity,
              );
            }
            expect(f.state.run.runId).toBe(runId);
          }
          expect(f.state.runner.credits).toBeGreaterThanOrEqual(0);
        }
        expect(runId).toBeDefined();
        expect(f.state.winner).toBe("runner");
        expect(f.state.runner.credits).toBe(
          options.credits - (3 - options.badPublicity),
        );
        f.replay();
      },
    );
    it.each([
      { credits: 2, badPublicity: 0 },
      { credits: 0, badPublicity: 2 },
    ])(
      "keeps hypothetical budgets coherent without an unfunded Run at $credits general credits / $badPublicity Run credits (DTO=" +
        dto +
        ")",
      (budget) => {
        const f = morphLedgerPosition({
          before: "wall",
          after: "code_gate",
          ...budget,
        });
        if (budget.credits === 0)
          expect(
            getLegalActions(f.state, "runner").some(
              (a) => a.payload?.runnerAbility === "change_icebreaker_subtype",
            ),
          ).toBe(false);
        const current = f.decide("runner", dto);
        expect(current.action.type).not.toBe("start_run");
        f.applyDecision(current);
        expect(f.state.runner.credits).toBeGreaterThanOrEqual(0);
        expect(f.state.run).toBeUndefined();
        f.replay();
      },
    );
  }
});

it.each([false, true])(
  "keeps an immediately usable bypass but excludes the unprepared basic route even under terminal pressure (DTO=%s)",
  (dto) => {
    const f = morphLedgerPosition({
      before: "wall",
      after: "code_gate",
      credits: 3,
      alternative: true,
      terminalCorpThreat: true,
    });
    const chosen = f.decide("runner", dto);
    const basic = chosen.input.legalActions.find(
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    )!;
    expect(basic).toBeDefined();
    const basicEvaluation = evaluateRunnerRunTargets({
      input: chosen.input,
    }).find((evaluation) => evaluation.actionId === basic.actionId)!;
    expect(
      runnerTerminalRemoteContestIsDirectlyMandatory(
        chosen.input,
        basicEvaluation,
      ),
    ).toBe(true);
    expect(chosen.action.type).toBe("play_event");
    expect(f.state.cardInstances[chosen.action.source!]!.definitionId).toBe(
      306,
    );
    expect(chosen.action.payload?.serverId).toBe("r1");
    const remote = chosen.portfolio!.instances.find(
      (p) => p.moduleId === "runner.contest_remote" && p.target?.id === "r1",
    )!;
    const { signal } = remote.moduleState as {
      signal: RunnerRemoteContestSignal;
    };
    expect(signal.runActionAssessments[basic.actionId]!.verdict).toBe(
      "explicitly_nonproductive",
    );
    expect(signal.runActionAssessments[chosen.action.actionId]!.verdict).toBe(
      "executable",
    );
    const turn = f.state.turnSerial;
    f.applyDecision(chosen);
    for (let n = 0; n < 16 && !f.state.winner; n++) {
      expect(f.state.turnSerial).toBe(turn);
      f.applyDecision(f.decide(undefined, dto));
    }
    expect(f.state.winner).toBe("runner");
    expect(f.state.runner.credits).toBe(1);
    expect(f.state.cardInstances[f.morph]!.selectedSubtype).toBe("wall");
    f.replay();
  },
);

it.each([false, true])(
  "does not finance an access price with excess Run-only credits (DTO=%s)",
  (dto) => {
    for (const credits of [5, 4]) {
      const f = morphLedgerPosition({
        before: "wall",
        after: "wall",
        credits,
        badPublicity: 6,
        stealTax: true,
      });
      const chosen = f.decide("runner", dto);
      if (credits === 4) {
        expect(chosen.action.type).not.toBe("start_run");
        f.applyDecision(chosen);
        expect(f.state.run).toBeUndefined();
      } else {
        expect(chosen.action).toMatchObject({
          type: "start_run",
          payload: { serverId: "r1" },
        });
        const turn = f.state.turnSerial;
        f.applyDecision(chosen);
        for (let n = 0; n < 20 && !f.state.winner; n++) {
          expect(f.state.turnSerial).toBe(turn);
          f.applyDecision(f.decide(undefined, dto));
        }
        expect(f.state.winner).toBe("runner");
        expect(f.state.runner.credits).toBe(0);
      }
      f.replay();
    }
  },
);
