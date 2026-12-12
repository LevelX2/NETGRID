import { expectedPlanId } from "../../test-fixtures/expected-plan-id.test-support";
import { assessCorpTerminalAgendaDefense } from "../../corp/defense/corp-terminal-agenda-defense";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { buildAiDecisionInputDto } from "../../input-dto";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { projectExactCorpIceRezRoute } from "../../runtime/corp-exact-ice-rez-route";
import { assessCorpExactIceRezAgainstScoreReserves } from "../../corp/defense/corp-defense-score-reserve";
import { bindCurrentCentralAccessCompanion } from "./current-central-access.test-support";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { createGameAfterSetup } from "@netgrid/engine";
import { projectCorpIcePostRezRunQuote } from "../../../../engine/src/game/view/visible-post-rez-run-quote";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

/** Native component companion for the recorded fixed ICE segment. This models
 * only the producer's physical path/version inputs, not the historical game.
 * Its native strength must agree with the recorded visible board. */
function bindInnerRezCompanion(input: AiDecisionInputWithDeckCapabilities) {
  const view = input.playerView,
    run = view.run;
  if (!run || run.runId === undefined || run.position?.kind !== "ice")
    throw Error("Missing recorded ICE position");
  const server = view.servers.find((s) => s.id === run.position!.serverId)!;
  const state = createGameAfterSetup({ seed: "fixed-inner-rez-component" });
  state.stateVersion = view.stateVersion;
  state.timingPoint = view.timingPoint;
  state.corp.credits = view.own.credits;
  state.runner.credits = view.opponent.credits;
  state.corp.servers.find((s) => s.id === server.id)!.ice = server.ice.map(
    (c) => c.instanceId,
  );
  for (const ice of server.ice) {
    if (!ice.known || ice.definitionId === undefined)
      throw Error("Unknown recorded ICE");
    state.cardInstances[ice.instanceId] = {
      instanceId: ice.instanceId,
      definitionId: ice.definitionId,
      owner: "corp",
      controller: "corp",
      faceup: false,
      rezzed: ice.rezzed === true,
      advancementCounters: 0,
      strengthModifier: 0,
      zone: { side: "corp", zone: "serverIce", serverId: server.id },
      ...(ice.counters ? { counters: structuredClone(ice.counters) } : {}),
    };
  }
  state.run = {
    runId: run.runId,
    attackedServerId: run.attackedServerId,
    phase: "approach_ice",
    position: run.position,
    approachedIceId: server.ice[run.position.iceIndex]!.instanceId,
    successful: false,
    brokenSubroutineIndexes: [],
    resolvedSubroutineIndexes: [],
  };
  for (const ice of server.ice.slice(0, run.position.iceIndex)) {
    const quote = projectCorpIcePostRezRunQuote(state, ice.instanceId, ice);
    if (!quote?.complete) throw Error("Unsupported fixed inner-rez component");
    expect(quote.effectiveRunQuote.effectiveStrength).toBe(ice.strength);
    ice.effectivePostRezRunQuote = quote;
  }
}

function checkpoint(game: 23 | 26, credits?: number) {
  const cp = readCompactReplay(
    new URL(
      `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-475-r3-g${game}-d${game === 23 ? 91 : 71}.json`,
      import.meta.url,
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  };

  if (credits !== undefined) cp.input.playerView.own.credits = credits;
  bindCurrentCentralAccessCompanion(cp.input, 1);
  bindInnerRezCompanion(cp.input);
  const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
  const action = input.legalActions.find((a) => a.type === "rez_ice")!;
  const server = input.playerView.servers.find((s) => s.id === "hq")!;
  const sourceCard = server.ice.find((c) => c.instanceId === action.source)!;
  const candidate = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "corp",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      server.ice.map((c) => [c.instanceId, c.definitionId!]),
    ),
  }).find((c) => c.actionId === action.actionId)!;
  const route = projectExactCorpIceRezRoute({
    input,
    candidate,
    sourceCard,
    targetServerId: server.id,
  })!;
  expect(route).toBeDefined();
  return { input, runtime: cp.runtime, action, route };
}

