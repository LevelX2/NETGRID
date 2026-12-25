import assert from "node:assert/strict";
import { getLegalActions, hashGameState } from "@netgrid/engine";
import type { PlayerAction } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import {
  handBufferDecision,
  nativeHandStep,
  releaseHandBufferFixtures,
  subtypeHandCases,
  subtypeHandPosition,
} from "./meta-590-hand-buffer.test-support";

afterEach(releaseHandBufferFixtures);
const variants = subtypeHandCases.flatMap((testCase) =>
  [false, true].map((restore) => ({ ...testCase, restore })),
);

it.each(variants)(
  "gates paid subtype preparation by the actual central hand floor and executes its funded counterexample: %j",
  (testCase) => {
    const hashes: string[] = [];
    for (let repeat = 0; repeat < 2; repeat++) {
      const { state: initial, deck, morph } = subtypeHandPosition(testCase);
      const short = handBufferDecision(initial, deck);
      const offeredSwitch = short.input.legalActions.find(
        (a) =>
          a.payload?.runnerAbility === "change_icebreaker_subtype" &&
          a.payload?.selectedSubtype === testCase.next,
      );
      assert.ok(
        offeredSwitch,
        "The paid switch must be legal and affordable before the hand gate",
      );
      expect(short.action.actionId).not.toBe(offeredSwitch.actionId);
      expect(
        short.decision.decisionDebug?.planFirstDecision?.dispositions,
      ).toContainEqual(
        expect.objectContaining({
          actionId: offeredSwitch.actionId,
          ownerModuleId: "runner.rig_and_coverage",
          disposition: "explicitly_nonproductive",
          evidenceCode:
            "runner_breaker_subtype_change_requires_bound_run_coverage_need",
        }),
      );
      expect(
        short.portfolio.instances.some((p) =>
          ((p.moduleState as any)?.gap?.preparationActionIds ?? []).includes(
            offeredSwitch.actionId,
          ),
        ),
      ).toBe(false);
      nativeHandStep(initial, short.action, short.decision.selectedChoices);
      const forcedPreparation = nativeHandStep(initial, offeredSwitch).state;
      releaseAiMatchRuntime(initial.matchId);
      const stillBlocked = handBufferDecision(forcedPreparation, deck);
      const blockedRun = stillBlocked.input.legalActions.find(
        (action) =>
          action.type === "start_run" &&
          action.payload?.serverId === testCase.server,
      );
      assert.ok(blockedRun);
      expect(stillBlocked.action.actionId).not.toBe(blockedRun.actionId);
      expect(
        stillBlocked.decision.decisionDebug?.planFirstDecision?.dispositions,
      ).toContainEqual(
        expect.objectContaining({
          actionId: blockedRun.actionId,
          ownerModuleId: "runner.pressure_central",
          disposition: "explicitly_nonproductive",
        }),
      );
      const blockedParent = stillBlocked.portfolio.instances.find(
        (p) =>
          p.moduleId === "runner.pressure_central" &&
          p.target?.kind === "server" &&
          p.target.id === testCase.server,
      );
      assert.ok(blockedParent);
      const pressure = blockedParent.moduleState as any;
      expect(pressure.kind).toBe("central_pressure");
      expect(pressure.signal.evidenceCode).toBe(
        `runner_central_pressure_requires_hand_buffer:${testCase.server}`,
      );
      expect(
        pressure.signal.runActionExclusions[blockedRun.actionId].length,
      ).toBeGreaterThan(0);
      // The control branch draws a neutral card. It does not reuse a plan for a
      // different chosen head, and it keeps the same credits and installed rig.
      releaseAiMatchRuntime(initial.matchId);
      const draw = getLegalActions(initial, "runner").find(
        (a) => a.type === "draw_card",
      );
      assert.ok(draw);
      let applied = nativeHandStep(initial, draw);
      const commands: PlayerAction[] = [applied.command];
      let state = applied.state;
      expect(state.runner.grip).toHaveLength(initial.runner.grip.length + 1);
      expect(state.runner.credits).toBe(initial.runner.credits);
      expect(state.runner.rig).toEqual(initial.runner.rig);
      const global = handBufferDecision(state, deck);
      expect(global.action.type).toBe("start_run");
      const admittedAlternative = global.portfolio.instances.find(
        (p) =>
          p.moduleId === "runner.rig_and_coverage" &&
          (p.moduleState as any)?.gap?.targetServerId === testCase.server &&
          (p.moduleState as any)?.gap?.requiredRole === testCase.role,
      );
      assert.ok(
        admittedAlternative,
        "The alternate paid preparation must be admitted in the full context",
      );
      const currentSwitch = global.input.legalActions.find(
        (a) =>
          a.payload?.runnerAbility === "change_icebreaker_subtype" &&
          a.payload?.selectedSubtype === testCase.next,
      );
      assert.ok(currentSwitch);
      expect(
        (admittedAlternative.moduleState as any).gap.preparationActionIds,
      ).toContain(currentSwitch.actionId);
      const useful = nativeHandStep(
        state,
        global.action,
        global.decision.selectedChoices,
      ).state;
      expect(useful.run?.attackedServerId).toBe(
        global.action.payload?.serverId,
      );
      expect(useful.cardInstances[morph]!.selectedSubtype).toBe(testCase.mode);
      expect(useful.runner.credits).toBe(state.runner.credits);
      // Admission of an alternate preparation is distinct from global preference
      // for the cheaper already-covered Run. Isolate that admitted parent only
      // after the full-context hand gate has passed, then execute its native head.
      releaseAiMatchRuntime(state.matchId);
      let selected = handBufferDecision(state, deck, testCase.server);
      expect(selected.action.payload).toMatchObject({
        runnerAbility: "change_icebreaker_subtype",
        selectedSubtype: testCase.next,
      });
      expect(selected.action.source).toBe(morph);
      const root = selected.portfolio.instances.find(
        (p) => p.instanceId === selected.portfolio.rootForegroundInstanceId,
      )!;
      const child = selected.portfolio.instances.find(
        (p) => p.instanceId === selected.portfolio.executorInstanceId,
      )!;
      expect(root.moduleId).toBe("runner.pressure_central");
      expect(root.target).toMatchObject({ kind: "server", id: testCase.server });
      expect(child.moduleId).toBe("runner.rig_and_coverage");
      expect(child.parentInstanceId).toBe(root.instanceId);
      expect(root.openNeedIds).toContain(child.parentNeedId);
      expect((child.moduleState as any).gap).toMatchObject({
        requiredRole: testCase.role,
        targetServerId: testCase.server,
      });
      expect((child.moduleState as any).gap.preparationActionIds).toContain(
        selected.action.actionId,
      );
      if (testCase.restore) {
        const checkpoint = exportAiRuntimeCheckpoint(
          selected.input,
          deck.deckSnapshotId,
        );
        releaseAiMatchRuntime(state.matchId);
        restoreAiRuntimeCheckpoint(
          selected.input,
          deck.deckSnapshotId,
          checkpoint,
          { preserveLiveCommitment: true },
        );
        const resumed = handBufferDecision(state, deck, testCase.server);
        expect(resumed.action.actionId).toBe(selected.action.actionId);
        expect(resumed.portfolio.rootForegroundInstanceId).toBe(
          root.instanceId,
        );
        expect(resumed.portfolio.executorInstanceId).toBe(child.instanceId);
        selected = resumed;
      }
      const beforePayment = state;
      applied = nativeHandStep(
        state,
        selected.action,
        selected.decision.selectedChoices,
      );
      state = applied.state;
      commands.push(applied.command);
      expect(state.cardInstances[morph]!.selectedSubtype).toBe(testCase.next);
      expect(state.runner.credits).toBe(beforePayment.runner.credits - 1);
      expect(state.runner.clicks).toBe(beforePayment.runner.clicks - 1);
      expect(state.runner.grip).toEqual(beforePayment.runner.grip);
      // After the paid preparation, use the complete current Engine offer again.
      const run = handBufferDecision(state, deck);
      expect(run.action.type).toBe("start_run");
      expect(run.action.payload?.serverId).toBe(testCase.server);
      expect(run.portfolio.rootForegroundInstanceId).toBe(root.instanceId);
      applied = nativeHandStep(state, run.action, run.decision.selectedChoices);
      state = applied.state;
      commands.push(applied.command);
      expect(state.run?.attackedServerId).toBe(testCase.server);
      let replayed = initial;
      for (const command of commands) {
        const action = getLegalActions(replayed, "runner").find(
          (a) => a.actionId === command.actionId,
        );
        assert.ok(action);
        replayed = nativeHandStep(
          replayed,
          action,
          command.selectedChoices,
        ).state;
      }
      expect(hashGameState(replayed)).toBe(hashGameState(state));
      hashes.push(hashGameState(state));
    }
    expect(hashes[0]).toBe(hashes[1]);
  },
);
