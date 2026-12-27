import { currentOffer } from "../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { restoreAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../runner-run-target-evaluation";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import {
  runnerRunFundingSupport,
  runnerRunTargetCanConvertNow,
} from "../run-analysis/runner-plan-run-funding";
import {
  runnerCentralPressureCadence,
  runnerCentralPressureHasMaterialMarginalValue,
} from "../runner/central-pressure/central-pressure-signals";
import { runnerSameTurnBreakerPreparation } from "../runner/rig-coverage/coverage-same-turn-breaker-preparation";
import { buildPlanningStateIdentity } from "../plans/turn-planning-contracts";

import { createRunnerProgramInstallTrashContext } from "./runner-program-install-trash-context";
import { aiLiveRuntimeDependencies } from "../ai-runtime-public-entrypoints";
import { AI_HINTS_BY_CARD } from "../ai-hints";
import { cardRolesForId } from "./card-role-lookup";
const installServices = createRunnerProgramInstallTrashContext({
  ...aiLiveRuntimeDependencies,
  rolesForCardId: (id) => cardRolesForId(id, AI_HINTS_BY_CARD),
});
afterEach(resetResidentPlanPortfolioMemory);
function original() {
  const saved = JSON.parse(
    readFileSync(
      new URL(
        "./test-fixtures/meta-570-funded-remote-preparation.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(
    Object.values(saved.checkpoint.validation).every((v) => v === true),
  ).toBe(true);
  expect(saved.provenance.checkedPrefixStates).toBe(598);
  expect(hashState(saved.state)).toBe(saved.checkpoint.stateHash);
  const input = {
    ...saved.checkpoint.input,
    ...buildAiDecisionInputDto(saved.checkpoint.input),
  } as AiDecisionInputWithDeckCapabilities;
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    saved.checkpoint.runtime,
  );
  return {
    input,
    state: saved.state as GameState,
    deckSnapshots: saved.deckSnapshots,
  };
}
const services = {
  assessProgramInstallTarget:
    installServices.runnerProgramInstallTrashAssessmentForCard,
  runnerRunFundingSupport,
  runnerRunTargetCanConvertNow,
  runnerCentralPressureCadence,
  runnerCentralPressureHasMaterialMarginalValue,
};
function preparation(input: AiDecisionInputWithDeckCapabilities) {
  const target = evaluateRunnerRunTargets({ input }).find(
    (t) => t.actionId === currentOffer(input, "start_run", "r2").actionId,
  )!;
  return runnerSameTurnBreakerPreparation(
    input,
    buildActionSemanticCandidates({ legalActions: input.legalActions }),
    target,
    input.ownDeckCapabilities!,
    services,
  );
}

it("funds and installs the decoder and wins the terminal remote contest in the same turn", () => {
  const { input, state: initial, deckSnapshots } = original();
  let state = initial;
  const heads: string[] = [];
  for (let step = 0; step < 80 && !state.winner; step++) {
    const side = state.activeSide;
    const current =
      step === 0
        ? input
        : buildAiDecisionInput(state, side, {
            difficulty: "hard",
            eventTail: state.eventLog,
            ownDeckSnapshot: deckSnapshots[side],
          });
    current.planningStateIdentity = buildPlanningStateIdentity(current);
    const before: unknown = JSON.parse(JSON.stringify(current));
    const decision = chooseAiAction(current);
    expect(JSON.parse(JSON.stringify(current))).toEqual(before);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.timeoutUsed).toBe(false);
    const action = current.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(action).toBeDefined();
    if (!heads.includes("start_run")) {
      heads.push(action.type);
      expect(
        decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
      ).toBe(expectedPlanId("runner.contest_remote", "remote:r2"));
      expect(
        decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe(action.type === "start_run"
        ? "runner.contest_remote" : "runner.rig_and_coverage");
      if (action.type !== "start_run")
        expect(decision.decisionDebug!.planFirstDecision!.selectedPlan!
          .parentInstanceId).toBe(
            decision.decisionDebug!.planFirstDecision!.rootPlanInstanceId,
          );
    }
    const applied = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!applied.ok) throw Error(applied.error.message);
    state = applied.state;
  }
  expect(heads).toContain("install_card");
  expect(heads.indexOf("install_card")).toBeLessThan(heads.indexOf("start_run"));
  expect(state.turnSerial).toBe(initial.turnSerial);
  expect(state.winner).toBe("runner");
  expect(getPlayerView(state, "runner").own).toMatchObject({
    agendaPoints: 8,
  });
  expect(state.runner.credits).toBeGreaterThanOrEqual(4);
  const replay = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  if (!replay.ok) throw Error("Replay failed");
  expect(hashState(replay.state)).toBe(hashState(state));
});

it.each([
  "short_turn",
  "short_cash",
  "memory_without_native_trash_route",
  "missing_install",
  "hand_buffer",
])("does not admit an incomplete preparation: %s", (boundary) => {
  const saved = original();
  let input = saved.input;
  if (boundary === "short_turn") input.playerView.own.clicks = 1;
  // Three funding clicks plus installation and run exceed the four-click turn.
  if (boundary === "short_cash") input.playerView.own.credits = 14;
  if (boundary === "memory_without_native_trash_route") {
    input.playerView.own.memoryUsed = input.playerView.own.memoryLimit!;
    input.legalActions = input.legalActions.filter(
      (a) => a.payload?.runnerProgramTrashBeforeInstall !== true,
    );
  }
  if (boundary === "missing_install")
    input.legalActions = input.legalActions.filter(
      (a) => a.type !== "install_card",
    );
  if (boundary === "hand_buffer") {
    // Outside a terminal last-chance window the unknown encounter still
    // requires its ordinary hand reserve after spending the installation card.
    const state = structuredClone(saved.state);
    state.agendaPointsToWin = 99;
    for (const id of state.runner.grip.slice()) {
      if (state.cardInstances[id]!.definitionId === 226) continue;
      removeFromAllZones(state, id);
      state.runner.stack.push(id);
      Object.assign(state.cardInstances[id]!, {
        zone: { side: "runner", zone: "stack" }, faceup: false,
      });
    }
    input = buildAiDecisionInput(state, "runner", {
      ownDeckSnapshot: saved.input.ownDeckSnapshot!, difficulty: "hard",
    });
    expect(
      evaluateRunnerRunTargets({ input }).find(
        (run) => run.actionId === currentOffer(input, "start_run", "r2").actionId,
      )!.prerunReserveQuote!.handBufferGap,
    ).toBeGreaterThan(0);
  }
  expect(preparation(input)).toBeUndefined();
});

it("retains unknown-route risk and quotes the existing complete funding route", () => {
  const { input } = original();
  const hidden = input.playerView.servers
    .find((s) => s.id === "r2")!
    .ice.find((c) => !c.known)!;
  expect(hidden.definitionId).toBeUndefined();
  hidden.instanceId = "another_opaque_inner_ice";
  const result = preparation(input)!;
  expect(result.sameTurnRunConversion).toMatchObject({
    requiredCredits: 17,
    requiredClicksAfterFunding: 2,
    projectedKnownPathCost: 15,
    postRunCreditFloor: 0,
  });
  expect(result.evidenceCodes).toContain(
    "same_turn_breaker_preparation_unknown_ice:1",
  );
});
