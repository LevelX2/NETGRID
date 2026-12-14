import { currentOffer } from "../test-fixtures/current-offer.test-support";
import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import { describe, expect, it } from "vitest";

import { assertSemanticObjectSideSafe } from "../diagnostics/semantic-redaction";
import type { AiSimulationDecisionCheckpointCapture } from "./ai-simulation-config";
import {
  createGameAfterSetup,
  applyAction,
  getLegalActions,
  replayEvents,
  hashGameState,
} from "@netgrid/engine";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";

import {
  RUNNER_DECK_ID,
  simulateStandardGame,
  standardDeck,
  deckDefinition,
  assertRegularReplay,
} from "./last-call-at-rd.test-support";
describe("Last Call at R&D exact choice-window regressions", () => {
  it("replays the seeded MPH465DV matchup through its actual game result", () => {
    const summary = simulateStandardGame({
      seed: "meta-334-postfix-final-028",
      corpDeckId: "standard_corp_mph465dv",
      maxActions: 600,
    });
    assertRegularReplay(summary);
  }, 240_000);

  it("retains an event-run origin through the Engine's simultaneous run-start cleanup", () => {
    let state = createGameAfterSetup({
      seed: "last-call-event-run-order-fixture",
      runnerDeck: deckDefinition(standardDeck(RUNNER_DECK_ID)),
      corpDeck: deckDefinition(standardDeck("standard_corp_mph465dv")),
    });
    state.activeSide = "runner";
    state.phase = "runner_action_phase";
    state.timingPoint = "runner_action.main";
    state.turnSerial = 4;
    state.stateVersion = 10;
    state.runner.clicks = 4;
    state.runner.credits = 10;
    for (const agenda of Object.values(state.cardInstances)
      .filter((c) => c.definitionId === 421 || c.definitionId === 405)
      .slice(0, 3)) {
      state.corp.hq = state.corp.hq.filter((id) => id !== agenda.instanceId);
      state.corp.rd = state.corp.rd.filter((id) => id !== agenda.instanceId);
      state.corp.scoreArea.push(agenda.instanceId);
      Object.assign(agenda, {
        zone: { side: "corp", zone: "scoreArea" },
        faceup: true,
        rezzed: false,
      });
    }
    for (const id of [423, 431]) {
      const agenda = Object.values(state.cardInstances).find(
        (c) => c.definitionId === id,
      )!;
      state.corp.hq = state.corp.hq.filter(
        (cardId) => cardId !== agenda.instanceId,
      );
      state.corp.rd = state.corp.rd.filter(
        (cardId) => cardId !== agenda.instanceId,
      );
      state.runner.scoreArea.push(agenda.instanceId);
      Object.assign(agenda, {
        zone: { side: "runner", zone: "scoreArea" },
        faceup: true,
        rezzed: false,
      });
    }
    // Two independently mandatory self-trash triggers create a real Engine
    // ordering choice. An installed ETR makes the event's bypass material.
    const conferences = Object.values(state.cardInstances)
      .filter((c) => c.definitionId === 396)
      .slice(0, 2);
    const inside = Object.values(state.cardInstances).find(
      (c) => c.definitionId === 306,
    )!;
    for (const c of [...conferences, inside]) {
      state.runner.grip = state.runner.grip.filter((id) => id !== c.instanceId);
      state.runner.stack = state.runner.stack.filter(
        (id) => id !== c.instanceId,
      );
    }
    state.runner.grip.push(inside.instanceId);
    Object.assign(inside, {
      zone: { side: "runner", zone: "grip" },
      faceup: false,
      rezzed: false,
    });
    for (const c of conferences) {
      state.runner.rig.resources.push(c.instanceId);
      Object.assign(c, {
        zone: { side: "runner", zone: "rig" },
        faceup: true,
        rezzed: true,
      });
    }
    const blocker = Object.values(state.cardInstances).find(
      (c) => c.definitionId === 435,
    )!;
    state.corp.hq = state.corp.hq.filter((id) => id !== blocker.instanceId);
    state.corp.rd = state.corp.rd.filter((id) => id !== blocker.instanceId);
    state.corp.servers.find((s) => s.id === "hq")!.ice.push(blocker.instanceId);
    Object.assign(blocker, {
      zone: { side: "corp", zone: "serverIce", serverId: "hq" },
      faceup: true,
      rezzed: true,
    });
    const rdBlocker = Object.values(state.cardInstances).find(
      (c) => c.definitionId === 456,
    )!;
    state.corp.hq = state.corp.hq.filter((id) => id !== rdBlocker.instanceId);
    state.corp.rd = state.corp.rd.filter((id) => id !== rdBlocker.instanceId);
    state.corp.servers
      .find((s) => s.id === "rd")!
      .ice.push(rdBlocker.instanceId);
    Object.assign(rdBlocker, {
      zone: { side: "corp", zone: "serverIce", serverId: "rd" },
      faceup: true,
      rezzed: true,
    });
    const knownAgenda = Object.values(state.cardInstances).find(
      (c) => c.definitionId === 412,
    )!;
    state.corp.hq = state.corp.hq.filter((id) => id !== knownAgenda.instanceId);
    state.corp.rd = state.corp.rd.filter((id) => id !== knownAgenda.instanceId);
    state.corp.rd.push(...state.corp.hq);
    for (const id of state.corp.hq)
      state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.corp.hq = [knownAgenda.instanceId];
    Object.assign(knownAgenda, {
      zone: { side: "corp", zone: "hq" },
      faceup: false,
      rezzed: false,
    });
    state.eventLog.push({
      eventId: state.stateVersion + 1,
      type: "access_card",
      turnSerial: 2,
      stateVersionBefore: state.stateVersion - 1,
      stateVersionAfter: state.stateVersion,
      stateHashAfter: "fnv1a:fixture",
      visibilityClass: "public",
      publicPayload: {
        actor: "runner",
        actionType: "access_card",
        serverId: "hq",
        cardDefinitionId: knownAgenda.definitionId,
        title: "Encryption Breakthrough",
      },
    });
    resetResidentPlanPortfolioMemory();
    const options = {
      ownDeckSnapshot: {
        deckSnapshotId: "last-call-event-run-order-fixture",
        side: "runner" as const,
        cards: standardDeck(RUNNER_DECK_ID).cards,
      },
    };
    const input = buildAiDecisionInput(state, "runner", options);
    expect(input.playerView.own.agendaPoints).toBe(6);
    assertSemanticObjectSideSafe(input, "eventRunInput");
    const source = chooseAiAction(input);
    const action = getLegalActions(state, "runner").find(
      (a) => a.actionId === source.actionId,
    )!;
    expect(
      action,
      JSON.stringify(
        source.decisionDebug?.actionAlternatives?.filter(
          (a) => a.actionType === "play_event",
        ),
      ),
    ).toMatchObject({ type: "play_event", source: inside.instanceId });
    const applied = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(source.selectedChoices
        ? { selectedChoices: source.selectedChoices }
        : {}),
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) throw Error(applied.error.message);
    state = applied.state;
    const choiceInput = buildAiDecisionInput(state, "runner", options);
    expect(choiceInput.playerView.pendingChoice?.source).toMatch(
      /^runner_run_start\.order:/,
    );
    const choice = chooseAiAction(choiceInput);
    expect(choice.actionId).toBe(
      currentOffer(choiceInput, "resolve_choice").actionId,
    );
    expect(choice.fallbackUsed).toBe(false);
    expect(choice.decisionDebug?.planFirstDecision?.rootPlanInstanceId).toBe(
      source.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
    );
    const resolved = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: choice.actionId!,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: choice.selectedChoices!,
    });
    expect(resolved.ok).toBe(true);
  });

  // Measured at 264.927 s in the three-shard gate; allow 600 s for this
  // functional full-game replay under concurrent load.
  it("does not materialize the historical Jack 'n' Joe window in the current Cheap Bag Seed 2 sequence", () => {
    const captures: AiSimulationDecisionCheckpointCapture[] = [];
    const summary = simulateStandardGame({
      seed: "last-call-panel-cheap-bag-batch-01-game-02",
      corpDeckId: "standard_corp_cheap_bag_tricks",
      // The current legal sequence ends after 634 actions; keep the complete
      // game-result and deterministic-replay contract beyond the old 480 cap.
      maxActions: 720,
      captures,
      capturePredicate: (snapshot) =>
        snapshot.input.playerView.stateVersion === 153 &&
        snapshot.input.legalActions.some(
          (action) =>
            action.type === "play_event" &&
            snapshot.input.playerView.own.gripOrHq.some(
              (card) =>
                card.instanceId === action.source && card.definitionId === 307,
            ),
        ),
    });

    assertRegularReplay(summary);
    expect(captures).toEqual([]);
  }, 600_000);

  it("keeps consecutive run-start cleanup effects bound to their originating run route", () => {
    let state = createGameAfterSetup({
      seed: "last-call-authored-run-start-order",
      runnerDeck: deckDefinition(standardDeck(RUNNER_DECK_ID)),
      corpDeck: deckDefinition(standardDeck("standard_corp_mph465dv")),
    });
    state.activeSide = "runner";
    state.phase = "runner_action_phase";
    state.timingPoint = "runner_action.main";
    state.turnSerial = 4;
    state.stateVersion = 10;
    state.runner.clicks = 4;
    RealEngineFixtureBuilder.forState(state)
      .withRunnerCredits(10)
      .withRunnerGripSize(0)
      .withCorpRemoteRoot("r1", 412, 4, { faceup: true });
    for (const definitionId of [423, 431]) {
      const agenda = Object.values(state.cardInstances).find(
        (card) => card.definitionId === definitionId,
      )!;
      state.corp.hq = state.corp.hq.filter((id) => id !== agenda.instanceId);
      state.corp.rd = state.corp.rd.filter((id) => id !== agenda.instanceId);
      state.runner.scoreArea.push(agenda.instanceId);
      Object.assign(agenda, {
        zone: { side: "runner", zone: "scoreArea" },
        faceup: true,
      });
    }
    const conferences = Object.values(state.cardInstances)
      .filter((card) => card.definitionId === 396)
      .slice(0, 2);
    expect(conferences).toHaveLength(2);
    for (const conference of conferences) {
      state.runner.stack = state.runner.stack.filter(
        (id) => id !== conference.instanceId,
      );
      state.runner.rig.resources.push(conference.instanceId);
      Object.assign(conference, {
        zone: { side: "runner", zone: "rig" },
        faceup: true,
        rezzed: true,
      });
    }
    const original = structuredClone(state);
    const options = {
      ownDeckSnapshot: {
        deckSnapshotId: "last-call-authored-run-start-order",
        side: "runner" as const,
        cards: standardDeck(RUNNER_DECK_ID).cards,
      },
    };
    resetResidentPlanPortfolioMemory();
    const sourceInput = buildAiDecisionInput(state, "runner", options);
    assertSemanticObjectSideSafe(sourceInput, "runStartSourceInput");
    const source = chooseAiAction(sourceInput);
    const sourceAction = sourceInput.legalActions.find(
      (action) => action.actionId === source.actionId,
    )!;
    expect(sourceAction).toMatchObject({
      type: "start_run",
      payload: { serverId: "r1" },
    });
    expect(source.fallbackUsed).toBe(false);
    const root = expectedPlanId("runner.contest_remote", "remote:r1");
    expect(source.decisionDebug?.planFirstDecision).toMatchObject({
      rootPlanInstanceId: root,
      leafExecutorInstanceId: root,
    });
    const started = applyAction(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: sourceAction.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    expect(started.ok).toBe(true);
    if (!started.ok) throw Error(started.error.message);
    state = started.state;
    let resolutions = 0;
    for (
      let index = 0;
      index < conferences.length &&
      state.pendingChoice?.source.startsWith("runner_run_start.order:");
      index += 1
    ) {
      const input = buildAiDecisionInput(state, "runner", options);
      assertSemanticObjectSideSafe(input, "runStartChoiceInput");
      expect(input.playerView.pendingChoice).toMatchObject({
        choiceId: "runner_run_start_order_" + state.stateVersion,
        side: "runner",
        source: "runner_run_start.order:" + state.stateVersion,
        kind: "select_cards",
        minSelections: 1,
        maxSelections: 1,
        stateVersion: state.stateVersion,
        visibility: "hidden_info_barrier",
      });
      if (resolutions === 0) {
        expect(
          input.playerView.pendingChoice?.options.map((option) => option.value),
        ).toEqual(
          expect.arrayContaining(
            conferences.map((card) => "card_implementation:" + card.instanceId),
          ),
        );
      }
      const choice = chooseAiAction(input);
      expect(choice).toMatchObject({
        actionId: currentOffer(input, "resolve_choice").actionId,
        fallbackUsed: false,
      });
      expect(choice.decisionDebug?.planFirstDecision).toMatchObject({
        rootPlanInstanceId: root,
        leafExecutorInstanceId: root,
      });
      expect(choice.evidence).toContain(
        "plan_scheduler:window:plan_bound_runner_run_start_order_choice:none",
      );
      const resolved = applyAction(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: choice.actionId!,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: choice.selectedChoices!,
      });
      expect(resolved.ok).toBe(true);
      if (!resolved.ok) throw Error(resolved.error.message);
      expect(resolved.state.stateVersion).toBe(state.stateVersion + 1);
      state = resolved.state;
      resolutions += 1;
    }
    expect(resolutions).toBeGreaterThan(0);
    expect(
      state.pendingChoice?.source.startsWith("runner_run_start.order:"),
    ).not.toBe(true);
    expect(state.run?.attackedServerId).toBe("r1");
    for (const conference of conferences)
      expect(state.runner.heap).toContain(conference.instanceId);
    const replay = replayEvents(
      original,
      state.eventLog.slice(original.eventLog.length),
    );
    expect(replay.errors).toEqual([]);
    expect(hashGameState(replay.state)).toBe(hashGameState(state));
  });

  it("does not materialize the historical Siren Seed 6 Archives-to-HQ window", () => {
    const playedOperations: number[] = [];
    let windows = 0;
    let observed = 0;
    const summary = simulateStandardGame({
      seed: "last-call-panel-siren-batch-01-game-06",
      maxActions: 720,
      corpDeckId: "standard_corp_siren_fortress",
      onApplied: ({ stateBefore, legalAction, input }) => {
        observed++;
        if (legalAction.type === "play_operation") {
          const card = stateBefore.cardInstances[legalAction.source];
          if (!card) throw Error("Missing operation source");
          playedOperations.push(card.definitionId);
        }
        if (
          input.playerView.pendingChoice?.source.startsWith(
            "v1922.corp_archives_to_hq:",
          )
        )
          windows++;
        if (
          input.playerView.pendingChoice ||
          input.legalActions.some(
            (a) =>
              a.type === "play_operation" &&
              stateBefore.cardInstances[a.source]?.definitionId === 508,
          )
        )
          assertSemanticObjectSideSafe(input, "sirenInput");
      },
    });
    assertRegularReplay(summary);
    expect(observed).toBeGreaterThan(0);
    expect(observed).toBe(summary.actionSequence.length);
    expect(playedOperations).not.toContain(508);
    expect(windows).toBe(0);
  }, 240_000);
});
