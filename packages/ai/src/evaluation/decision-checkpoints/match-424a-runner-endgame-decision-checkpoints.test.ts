import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashGameState,
} from "@netgrid/engine";
import { eventModificationChoice } from "../../../../engine/src/game/damage/prevention-window";
import { describe, expect, it } from "vitest";

import forceShieldJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-424a-01-force-shield-vs-krash.json";
import insideJobArchivesJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-424a-02-inside-job-archives.json";
import mramJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-424a-03-mram-not-mu.json";
import remoteInformationJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-424a-04-matchpoint-remote-information.json";
import blockedMatchpointJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-424a-05-blocked-matchpoint-sequence.json";
import krashPathJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-424a-06-krash-path-unpayable.json";
import fallGuyTagAvoidanceJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-424a-07-fall-guy-tag-avoidance.json";
import firstDamagePreventionJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-424a-08-force-shield-damage-prevention.json";
import discardPathToolsJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-424a-09-discard-path-tools.json";
import secondDamagePreventionJson from "../../../../../data/scenarios/ai-decision-checkpoints/cp-424a-10-force-shield-damage-prevention.json";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { runAiDecisionCheckpoint } from "./checkpoint-runner";

describe("match 424A runner endgame decision checkpoints", () => {
  it.each([
    [
      "424A-F02 builds the liquid reserve instead of using Inside Job on Archives",
      insideJobArchivesJson,
    ],
    [
      "424A-F04 pressures the matchpoint ICE before committing the remote run",
      remoteInformationJson,
    ],
    [
      "424A-F05 pressures the blocked matchpoint ICE before the run",
      blockedMatchpointJson,
    ],
  ])("satisfies %s", (_label, json) => {
    const cp = fixture(json),
      result = runAiDecisionCheckpoint(cp);
    expect(result.ok, result.message).toBe(true);
    const state = cp.engine.testOnlyGameState;
    state.eventLog = structuredClone(cp.engine.eventPrefix);
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: result.selectedAction!.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!applied.ok) throw Error(applied.error.message);
    expect(applied.state.runner.clicks).toBe(state.runner.clicks - 1);
    if (json === insideJobArchivesJson) {
      expect(
        result.input.legalActions.some(
          (a) =>
            a.type === "play_event" &&
            state.cardInstances[a.source]?.definitionId === 306 &&
            a.payload?.serverId === "archives",
        ),
      ).toBe(true);
      expect(applied.state.runner.credits).toBe(state.runner.credits + 1);
    } else {
      expectRemotePreparation(result);
      expect(applied.state.runner.credits).toBe(state.runner.credits - 1);
      expect(applied.state.pendingChoice?.side).toBe("runner");
      expect(applied.state.pendingChoice?.options).toContainEqual(
        expect.objectContaining({
          metadata: expect.objectContaining({
            targetServerId: "r1",
            targetIcePosition: 2,
          }),
        }),
      );
    }
  });

  it("builds breaker coverage without treating discarded damage as acute shield demand", () => {
    const checkpoint = fixture(forceShieldJson);
    const result = runAiDecisionCheckpoint(checkpoint);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
    const executor =
      result.decision!.decisionDebug!.planFirstDecision!.selectedPlan!;
    expect(
      residentPlanPortfolioSnapshot(result.input)!.instances.find(
        (instance) => instance.instanceId === executor.instanceId,
      )!.moduleState,
    ).toMatchObject({
      gap: { targetServerId: "rd", requiredRole: "breaker_wall" },
    });
  });

  it("gives a legally installed second shield its separate two-point prevention capacity", () => {
    const checkpoint = fixture(forceShieldJson);
    const state = checkpoint.engine.testOnlyGameState;
    const secondShield = getLegalActions(state, "runner").find(
      (action) =>
        action.type === "install_card" &&
        state.cardInstances[action.source!]?.definitionId === 240 &&
        action.payload?.runnerProgramTrashBeforeInstall !== true,
    );
    expect(secondShield).toBeDefined();
    expect(
      getPlayerView(state, "runner").own.freeNetOrCoreDamagePreventionRemaining,
    ).toBe(2);
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: secondShield!.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!applied.ok) throw new Error(applied.error.message);
    expect(
      getPlayerView(applied.state, "runner").own
        .freeNetOrCoreDamagePreventionRemaining,
    ).toBe(4);
  });

  it("keeps corrected MRAM hand-size semantics at the historical decision", () => {
    expectCheckpointToPass(fixture(mramJson));
  });

  it.each([
    ["Fall Guy against Hunter", fallGuyTagAvoidanceJson, "prevent_tag", 373, 1],
    [
      "Force Shield against Vacant Soulkiller",
      firstDamagePreventionJson,
      "prevent_damage",
      240,
      2,
    ],
    [
      "Force Shield against Neural Blade",
      secondDamagePreventionJson,
      "prevent_damage",
      240,
      1,
    ],
  ] as const)(
    "applies the actual prevention and compares passing: %s",
    (_label, json, kind, definitionId, amount) => {
      const checkpoint = currentDamagePreventionFixture(json);
      const result = runAiDecisionCheckpoint(checkpoint);
      expect(result.ok, result.message).toBe(true);
      const state = checkpoint.engine.testOnlyGameState,
        choice = state.pendingChoice!;
      const selected = result.decision!.selectedChoices!;
      const ids = selected.selectedOptionIds;
      if (!Array.isArray(ids) || ids.length !== 1)
        throw Error("Expected one prevention option");
      const option = choice.options.find((o) => o.id === ids[0]);
      expect(option?.metadata).toMatchObject({ optionKind: kind, amount });
      const cardId = option?.metadata?.sourceCardInstanceId;
      if (!cardId) throw Error("Missing prevention source");
      expect(state.cardInstances[cardId]!.definitionId).toBe(definitionId);
      const pass = choice.options.find(
        (o) =>
          o.metadata?.optionKind ===
          (kind === "prevent_tag" ? "receive_tag" : "do_not_prevent"),
      );
      if (!pass) throw Error("No unprevented control");
      function resolve(selectedChoices: Record<string, unknown>) {
        const applied = applyAction(state, {
          matchId: state.matchId,
          side: "runner",
          actionId: result.selectedAction!.actionId,
          clientKnownStateVersion: state.stateVersion,
          selectedChoices,
        });
        if (!applied.ok) throw Error(applied.error.message);
        return applied.state.runner;
      }
      const protectedRunner = resolve(selected),
        unprotectedRunner = resolve({
          choiceId: choice.choiceId,
          selectedOptionIds: [pass.id],
        });
      expect(protectedRunner.credits).toBe(state.runner.credits);
      if (kind === "prevent_tag") {
        expect(protectedRunner.tags).toBe(state.runner.tags);
        expect(unprotectedRunner.tags).toBe(state.runner.tags + amount);
        expect(state.runner.heap).not.toContain(cardId);
        expect(protectedRunner.heap).toContain(cardId);
        expect(unprotectedRunner.heap).not.toContain(cardId);
      } else {
        expect(protectedRunner.grip).toEqual(state.runner.grip);
        expect(unprotectedRunner.grip).toHaveLength(
          state.runner.grip.length - amount,
        );
        expect(protectedRunner.coreDamage).toBe(state.runner.coreDamage);
        expect(unprotectedRunner.coreDamage).toBe(
          state.runner.coreDamage +
            (json === firstDamagePreventionJson ? amount : 0),
        );
      }
    },
  );

  it("retains the unique path tools at the historical D93 discard", () => {
    expectCheckpointToPass(fixture(discardPathToolsJson));
  });

  it("classifies the installed-Krash HQ path as unpayable rather than missing wall coverage", () => {
    const result = runAiDecisionCheckpoint(fixture(krashPathJson));
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);

    expectRemotePreparation(result);
    const hq = directHq(result);
    expect(hq).toMatchObject({
      pathPassability: "blocked_unpayable",
      pathCost: 14,
      creditsAfterRun: -2,
      recommendation: "gain_credits_first",
    });
    expect(hq?.evidence).toEqual(
      expect.arrayContaining([
        "path_passability:blocked_unpayable",
        "visible_break_cost:14",
      ]),
    );
  });

  it("keeps a real missing-coverage state distinct while preserving the terminal remote route", () => {
    const missingCoverage = mutateFixture(krashPathJson, (checkpoint) => {
      const state = checkpoint.engine.testOnlyGameState;
      const krash = state.runner.rig.programs.find(
        (instanceId) => state.cardInstances[instanceId]?.definitionId === 251,
      );
      if (!krash) throw new Error("Expected installed Krash control card");
      const wallBreakers = state.runner.rig.programs.filter(
        (instanceId) => state.cardInstances[instanceId]?.definitionId === 251,
      );
      state.runner.rig.programs = state.runner.rig.programs.filter(
        (instanceId) => !wallBreakers.includes(instanceId),
      );
      for (const breaker of wallBreakers) {
        state.runner.heap.push(breaker);
        state.cardInstances[breaker] = {
          ...state.cardInstances[breaker]!,
          zone: { side: "runner", zone: "heap" },
        };
      }
      const hq = state.corp.servers.find((server) => server.id === "hq");
      const neuralBlade = hq?.ice.find(
        (instanceId) => state.cardInstances[instanceId]?.definitionId === 470,
      );
      if (!neuralBlade)
        throw new Error("Expected rezzed Neural Blade control ICE");
      state.cardInstances[neuralBlade] = {
        ...state.cardInstances[neuralBlade]!,
        rezzed: false,
      };
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "424A-F06-MISSING-COVERAGE-CONTROL";
      delete checkpoint.expectation.runTargets;
    });
    const result = runAiDecisionCheckpoint(missingCoverage);
    expect(result.ok, `${result.code}: ${result.message}`).toBe(true);

    expectRemotePreparation(result);
    const hq = directHq(result);
    expect(hq).toMatchObject({
      pathPassability: "blocked_missing_coverage",
      recommendation: "find_breaker_first",
    });
  });

  it("keeps a funded installed-Krash path reachable", () => {
    const funded = mutateFixture(krashPathJson, (checkpoint) => {
      checkpoint.engine.testOnlyGameState.runner.credits = 14;
      checkpoint.source.kind = "synthetic_companion";
      checkpoint.source.findingId = "424A-F06-FUNDED-KRASH-CONTROL";
      checkpoint.expectation.runTargets = [
        {
          action: { type: "start_run" },
          targetServerId: "hq",
          pathPassability: "reachable",
          pathCost: 14,
          creditsAfterRun: 0,
        },
      ];
    });
    const result = runAiDecisionCheckpoint(funded);
    expect(result.ok, result.message).toBe(true);
    expectRemotePreparation(result);
    const hq = directHq(result);
    expect(hq).toMatchObject({
      pathPassability: "reachable",
      pathCost: 14,
      creditsAfterRun: 0,
    });
  });
});

