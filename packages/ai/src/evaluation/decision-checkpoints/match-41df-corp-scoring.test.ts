import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { beforeEach, describe, expect, it } from "vitest";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { scoreRouteExposure } from "../../corp/score/score-route-risk";
import {
  corpFreeRezBoardCompanion,
  currentCorpBoardPosition,
} from "../corp-free-rez-board.test-support";
import { applyAction } from "@netgrid/engine";
import type { CorpScoreProjectSignal } from "../../plans/corp-score-contracts";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
  restoreResidentPlanPortfolioMemorySnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

type Replay = {
  schemaVersion: string;
  stateVersion: number;
  input: AiDecisionInputWithDeckCapabilities;
  runtime: AiRuntimeCheckpointV1;
  validation: Record<string, boolean>;
};

function capture(index: number): Replay {
  return readCompactReplay<Replay>(
    new URL(
      `../../../../../data/scenarios/ai-decision-checkpoints/cp-41df-d${index}-score-replay.json`,
      import.meta.url,
    ),
  );
}

function decide(index: number) {
  const replay = capture(index);
  // Current-rule companion: four standard Runner actions, with one reserved
  // for the run. This is an explicit scenario parameter, not a repair of the
  // original capture or a runtime default for missing Engine facts.
  const { input, state } = currentCorpBoardPosition(replay.input);
  input.playerView.runnerNextTurnCreditClicks = 3;
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    replay.runtime,
  );
  return { input, state, decision: chooseAiAction(input) };
}

