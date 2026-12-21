import { visibleWinningArchivesAccess } from "../../runtime/runner-archives-score";
import { byCurrentRun, currentOffer } from "../../test-fixtures/current-offer.test-support";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { runnerDefenseHandBufferFacts } from "../../runner/defense-recovery/defense-signals";
import { runnerCostEffectiveCoverageRecovery } from "../../runner/rig-coverage/coverage-recovery";
import {
  applyAction,
  getLegalActions,
  validateGameState,
} from "@netgrid/engine";
import { currentRunnerMainBoardCompanion } from "./search-preparation-quote.test-support";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { getPlayerView } from "@netgrid/engine";
import type { PublicGameEvent, VisibleCard } from "@netgrid/shared";
import { afterEach, describe, expect, it } from "vitest";

import multipleAccessReplay from "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-405-prepared-path-hazard-d293.json";
import efficientBreakerReplay from "../../../../../data/scenarios/ai-decision-checkpoints/cp-ce27c6b1-d97-efficient-breaker-replay.json";
import terminalSpendReplay from "../../../../../data/scenarios/ai-decision-checkpoints/cp-ce27c6b1-d112-terminal-spend-replay.json";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { runnerFinalClickCentralAccessBeforeTerminalScore } from "../../plans/runner-run-purpose";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";

function capturedInput(fixture: unknown, credits?: number) {
  const { input, runtime, stateVersion, validation } = structuredClone(
    fixture,
  ) as {
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
    stateVersion: number;
    validation: Record<string, boolean>;
  };
  // Explicit resource countermodel, rather than a historical reserve claim.
  if (credits !== undefined) input.playerView.own.credits = credits;
  const deckSnapshotId = input.ownDeckSnapshot?.deckSnapshotId;
  if (!deckSnapshotId) throw new Error("Expected the captured Runner deck.");
  expect(Object.values(validation).every((value) => value === true)).toBe(true);
  expect(input.playerView.stateVersion).toBe(stateVersion);
  restoreAiRuntimeCheckpoint(input, deckSnapshotId, runtime);
  const projected = buildAiDecisionInputDto(input);
  return { ...input, ...projected };
}

function cheaperBreakerInstall(input: AiDecisionInputWithDeckCapabilities) {
  const answer = input.playerView.own.gripOrHq.find(
    (card) => card.title === "Loony Goon",
  );
  const install = input.legalActions.find(
    (action) =>
      action.type === "install_card" &&
      action.source === answer?.instanceId &&
      action.payload?.runnerProgramTrashBeforeInstall !== true,
  );
  if (!install) throw new Error("Expected the captured direct installation.");
  return install;
}

function centralAndRemoteRoutes(input: AiDecisionInputWithDeckCapabilities) {
  const routes = evaluateRunnerRunTargets({
    input,
    ...(input.ownDeckCapabilities
      ? { deckCapabilities: input.ownDeckCapabilities }
      : {}),
  });
  const hq = routes.find(byCurrentRun(input, "hq"));
  const remote = routes.find(byCurrentRun(input, "r1"));
  if (!hq || !remote) throw new Error("Expected both recorded run routes.");
  return { hq, remote, routes };
}

function visibleOpponentAgenda(
  input: AiDecisionInputWithDeckCapabilities,
  points: number,
  serverId: NonNullable<VisibleCard["effectiveStealCostQuote"]>["serverId"],
): VisibleCard {
  const source = input.playerView.opponent.scoreArea?.find(
    (card) => card.type === "agenda" && card.agendaPoints === points,
  );
  if (!source)
    throw new Error("Expected a scored agenda of the requested size.");
  const instanceId = source.instanceId + "_review_" + serverId;
  return {
    ...source,
    instanceId,
    known: true,
    rezzed: false,
    effectiveStealCostQuote: {
      agendaInstanceId: instanceId,
      serverId,
      stateVersion: input.playerView.stateVersion,
      creditCost: 0,
      complete: true,
    },
  };
}

afterEach(resetResidentPlanPortfolioMemory);

