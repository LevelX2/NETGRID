import assert from "node:assert/strict";
import type { PlayerAction } from "@netgrid/shared";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { visibleRunnerRunCreditPool } from "../../runtime/visible-run-credit-facts";
import {
  futureDamageWindow,
  futureDecision,
  futureNativeStep,
  futureRunnerDeck,
  releaseFutureDamageFixtures,
} from "./meta-592-future-damage.test-support";
import fs from "node:fs";
import { afterEach, expect, it } from "vitest";
import { buildAiDecisionInputDto } from "../../input-dto";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "./runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { runnerFutureEncounterDamageJackOutAssessment } from "../../runner-damage-threat-assessment";
import {
  getLegalActions,
  getPlayerView,
  hashGameState,
} from "../../../../engine/src/index";
function capture() {
  const cp = JSON.parse(
    fs.readFileSync(
      new URL(
        "../../runtime/test-fixtures/meta592-r9-g25-d443-future-break-payment.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  return {
    ...cp,
    input: { ...cp.input, ...buildAiDecisionInputDto(cp.input) },
  };
}
afterEach(() => {
  resetResidentPlanPortfolioMemory();
  releaseFutureDamageFixtures();
});
it("counts the current non-noisy breaker pool for the exact Banpei full break (SP-316)", () => {
  const { input } = capture();
  expect(input.playerView.own.credits).toBe(1);
  const before = JSON.stringify(input);
  expect(runnerFutureEncounterDamageJackOutAssessment(input)).toBeUndefined();
  expect(JSON.stringify(input)).toBe(before);
});
it.each([
  "spent_pool",
  "link_only",
  "killer_only",
  "noisy_breaker",
  "unknown_ice",
  "unrezzed_ice",
  "missing_quote",
  "wrong_quote",
  "break_locked",
  "additional_break_cost",
])("retains the future-damage guard for %s", (kind) => {
  const { input } = capture(),
    pool = input.playerView.own.rig[0],
    breaker = input.playerView.own.rig[1],
    ice = input.playerView.servers.find((s: any) => s.id === "r1").ice[0];
  expect(runnerFutureEncounterDamageJackOutAssessment(input)).toBeUndefined();
  if (kind === "spent_pool") {
    pool.counters.bit = 0;
    pool.counterDisplays[0].amount = 0;
  }
  if (kind === "link_only")
    pool.counterDisplays[0].creditPool.uses = ["increase_link"];
  if (kind === "killer_only")
    pool.counterDisplays[0].creditPool.uses = ["using_killer_during_run"];
  if (kind === "noisy_breaker") breaker.subtypes.push("noisy");
  if (kind === "unknown_ice") ice.known = false;
  if (kind === "unrezzed_ice") ice.rezzed = false;
  if (kind === "missing_quote") delete ice.effectiveRunQuote;
  if (kind === "wrong_quote") ice.effectiveRunQuote.iceInstanceId = "other-ice";
  if (kind === "break_locked")
    input.playerView.run.nextEncounterNoBreakSubroutines = true;
  if (kind === "additional_break_cost")
    ice.effectiveRunQuote.breakSubroutineAdditionalCostPerSubroutine = 1;
  expect(runnerFutureEncounterDamageJackOutAssessment(input)).toBeDefined();
});

it.each([
  { poolAvailable: true, restore: false },
  { poolAvailable: true, restore: true },
  { poolAvailable: false, restore: false },
])(
  "executes the current future-damage payment or safety exit under a real Run parent: %j",
  (variant) => {
    const hashes: string[] = [];
    for (let repeat = 0; repeat < 2; repeat++) {
      const fixture = futureDamageWindow(variant.poolAvailable);
      const initial = fixture.state;
      expect(
        visibleRunnerRunCreditPool(getPlayerView(initial, "runner").own.rig!),
      ).toBe(variant.poolAvailable ? 2 : 0);
      let state = initial;
      let selected = futureDecision(state);
      const guard = runnerFutureEncounterDamageJackOutAssessment(
        selected.input,
      );
      if (variant.poolAvailable) {
        expect(guard).toBeUndefined();
        expect(selected.action.type).toBe("continue_run");
        expect(selected.portfolio?.rootForegroundInstanceId).toBe(fixture.root);
        expect(
          selected.portfolio?.instances.find(
            (p) => p.instanceId === selected.portfolio?.executorInstanceId,
          )?.moduleId,
        ).toBe("runner.convert_run_window");
      } else {
        expect(guard).toBeDefined();
        expect(selected.action.type).toBe("jack_out");
      }
      if (variant.restore) {
        const checkpoint = exportAiRuntimeCheckpoint(
          selected.input,
          futureRunnerDeck.deckSnapshotId,
        );
        releaseAiMatchRuntime(state.matchId);
        restoreAiRuntimeCheckpoint(
          selected.input,
          futureRunnerDeck.deckSnapshotId,
          checkpoint,
          { preserveLiveCommitment: true },
        );
        const resumed = futureDecision(state);
        expect(resumed.action.actionId).toBe(selected.action.actionId);
        expect(resumed.portfolio?.rootForegroundInstanceId).toBe(fixture.root);
        selected = resumed;
      }
      const commands: PlayerAction[] = [];
      for (let guard = 0; guard < 24 && !state.winner; guard++) {
        if (guard > 0) {
          const side = getLegalActions(state, "runner").length
            ? "runner"
            : "corp";
          selected = futureDecision(state, side);
        }
        if (variant.poolAvailable && selected.action.side === "runner")
          expect(selected.portfolio?.rootForegroundInstanceId).toBe(
            fixture.root,
          );
        const applied = futureNativeStep(
          state,
          selected.action,
          selected.decision.selectedChoices,
        );
        state = applied.state;
        commands.push(applied.command);
        if (!variant.poolAvailable) break;
      }
      if (variant.poolAvailable) {
        expect(state.winner).toBe("runner");
        expect(state.runner.scoreArea).toContain(fixture.agenda);
        expect(
          getPlayerView(state, "runner").own.agendaPoints,
        ).toBeGreaterThanOrEqual(state.agendaPointsToWin);
        expect(
          visibleRunnerRunCreditPool(getPlayerView(state, "runner").own.rig!),
        ).toBe(0);
        expect(state.runner.credits).toBe(initial.runner.credits);
      } else {
        expect(state.run).toBeUndefined();
        expect(state.runner.scoreArea).not.toContain(fixture.agenda);
      }
      expect(state.runner.grip).toEqual(initial.runner.grip);
      let replayed = initial;
      for (const command of commands) {
        const action = getLegalActions(replayed, command.side).find(
          (a) => a.actionId === command.actionId,
        );
        assert.ok(action);
        replayed = futureNativeStep(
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
