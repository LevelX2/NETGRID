import { currentOffer } from "../test-fixtures/current-offer.test-support";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { corpAccessPaymentChoiceSignal } from "../corp/ambush/corp-access-payment-choice";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { applyAction, getLegalActions, hashGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../input-dto";
import { restoreAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../plans/resident-plan-portfolio-memory";
import { selectedChoicesForDecision } from "./selected-choices-for-decision";

afterEach(resetResidentPlanPortfolioMemory);
function fixture(ref: string) {
  const f = JSON.parse(
    readFileSync(
      new URL(`./test-fixtures/meta-530-${ref}-expiry.json`, import.meta.url),
      "utf8",
    ),
  );
  expect(Object.values(f.checkpoint.validation).every((v) => v === true)).toBe(
    true,
  );
  expect(
    f.provenance.eachPrefixHashMatches && f.provenance.checkpointHashMatches,
  ).toBe(true);
  expect(hashGameState(f.state)).toBe(f.checkpoint.stateHash);
  const input = {
    ...f.checkpoint.input,
    ...buildAiDecisionInputDto(f.checkpoint.input),
  } as AiDecisionInputWithDeckCapabilities;
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    f.checkpoint.runtime,
  );
  return { ...f, input, state: f.state as GameState };
}
function take(
  state: GameState,
  side: "corp" | "runner",
  actionId: string,
  choices?: { choiceId: string; selectedOptionIds: string[] },
) {
  expect(
    getLegalActions(state, side).some((a) => a.actionId === actionId),
  ).toBe(true);
  const r = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  if (!r.ok) throw Error(r.error.message);
  return r.state;
}
// Exactly the archived last-access cleanup, including both paid and declined
// branches of G3/G4. The captured source remains native and the current offer
// is independently bound to that source, not a generic action fallback.
function recordedCleanupId(state: GameState, capturedId: string): string {
  const recorded = [
    ["meta-530-56d476e6a2e44faa-003", "match_effb9f669994f0fc", 108, "rd", [0,3]],
    ["meta-530-56d476e6a2e44faa-004", "match_113bbf07d5e5a58d", 180, "rd", [1,4]],
    ["meta-530-56d476e6a2e44faa-026", "match_ef8e6e3f3f744817", 95, "hq", [1]],
  ] as const;
  const branch = recorded.find(([seed, match, version]) =>
    seed === state.seed && match === state.matchId && version === state.stateVersion,
  );
  expect(branch).toBeDefined();
  const [, , version, zone, creditBranches] = branch!;
  expect(creditBranches.some((credits) => credits === state.corp.credits)).toBe(true);
  expect(capturedId).toBe("rv.cs6.0");
  expect(state.run?.accessedCardId).toBe("cs6");
  expect(state.cardInstances.cs6).toMatchObject({
    definitionId: 126, owner: "corp", zone: { side:"corp", zone },
  });
  const offers = getLegalActions(state,"runner").filter((offer) => offer.actionId === "rv.current-access.0");
  expect(offers).toHaveLength(1);
  const offer = offers[0]!;
  expect(offer).toMatchObject({
    source: "cs6", type: "trash_accessed_card", side:"runner",
    expiresAtStateVersion: version, timingPoint: "access.resolve_card",
    costs: [{credits: 0}], payload: {accessTrashTotalCost:0},
  });
  expect(offer.choiceRequirements ?? []).toEqual([]);
  return offer.actionId;
}

it.each(["g3d108", "g4d180"])(
  "binds decline to the native last-access target expiry and preserves the whole cleanup result (%s)",
  (ref) => {
    const f = fixture(ref),
      originalInput = JSON.stringify({
        view: f.input.playerView,
        legal: f.input.legalActions,
        deck: f.input.ownDeckSnapshot,
      }),
      originalState = hashGameState(f.state);
    const decision = chooseAiAction(f.input);
    expect(decision.fallbackUsed).toBe(false);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("corp.ambush_and_bluff");
    expect(decision.selectedChoices?.selectedOptionIds).toEqual(["decline"]);
    expect(
      JSON.stringify({
        view: f.input.playerView,
        legal: f.input.legalActions,
        deck: f.input.ownDeckSnapshot,
      }),
    ).toBe(originalInput);
    expect(hashGameState(f.state)).toBe(originalState);
    const choiceId = f.input.playerView.pendingChoice!.choiceId;
    const paid = take(f.state, "corp", currentOffer(f.input, "resolve_choice", undefined, choiceId).actionId, {
      choiceId,
      selectedOptionIds: ["pay"],
    });
    const declined = take(f.state, "corp", decision.actionId!, {
      choiceId,
      selectedOptionIds: ["decline"],
    });
    const paidCleanup = take(
      paid,
      "runner",
      recordedCleanupId(paid, f.nextOriginalRunnerAction.actionId),
    );
    const declinedCleanup = take(
      declined,
      "runner",
      recordedCleanupId(declined, f.nextOriginalRunnerAction.actionId),
    );
    expect(paidCleanup.run).toBeUndefined();
    expect(declinedCleanup.run).toBeUndefined();
    expect(declinedCleanup.runner).toEqual(paidCleanup.runner);
    for (const id of f.input.playerView.run!
      .runEndTrashUsedBreakerIdsThisRun!) {
      const { counters: declinedCounters, ...declinedCard } =
        declinedCleanup.cardInstances[id]!;
      const { counters: paidCounters, ...paidCard } =
        paidCleanup.cardInstances[id]!;
      expect(declinedCard).toEqual(paidCard);
      expect(paidCleanup.runner.heap).toContain(id);
      // No live counters remain; an empty or zero-valued map is equivalent.
      expect(Object.values(paidCounters ?? {}).every((amount) => amount === 0)).toBe(true);
      expect(Object.values(declinedCounters ?? {}).every((amount) => amount === 0)).toBe(true);
    }
    expect(declinedCleanup.corp.credits - paidCleanup.corp.credits).toBe(3);
  },
);
it("retains activation in the native multiaccess control instead of inventing a closed horizon", () => {
  const f = fixture("g1d296"),
    decision = chooseAiAction(f.input);
  expect(f.input.playerView.run!.breach!.remainingCount).toBe(1);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual(["pay"]);
});
it("retains the useful penalty on the native unused Rental target after access cleanup", () => {
  const f = fixture("g26d95"),
    decision = chooseAiAction(f.input);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual(["pay"]);
  expect(f.input.playerView.run!.breach!.remainingCount).toBe(0);
  expect(
    f.input.playerView.run!.runEndTrashUsedBreakerIdsThisRun,
  ).toBeUndefined();
  const choiceId = f.input.playerView.pendingChoice!.choiceId;
  const paid = take(f.state, "corp", currentOffer(f.input, "resolve_choice", undefined, choiceId).actionId, {
    choiceId,
    selectedOptionIds: ["pay"],
  });
  const cleanup = take(paid, "runner", recordedCleanupId(paid, f.nextOriginalRunnerAction.actionId));
  const target = f.input.playerView.opponent.rig!.find(
    (c: { subtypes?: string[] }) => c.subtypes?.includes("icebreaker"),
  )!;
  expect(cleanup.run).toBeUndefined();
  expect(cleanup.runner.rig.programs).toContain(target.instanceId);
  expect(cleanup.cardInstances[target.instanceId]!.counters?.pattel).toBe(1);
});
it("retains the native Runner-bound access penalty even when the used breaker expires", () => {
  const f = fixture("g31d405"),
    decision = chooseAiAction(f.input);
  expect(
    f.input.playerView.run!.runEndTrashUsedBreakerIdsThisRun!.length,
  ).toBeGreaterThan(0);
  expect(f.input.playerView.run!.breach!.remainingCount).toBe(0);
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.selectedChoices?.selectedOptionIds).toEqual(["pay"]);
});
it.each(["run", "targets", "remaining_access", "selected_option"])(
  "fails closed when the native expiry binding changes: %s",
  (mode) => {
    const f = fixture("g3d108");
    chooseAiAction(f.input);
    const portfolio = residentPlanPortfolioSnapshot(f.input)!;
    const altered = structuredClone(f.input);
    if (mode === "run") altered.playerView.run!.runId += "-changed";
    if (mode === "targets")
      altered.playerView.run!.runEndTrashUsedBreakerIdsThisRun = [];
    if (mode === "remaining_access")
      altered.playerView.run!.breach!.remainingCount = 1;
    if (mode === "selected_option") {
      const executor = portfolio.instances.find(
        (p) => p.instanceId === portfolio.executorInstanceId,
      )!;
      const state = executor.moduleState as {
        signal: { accessPaymentChoiceBinding: { selectedOptionIds: string[] } };
      };
      state.signal.accessPaymentChoiceBinding.selectedOptionIds = ["pay"];
    }
    const action = altered.legalActions.find(
      (a: AiDecisionInputWithDeckCapabilities["legalActions"][number]) =>
        a.type === "resolve_choice",
    )!;
    expect(() =>
      selectedChoicesForDecision(altered, action, {} as never, portfolio),
    ).toThrow(expect.objectContaining({ code: "window_origin_missing" }));
  },
);

it("rejects an invalid indexed payment effect on the native expiry input", () => {
  const { input } = fixture("g3d108");
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
  });
  expect(corpAccessPaymentChoiceSignal(input, candidates)).toBeDefined();
  const choice = input.playerView.pendingChoice!;
  const parts = choice.source.split(":");
  parts[2] = "97";
  choice.source = parts.join(":");
  expect(corpAccessPaymentChoiceSignal(input, candidates)).toBeUndefined();
});
