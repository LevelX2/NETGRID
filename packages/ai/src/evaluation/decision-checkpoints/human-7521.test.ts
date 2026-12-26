import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { legalActionsFor } from "@netgrid/engine";
import type { LegalAction } from "@netgrid/shared";
import { materialSampleFixture } from "../../../../engine/src/test-fixtures/material-sample-fixture";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

// These captures preserve their historical legal action sets. In the regression
// harness only, use the current Engine offer for Material Sample: the old
// heap-return capability was retired when the card changed to stack search.
function useCurrentMaterialSampleOffer(
  captured: AiDecisionInputWithDeckCapabilities,
): AiDecisionInputWithDeckCapabilities {
  const historical = captured.legalActions.filter(
    (action) =>
      action.abilityRef?.sourceAbilityId === 962 &&
      action.payload?.cardImplementationAbilityKey ===
        "successful_run_return_heap_hardware",
  );
  if (!historical.length) return captured;
  const fixture = materialSampleFixture();
  const nativeOffers = legalActionsFor(fixture.state, "runner").filter(
    (action) => action.type === "play_event" && action.source === fixture.event,
  );
  const rebind = (action: LegalAction): LegalAction => {
    const known = historical.find((entry) => entry.actionId === action.actionId);
    if (!known) return action;
    const source = captured.playerView.own.gripOrHq.find(
      (card) => card.instanceId === action.source,
    );
    expect(source).toMatchObject({ definitionId: 1256 });
    expect(action.abilityRef).toEqual(known.abilityRef);
    expect(action.payload?.serverId).toBe(known.payload?.serverId);
    const native = nativeOffers.find(
      (option) => option.payload?.serverId === action.payload?.serverId,
    );
    if (!native?.payload || !native.abilityRef)
      throw Error("current_material_sample_checkpoint_offer_missing");
    expect(native.costs).toEqual(action.costs);
    expect(native.targetRequirements).toEqual(action.targetRequirements);
    expect(native.timingPoint).toBe(action.timingPoint);
    expect(native.payload.cardImplementationAbilityKey).toBe(
      "successful_run_search_install_hardware",
    );
    return {
      ...action,
      actionId: native.actionId.replaceAll(fixture.event, action.source),
      abilityRef: {
        ...native.abilityRef,
        sourceCardInstanceId: action.source,
      },
      payload: { ...native.payload, cardId: action.source },
    };
  };
  return {
    ...captured,
    legalActions: captured.legalActions.map(rebind),
    playerView: {
      ...captured.playerView,
      legalActions: captured.playerView.legalActions.map(rebind),
    },
  };
}

function decide(index: number) {
  const capture = JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-7521-d${index}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
  expect(capture.provenance).toBe(
    "reconstructed_from_persisted_decision_sources",
  );
  assertReplayFacts(capture.validation);

  const current = useCurrentMaterialSampleOffer(capture.input);
  const input: AiDecisionInputWithDeckCapabilities = {
    ...current,
    ...buildAiDecisionInputDto(current),
  };
  expect(input.matchId).toBe("match_75210290f4104eff");
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    capture.runtime,
  );
  const before = JSON.stringify({
    view: input.playerView,
    legal: input.legalActions,
  });
  const decision = chooseAiAction(input);
  expect(
    JSON.stringify({ view: input.playerView, legal: input.legalActions }) ===
      before,
  ).toBe(true);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = input.legalActions.find(
    (candidate) => candidate.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  expect(plan.route?.stepId).toBe(plan.selectedStep?.stepId);
  expect(plan.route?.planInstanceId).toBe(plan.leafExecutorInstanceId);
  return { input, action, plan };
}

function expectContestOfRemote(
  input: AiDecisionInputWithDeckCapabilities,
  action: LegalAction,
): void {
  expect(action.payload?.serverId).toBe("r1");
  if (action.type === "play_event") {
    // The contest is the contract, not the historic basic-action entry point.
    // The only permitted card-driven alternative is the current Material Sample.
    expect(action.payload).toMatchObject({
      runnerEventRun: true,
      cardImplementationAbilityKey: "successful_run_search_install_hardware",
    });
    expect(action.abilityRef?.sourceCardInstanceId).toBe(action.source);
    expect(
      input.playerView.own.gripOrHq.find(
        (card) => card.instanceId === action.source,
      ),
    ).toMatchObject({ definitionId: 1256 });
  } else {
    expect(action.type).toBe("start_run");
  }
}

it.each([110, 161, 164])(
  "D%i contests the existing accelerator before another installation",
  (n) => {
    const { input, action, plan } = decide(n);
    expectContestOfRemote(input, action);
    expect(plan.selectedPlan?.moduleId).toBe("runner.contest_remote");
    const target = evaluateRunnerRunTargets({ input }).find(
      (t) => t.actionId === action.actionId,
    )!;
    expect(target.knownAccessState).toBe("known_payoff");
    expect(target.creditsAfterRun).toBeGreaterThanOrEqual(3);
    if (n !== 110)
      expect(target.prerunReserveQuote).toMatchObject({
        scoringRemoteTrashCredits: 3,
        status: "satisfied",
      });
  },
);
it.each([113, 167])("D%i still contests a newly occupied fort", (n) => {
  const { input, action, plan } = decide(n);
  expectContestOfRemote(input, action);
  expect(plan.selectedPlan?.moduleId).toBe("runner.contest_remote");
});
it.each([82, 124, 183])(
  "D%i removes the already active scoring source at access",
  (n) => {
    const { input, action, plan } = decide(n);
    expect(action.type).toBe("trash_accessed_card");
    expect(action.source).toBe(input.playerView.run?.accessedCard?.instanceId);
    expect(plan.selectedPlan?.moduleId).toBe("runner.convert_run_window");
  },
);
it("D84 does not transfer the paid bonus to a different unrezzed copy", () => {
  const { action, input } = decide(84);
  expect(input.playerView.run?.accessedCard?.rezzed).toBe(false);
  expect(action.type).toBe("decline_trash");
});
it.each([99, 129, 145, 155])(
  "D%i sells the spent search hardware while preserving link and encounter support",
  (n) => {
    const { action, input, plan } = decide(n);
    expect(action).toMatchObject({
      type: "play_event",
      payload: { onPlayTrashCardId: "c7mr" },
    });
    expect(
      input.playerView.own.rig?.find((c) => c.instanceId === "c7mr")
        ?.definitionId,
    ).toBe(1236);
    expect(plan.selectedPlan?.moduleId).toBe(
      n === 129 ? "runner.rig_and_coverage" : "runner.economy",
    );
    if (n === 155) {
      const remote = input.legalActions.find(a => a.type === "start_run" && a.source === "basic_action" && a.payload?.serverId === "r1");
      expect(remote).toBeDefined();
      const target = evaluateRunnerRunTargets({ input }).find(
        (t) => t.actionId === remote!.actionId,
      )!;
      expect(target.prerunReserveQuote).toMatchObject({
        status: "blocked",
        scoringRemoteTrashCredits: 3,
        creditGap: 1,
      });
    }
  },
);
it.each([88, 222])("D%i never spends an unfunded route", (n) => {
  const { action, input } = decide(n);
  const remote = input.legalActions.find(a => a.type === "start_run" && a.source === "basic_action" && a.payload?.serverId === "r1");
  expect(remote).toBeDefined();
  expect(action.actionId).not.toBe(remote!.actionId);
});
