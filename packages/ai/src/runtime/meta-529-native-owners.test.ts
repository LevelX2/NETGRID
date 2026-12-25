import { currentOffer } from "../test-fixtures/current-offer.test-support";
import { expectedPlanId, expectedRunExecutor } from "../test-fixtures/expected-plan-id.test-support";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashGameState,
  replayEvents,
} from "@netgrid/engine";
import type { AiDecisionInput, GameState } from "@netgrid/shared";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../input-dto";
import { buildPlanningStateIdentity } from "../plans/turn-planning-contracts";
import { buildAiDecisionInput } from "./ai-decision-input";
import { currentEncounterRequiresDamagePreservingBreak } from "./current-encounter-damage";
import { restoreAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";

const fixture = (kind: "shell-substitution" | "trace-payment") =>
  JSON.parse(
    readFileSync(
      new URL(`./test-fixtures/meta-529-${kind}.json`, import.meta.url),
      "utf8",
    ),
  );
afterEach(resetResidentPlanPortfolioMemory);
function original(kind: "shell-substitution" | "trace-payment") {
  const { checkpoint: cp, state, provenance, steps } = fixture(kind);
  expect(Object.values(cp.validation).every((v) => v === true)).toBe(true);
  expect(
    provenance.eachPrefixHashMatches && provenance.checkpointHashMatches,
  ).toBe(true);
  expect(hashGameState(state)).toBe(cp.stateHash);
  const input = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  } as AiDecisionInput;
  restoreAiRuntimeCheckpoint(
    input,
    cp.input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
  );
  return { cp, state: state as GameState, input, steps };
}
function take(
  state: GameState,
  side: "runner" | "corp",
  actionId: string,
  selectedChoices?: Record<string, unknown>,
) {
  expect(
    getLegalActions(state, side).some((a) => a.actionId === actionId),
  ).toBe(true);
  const applied = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices
      ? { selectedChoices: engineChoices(selectedChoices) }
      : {}),
  });
  if (!applied.ok) throw Error(applied.error.message);
  return applied.state;
}
function engineChoices(value: Record<string, unknown>) {
  if (
    typeof value.choiceId !== "string" ||
    !Array.isArray(value.selectedOptionIds)
  )
    throw Error("invalid_native_fixture_choices");
  return {
    choiceId: value.choiceId,
    selectedOptionIds: value.selectedOptionIds.map((id: unknown) => {
      if (typeof id !== "string") throw Error("invalid_native_fixture_option");
      return id;
    }),
  };
}
// Only the seven observed action-ID changes in this recorded Shell continuation.
const shellAlternativeBindings = [
  [3,426,"rj.c7u.c7u.c7u.c3y.49","rj.c7u.c7u.c7u.installed-position-v2:10.49","pump_breaker","c7u","c3y",17,"serverIce","r2",null,49],
  [4,427,"rj.c7u.c7u.c7u.c3y.49","rj.c7u.c7u.c7u.installed-position-v2:10.49","pump_breaker","c7u","c3y",17,"serverIce","r2",null,49],
  [5,428,"rj.c7u.c7u.c7u.c3y.49","rj.c7u.c7u.c7u.installed-position-v2:10.49","pump_breaker","c7u","c3y",17,"serverIce","r2",null,49],
  [6,429,"r3.c7u.c7u.c7u.c3y.0.0.48","r3.c7u.c7u.c7u.installed-position-v2:10.0.0.48","break_subroutine","c7u","c3y",17,"serverIce","r2",0,48],
  [7,430,"r3.c7u.c7u.c7u.c3y.1.1.48","r3.c7u.c7u.c7u.installed-position-v2:10.1.1.48","break_subroutine","c7u","c3y",17,"serverIce","r2",1,48],
  [11,434,"rt.c1y.c1y","rt.current-access.current-access","steal_agenda","c1y","c1y",8,"serverRoot","r2",null,null],
  [19,442,"r1.c1y.c1y.activated.8","r1.installed-position-v2:21.installed-position-v2:21.activated.8","activated_card_ability","c1y","c1y",8,"rig",null,null,8],
] as const;
function shellRecordedOffer(state: GameState, index: number, step: { action: string; costs: unknown }) {
  const binding = shellAlternativeBindings.find(([offset]) => offset === index);
  if (!binding) return step.action;
  const [, version, old, current, type, source, target, definition, zone, server, subroutine, capability] = binding;
  expect(state.seed).toBe("meta-529-64c46e96f960924a-009");
  expect(state.matchId).toBe("match_7825f24d882173bc");
  expect(state.stateVersion).toBe(version);
  expect(step.action).toBe(old);
  expect(state.cardInstances[target]).toMatchObject({
    definitionId: definition, owner: "corp",
    zone: { zone, ...(server ? { serverId: server } : {}) },
  });
  const offers = getLegalActions(state,"runner").filter((offer) => offer.actionId === current);
  expect(offers).toHaveLength(1);
  const offer = offers[0]!;
  expect(offer).toMatchObject({ type, source, side: "runner", expiresAtStateVersion: version });
  expect(offer.costs).toEqual(step.costs);
  if (type === "pump_breaker" || type === "break_subroutine") {
    expect(state.run?.encounteredIceId).toBe(target);
    expect(offer.timingPoint).toBe("run.encounter_ice");
    expect(offer.payload?.iceId).toBe(target);
    expect(offer.payload?.subroutineIndex).toBe(subroutine ?? undefined);
    expect(offer.abilityRef?.sourceAbilityId).toBe(capability);
    expect(state.runner.rig.programs).toContain(source);
  } else if (type === "steal_agenda") {
    expect(state.run?.accessedCardId).toBe(target);
    expect(offer.timingPoint).toBe("access.resolve_card");
    expect(offer.choiceRequirements ?? []).toEqual([]);
  } else {
    expect(state.runner.rig.programs).toContain(target);
    expect(state.cardInstances[target]!.installedAsRunnerProgram?.scoreAsAgendaAction).toBe(true);
    expect(offer.timingPoint).toBe("runner_action.main");
    expect(offer.payload?.cardImplementationScoresSourceAsAgenda).toBe(true);
    expect(offer.abilityRef?.sourceAbilityId).toBe(capability);
  }
  return offer.actionId;
}