describe("pairing 475: current-run reserve requires a fundable inner stopping rez", () => {
  it.each([23, 26] as const)(
    "does not reserve an unaffordable ten-credit inner ICE in original game %i",
    (game) => {
      const { input, route } = checkpoint(game);
      expect(input.playerView.own.credits).toBe(game === 23 ? 7 : 4);
      expect(
        assessCorpExactIceRezAgainstScoreReserves({
          input,
          route,
          scoreProjects: [],
        }),
      ).toMatchObject({
        preservesReserve: true,
        requiredCreditsAfterRez: game === 23 ? 0 : 2,
      });
      expect(
        assessCorpExactIceRezAgainstScoreReserves({
          input,
          route,
          scoreProjects: [],
        }).currentRunFollowupIceId,
      ).toBeUndefined();
    },
  );

  it.each([23, 26] as const)(
    "uses the original legal current rez through the existing defense root and step in game %i",
    (game) => {
      const { input, runtime, action } = checkpoint(game);
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId,
        runtime,
      );
      const decision = chooseAiAction(input);
      expect(decision).toMatchObject({
        actionId: action.actionId,
        fallbackUsed: false,
        timeoutUsed: false,
      });
      const plan = decision.decisionDebug!.planFirstDecision!;
      expect(plan.rootPlanInstanceId).toBe(expectedPlanId("corp.defend_servers", "server-defense-portfolio"));
      expect(plan.leafExecutorInstanceId).toBe(plan.rootPlanInstanceId);
      expect(plan.selectedStep!.planInstanceId).toBe(plan.rootPlanInstanceId);
      expect(plan.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: input.playerView.stateVersion,
        planInstanceId: plan.rootPlanInstanceId,
        stepId: plan.selectedStep!.stepId,
      });
    },
  );

  it.each([
    [23, 9, true, 0],
    [23, 10, false, 10],
    // Money fits, but the inner proof requires the outer ICE to remain unrezzed.
    [23, 15, false, 10],
    [26, 9, true, 2],
    [26, 10, false, 12],
    [26, 12, true, 12],
  ] as const)(
    "keeps exact inner stopping reserve at game %i / %i credits",
    (game, credits, preservesReserve, requiredCreditsAfterRez) => {
      const { input, route } = checkpoint(game, credits);
      expect(
        assessCorpExactIceRezAgainstScoreReserves({
          input,
          route,
          scoreProjects: [],
        }),
      ).toMatchObject({ preservesReserve, requiredCreditsAfterRez });
    },
  );
  it("preserves the compatible inner proof even when the excluded outer rez would leave enough credits", () => {
    const { input, route } = checkpoint(23, 15);
    const defense = assessCorpTerminalAgendaDefense(
      input,
      route.targetServerId,
      "current-terminal-run",
    );
    if (!defense) throw new Error("Missing current terminal defense proof");
    expect(defense.best.selectedRezCosts).toHaveLength(1);
    const selected = defense.best.selectedRezCosts[0]!;
    expect(selected.iceInstanceId).not.toBe(route.sourceCardInstanceId);
    expect(selected.credits).toBe(10);
    const inner = input.playerView.servers
      .find((s) => s.id === route.targetServerId)!
      .ice.find((c) => c.instanceId === selected.iceInstanceId)!;
    expect(inner.effectivePostRezRunQuote).toMatchObject({
      complete: true,
      unrezzedOuterContinuation: {
        runId: input.playerView.run!.runId,
        assumption: "outer_ice_remain_unrezzed",
        skippedIceIds: expect.arrayContaining([route.sourceCardInstanceId]),
      },
    });
    const reserve = assessCorpExactIceRezAgainstScoreReserves({
      input,
      route,
      scoreProjects: [],
    });
    expect(reserve.availableCreditsAfterRez).toBeGreaterThanOrEqual(
      reserve.requiredCreditsAfterRez,
    );
    expect(reserve).toMatchObject({
      preservesReserve: false,
      requiredCreditsAfterRez: 10,
    });
  });
});
