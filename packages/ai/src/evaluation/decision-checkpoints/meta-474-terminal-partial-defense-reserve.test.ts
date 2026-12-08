import {
  applyAction,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { currentCorpApproach } from "./current-corp-approach.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { projectExactCorpIceRezRoute } from "../../runtime/corp-exact-ice-rez-route";
import { assessCorpTerminalAgendaDefense } from "../../corp/defense/corp-terminal-agenda-defense";
import { assessCorpExactIceRezAgainstScoreReserves } from "../../corp/defense/corp-defense-score-reserve";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);

function checkpoint() {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-474-r4-g12-d403.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    validation: Record<string, boolean>;
  };
  expect(Object.values(cp.validation)).toEqual(Array(9).fill(true));
  const authored = currentCorpApproach(cp.input);
  expect(
    authored.input.playerView.corpCurrentCentralAccessQuote?.accessCount,
  ).toBe(2);
  return authored;
}

function assessment(input: AiDecisionInputWithDeckCapabilities) {
  const server = input.playerView.servers.find((s) => s.id === "rd")!;
  const sourceCard = server.ice.at(-1)!;
  const candidates = buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: input.side,
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: Object.fromEntries(
      server.ice.map((c) => [c.instanceId, c.definitionId!]),
    ),
  });
  const rezAction = input.legalActions.find((a) => a.type === "rez_ice")!;
  const candidate = candidates.find((c) => c.actionId === rezAction.actionId)!;
  const route = projectExactCorpIceRezRoute({
    input,
    candidate,
    sourceCard,
    targetServerId: server.id,
  })!;
  expect(route).toBeDefined();
  const defense = assessCorpTerminalAgendaDefense(
    input,
    server.id,
    "current-terminal-run",
  )!;
  const reserve = assessCorpExactIceRezAgainstScoreReserves({
    input,
    route,
    scoreProjects: [],
  });
  return { route, defense, reserve, sourceCard };
}

describe("pairing 474: reserve the best funded partial terminal defense", () => {
  it("retains the known four-credit inner tax instead of spending five on a weaker outer tax", () => {
    const { input } = checkpoint();
    const { route, defense, reserve } = assessment(input);
    expect(route.after).toMatchObject({
      runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
      runnerCreditsRemainingOnBestAccessPath: 8,
    });
    expect(defense.best).toMatchObject({
      totalSelectedRezCost: 4,
      protection: {
        runnerAccessSuccessProbability: { numerator: 1, denominator: 1 },
        runnerCreditsRemainingOnBestAccessPath: 0,
      },
      selectedRezCosts: [
        {
          iceInstanceId: input.playerView.servers
            .find((s) => s.id === "rd")!
            .ice.find((c) => c.definitionId === 464)!.instanceId,
          credits: 4,
        },
      ],
    });
    expect(reserve).toMatchObject({
      preservesReserve: false,
      availableCreditsAfterRez: 2,
      requiredCreditsAfterRez: 4,
      immediateRezIceIds: defense.best.selectedRezCosts.map(
        (c) => c.iceInstanceId,
      ),
    });
  });

  it("declines that rez through the same legal defense root, executor and current step", () => {
    const { input, runtime, state } = checkpoint();
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      runtime,
    );
    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({
      actionId: input.legalActions.find((a) => a.type === "decline_rez")!
        .actionId,
      fallbackUsed: false,
      timeoutUsed: false,
    });
    expect(
      input.legalActions.some((a) => a.actionId === decision.actionId),
    ).toBe(true);
    expectCurrentPlanBinding(input, decision, {
      root: "corp.defend_servers",
      executor: "corp.defend_servers",
    });
    if (!decision.actionId)
      throw Error("Current native Defense action missing");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) throw Error(JSON.stringify(result.error));
    expect(result.state.corp.credits).toBe(state.corp.credits);
    expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
    const replay = replayEvents(
      state,
      result.state.eventLog.slice(state.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(result.state));
  });

  it.each([
    [8, false],
    [9, false],
  ] as const)(
    "does not treat a conditional inner quote as permission to rez the outer at %i credits",
    (credits, preservesReserve) => {
      const { input } = checkpoint();
      input.playerView.own.credits = credits;
      const { reserve } = assessment(input);
      expect(reserve).toMatchObject({
        preservesReserve,
        requiredCreditsAfterRez: 4,
        availableCreditsAfterRez: credits - 5,
      });
    },
  );
  it.each([
    "run",
    "skipped_source",
    "outer_rezzed",
    "stale",
    "missing_price",
    "absent_run",
  ] as const)(
    "rejects a conditional inner projection with a changed %s fact",
    (changed) => {
      const { input } = checkpoint();
      const server = input.playerView.servers.find((s) => s.id === "rd")!;
      const inner = server.ice.find((c) => c.definitionId === 464)!;
      const post = inner.effectivePostRezRunQuote;
      if (!post?.complete || !post.unrezzedOuterContinuation)
        throw Error("Native conditional quote missing");
      if (changed === "run") post.unrezzedOuterContinuation.runId++;
      if (changed === "skipped_source")
        post.unrezzedOuterContinuation.skippedIceIds.pop();
      if (changed === "outer_rezzed") server.ice.at(-1)!.rezzed = true;
      if (changed === "stale") post.expiresAtStateVersion--;
      if (changed === "missing_price") delete inner.effectiveRezCostQuote;
      if (changed === "absent_run") delete input.playerView.run;
      expect(
        assessCorpTerminalAgendaDefense(input, "rd", "current-terminal-run"),
      ).toBeUndefined();
    },
  );
  it("keeps an explicitly unsupported optional projection diagnostic without inventing its protection", () => {
    const { input } = checkpoint();
    const { defense } = assessment(input);
    expect(defense.best.evidence).toContain("unavailableCurrentRunRezCount:1");
    expect(defense.best.selectedRezCosts).toHaveLength(1);
    expect(defense.best.selectedRezCosts[0]!.iceDefinitionId).toBe(464);
  });
});