describe("Paarung 529 native owner regressions", () => {
  it.each(["missing_origin", "missing_window", "old_version"])(
    "keeps malformed native payment %s fail-closed",
    (mode) => {
      const { input, cp, state: before } = original("trace-payment");
      const bid = chooseAiAction(input);
      const state = take(before, "runner", bid.actionId!, bid.selectedChoices);
      const supportInput = buildAiDecisionInput(state, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: cp.input.ownDeckSnapshot,
      });
      expect(currentEncounterRequiresDamagePreservingBreak(supportInput)).toBe(
        false,
      );
      if (mode === "missing_origin") {
        resetResidentPlanPortfolioMemory();
        expect(() => chooseAiAction(supportInput)).toThrow(
          expect.objectContaining({
            code: "window_origin_missing",
            context: expect.objectContaining({ owner: "continuation" }),
          }),
        );
      } else {
        if (mode === "missing_window")
          delete supportInput.legalActions[0]!.payload!
            .costPenaltySupportWindowId;
        else supportInput.legalActions[0]!.expiresAtStateVersion--;
        expect(() =>
          currentEncounterRequiresDamagePreservingBreak(supportInput),
        ).toThrow(
          expect.objectContaining({ code: "missing_action_semantics" }),
        );
      }
    },
  );
  it("completes the prepared definition under the Shell development owner, retaining the run click and hand answer", () => {
    const { input, state: before } = original("shell-substitution");
    // The control concerns Shell substitution. The current terminal-run policy
    // can independently spend this same click probing Remote 2; retain the
    // complete planning context while isolating the preparation offer.
    input.legalActions = input.legalActions.filter(
      (action) =>
        !(
          ["start_run", "play_event"].includes(action.type) &&
          action.payload?.serverId === "r2"
        ),
    );
    input.playerView.legalActions = input.legalActions;
    Object.assign(input, {
      planningStateIdentity: buildPlanningStateIdentity(input),
    });
    const chosen = chooseAiAction(input);
    expect(chosen.fallbackUsed).toBe(false);
    const action = input.legalActions.find(
      (a) => a.actionId === chosen.actionId,
    )!;
    expect(action.payload?.delayedInstallAbility).toBe("remove_shell_counter");
    expect(action.payload?.targetCardId).toBe("c7u");
    expect(
      chosen.decisionDebug?.planFirstDecision?.portfolio.find(
        (instance) =>
          instance.instanceId ===
          chosen.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
      )?.moduleId,
    ).toBe("runner.shell_traders_pipeline");
    expect(chosen.decisionDebug?.planFirstDecision?.selectedPlan?.phase).toBe(
      "progress",
    );
    const state = take(before, "runner", chosen.actionId!);
    expect([state.runner.credits, state.runner.clicks]).toEqual([2, 1]);
    expect(state.runner.rig.programs).toContain("c7u");
    expect(state.runner.grip).toContain("c7t");
  });
  it("validates the entire finite original Shell alternative through access, Corp turn and the real later score click", () => {
    const { state: initial, steps } = original("shell-substitution");
    let state = initial;
    for (const [index, step] of steps.entries()) {
      const actionId = shellRecordedOffer(state, index, step);
      const side = getLegalActions(state, "runner").some(
        (a) => a.actionId === actionId,
      )
        ? "runner"
        : "corp";
      state = take(state, side, actionId, step.selectedChoices);
    }
    expect(state.winner).toBe("runner");
    const replay = replayEvents(
      initial,
      state.eventLog.slice(initial.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (!replay.ok) throw Error("Native Shell continuation replay failed");
    expect(hashGameState(replay.state)).toBe(hashGameState(state));
  });
  it("preserves the trace owner after compound damage/trace and pays Swiss once before resuming the exact bid", () => {
    const { input, cp, state: before } = original("trace-payment");
    expect(
      input.eventTail?.some(
        (e) =>
          e.publicPayload.traceStarted === true &&
          e.publicPayload.effectKind === "damage",
      ),
    ).toBe(true);
    const bid = chooseAiAction(input);
    expect(bid.selectedChoices?.selectedOptionIds).toEqual(["bid_7"]);
    expect(bid.fallbackUsed).toBe(false);
    const pending =
      residentPlanPortfolioSnapshot(
        input,
      )?.pendingRunnerCostPenaltySupportOrigin;
    expect(pending).toMatchObject({
      originalActionId: currentOffer(input, "resolve_choice").actionId,
      selectedAtStateVersion: 204,
      rootPlanInstanceId: expectedPlanId("runner.contest_remote", "remote:r1"),
      executorInstanceId: expectedRunExecutor(input),
    });
    let state = take(before, "runner", bid.actionId!, bid.selectedChoices);
    expect(state.runner.credits).toBe(6);
    const supportInput = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: cp.input.ownDeckSnapshot,
    });
    const support = chooseAiAction(supportInput);
    expect(support.fallbackUsed).toBe(false);
    const supportAction = supportInput.legalActions.find(
      (a) => a.actionId === support.actionId,
    )!;
    expect(supportAction.payload?.costPenaltySupportOriginalActionId).toBe(
      currentOffer(input, "resolve_choice").actionId,
    );
    expect(supportAction.payload?.costPenaltySupportWindowId).toBe(205);
    expect(
      support.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
    ).toBe(pending!.executorInstanceId);
    state = take(state, "runner", support.actionId!, support.selectedChoices);
    expect(state.runner.credits).toBe(9);
    expect(state.runner.heap).toContain("c1ap");
    const continuedInput = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: cp.input.ownDeckSnapshot,
    });
    const continued = chooseAiAction(continuedInput);
    expect(continued.actionId).toBe(currentOffer(continuedInput, "resolve_choice").actionId);
    expect(continued.selectedChoices?.selectedOptionIds).toEqual(["bid_7"]);
    expect(continued.fallbackUsed).toBe(false);
    expect(
      continued.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
    ).toBe(pending!.executorInstanceId);
    state = take(
      state,
      "runner",
      continued.actionId!,
      continued.selectedChoices,
    );
    expect(state.runner.credits).toBe(2);
    expect(
      state.cardInstances[state.runner.identity]!.counters?.baskerville ?? 0,
    ).toBe(0);
  });
});
