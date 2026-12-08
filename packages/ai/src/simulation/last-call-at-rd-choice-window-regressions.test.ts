import standardDeckCatalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import type { DeckDefinition, GameEvent, PlayerAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";

import { assertSemanticObjectSideSafe } from "../diagnostics/semantic-redaction";
import { simulateAiGame } from "../simulation";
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

const RUNNER_DECK_ID = "standard_runner_last_call_at_rd";
const RUNNER_DECK_HASH = "standard-deck:76a00e66";

describe("Last Call at R&D exact choice-window regressions", () => {
  it("keeps the MPH465DV run-start order window bound to its originating run route", () => {
    const captures: AiSimulationDecisionCheckpointCapture[] = [];
    const summary = simulateStandardGame({
      seed: "meta-334-postfix-final-028",
      corpDeckId: "standard_corp_mph465dv",
      captures,
      capturePredicate: (snapshot) =>
        snapshot.input.playerView.pendingChoice?.source.startsWith(
          "runner_run_start.order:",
        ) === true,
    });
    assertRegularReplay(summary);
    for (const choiceCapture of captures) {
      const source = summary.actionSequence.find(
        (entry) =>
          entry.stateVersionBefore === choiceCapture.state.stateVersion - 1,
      );
      const choice = summary.actionSequence.find(
        (entry) =>
          entry.stateVersionBefore === choiceCapture.state.stateVersion,
      );
      expect(source).toBeDefined();
      expect(["start_run", "play_event"]).toContain(source?.actionType);
      expect(source).toMatchObject({ side: "runner", fallbackUsed: false });
      expect(choice).toMatchObject({
        side: "runner",
        selectedActionId: "rn",
        actionType: "resolve_choice",
        planKind: source!.planKind,
        fallbackUsed: false,
      });
      expect(choice?.evidence).toEqual(
        expect.arrayContaining([
          source?.evidence.find((entry) =>
            entry.startsWith("plan_first_root:"),
          ),
          source?.evidence.find((entry) =>
            entry.startsWith("plan_first_executor:"),
          ),
          "plan_scheduler:window:plan_bound_runner_run_start_order_choice:none",
        ]),
      );
    }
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
      zone: { side: "corp", zone: "server", serverId: "hq", area: "ice" },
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
      zone: { side: "corp", zone: "server", serverId: "rd", area: "ice" },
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
    expect(choice.actionId).toBe("rn");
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
  }, 240_000);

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
    const root = "p1p4xezjcxov79rno40lq3f7rv";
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
        actionId: "rn",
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

  it("replays the frozen singleton variant deterministically and resolves its actual start windows legally", () => {
    const captures: AiSimulationDecisionCheckpointCapture[] = [];
    const appliedChoiceEvents = new Map<number, GameEvent>();
    const first = simulateStandardGame({
      seed: "last-call-panel-fast-advance-batch-01-game-01",
      corpDeckId: "standard_corp_universal_fast_advance",
      runnerCards: singletonKeyCardRegressionCards(),
      runnerDeckHash: "standard-deck:a71c0dcc",
      captures,
      onCapture: (snapshot) => {
        const event = snapshot.state.eventLog.at(-1);
        if (
          event &&
          captures.some(
            (capture) =>
              capture.state.stateVersion === event.stateVersionBefore,
          )
        )
          appliedChoiceEvents.set(event.stateVersionBefore, event);
      },
      capturePredicate: (snapshot) =>
        snapshot.input.playerView.pendingChoice?.source.startsWith(
          "runner_start.order:",
        ) === true,
    });
    const second = simulateStandardGame({
      seed: "last-call-panel-fast-advance-batch-01-game-01",
      corpDeckId: "standard_corp_universal_fast_advance",
      runnerCards: singletonKeyCardRegressionCards(),
      runnerDeckHash: "standard-deck:a71c0dcc",
    });

    assertRegularReplay(first);
    assertRegularReplay(second);
    expect(first.finalStateHash).toBe(second.finalStateHash);
    expect(first.actionSequence).toEqual(second.actionSequence);

    // Singleton card counts do not forbid simultaneous effects from different
    // sources. Window occurrence is gameplay; legal resolution and replay are
    // the contract for this deterministic full-game comparison.
    for (const capture of captures) {
      assertSemanticObjectSideSafe(capture.input, "singletonStartChoiceInput");
      const resolution = first.actionSequence.find(
        (entry) => entry.stateVersionBefore === capture.state.stateVersion,
      );
      expect(resolution).toMatchObject({
        side: "runner",
        actionType: "resolve_choice",
        fallbackUsed: false,
      });
      const event = appliedChoiceEvents.get(capture.state.stateVersion);
      expect(event).toBeDefined();
      const recordedAction = event?.privatePayload?.runner?.action as
        | PlayerAction
        | undefined;
      expect(recordedAction).toMatchObject({
        matchId: capture.state.matchId,
        side: "runner",
        clientKnownStateVersion: capture.state.stateVersion,
      });
      expect(
        capture.input.legalActions.some(
          (action) => action.actionId === recordedAction!.actionId,
        ),
      ).toBe(true);
      const applied = applyAction(capture.state, recordedAction!);
      expect(applied.ok).toBe(true);
      if (!applied.ok) throw new Error(applied.error.message);
      expect(applied.stateHash).toBe(event!.stateHashAfter);
    }
  }, 240_000);

  it("does not materialize the historical Siren Seed 6 Archives-to-HQ window", () => {
    const captures: AiSimulationDecisionCheckpointCapture[] = [];
    const summary = simulateStandardGame({
      seed: "last-call-panel-siren-batch-01-game-06",
      maxActions: 720,
      corpDeckId: "standard_corp_siren_fortress",
      captures,
      capturePredicate: (snapshot) =>
        snapshot.input.legalActions.some(
          (action) =>
            action.type === "play_operation" &&
            String(action.source).includes("508"),
        ) ||
        snapshot.input.playerView.pendingChoice?.source.startsWith(
          "v1922.corp_archives_to_hq:",
        ) === true,
    });

    if (!summary) throw new Error("Missing Siren simulation summary");
    assertRegularReplay(summary);
    const actionSequence = summary.actionSequence ?? [];
    // This absence regression covers the complete regular game. Offering the
    // operation at some incidental earlier hand is not a required occurrence.
    expect(
      actionSequence.some(
        (entry) =>
          entry.actionType === "play_operation" &&
          entry.selectedActionId?.includes("508"),
      ),
    ).toBe(false);
    expect(
      captures.find((capture) =>
        actionSequence
          .find(
            (entry) => entry.stateVersionBefore === capture.state.stateVersion,
          )
          ?.selectedActionId?.includes("508"),
      ),
    ).toBeUndefined();
    expect(
      captures.find((capture) =>
        capture.input.playerView.pendingChoice?.source.startsWith(
          "v1922.corp_archives_to_hq:",
        ),
      ),
    ).toBeUndefined();
    captures.forEach((capture, index) =>
      assertSemanticObjectSideSafe(capture.input, `sirenInput${index}`),
    );
  }, 240_000);
});

type StandardDeck = {
  standardDeckId: string;
  version: string;
  name: string;
  side: "runner" | "corp";
  identityCardId: number;
  cards: Array<{ cardId: number; quantity: number }>;
  cardPoolSnapshotId: string;
  cardPoolVersion: string;
  formatProfileId: string;
  formatProfileVersion: string;
  deckHash?: string;
};

function simulateStandardGame(params: {
  seed: string;
  corpDeckId: string;
  maxActions?: number;
  captures?: AiSimulationDecisionCheckpointCapture[];
  runnerCards?: StandardDeck["cards"];
  runnerDeckHash?: string;
  capturePredicate?: (
    snapshot: AiSimulationDecisionCheckpointCapture,
  ) => boolean;
  onCapture?: (snapshot: AiSimulationDecisionCheckpointCapture) => void;
}) {
  const runner = standardDeck(RUNNER_DECK_ID);
  const runnerForSimulation =
    params.runnerCards === undefined
      ? runner
      : { ...runner, cards: params.runnerCards };
  const corp = standardDeck(params.corpDeckId);
  const maxActions = params.maxActions ?? 480;
  return simulateAiGame({
    seed: params.seed,
    maxActions,
    runnerDeck: deckDefinition(runnerForSimulation),
    corpDeck: deckDefinition(corp),
    runnerDeckMetadata: deckMetadata(
      runnerForSimulation,
      params.runnerDeckHash ?? RUNNER_DECK_HASH,
    ),
    corpDeckMetadata: deckMetadata(
      corp,
      corp.deckHash ?? `standard-deck:${corp.standardDeckId}`,
    ),
    runnerControllerMode: "current_candidate",
    corpControllerMode: "current_candidate",
    runnerDifficulty: "hard",
    corpDifficulty: "hard",
    ...(params.captures && params.capturePredicate
      ? {
          testOnlyDecisionCheckpointCapture: {
            actionIndices: Array.from(
              { length: maxActions },
              (_, index) => index,
            ),
            capture: (snapshot: AiSimulationDecisionCheckpointCapture) => {
              params.onCapture?.(snapshot);
              if (params.capturePredicate!(snapshot))
                params.captures!.push(snapshot);
            },
          },
        }
      : {}),
  });
}

function singletonKeyCardRegressionCards(): StandardDeck["cards"] {
  const quantities = new Map([
    [288, 2],
    [298, 2],
    [335, 1],
    [391, 1],
  ]);
  return standardDeck(RUNNER_DECK_ID).cards.map((card) => ({
    ...card,
    quantity: quantities.get(card.cardId) ?? card.quantity,
  }));
}

function standardDeck(standardDeckId: string): StandardDeck {
  const deck = (standardDeckCatalog as { decks: StandardDeck[] }).decks.find(
    (candidate) => candidate.standardDeckId === standardDeckId,
  );
  if (!deck) throw new Error(`Missing standard deck ${standardDeckId}.`);
  return deck;
}

function deckDefinition(deck: StandardDeck): DeckDefinition {
  return {
    id: `${deck.standardDeckId}_${deck.version}`,
    name: deck.name,
    side: deck.side,
    identity: deck.identityCardId,
    cards: deck.cards.map((card) => ({
      id: card.cardId,
      quantity: card.quantity,
    })),
  };
}

function deckMetadata(deck: StandardDeck, deckHash: string) {
  return {
    side: deck.side,
    identityCardId: deck.identityCardId,
    deckName: deck.name,
    cardPoolSnapshotId: deck.cardPoolSnapshotId,
    cardPoolVersion: deck.cardPoolVersion,
    formatProfileId: deck.formatProfileId,
    formatProfileVersion: deck.formatProfileVersion,
    deckHash,
  };
}

function assertRegularReplay(summary: ReturnType<typeof simulateAiGame>): void {
  expect(summary.runtimeFailures).toEqual([]);
  expect(summary.errors).toEqual([]);
  expect(summary.terminationKind).toBe("game_result");
  expect(summary.metrics.illegalActions).toBe(0);
  expect(summary.replayOk).toBe(true);
  expect(summary.replayErrors).toEqual([]);
}
