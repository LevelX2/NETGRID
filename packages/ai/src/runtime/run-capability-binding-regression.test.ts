import { assertReplayFacts } from "../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { afterEach, expect, it } from "vitest";
import {
  canonicalCapabilityId,
  planningCardByDefinitionId,
} from "@netgrid/cards/planning";
import type { LegalAction } from "@netgrid/shared";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { boundMakeRunEffect } from "../actions/bound-make-run-effect";
import { projectRunnerRunActions } from "../actions/run-action-projection";
import { buildAiDecisionInputDto } from "../input-dto";
import type { AiDecisionInputWithDeckCapabilities } from "./ai-decision-input";
import { releaseAiMatchRuntime } from "./match-runtime-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../evaluation/decision-checkpoints/runtime-checkpoint";

type Capture = {
  actor: "runner";
  stateVersion: number;
  stateHash: string;
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
  decisionLocalEngineQuotes: { availability: string };
  validation: Record<string, boolean>;
};

const matchId = "match_9b57cce5496ca906";
afterEach(() => releaseAiMatchRuntime(matchId));

function capture() {
  const replay = JSON.parse(
    readFileSync(
      new URL(
        "../../../../data/scenarios/ai-decision-checkpoints/cp-match-9b57-social-engineering-d22.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as Capture;
  expect(replay).toMatchObject({
    actor: "runner",
    stateVersion: 42,
    stateHash: "fnv1a:ff89071f",
  });
  assertReplayFacts(replay.validation);
  expect(replay.decisionLocalEngineQuotes.availability).toBe("not_applicable");
  const input = { ...replay.input, ...buildAiDecisionInputDto(replay.input) };
  expect(input.playerView.opponent).not.toHaveProperty("gripOrHq");
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    replay.runtime,
  );
  return input;
}

function deferredRun(input: AiDecisionInputWithDeckCapabilities): LegalAction {
  const matches = input.legalActions.filter(
    (a) => a.type === "play_event" && input.playerView.own.gripOrHq.some(
      (card) => card.instanceId === a.source && card.definitionId === 323,
    ),
  );
  expect(matches).toHaveLength(1);
  const [action] = matches;
  expect(action).toMatchObject({
    type: "play_event",
    expiresAtStateVersion: input.playerView.stateVersion,
    costs: [{ clicks: 1, credits: 1 }],
    payload: {
      cardImplementationAbilityId: 407,
      cardImplementationEffectKind:
        "secret_spend_guess_then_targeted_bypass_run",
    },
  });
  return action!;
}

it("resolves the captured live failure through an existing bound plan, deterministically", () => {
  const input = capture();
  const deferred = deferredRun(input);
  const before = JSON.stringify({
    playerView: input.playerView,
    legalActions: input.legalActions,
    eventTail: input.eventTail,
  });
  const decision = chooseAiAction(input);
  const offered = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  );
  expect(offered).toBeDefined();
  expect(offered!.expiresAtStateVersion).toBe(42);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan.rootPlanInstanceId).toBeTruthy();
  expect(plan.leafExecutorInstanceId).toBe(plan.selectedStep!.planInstanceId);
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: 42,
  });
  expect(decision.actionId).not.toBe(deferred.actionId);
  expect(
    JSON.stringify({
      playerView: input.playerView,
      legalActions: input.legalActions,
      eventTail: input.eventTail,
    }) === before,
  ).toBe(true);
  releaseAiMatchRuntime(matchId);
  expect(chooseAiAction(capture())).toEqual(decision);
});

it("keeps a canonical deferred bypass out of ordinary Make-Run effect binding", () => {
  const input = capture();
  const action = deferredRun(input);
  expect(boundMakeRunEffect(input, action, 323)).toBeUndefined();
  expect(projectRunnerRunActions({ input })).toContainEqual(
    expect.objectContaining({
      actionId: action.actionId,
      projectionStatus: "missing_target_options",
    }),
  );
});

it.each([
  { cardImplementationAbilityId: 375 },
  { cardImplementationAbilityKey: "unknown_run_capability" },
])("rejects contradictory deferred capability bindings: %j", (binding) => {
  const input = capture();
  const action = deferredRun(input);
  const invalid = { ...action, payload: { ...action.payload, ...binding } };
  expect(() => boundMakeRunEffect(input, invalid, 323)).toThrowError(
    "missing_action_semantics",
  );
});

it("retains independent successful-run parameters of a canonical ordinary Make-Run ability", () => {
  const input = capture();
  const ability = planningCardByDefinitionId(296)!.engine.abilities!.find((a) =>
    a.effects.some((effect) => effect.kind === "make_run"),
  )!;
  const action = deferredRun(input);
  const ordinary = {
    ...action,
    payload: {
      cardImplementationAbilityKey: ability.capabilityKey,
      cardImplementationAbilityId: canonicalCapabilityId(
        296,
        ability.capabilityKey,
      ),
    },
  };
  expect(boundMakeRunEffect(input, ordinary, 296)).toMatchObject({
    kind: "make_run",
    successfulRunRunnerCreditGain: 10,
    successfulRunRequiresCorpCredits: true,
  });
});