describe("match 41df Corp scoring", () => {
  beforeEach(() => resetResidentPlanPortfolioMemory());

  it.each([127, 172, 176, 210])(
    "rejects a missing public preparation horizon at D%i",
    (index) => {
      const replay = capture(index);
      delete replay.input.playerView.runnerNextTurnCreditClicks;
      expect(
        replay.input.playerView.runnerNextTurnCreditClicks,
      ).toBeUndefined();
      expect(() => chooseAiAction(replay.input)).toThrow(
        "corp_public_heap_preparation:invalid_preparation_click_quote",
      );
    },
  );

  it.each([19, 89, 91, 127, 172, 176, 210])(
    "validates actor-safe historical capture D%i",
    (index) => {
      const replay = capture(index);
      expect(replay.schemaVersion).toBe(
        "netgrid-ai-decision-checkpoint-replay-v1",
      );
      expect(Object.values(replay.validation).every(Boolean)).toBe(true);
      expect(replay.input.playerView.stateVersion).toBe(replay.stateVersion);
      expect(replay.input.side).toBe("corp");
      expect(replay.input.playerView.opponent).not.toHaveProperty("gripOrHq");
    },
  );

  it.each([19, 89, 91, 127, 172, 176, 210])(
    "records current legal selection at D%i",
    (index) => {
      const { input, decision } = decide(index);

      expect(
        input.legalActions.some(
          (action) => action.actionId === decision.actionId,
        ),
      ).toBe(true);
    },
  );

  it.each([
    [19, "rd"],
    [127, "hq"],
    [172, "hq"],
  ] as const)(
    "preserves scoring resources instead of redundant central ICE at D%i",
    (index, serverId) => {
      const { input, decision } = decide(index);
      const selected = input.legalActions.find(
        (action) => action.actionId === decision.actionId,
      )!;
      expect(
        selected.payload?.placement === "ice" &&
          selected.payload?.serverId === serverId,
      ).toBe(false);
    },
  );

  it("converts the discounted operation directly into the known stopping ICE at D13", () => {
    const { input, state } = corpFreeRezBoardCompanion(capture(13).input, 107);
    input.playerView.runnerNextTurnCreditClicks = 3;
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (offer) => offer.actionId === decision.actionId,
    )!;
    // Bind Emergency Rig to the only unrezzed Coyote on the current board.
    const candidates = input.playerView.servers.flatMap((server) =>
      server.ice.filter((ice) => !ice.rezzed && ice.definitionId === 74),
    );
    expect(candidates).toHaveLength(1);
    const target = candidates[0]!.instanceId;
    expect(state.cardInstances[action.source]!.definitionId).toBe(107);
    expect(action).toMatchObject({
      type: "play_operation",
      costs: [{ clicks: 1, credits: 1 }],
      payload: { targetCardId: target, xValue: 1 },
    });
    expect(typeof action.payload?.operationFreeRezRunQuoteJson).toBe("string");
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) throw new Error(applied.error.message);
    expect(applied.state.cardInstances[target]!.rezzed).toBe(true);
    // Coyote's real on-rez income makes this a net improvement over Basic
    // Credit while also activating the stop; the printed payment is not net.
    expect(applied.state.corp.credits).toBeGreaterThan(state.corp.credits + 1);
    expect(applied.state.corp.clicks).toBe(state.corp.clicks - 1);
  });

  it.each([
    { live: false, covered: true },
    { live: true, covered: true },
    { live: false, covered: false },
    { live: true, covered: false },
  ])(
    "revalidates D91 score protection with live=$live and Runner coverage=$covered",
    ({ live, covered }) => {
      const replay = capture(91);
      const { input, state } = corpVisibleBoardCompanion(replay.input, {
        missingVisibility: "standard_installation",
        omitOpaqueRunnerInstallations: true,
        modify: (state) => {
          if (covered) return;
          for (const id of [...state.runner.rig.programs]) {
            removeFromAllZones(state, id);
            state.runner.heap.push(id);
            state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
          }
          state.runner.memoryUsed = 0;
        },
      });
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId,
        replay.runtime,
      );
      if (live) {
        expect(
          replay.runtime.residentPlanPortfolio?.turnPlanCommitment,
        ).toBeDefined();
        restoreResidentPlanPortfolioMemorySnapshot(
          input,
          replay.runtime.residentPlanPortfolio,
        );
      }
      const decision = chooseAiAction(input);
      const selected = input.legalActions.find(
        (action) => action.actionId === decision.actionId,
      )!;
      const project = residentPlanPortfolioSnapshot(input)!
        .instances.filter((p) => p.moduleId === "corp.score_agenda")
        .map(
          (p) => (p.moduleState as { signal: CorpScoreProjectSignal }).signal,
        )
        .find(
          (p) => p.phase === "advance_agenda" && p.agendaDefinitionId === 409,
        )!;
      expect(project.feasible).toBe(!covered);
      expect(project.routeAssessment).toBe(
        covered
          ? "corp_score_protection_required"
          : "corp_funded_protected_score_advance",
      );
      if (covered) expect(selected.type).not.toBe("advance_card");
      else {
        expect(selected.type).toBe("advance_card");
        expect(selected.source).toBe(project.agendaInstanceId);
        const applied = applyAction(state, {
          matchId: state.matchId,
          side: "corp",
          actionId: selected.actionId,
          clientKnownStateVersion: state.stateVersion,
        });
        expect(applied.ok).toBe(true);
        if (!applied.ok) throw Error(applied.error.message);
        expect(
          applied.state.cardInstances[selected.source]!.advancementCounters,
        ).toBe(state.cardInstances[selected.source]!.advancementCounters + 1);
      }
    },
  );

  it("rejects D89's exposed install when three basic credit actions precede the next run", () => {
    const replay = capture(89);
    // Explicit counterfactual with the new Engine horizon; stored capture stays unchanged.
    const { input } = currentCorpBoardPosition(replay.input);
    input.playerView.runnerNextTurnCreditClicks = 3;
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot!.deckSnapshotId,
      replay.runtime,
    );
    const decision = chooseAiAction(input);
    const selected = input.legalActions.find(
      (action) => action.actionId === decision.actionId,
    )!;
    expect(
      selected.type === "install_card" &&
        selected.payload?.placement === "root" &&
        selected.payload?.serverId === "r2" &&
        input.playerView.own.gripOrHq.some(
          (card) =>
            card.instanceId === selected.source && card.type === "agenda",
        ),
    ).toBe(false);
  });
  it.each([
    // Includes the three basic preparation credits in the current companion.
    [176, 12],
    [210, 26],
  ])(
    "compares unsafe emergency routes without inventing protection at D%i",
    (index, remaining) => {
      const { input, state, decision } = decide(index!);
      const selected = input.legalActions.find(
        (action) => action.actionId === decision.actionId,
      )!;
      const retainedProjects = residentPlanPortfolioSnapshot(input)!
        .instances.filter(
          (instance) => instance.moduleId === "corp.score_agenda",
        )
        .map(
          (instance) =>
            (instance.moduleState as { signal: CorpScoreProjectSignal }).signal,
        )
        .filter(
          (project) =>
            project.phase === "install_agenda" &&
            (index === 210 || project.feasible),
        );
      const projects = retainedProjects.filter(
        (project) =>
          project.protectionNeed?.observedAtStateVersion ===
          input.playerView.stateVersion,
      );
      for (const stale of retainedProjects.filter(
        (project) => !projects.includes(project),
      )) {
        expect(stale.feasible).toBe(false);
        expect(
          scoreRouteExposure(stale, input.playerView.stateVersion),
        ).toEqual({
          knowledge: "unknown",
          reason: "missing_or_unbound_protection",
        });
      }
      expect(projects.length).toBeGreaterThan(1);
      for (const project of projects)
        expect(
          scoreRouteExposure(project, input.playerView.stateVersion),
        ).toMatchObject({
          knowledge: "known",
          probability: { numerator: 1, denominator: 1 },
        });
      if (index === 210) {
        // Current strict terminal-steal protection keeps these unsafe routes
        // blocked; their exact exposure remains available for comparison.
        expect(projects.every((project) => !project.feasible)).toBe(true);
        // A concrete installed central reserve now precedes unsafe emergency
        // installs. The route comparison remains independently observable.
        const { root, executor } = expectCurrentPlanBinding(input, decision, {
          root: "corp.defend_servers",
          executor: "corp.economy",
        });
        const hq = input.playerView.servers.find(
          (server) => server.id === "hq",
        )!;
        // Only the unrezzed Colonel Failure in HQ needs these four credits.
        const reserves = hq.ice.filter(
          (ice) => !ice.rezzed && ice.definitionId === 73,
        );
        expect(reserves).toHaveLength(1);
        const reserve = reserves[0]!;
        expect(reserve.effectiveRezCostQuote).toMatchObject({
          complete: true,
          cardId: reserve.instanceId,
          targetServerId: hq.id,
          expiresAtStateVersion: state.stateVersion,
          finalCredits: state.corp.credits + 4,
        });
        expect(root.moduleState).toMatchObject({
          kind: "defense",
          signals: expect.arrayContaining([
            expect.objectContaining({
              serverId: hq.id,
              phase: "fund_rez_reserve",
              targetIceInstanceId: reserve.instanceId,
              centralPressure: "terminal",
              rezReserveNeed: expect.objectContaining({
                observedAtStateVersion: state.stateVersion,
                currentCredits: state.corp.credits,
                requiredCredits: state.corp.credits + 4,
                fundingGap: 4,
              }),
            }),
          ]),
        });
        expect(executor).toMatchObject({
          parentInstanceId: root.instanceId,
          target: {
            kind: "capability",
            id: `defense-reserve:${hq.id}:${reserve.instanceId}`,
          },
        });
        expect(decision.evidence).toContain(
          `plan_priority_delegated_from:${root.instanceId}`,
        );
        expect(selected).toMatchObject({
          type: "gain_credit",
          source: "basic_action",
          costs: [{ clicks: 1 }],
        });
        const applied = applyAction(state, {
          matchId: state.matchId,
          side: "corp",
          actionId: selected.actionId,
          clientKnownStateVersion: state.stateVersion,
        });
        if (!applied.ok) throw Error(applied.error.message);
        expect(applied.state.corp.credits).toBe(state.corp.credits + 1);
        expect(applied.state.corp.clicks).toBe(state.corp.clicks - 1);
        const remote = projects.find((project) => project.serverId === "r2");
        expect(remote).toBeDefined();
        expect(
          scoreRouteExposure(remote!, input.playerView.stateVersion),
        ).toMatchObject({
          knowledge: "known",
          runnerCreditsRemaining: remaining,
        });
        return;
      }
      const selectedProject = projects.find(
        (project) =>
          project.agendaInstanceId === selected.source &&
          project.serverId === selected.payload?.serverId,
      )!;
      expect(
        scoreRouteExposure(selectedProject, input.playerView.stateVersion),
      ).toMatchObject({
        knowledge: "known",
        runnerCreditsRemaining: remaining,
      });
      expect(selected.payload?.serverId).toBe("r2");
    },
  );
});