type Result = ReturnType<typeof runAiDecisionCheckpoint>;
function directHq({ input }: Result) {
  const actions = input.legalActions.filter(
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  expect(actions).toHaveLength(1);
  return evaluateRunnerRunTargets({ input }).find(
    (t) => t.actionId === actions[0]!.actionId,
  );
}
function expectRemotePreparation(result: Result) {
  const { root, action } = expectCurrentPlanBinding(
    result.input,
    result.decision!,
    { root: "runner.contest_remote", target: { kind: "server", id: "r1" } },
  );
  const ice = result.input.playerView.servers.find((s) => s.id === "r1")!
    .ice[2]!;
  expect(ice.instanceId).toBeDefined();
  expect(root.moduleState).toMatchObject({
    signal: {
      routePreparation: "targeted_ice_trash",
      targetedIceTrashCommitment: {
        serverId: "r1",
        targetIceInstanceId: ice.instanceId,
        sourceActionId: action.actionId,
      },
    },
  });
}
function fixture(value: unknown): AiDecisionCheckpointV1 {
  return structuredClone(value) as AiDecisionCheckpointV1;
}

function mutateFixture(
  value: unknown,
  mutation: (fixture: AiDecisionCheckpointV1) => void,
): AiDecisionCheckpointV1 {
  const result = fixture(value);
  mutation(result);
  result.engine.stateHash = hashGameState(result.engine.testOnlyGameState);
  return result;
}

function currentDamagePreventionFixture(
  value: unknown,
): AiDecisionCheckpointV1 {
  return mutateFixture(value, (checkpoint) => {
    const { imminentEvent, eventModificationWindow, pendingChoice } =
      checkpoint.engine.testOnlyGameState;
    if (
      !imminentEvent ||
      !["damage", "add_tag"].includes(imminentEvent.eventType) ||
      !eventModificationWindow ||
      eventModificationWindow.side !== "runner" ||
      !pendingChoice ||
      ![
        "v120.event_modification.prevent",
        "v120.event_modification.avoid",
      ].includes(pendingChoice.source) ||
      pendingChoice.side !== "runner"
    ) {
      throw new Error("Missing captured Runner damage prevention window");
    }
    checkpoint.engine.testOnlyGameState.pendingChoice = eventModificationChoice(
      checkpoint.engine.testOnlyGameState,
      eventModificationWindow,
      imminentEvent,
      checkpoint.engine.testOnlyGameState.stateVersion,
    );
    checkpoint.source.kind = "synthetic_companion";
    checkpoint.source.findingId += "-CURRENT-CHOICE-METADATA";
  });
}

function expectCheckpointToPass(checkpoint: AiDecisionCheckpointV1): void {
  const result = runAiDecisionCheckpoint(checkpoint);
  expect(result.ok, `${result.code}: ${result.message}`).toBe(true);
}