describe("Runner contest recovery", () => {
  it("restores options before spending either of the two remaining hand cards at decision 97", () => {
    const input = capturedInput(efficientBreakerReplay);
    expect(input.playerView.own.gripOrHq.map((c) => c.title).sort()).toEqual([
      "Loony Goon",
      "Wizard\u2019s Book",
    ]);
    const decision = chooseAiAction(input);
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
    ).toBe("draw_card");
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(input.playerView.own.gripOrHq).toHaveLength(2);
  });

  it("requotes the actual cheaper HQ path after a native Loony Goon installation and restores its hand buffer", () => {
    const captured = capturedInput(efficientBreakerReplay);
    // Current authored component: own inventory and known board are retained;
    // no historical hidden order is reconstructed by this installation test.
    const before = currentRunnerMainBoardCompanion(captured).state;
    const current = buildAiDecisionInput(before, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: captured.ownDeckSnapshot!,
    });
    const install = cheaperBreakerInstall(current);
    const result = applyAction(before, {
      matchId: before.matchId,
      side: "runner",
      actionId: install.actionId,
      clientKnownStateVersion: before.stateVersion,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    const input = buildAiDecisionInput(result.state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: captured.ownDeckSnapshot!,
    });
    expect(
      getPlayerView(result.state, "runner").own.rig!.find(
        (c) => c.instanceId === install.source,
      )?.title,
    ).toBe("Loony Goon");
    expect(input.playerView.own.gripOrHq.map((c) => c.title)).toEqual([
      "Wizard\u2019s Book",
    ]);
    expect(input.playerView.own.credits).toBe(12);
    expect(centralAndRemoteRoutes(input).hq.pathCost).toBe(7);
    const decision = chooseAiAction(input);
    expect(
      input.legalActions.find((a) => a.actionId === decision.actionId)?.type,
    ).toBe("draw_card");
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  });

  it("prices the exact current recovery offer independently of the global hand-buffer decision", () => {
    const input = capturedInput(efficientBreakerReplay, 11);
    const install = cheaperBreakerInstall(input);
    const hq = centralAndRemoteRoutes(input).hq;
    const candidates = buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: input.side,
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId: Object.fromEntries(
        input.playerView.own.gripOrHq.map((c) => [
          c.instanceId,
          c.definitionId!,
        ]),
      ),
    });
    const recovery = () =>
      runnerCostEffectiveCoverageRecovery(
        input,
        candidates,
        hq,
        input.ownDeckCapabilities!,
        0,
      );
    expect(recovery()).toMatchObject({
      totalRecoveryCost: 11,
      installActionId: install.actionId,
    });
    const source = input.playerView.own.gripOrHq.find(
      (c) => c.instanceId === install.source,
    )!;
    expect(source.installCost).toBe(4);
    const price = install.costs.find((c) => c.credits === 4)!;
    price.credits = 5;
    expect(source.installCost).toBe(4);
    expect(recovery()?.visibleAnswer?.instanceId).not.toBe(source.instanceId);
  });

  it.each(["equal installation plus run cost", "no remaining click"] as const)(
    "preserves the old route when the upgrade has %s",
    (reason) => {
      const input = capturedInput(efficientBreakerReplay);
      input.playerView.own.credits = 11;
      const install = cheaperBreakerInstall(input);
      const hq = evaluateRunnerRunTargets({ input }).find(
        byCurrentRun(input, "hq"),
      );
      if (!hq) throw new Error("Expected the recorded HQ route.");
      expect(hq).toMatchObject({
        pathCost: 12,
        pathPassability: "blocked_unpayable",
        routeQuote: { fundingGap: 1 },
      });
      const candidates = buildActionSemanticCandidates({
        legalActions: input.legalActions,
        observerSide: input.side,
        stateVersion: input.playerView.stateVersion,
        visibleSourceDefinitionsByInstanceId: Object.fromEntries(
          input.playerView.own.gripOrHq.map((card) => [
            card.instanceId,
            card.definitionId!,
          ]),
        ),
      });
      const deck = input.ownDeckCapabilities;
      if (!deck) throw new Error("Expected the captured breaker profiles.");
      const { minimumHandBuffer } = runnerDefenseHandBufferFacts(
        input,
        [hq],
        () => false,
      );
      const recovery = runnerCostEffectiveCoverageRecovery(
        input,
        candidates,
        hq,
        deck,
        minimumHandBuffer,
      );
      expect(recovery).toMatchObject({
        totalRecoveryCost: 11,
        visibleAnswer: { title: "Loony Goon" },
      });
      expect(recovery?.installActionId).toBe(install.actionId);
      if (reason === "equal installation plus run cost") {
        input.playerView.own.gripOrHq.find(
          (c) => c.title === "Loony Goon",
        )!.installCost = 5;
        install.costs.find((c) => c.credits === 4)!.credits = 5;
        const after = runnerCostEffectiveCoverageRecovery(
          input,
          candidates,
          hq,
          deck,
          minimumHandBuffer,
        );
        expect(after?.visibleAnswer?.title).not.toBe("Loony Goon");
      } else {
        input.playerView.own.clicks = 1;
        const after = runnerCostEffectiveCoverageRecovery(
          input,
          candidates,
          hq,
          deck,
          minimumHandBuffer,
        );
        // The persistent installation may be staged, but it does not certify
        // a current-turn run. Its native zero-click boundary is tested below.
        expect(after?.installActionId).toBe(install.actionId);
        expect(after?.sameTurnPreparation).not.toBe(true);
      }
    },
  );

  it("a controlled last-action native installation leaves no executable current-run suffix", () => {
    const input = capturedInput(efficientBreakerReplay, 11);
    input.playerView.own.clicks = 1;
    input.planningStateIdentity = buildPlanningStateIdentity(input);
    const install = cheaperBreakerInstall(input);
    // Native execution of the declared component position proves the boundary:
    // the affordable persistent rig remains useful, but no current run fits.
    const { state } = currentRunnerMainBoardCompanion(input);
    const native = getLegalActions(state, "runner").find(
      (a) =>
        a.type === "install_card" &&
        a.source === install.source &&
        !a.payload?.runnerProgramTrashBeforeInstall,
    )!;
    expect(native.costs).toEqual(install.costs);
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: native.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!applied.ok) throw Error(JSON.stringify(applied.error));
    expect(applied.state.runner.clicks).toBe(0);
    expect(validateGameState(applied.state)).toEqual({ ok: true, errors: [] });
    const after = buildAiDecisionInput(applied.state, "runner", {
      difficulty: input.difficulty,
      profileId: input.profileId,
      ownDeckSnapshot: input.ownDeckSnapshot!,
    });
    expect(after.legalActions.some((a) => a.type === "start_run")).toBe(false);
    const end = chooseAiAction(after);
    expect(
      after.legalActions.find((a) => a.actionId === end.actionId)?.type,
    ).toBe("end_turn");
    expect(end.fallbackUsed).toBe(false);
  });

  it("spends the native terminal budget on the last Remote chance despite a funded central alternative", () => {
    const input = capturedInput(terminalSpendReplay);
    const { hq, remote } = centralAndRemoteRoutes(input);
    expect(hq).toMatchObject({
      pathCost: 7,
      creditsAfterRun: 9,
      routeQuote: { reachability: "guaranteed_access", fundingGap: 0 },
    });
    expect(remote.prerunReserveQuote).toMatchObject({
      status: "satisfied",
      creditGap: 0,
      requiredCredits: 0,
      riskTolerance: "terminal_remote_last_chance",
    });
    expect(remote.routeQuote?.reachability).toBe("conditional_access");
    const decision = chooseAiAction(input);
    expect(decision.actionId).toBe(remote.actionId);
    expect(decision.fallbackUsed).toBe(false);
    const plan = decision.decisionDebug!.planFirstDecision!;
    expect(plan.rootPlanInstanceId).toBe(plan.selectedPlan!.instanceId);
    expect(plan.leafExecutorInstanceId).toBe(plan.rootPlanInstanceId);
    expect(plan).toMatchObject({
      selectedPlan: { moduleId: "runner.contest_remote" },
      route: {
        actionId: remote.actionId,
        stepId: expect.stringContaining(":contest"),
        stateVersion: input.playerView.stateVersion,
      },
    });
  });

  it("keeps the legal Archives run but withdraws a guaranteed win behind an unknown installation", () => {
    const input = capturedInput(terminalSpendReplay);
    const view = input.playerView;
    const archives = view.servers.find((server) => server.id === "archives")!;
    archives.root.push(visibleOpponentAgenda(input, 3, archives.id));
    view.opponent.discardCount++;
    const run = currentOffer(input, "start_run", "archives");
    expect(visibleWinningArchivesAccess(input, view.own.credits)).toBe(true);
    archives.archivesInstalledRoot = [
      { instanceId: "hidden-archives-root-0", known: false },
    ];
    const projected = buildAiDecisionInputDto(input);
    expect(currentOffer(projected, "start_run", "archives").actionId).toBe(run.actionId);
    expect(visibleWinningArchivesAccess(projected, view.own.credits)).toBe(false);
  });

  it("takes a known payable winning agenda in unprotected Archives", () => {
    const input = capturedInput(terminalSpendReplay);
    const view = input.playerView;
    const archives = view.servers.find((server) => server.id === "archives")!;
    archives.root.push(visibleOpponentAgenda(input, 3, archives.id));
    view.opponent.discardCount++;

    const decision = chooseAiAction(input);
    expect(decision).toMatchObject({
      actionId: currentOffer(input, "start_run", "archives").actionId,
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          selectedPlan: { moduleId: "runner.pressure_central" },
          route: {
            actionId: currentOffer(input, "start_run", "archives").actionId,
            stateVersion: view.stateVersion,
          },
        },
      },
    });
  });

  it("considers an immediately affordable multiple access in the same last-click window", () => {
    const input = capturedInput(terminalSpendReplay);
    const example =
      multipleAccessReplay.input as unknown as AiDecisionInputWithDeckCapabilities;
    const event = example.legalActions.find(
      (action) =>
        action.type === "play_event" &&
        example.playerView.own.gripOrHq.some(
          (card) =>
            card.instanceId === action.source && card.definitionId === 159,
        ),
    )!;
    const card = example.playerView.own.gripOrHq.find(
      (card) => card.instanceId === event.source,
    )!;
    input.playerView.own.gripOrHq.push(structuredClone(card));
    input.legalActions.push({
      ...structuredClone(event),
      expiresAtStateVersion: input.playerView.stateVersion,
    });

    const offered = evaluateRunnerRunTargets({ input }).find(
      (target) => target.actionId === event.actionId,
    )!;
    expect(offered.pathPassability).toBe("reachable");
    expect(chooseAiAction(input)).toMatchObject({
      actionId: currentOffer(input, "start_run", "r1").actionId,
      fallbackUsed: false,
      decisionDebug: {
        planFirstDecision: {
          selectedPlan: { moduleId: "runner.contest_remote" },
        },
      },
    });
  });

  it("takes funded central access when the visible remote agenda cannot give Corp enough points", () => {
    const input = capturedInput(terminalSpendReplay);
    const view = input.playerView;
    view.opponent.agendaPoints = 4;
    const remote = view.servers.find((server) => server.id === "r1")!;
    remote.root = [
      { ...visibleOpponentAgenda(input, 1, remote.id), advancementCounters: 1 },
    ];
    // Keep the remote out of current reach even after the unknown-agenda
    // reserve is replaced by the assessment of a visible agenda.
    for (const ice of remote.ice.slice(0, 2)) {
      for (const copy of [1, 2]) {
        const iceId = ice.instanceId + "_review_" + copy;
        remote.ice.unshift({
          ...ice,
          instanceId: iceId,
          effectiveRunQuote: {
            ...ice.effectiveRunQuote!,
            iceInstanceId: iceId,
          },
        });
      }
    }

    const decision = chooseAiAction(input);
    expect(decision.actionId).not.toBe(currentOffer(input, "start_run", "r1").actionId);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(
      centralAndRemoteRoutes(input).remote.prerunReserveQuote?.riskTolerance,
    ).not.toBe("terminal_remote_last_chance");
  });

  it("does not contest a reachable second remote that can only contain an upgrade", () => {
    const input = capturedInput(terminalSpendReplay);
    const view = input.playerView;
    const id = "r2";
    const label = "Remote 2";
    const remote = view.servers.find((server) => server.id === "r1")!;
    view.servers.push({
      ...remote,
      id,
      label,
      root: [{ instanceId: "hidden_remote2_upgrade", known: false }],
      ice: [],
      runnerAgendaStealCostQuote: {
        ...remote.runnerAgendaStealCostQuote!,
        serverId: id,
      },
    });
    const run = currentOffer(input, "start_run", "r1");
    input.legalActions.push({
      ...run,
      actionId: "rs." + id,
      payload: { ...run.payload, serverId: id },
    });
    const events: PublicGameEvent[] = [
      {
        eventId: 179,
        type: "install_card",
        stateVersionBefore: 177,
        stateVersionAfter: 178,
        turnSerial: 28,
        stateHashAfter: "fnv1a:d0000000",
        visibilityClass: "public",
        publicPayload: {
          actor: "corp",
          actionType: "install_card",
          serverLabel: label,
          installPlacement: "root",
          replacedRootIndices: "0",
          rootReplacementSingleMainSlot: true,
        },
      },
      {
        eventId: 180,
        type: "score_agenda",
        stateVersionBefore: 178,
        stateVersionAfter: 179,
        turnSerial: 28,
        stateHashAfter: "fnv1a:d0000001",
        visibilityClass: "public",
        publicPayload: {
          actor: "corp",
          actionType: "score_agenda",
          targets: { scoredFromServerId: id },
          cardDefinitionId: 405,
        },
      },
    ];
    view.publicEvents.push(...events);
    input.eventTail.push(...events);

    const { routes } = centralAndRemoteRoutes(input);
    expect(routes.find((route) => route.targetServerId === id)).toMatchObject({
      pathPassability: "reachable",
      accessPayoffContestable: false,
    });
    const decision = chooseAiAction(input);
    expect(decision.actionId).not.toBe(currentOffer(input, "start_run", "r2").actionId);
    expect(decision.fallbackUsed).toBe(false);
    expect(
      input.legalActions.some(
        (action) => action.actionId === decision.actionId,
      ),
    ).toBe(true);
  });

  it("keeps three hand cards when no draw can restore the shared defense buffer", () => {
    const input = capturedInput(efficientBreakerReplay);
    const nonInstallableCard =
      terminalSpendReplay.input.playerView.own.gripOrHq.find(
        (card) => card.title === "Desperate Competitor",
      )!;
    input.playerView.own.gripOrHq.push(
      structuredClone(nonInstallableCard) as VisibleCard,
    );
    input.playerView.own.stackOrRdCount = 0;
    input.legalActions = input.legalActions.filter(
      (action) => action.type !== "draw_card",
    );

    const decision = chooseAiAction(input);
    const selected = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    )!;
    expect(["gain_credit", "activated_card_ability", "start_run"]).toContain(
      selected.type,
    );
    expect(selected.source).not.toBe(cheaperBreakerInstall(input).source);
    expect(input.playerView.own.gripOrHq).toHaveLength(3);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  });

  it.each([16, 18])(
    "prices unknown ICE before admitting a conditional HQ chance at %s credits",
    (credits) => {
      const input = capturedInput(terminalSpendReplay);
      const view = input.playerView;
      view.own.credits = credits;
      const hqServer = view.servers.find((server) => server.id === "hq")!;
      const remoteServer = view.servers.find((server) => server.id === "r1")!;
      const hiddenIce = remoteServer.ice.find((card) => !card.known)!;
      hqServer.ice.push({ ...hiddenIce, instanceId: "review_hidden_hq_ice" });
      const additionalDefense = remoteServer.ice.find(
        (card) => card.title === "Cinderella",
      )!;
      for (const copy of [1, 2]) {
        const iceInstanceId = additionalDefense.instanceId + "_review_" + copy;
        remoteServer.ice.unshift({
          ...additionalDefense,
          instanceId: iceInstanceId,
          effectiveRunQuote: {
            ...additionalDefense.effectiveRunQuote!,
            iceInstanceId,
          },
        });
      }

      const { hq, routes } = centralAndRemoteRoutes(input);
      const hasReserve = credits === 18;
      expect(hq.routeQuote).toMatchObject({
        reachability: "conditional_access",
        conditionalReasons: ["unknown_ice_on_route"],
      });
      expect(hq.prerunReserveQuote?.status).toBe(
        hasReserve ? "satisfied" : "blocked",
      );
      expect(
        runnerFinalClickCentralAccessBeforeTerminalScore(input, hq, routes, 3),
      ).toBe(hasReserve);
      const decision = chooseAiAction(input);
      if (hasReserve) expect(decision.actionId).toBe(hq.actionId);
      else expect(decision.actionId).not.toBe(hq.actionId);
      expect(decision.fallbackUsed).toBe(false);
    },
  );

  it("revalues the same legal accesses when Corp draws the known R&D top", () => {
    function decide(corpAction: "gain_credit" | "mandatory_draw") {
      resetResidentPlanPortfolioMemory();
      const input = capturedInput(terminalSpendReplay);
      const view = input.playerView;
      const before = view.stateVersion;
      const beforeTurn = view.turnSerial!;
      view.stateVersion += 2;
      view.turnSerial = beforeTurn + 2;
      input.legalActions = input.legalActions.map((action) => ({
        ...action,
        expiresAtStateVersion: view.stateVersion,
      }));
      for (const server of view.servers) {
        if (server.runnerAgendaStealCostQuote)
          server.runnerAgendaStealCostQuote.stateVersion = view.stateVersion;
      }
      const agenda = view.opponent.scoreArea!.find(
        (card) => card.agendaPoints === 3,
      )!;
      const events: PublicGameEvent[] = [
        {
          eventId: before + 1 + 1,
          type: "access_card",
          stateVersionBefore: before,
          stateVersionAfter: before + 1,
          turnSerial: beforeTurn,
          stateHashAfter: "fnv1a:ab000001",
          visibilityClass: "hidden_info_barrier",
          publicPayload: {
            actor: "runner",
            actionType: "access_card",
            serverId: "rd",
            serverLabel: "R&D",
            accessIndex: 0,
            baseAccessCount: 1,
            effectiveAccessCount: 1,
            cardDefinitionId: agenda.definitionId!,
          },
        },
        {
          eventId: view.stateVersion + 1,
          type: corpAction,
          stateVersionBefore: before + 1,
          stateVersionAfter: view.stateVersion,
          turnSerial: beforeTurn + 1,
          stateHashAfter: "fnv1a:ab000002",
          visibilityClass: "public",
          publicPayload: {
            actor: "corp",
            actionType: corpAction,
            ...(corpAction === "mandatory_draw"
              ? { corpRdDrawnToHqCount: 1 }
              : {}),
          },
        },
      ];
      view.publicEvents.push(...events);
      input.eventTail.push(...events);
      const sideSafe = { ...input, ...buildAiDecisionInputDto(input) };
      const targets = evaluateRunnerRunTargets({ input: sideSafe });
      const decision = chooseAiAction(sideSafe);
      const selected = targets.find(
        (target) => target.actionId === decision.actionId,
      );
      const rd = targets.find(byCurrentRun(sideSafe, "rd"));
      const rdDebug = decision.decisionDebug?.actionAlternatives?.find(
        (alternative) => alternative.actionId === rd?.actionId,
      );
      return {
        legalActions: sideSafe.legalActions,
        selected,
        rd,
        rdDebug,
        decision,
      };
    }
    const stillKnown = decide("gain_credit");
    const afterDraw = decide("mandatory_draw");

    expect(stillKnown.legalActions).toEqual(afterDraw.legalActions);
    expect(stillKnown.rd).toMatchObject({
      accessServerId: "rd",
      accessPayoff: "agenda",
    });
    expect(afterDraw.rd?.accessPayoff).not.toBe("agenda");
    expect(stillKnown.rd?.score).toBeGreaterThan(afterDraw.rd!.score);
    expect(stillKnown.rd?.evidence).toContain(
      "rnd_freshness:stale_known_same_top",
    );
    expect(afterDraw.rd?.evidence).toContain(
      `rd_known_top_drawn_by_corp:${afterDraw.legalActions[0]!.expiresAtStateVersion + 1}`,
    );
    expect(afterDraw.rdDebug?.whyNot).toContain(
      "central_memory_payoff:invalidated",
    );
  });

  it("keeps last-click remote priority when the central and remote routes are both funded", () => {
    const input = capturedInput(terminalSpendReplay);
    const blocked = centralAndRemoteRoutes(input);
    expect(
      runnerFinalClickCentralAccessBeforeTerminalScore(
        input,
        blocked.hq,
        blocked.routes,
        1,
      ),
    ).toBe(false);

    expect(blocked.remote.prerunReserveQuote).toMatchObject({
      riskTolerance: "terminal_remote_last_chance",
      creditGap: 0,
    });
    input.playerView.own.credits += 2;
    const { hq, remote, routes } = centralAndRemoteRoutes(input);
    expect(hq.fundingNeed).toMatchObject({
      reason: "none",
      routeFundingGap: 0,
      postRunFloorGap: 0,
    });
    expect(hq.routeQuote?.fundingGap).toBe(0);
    expect(hq.creditsAfterRun).toBeGreaterThanOrEqual(
      hq.fundingNeed.protectedLiquidReserve,
    );
    expect(remote.prerunReserveQuote?.status).toBe("satisfied");
    expect(
      runnerFinalClickCentralAccessBeforeTerminalScore(input, hq, routes, 1),
    ).toBe(false);
  });

  it("keeps the reserve when visible steal costs would breach the protected floor", () => {
    const input = capturedInput(terminalSpendReplay);
    const { hq, routes } = centralAndRemoteRoutes(input);
    const stealQuote = input.playerView.servers.find(
      (server) => server.id === hq.accessServerId,
    )?.runnerAgendaStealCostQuote;
    if (!stealQuote) throw new Error("Expected the captured steal-cost quote.");
    stealQuote.minimumCreditCost = hq.creditsAfterRun;
    expect(
      runnerFinalClickCentralAccessBeforeTerminalScore(input, hq, routes, 1),
    ).toBe(false);
  });
});
