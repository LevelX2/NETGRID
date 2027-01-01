import { expectedPlanId } from "../test-fixtures/expected-plan-id.test-support";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";
import { describe, expect, it, vi } from "vitest";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type AiDecisionInput,
  type GameState,
  type LegalAction,
  type PlayerView,
  type Side,
} from "@netgrid/shared";
import {
  applyAction,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
} from "@netgrid/engine";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInputDto } from "../input-dto";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { withDecisionDerivedCache } from "../decision-derived-cache";
import { visibleAgendaInstallations } from "../runtime/visible-agenda-facts";
import { buildCorpScoringRemoteDiscovery } from "../corp/scoring-remote/scoring-remote-discovery";
import type { RemoteDoctrineProfile } from "../remote-doctrine-profile";
import { buildCorpScoringRemoteProjectSignals } from "../corp/scoring-remote/scoring-remote-signals";
import type { CorpRemoteProjectSignal } from "../corp/scoring-remote/scoring-remote-types";
import type { ResidentPlanPortfolio } from "./resident-plan-portfolio";

describe("resident Corp scoring remote project", () => {
  it("keeps a prepared fort across exhausted actions and releases it after real occupation", () => {
    const agenda = 408;
    const ice = [449, 491];
    const deck = ORIGINALSET_DEFAULT_DECKS.corp;
    const cardIds = [agenda, ...ice];
    const corpDeck = {
      ...deck,
      cards: [
        ...deck.cards.filter(({ id }) => !cardIds.includes(id)),
        ...cardIds.map((id) => ({ id, quantity: 1 })),
      ],
    };
    const ownDeckSnapshot = {
      deckSnapshotId: corpDeck.id,
      side: "corp" as const,
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    };
    const setup = createGameAfterSetup({
      seed: "scoring-remote-target-across-turns",
      corpDeck,
      runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
    });
    function apply(state: GameState, action: LegalAction) {
      const result = applyAction(state, {
        matchId: state.matchId,
        side: action.side,
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
      });
      if (!result.ok) throw new Error(result.error.message);
      return result.state;
    }
    function basicAction(
      state: GameState,
      side: Side,
      type: LegalAction["type"],
    ) {
      const action = getLegalActions(state, side).find(
        (candidate) => candidate.type === type,
      );
      if (!action)
        throw new Error(`Missing ${side} ${type} in ${state.timingPoint}`);
      return apply(state, action);
    }
    function discover(state: GameState, previous?: CorpRemoteProjectSignal) {
      const nativeInput = buildAiDecisionInput(state, "corp", {
        ownDeckSnapshot,
      });
      const currentInput = {
        ...buildAiDecisionInputDto(nativeInput),
        ownRemoteDoctrineProfile: doctrine(),
      };
      const observations: import("../corp/scoring-remote/scoring-remote-types").CorpRemoteSiteObservation[] =
        [];
      const [signal] = buildCorpScoringRemoteDiscovery({
        input: currentInput,
        observeSites: (value) => observations.push(value),
        previous: previous ? previousPortfolio(previous) : undefined,
        scoreProjects: [],
        ambushes: [],
        availableRemoteRezCredits: state.corp.credits,
      });
      if (!signal) throw new Error("Missing resident scoring remote");
      expect(observations).toHaveLength(1);
      return { signal, currentInput, nativeInput, sites: observations[0] };
    }

    const position = basicAction(setup, "corp", "mandatory_draw");
    position.turnSerial = 8;
    position.corp.clicks = 1;
    const board = RealEngineFixtureBuilder.forState(position)
      .withCorpHqSize(0)
      .withCorpCardInHq(agenda)
      .withCorpCredits(12)
      .withRunnerCredits(0);
    for (const id of ice) board.withRezzedCorpIceOnServer("r1", id);
    beginCorpDevelopmentTurn(position);

    const before = discover(position);
    expect(before.sites).toMatchObject({
      gate: "open",
      policy: "reuse",
      target: "r1",
      sites: expect.arrayContaining([
        expect.objectContaining({ server: "r1", placement: "reusable" }),
        expect.objectContaining({ server: "new_remote", placement: "new" }),
      ]),
    });
    expect(before.signal.target).toMatchObject({
      status: "bound",
      serverId: "r1",
    });

    const spent = basicAction(position, "corp", "gain_credit");
    expect(spent.corp.clicks).toBe(0);
    const after = discover(spent, before.signal);
    expect(after.sites).toMatchObject({
      gate: "open",
      policy: "retained",
      target: "r1",
      sites: expect.arrayContaining([
        expect.objectContaining({ server: "r1", retained: true }),
        expect.objectContaining({ server: "new_remote", retained: false }),
      ]),
    });
    expect(
      after.currentInput.legalActions.some(
        (action) => action.type === "install_card",
      ),
    ).toBe(false);
    expect(after.signal.target).toEqual(before.signal.target);
    expect(after.signal.phase).toBe(before.signal.phase);
    const placement = after.currentInput.playerView.servers.find(
      (server) => server.id === "r1",
    )?.corpAgendaRootPlacement;
    expect(placement).toEqual({
      serverId: "r1",
      stateVersion: spent.stateVersion,
      canReceiveAgenda: true,
      replacesAssets: false,
    });
    expect(
      getPlayerView(spent, "runner", {
        includeCorpRemotePlanning: true,
      }).servers.find((server) => server.id === "r1")?.corpAgendaRootPlacement,
    ).toBeUndefined();
    expect(
      buildMatchPlayerOffer(
        after.nativeInput.playerView as PlayerView,
      ).servers.find((server) => server.id === "r1"),
    ).not.toHaveProperty("corpAgendaRootPlacement");

    const runnerTurn = basicAction(spent, "corp", "end_turn");
    const opponent = discover(runnerTurn, after.signal);
    expect(opponent.signal.target).toEqual(before.signal.target);
    const nextTurn = basicAction(
      basicAction(runnerTurn, "runner", "end_turn"),
      "corp",
      "mandatory_draw",
    );
    const next = discover(nextTurn, opponent.signal);
    expect(next.signal.target).toEqual(before.signal.target);

    const reserved = buildCorpScoringRemoteProjectSignals({
      input: next.currentInput,
      previous: previousPortfolio(next.signal),
      scoreProjects: [],
      remoteOccupancyClaims: [
        { serverId: "r1", owner: "ambush", ownerId: "ambush-project" },
      ],
      assessMaturityForServer: () => undefined,
    })[0];
    expect(reserved?.target).toMatchObject({
      status: "unbound",
      targetBindingRevision: before.signal.target.targetBindingRevision + 1,
    });

    const agendaInstanceId = next.currentInput.playerView.own.gripOrHq.find(
      (card) => card.definitionId === agenda,
    )!.instanceId;
    const install = getLegalActions(nextTurn, "corp").find(
      (action) =>
        action.type === "install_card" &&
        action.source === agendaInstanceId &&
        action.payload?.serverId === "r1",
    );
    expect(install).toBeDefined();
    const occupied = discover(apply(nextTurn, install!), next.signal);
    expect(
      occupied.currentInput.playerView.servers.find(
        (server) => server.id === "r1",
      )?.corpAgendaRootPlacement?.canReceiveAgenda,
    ).toBe(false);
    expect(occupied.signal.target).toMatchObject({
      status: "unbound",
      targetBindingRevision: before.signal.target.targetBindingRevision + 1,
    });
  });

  it("preserves the target and withholds support for stale placement evidence", () => {
    const [bound] = buildCorpScoringRemoteProjectSignals({
      input: input(),
      remoteDoctrine: doctrine(),
      scoreProjects: [],
      assessMaturityForServer: () => undefined,
    });
    const waiting = input();
    waiting.playerView.stateVersion += 1;
    waiting.legalActions = [];
    waiting.playerView.servers.find(
      (server) => server.id === "r2",
    )!.corpAgendaRootPlacement = {
      serverId: "r2",
      stateVersion: waiting.playerView.stateVersion - 1,
      canReceiveAgenda: false,
      replacesAssets: false,
    };
    const assessMaturityForServer = vi.fn();
    const [signal] = buildCorpScoringRemoteProjectSignals({
      input: waiting,
      previous: previousPortfolio(bound!),
      remoteDoctrine: doctrine(),
      scoreProjects: [],
      assessMaturityForServer,
    });

    expect(signal?.target).toEqual(bound?.target);
    expect(signal).toMatchObject({
      phase: "assessment_unknown",
      feasible: false,
      maturity: {
        unknownReasons: ["agenda_root_placement_quote_missing_or_invalid"],
      },
    });
    expect(signal?.need).toBeUndefined();
    expect(assessMaturityForServer).not.toHaveBeenCalled();
  });

  it.each([
    ["classic_blind", "blocked", "payload_ready"],
    ["modern_open", "reachable", "harden_to_protection_target"],
  ] as const)(
    "quotes the real Remote Rex path in %s",
    (traceRulesProfile, accessStatus, phase) => {
      const agenda = 419;
      const rex = 476;
      const deck = ORIGINALSET_DEFAULT_DECKS.corp;
      const corpDeck = {
        ...deck,
        cards: [
          ...deck.cards.filter(({ id }) => id !== agenda && id !== rex),
          { id: agenda, quantity: 1 },
          { id: rex, quantity: 1 },
        ],
      };
      const setup = createGameAfterSetup({
        seed: "remote-rex-trace-profile",
        traceRulesProfile,
        corpDeck,
        runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
      });
      const draw = getLegalActions(setup, "corp").find(
        (action) => action.type === "mandatory_draw",
      )!;
      const opening = applyAction(setup, {
        matchId: setup.matchId,
        side: "corp",
        actionId: draw.actionId,
        clientKnownStateVersion: setup.stateVersion,
      });
      if (!opening.ok) throw new Error(opening.error.message);
      const state = opening.state;
      state.turnSerial = 8;
      state.corp.servers.push({
        id: "r1",
        kind: "remote",
        label: "Remote 1",
        ice: [],
        root: [],
      });
      RealEngineFixtureBuilder.forState(state)
        .withCorpCardInHq(agenda)
        .withRezzedCorpIceOnServer("r1", rex)
        .withCorpCredits(1)
        .withRunnerCredits(5);
      beginCorpDevelopmentTurn(state);
      const currentInput = {
        ...buildAiDecisionInput(state, "corp", {
          ownDeckSnapshot: {
            deckSnapshotId: corpDeck.id,
            side: "corp",
            cards: corpDeck.cards.map(({ id, quantity }) => ({
              cardId: id,
              quantity,
            })),
          },
        }),
        ownRemoteDoctrineProfile: doctrine({ protectionTarget: "glacier" }),
      };
      const { playerView } = currentInput;
      expect(playerView.traceRulesProfile).toBe(traceRulesProfile);
      const [signal] = buildCorpScoringRemoteDiscovery({
        input: currentInput,
        previous: undefined,
        scoreProjects: [],
        ambushes: [],
        availableRemoteRezCredits: 1,
      });
      expect(signal).toMatchObject({
        projectId: "strategic-score-remote",
        serverId: "r1",
        phase,
        maturity: {
          knowledge: "known",
          observedAtStateVersion: playerView.stateVersion,
          fundedPath: { accessStatus },
          stagedPath: { accessStatus },
        },
      });
    },
  );
  it("rebinds the installed fort and publishes no further need after spending its turn allowance", () => {
    const { currentInput, previous } = executedRemoteInstall();
    const project = (input: AiDecisionInput, previous: ResidentPlanPortfolio) =>
      buildCorpScoringRemoteProjectSignals({
        input,
        previous,
        remoteDoctrine: doctrine(),
        scoreProjects: [],
        assessMaturityForServer: () => ({
          knowledge: "known",
          observedAtStateVersion: input.playerView.stateVersion,
          policyVersion: "corp-remote-protection-v1",
          fundedPath: pathQuote(),
          stagedPath: pathQuote(),
          targetBand: "taxing",
          fundedTargetReached: false,
          stagedTargetReached: false,
          selectedFundedRezIceIds: [],
        }),
      })[0]!;
    const spent = project(currentInput, previous);
    expect(spent).toMatchObject({
      serverId: "r2",
      target: { status: "bound", targetBindingRevision: 1 },
      phase: "harden_to_protection_target",
      cadence: { actionsUsed: 1, open: false },
      feasible: false,
    });
    expect(spent.need).toBeUndefined();

    const nextTurn = input();
    nextTurn.playerView.turnSerial = 10;
    nextTurn.playerView.stateVersion += 1;
    nextTurn.legalActions = nextTurn.legalActions.map((action) => ({
      ...action,
      expiresAtStateVersion: nextTurn.playerView.stateVersion,
    }));
    const renewed = project(nextTurn, previousPortfolio(spent));
    expect(renewed.target).toEqual(spent.target);
    expect(renewed.cadence).toMatchObject({ actionsUsed: 0, open: true });
    expect(renewed.need).toMatchObject({
      capability: "improve_remote_protection_path",
      targetServerId: "r2",
    });
  });

  it.each([
    "stale_lease",
    "different_node",
    "different_parent",
    "missing_event",
    "different_server",
  ])("does not accept a remote execution receipt with %s", (mismatch) => {
    const { currentInput, previous } = executedRemoteInstall();
    if (mismatch === "stale_lease")
      previous.turnPlanExecutionLease!.currentBinding.stateVersion = 8;
    if (mismatch === "different_node")
      previous.turnPlanExecutionLease!.nodeId = "other";
    if (mismatch === "different_parent")
      previous.instances[1]!.parentInstanceId = "other";
    if (mismatch === "missing_event") currentInput.eventTail = [];
    if (mismatch === "different_server")
      currentInput.eventTail![0]!.publicPayload!.serverId = "r3";
    const [signal] = buildCorpScoringRemoteProjectSignals({
      input: currentInput,
      previous,
      remoteDoctrine: doctrine(),
      scoreProjects: [],
      assessMaturityForServer: () => undefined,
    });
    expect(signal).toMatchObject({
      serverId: "new_remote",
      cadence: { actionsUsed: 0 },
    });
  });

  it.each([
    ["none dependency", doctrine({ dependency: "none" })],
    ["no protection", doctrine({ protectionTarget: "none" })],
    ["no cadence", doctrine({ backgroundActionsPerTurn: 0 })],
    ["no score purpose", doctrine({ purposes: ["asset_economy"] })],
  ])("does not quote a remote with %s", (_name, remoteDoctrine) => {
    const assessMaturityForServer = vi.fn();
    expect(
      buildCorpScoringRemoteProjectSignals({
        input: input(),
        remoteDoctrine,
        scoreProjects: [],
        assessMaturityForServer,
      }),
    ).toEqual([]);
    expect(assessMaturityForServer).not.toHaveBeenCalled();
  });

  it("does not quote a resident remote during the opening", () => {
    const currentInput = input();
    currentInput.playerView.turnSerial = 4;
    const assessMaturityForServer = vi.fn();
    expect(
      buildCorpScoringRemoteProjectSignals({
        input: currentInput,
        remoteDoctrine: doctrine(),
        scoreProjects: [],
        assessMaturityForServer,
      }),
    ).toEqual([]);
    expect(assessMaturityForServer).not.toHaveBeenCalled();
  });

  it("prices a paid rez and requotes an already active inner ICE before funding more layers", () => {
    let { state, aiInput } = remoteFixture(
      "remote-whole-rez-board",
      [89, 90, 419],
    );
    RealEngineFixtureBuilder.forState(state)
      .withCorpCardInHq(419)
      .withRezzedCorpIceOnServer("r1", 89)
      .withCorpIceOnServer("r1", 90)
      .withCorpCredits(10)
      .withRunnerCredits(5);
    const snapshot = structuredClone(state);
    const currentInput = aiInput(state);
    expect(state).toEqual(snapshot);
    const fort = currentInput.playerView.servers.find(
      (entry) => entry.id === "r1",
    )!;
    const [inner, outer] = fort.ice;
    expect(inner?.effectiveRunQuote?.subroutines).toHaveLength(0);
    expect(fort.corpRemoteRezPlanning).toMatchObject({
      kind: "projected",
      stateVersion: state.stateVersion,
      paths: [{ minimumStartingCredits: 0, corpBidCreditsAfterRez: 13 }],
    });
    const [remote] = buildCorpScoringRemoteDiscovery({
      input: currentInput,
      previous: undefined,
      scoreProjects: [],
      ambushes: [],
      availableRemoteRezCredits: 10,
    });
    expect(remote).toMatchObject({
      phase: "payload_ready",
      maturity: {
        fundedPath: { accessStatus: "blocked" },
        fundedTargetReached: true,
      },
    });
    expect(remote?.need).toBeUndefined();
    expect(
      getPlayerView(state, "runner", {
        includeCorpRemotePlanning: true,
      }).servers.find((entry) => entry.id === "r1")?.corpRemoteRezPlanning,
    ).toBeUndefined();
    state = play(state, "corp", (action) => action.type === "end_turn");
    state = play(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    for (
      let step = 0;
      step < 8 &&
      !getLegalActions(state, "corp").some(
        (action) =>
          action.type === "rez_ice" && action.source === outer?.instanceId,
      );
      step++
    )
      state = play(state, "runner", (action) => action.type === "continue_run");
    state = play(
      state,
      "corp",
      (action) =>
        action.type === "rez_ice" && action.source === outer?.instanceId,
    );
    const nativeFort = getPlayerView(state, "corp").servers.find(
      (entry) => entry.id === "r1",
    );
    expect(nativeFort?.ice[0]?.effectiveRunQuote?.subroutines).toMatchObject([
      { type: "end_the_run" },
    ]);
    expect(state.corp.credits).toBe(13);
  });

  it("uses the paid outer-to-inner sequence when only the outer rez funds the inner one", () => {
    const { state, aiInput } = remoteFixture(
      "remote-sequential-rez-funds",
      [89, 90, 419],
    );
    RealEngineFixtureBuilder.forState(state)
      .withCorpCardInHq(419)
      .withCorpIceOnServer("r1", 89)
      .withCorpIceOnServer("r1", 90)
      .withCorpCredits(3)
      .withRunnerCredits(5);
    const currentInput = aiInput(state);
    const fort = currentInput.playerView.servers.find(
      (entry) => entry.id === "r1",
    )!;
    const [inner, outer] = fort.ice;
    expect(fort.corpRemoteRezPlanning).toMatchObject({
      kind: "projected",
      paths: [
        {
          minimumStartingCredits: 0,
          corpBidCreditsAfterRez: 6,
          rezzedIce: [{ iceInstanceId: outer?.instanceId }],
        },
        {
          minimumStartingCredits: 3,
          corpBidCreditsAfterRez: 0,
          rezzedIce: [
            {
              iceInstanceId: inner?.instanceId,
              subroutines: [{ type: "end_the_run" }],
            },
            { iceInstanceId: outer?.instanceId },
          ],
        },
      ],
    });
    const discover = (
      availableRemoteRezCredits: number,
      input = currentInput,
    ) =>
      buildCorpScoringRemoteDiscovery({
        input,
        previous: undefined,
        scoreProjects: [],
        ambushes: [],
        availableRemoteRezCredits,
      })[0];
    const paid = withDecisionDerivedCache(() => {
      const first = discover(3)!;
      expect(first.phase).toBe("payload_ready");
      expect(discover(3)?.maturity).toBe(first.maturity);
      const reserved = discover(2);
      expect(reserved?.maturity).toMatchObject({ fundedTargetReached: false });
      expect(reserved?.phase).not.toBe("payload_ready");
      expect(discover(3, { ...currentInput })?.maturity).not.toBe(
        first.maturity,
      );
      return first;
    });
    expect(withDecisionDerivedCache(() => discover(3)?.maturity)).not.toBe(
      paid.maturity,
    );
  });

  it("shares only current root offers for visible HQ agendas in one input", () => {
    const original = input();
    const install = original.legalActions[0]!;
    const extra = {
      ...install,
      actionId: "second",
      payload: { placement: "root", serverId: "r1" },
    };
    original.legalActions.push(
      extra,
      { ...extra, actionId: "duplicate" },
      {
        ...extra,
        actionId: "stale",
        expiresAtStateVersion: 9,
        payload: { placement: "root", serverId: "r3" },
      },
      {
        ...extra,
        actionId: "other",
        source: "other",
        payload: { placement: "root", serverId: "r4" },
      },
      {
        ...extra,
        actionId: "ice",
        payload: { placement: "ice", serverId: "r5" },
      },
      {
        ...extra,
        actionId: "runner",
        side: "runner",
        payload: { placement: "root", serverId: "r6" },
      },
    );
    const projected = structuredClone(original);
    projected.playerView.own.gripOrHq = [
      { instanceId: install.source, known: false },
    ];
    withDecisionDerivedCache(() => {
      const current = visibleAgendaInstallations(original).targets;
      expect([...current]).toEqual(["r2", "r1"]);
      expect(visibleAgendaInstallations(original).targets).toBe(current);
      expect(visibleAgendaInstallations(projected).targets.size).toBe(0);
    });
    original.playerView.stateVersion++;
    expect(visibleAgendaInstallations(original).targets.size).toBe(0);
  });

  it("prefers known funded protection over a larger fort", () => {
    const currentInput = input();
    currentInput.legalActions.push({
      ...currentInput.legalActions[0]!,
      actionId: "install-agenda-remote-1",
      payload: { placement: "root", serverId: "r1" },
    });
    const assess = vi.fn((serverId: string) => ({
      knowledge: "known" as const,
      observedAtStateVersion: 10,
      policyVersion: "corp-remote-protection-v1" as const,
      targetBand: "taxing" as const,
      fundedPath: {
        ...pathQuote(),
        accessStatus:
          serverId === "r1" ? ("blocked" as const) : ("reachable" as const),
      },
      stagedPath: pathQuote(),
      fundedTargetReached: serverId === "r1",
      stagedTargetReached: serverId === "r1",
      selectedFundedRezIceIds: [],
      minimumSatisfyingStagedIceIds: [],
    }));
    const [remote] = buildCorpScoringRemoteProjectSignals({
      input: currentInput,
      remoteDoctrine: doctrine(),
      scoreProjects: [],
      assessMaturityForServer: assess,
    });
    expect(remote?.serverId).toBe("r1");
    expect(assess).toHaveBeenCalledTimes(2);
  });

  it("re-emits one stable prebuild project and prefers a partially built empty remote", () => {
    const assessMaturityForServer = vi.fn((serverId: string) =>
      serverId === "r2"
        ? {
            knowledge: "known" as const,
            observedAtStateVersion: 10,
            policyVersion: "corp-remote-protection-v1" as const,
            fundedPath: pathQuote(),
            stagedPath: pathQuote(),
            targetBand: "taxing" as const,
            fundedTargetReached: false,
            stagedTargetReached: false,
            selectedFundedRezIceIds: [],
            minimumSatisfyingStagedIceIds: [],
          }
        : undefined,
    );
    const signals = buildCorpScoringRemoteProjectSignals({
      input: input(),
      remoteDoctrine: doctrine(),
      scoreProjects: [],
      assessMaturityForServer,
    });
    expect(assessMaturityForServer).toHaveBeenCalledTimes(1);
    expect(assessMaturityForServer).toHaveBeenCalledWith("r2", "taxing");
    expect(signals).toHaveLength(1);
    expect(signals[0]).toMatchObject({
      projectId: "strategic-score-remote",
      serverId: "r2",
      phase: "harden_to_protection_target",
      need: { capability: "improve_remote_protection_path" },
    });
  });

  it("leases a payload-ready remote to Score without publishing a second need", () => {
    const ready = {
      knowledge: "known" as const,
      observedAtStateVersion: 10,
      policyVersion: "corp-remote-protection-v1" as const,
      fundedPath: pathQuote(),
      stagedPath: pathQuote(),
      targetBand: "taxing" as const,
      fundedTargetReached: true,
      stagedTargetReached: true,
      selectedFundedRezIceIds: ["ice-1"],
      minimumSatisfyingStagedIceIds: ["ice-1"],
    };
    const [signal] = buildCorpScoringRemoteProjectSignals({
      input: input(),
      remoteDoctrine: doctrine(),
      scoreProjects: [
        {
          projectId: "score-1",
          serverId: "r2",
          agendaInstanceId: "a",
          feasible: true,
        },
      ],
      assessMaturityForServer: (serverId) =>
        serverId === "r2" ? ready : undefined,
    });
    expect(signal?.phase).toBe("leased_to_score_project");
    expect(signal?.need).toBeUndefined();
  });

  it.each([false, true])(
    "keeps an incomplete search actionable only with funded proof (%s)",
    (fundedTargetReached) => {
      const maturity = {
        knowledge: "known" as const,
        observedAtStateVersion: 10,
        policyVersion: "corp-remote-protection-v1" as const,
        fundedPath: pathQuote(),
        stagedPath: pathQuote(),
        targetBand: "taxing" as const,
        fundedTargetReached,
        stagedTargetReached: true,
        selectedFundedRezIceIds: fundedTargetReached ? ["ice-1"] : [],
        rezSearchIncomplete: true as const,
      };
      const [signal] = buildCorpScoringRemoteProjectSignals({
        input: input(),
        remoteDoctrine: doctrine(),
        scoreProjects: [],
        assessMaturityForServer: () => maturity,
      });
      expect(signal?.phase).toBe(
        fundedTargetReached ? "payload_ready" : "assessment_unknown",
      );
      expect(signal?.need).toBeUndefined();
    },
  );

  it("keeps a blocked hypothetical score route unleased and trusts Engine agenda capacity on an occupied root", () => {
    const currentInput = input();
    currentInput.playerView.servers = currentInput.playerView.servers.map(
      (server) =>
        server.id === "r2"
          ? { ...server, root: [{ instanceId: "upgrade", known: true }] }
          : server,
    );
    const [signal] = buildCorpScoringRemoteProjectSignals({
      input: currentInput,
      remoteDoctrine: doctrine(),
      scoreProjects: [
        {
          projectId: "blocked-score",
          serverId: "r2",
          agendaInstanceId: "agenda-in-hq",
          feasible: false,
        },
      ],
      assessMaturityForServer: () => undefined,
    });

    expect(signal).toMatchObject({
      serverId: "r2",
      phase: "assessment_unknown",
    });
  });

  it("admits an on-demand score consumer whose only blocker is bound remote protection", () => {
    const [signal] = buildCorpScoringRemoteProjectSignals({
      input: input(),
      remoteDoctrine: doctrine({ buildTiming: "on_demand" }),
      scoreProjects: [
        {
          projectId: "score-agenda-1",
          serverId: "r2",
          agendaInstanceId: "agenda-in-hq",
          protectionNeed: {
            needId: "score-protection:score-agenda-1:r2:revision-4",
            parentProjectId: "score-agenda-1",
            targetServerId: "r2",
            observedAtStateVersion: 10,
          },
          feasible: false,
        },
      ],
      assessMaturityForServer: () => undefined,
    });

    expect(signal).toMatchObject({
      serverId: "r2",
      phase: "leased_to_score_project",
      need: {
        needId:
          "remote-hardening:strategic-score-remote:score-remote-lease:agenda-in-hq:r2:0:score-protection:score-agenda-1:r2:revision-4",
        capability: "improve_remote_protection_path",
        targetServerId: "r2",
      },
      consumerSupport: {
        kind: "awaiting_remote_protection",
        agendaInstanceId: "agenda-in-hq",
        targetServerId: "r2",
        protectionNeedId: "score-protection:score-agenda-1:r2:revision-4",
      },
    });
  });

  it("binds a support need to the actual recipient and never elects the first agenda by order", () => {
    const blocked = (agenda: string, serverId: "r1" | "r2" = "r2") => {
      const projectId = `agenda:${agenda}:${serverId}`;
      return {
        projectId,
        serverId,
        agendaInstanceId: agenda,
        feasible: false,
        protectionNeed: {
          parentProjectId: projectId,
          targetServerId: serverId,
          needId: `protect:${projectId}`,
          observedAtStateVersion: 10,
        },
      };
    };
    const a = blocked("first"),
      b = blocked("second");
    const build = (
      scoreProjects: ReturnType<typeof blocked>[],
      previous?: CorpRemoteProjectSignal,
    ) =>
      buildCorpScoringRemoteProjectSignals({
        input: input(),
        remoteDoctrine: doctrine(),
        scoreProjects,
        ...(previous ? { previous: previousPortfolio(previous) } : {}),
        assessMaturityForServer: () => undefined,
      })[0]!;
    const held = build([b]);
    for (const pair of [
      [a, b],
      [b, a],
    ]) {
      const open = build(pair);
      expect(open.phase).toBe("competing_score_projects");
      expect(open.target.status).toBe("bound");
      expect(open.scoreSites?.map((site) => site.agenda).sort()).toEqual([
        "first",
        "second",
      ]);
      expect(open.scoreLeaseId).toBeUndefined();
      expect(open.need).toBeUndefined();
      const retained = build(pair, held);
      expect(retained.scoreLeaseId).toBe(held.scoreLeaseId);
      expect(retained.need).toEqual(held.need);
      const ready = build(
        pair.map((p) => (p === a ? { ...a, feasible: true } : p)),
      );
      expect(ready.consumerSupport?.kind).toBe("executable");
      expect(ready.need).toBeUndefined();
      expect(ready.scoreLeaseId).toContain(":first:r2:");
    }
    const changed = build([a], held);
    expect(changed.target).toEqual(held.target);
    expect(changed.need?.needId).not.toBe(held.need?.needId);
    expect(changed.need?.needId).toContain(a.protectionNeed.needId);
    const updated = build(
      [
        {
          ...b,
          protectionNeed: { ...b.protectionNeed, needId: "updated" },
        },
      ],
      held,
    );
    expect(updated.need?.needId).not.toBe(held.need?.needId);
    const unresolved = build([blocked("first", "r1"), a]);
    expect(unresolved.target.status).toBe("unbound");
    expect(unresolved.need).toBeUndefined();
    expect(unresolved.scoreSites).toHaveLength(2);
    expect(
      build([blocked("first", "r1"), { ...a, feasible: true }], unresolved)
        .serverId,
    ).toBe("r2");
  });

  it("admits a prebuilt site only with current placement and funded protection, and requires a real offer for a visible agenda", () => {
    const view = input();
    view.playerView.own.gripOrHq = [];
    view.legalActions = [];
    const site = view.playerView.servers.find((s) => s.id === "r2")!;
    const build = (funded: boolean) =>
      buildCorpScoringRemoteProjectSignals({
        input: view,
        remoteDoctrine: doctrine(),
        scoreProjects: [],
        assessMaturityForServer: () => ({
          knowledge: "known",
          observedAtStateVersion: 10,
          policyVersion: "corp-remote-protection-v1",
          targetBand: "taxing",
          fundedPath: pathQuote(),
          stagedPath: pathQuote(),
          fundedTargetReached: funded,
          stagedTargetReached: true,
          selectedFundedRezIceIds: [],
          minimumSatisfyingStagedIceIds: [],
        }),
      })[0]!;
    const placement = {
      serverId: "r2" as const,
      stateVersion: 10,
      canReceiveAgenda: true,
      replacesAssets: false,
    };
    expect(build(true).serverId).toBe("new_remote");
    site.corpAgendaRootPlacement = { ...placement, stateVersion: 9 };
    expect(build(true).serverId).toBe("new_remote");
    site.corpAgendaRootPlacement = { ...placement, canReceiveAgenda: false };
    expect(build(true).serverId).toBe("new_remote");
    site.corpAgendaRootPlacement = placement;
    expect(build(false).serverId).toBe("new_remote");
    const ready = build(true);
    expect(ready.serverId).toBe("r2");
    expect(ready.phase).toBe("payload_ready");
    expect(ready.need).toBeUndefined();
    view.playerView.own.gripOrHq = input().playerView.own.gripOrHq;
    expect(build(true).serverId).toBe("new_remote");
    view.legalActions = input().legalActions;
    expect(build(true).serverId).toBe("r2");
  });

  it("keeps the score lease identity stable across a turn-only state change", () => {
    const scoreProject = (observedAtStateVersion: number) => ({
      projectId: "score-agenda-1",
      serverId: "r2",
      agendaInstanceId: "agenda-in-hq",
      protectionNeed: {
        needId: "score-protection:score-agenda-1:r2:revision-4",
        parentProjectId: "score-agenda-1",
        targetServerId: "r2" as const,
        observedAtStateVersion,
      },
      feasible: false,
    });
    const [first] = buildCorpScoringRemoteProjectSignals({
      input: input(),
      remoteDoctrine: doctrine({ buildTiming: "on_demand" }),
      scoreProjects: [scoreProject(10)],
      assessMaturityForServer: () => undefined,
    });
    const nextInput = input();
    nextInput.playerView.stateVersion = 11;
    nextInput.playerView.turnSerial = 9;
    nextInput.legalActions = nextInput.legalActions.map((action) => ({
      ...action,
      expiresAtStateVersion: 11,
    }));
    const previous = {
      stateVersion: 10,
      instances: [
        {
          moduleId: "corp.establish_scoring_remote",
          dedupeKey: "strategic-score-remote",
          moduleState: { kind: "remote", signal: first },
        },
      ],
    } as unknown as ResidentPlanPortfolio;
    expect(
      buildCorpScoringRemoteProjectSignals({
        input: nextInput,
        remoteDoctrine: doctrine({ buildTiming: "on_demand" }),
        scoreProjects: [scoreProject(10)],
        assessMaturityForServer: () => undefined,
      }),
    ).toEqual([]);
    const [second] = buildCorpScoringRemoteProjectSignals({
      input: nextInput,
      previous,
      remoteDoctrine: doctrine({ buildTiming: "on_demand" }),
      scoreProjects: [scoreProject(11)],
      assessMaturityForServer: () => undefined,
    });

    expect(second?.target.targetBindingRevision).toBe(
      first?.target.targetBindingRevision,
    );
    expect(second?.scoreLeaseId).toBe(first?.scoreLeaseId);
    expect(second?.scoreLeaseId).not.toContain("corp:9");
    expect(second?.scoreLeaseId).not.toContain(":11:");
  });
});

function play(
  state: GameState,
  side: Side,
  matches: (action: LegalAction) => boolean,
): GameState {
  const action = getLegalActions(state, side).find(matches);
  if (!action)
    throw Error(`native_action_missing:${side}:${state.timingPoint}`);
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}

function remoteFixture(seed: string, ids: readonly number[]) {
  const deck = ORIGINALSET_DEFAULT_DECKS.corp;
  const corpDeck = {
    ...deck,
    cards: [
      ...deck.cards.filter(({ id }) => !ids.includes(id)),
      ...ids.map((id) => ({
        id: id as (typeof deck.cards)[number]["id"],
        quantity: 1,
      })),
    ],
  };
  const state = play(
    createGameAfterSetup({
      seed,
      corpDeck,
      runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
    }),
    "corp",
    (action) => action.type === "mandatory_draw",
  );
  state.turnSerial = 8;
  // Leave room for the declared agenda before the first real turn handoff.
  for (const id of state.corp.hq.splice(4)) {
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  beginCorpDevelopmentTurn(state);
  const aiInput = (current: GameState) => ({
    ...buildAiDecisionInput(current, "corp", {
      ownDeckSnapshot: {
        deckSnapshotId: corpDeck.id,
        side: "corp",
        cards: corpDeck.cards.map(({ id, quantity }) => ({
          cardId: id,
          quantity,
        })),
      },
    }),
    ownRemoteDoctrineProfile: doctrine({ protectionTarget: "glacier" }),
  });
  return { state, aiInput };
}

function previousPortfolio(signal: CorpRemoteProjectSignal) {
  return {
    stateVersion: signal.maturity.observedAtStateVersion,
    instances: [
      {
        moduleId: "corp.establish_scoring_remote",
        dedupeKey: signal.projectId,
        moduleState: { kind: "remote", signal },
      },
    ],
  } as unknown as ResidentPlanPortfolio;
}

function executedRemoteInstall() {
  const currentInput = input();
  currentInput.playerView.own.gripOrHq = [];
  currentInput.legalActions = [];
  currentInput.eventTail = [
    {
      eventId: 11,
      type: "install_card",
      stateVersionBefore: 9,
      stateVersionAfter: 10,
      publicPayload: {
        actor: "corp",
        actionType: "install_card",
        installPlacement: "ice",
        serverId: "r2",
      },
    },
  ] as AiDecisionInput["eventTail"];
  const rootId = expectedPlanId(
    "corp.establish_scoring_remote",
    "strategic-score-remote",
  );
  const previous = {
    side: "corp",
    stateVersion: 9,
    executorInstanceId: "defense",
    rootForegroundInstanceId: rootId,
    instances: [
      {
        instanceId: rootId,
        moduleId: "corp.establish_scoring_remote",
        dedupeKey: "strategic-score-remote",
        moduleState: {
          kind: "remote",
          signal: {
            serverId: "new_remote",
            target: { status: "unbound", targetBindingRevision: 0 },
            cadence: { turnKey: "corp:8", actionsUsed: 0 },
          },
        },
      },
      {
        instanceId: "defense",
        moduleId: "corp.defend_servers",
        parentInstanceId: rootId,
        moduleState: {
          kind: "defense",
          signals: [
            {
              parentKind: "remote",
              parentProjectId: "strategic-score-remote",
              serverId: "new_remote",
              sourceCardInstanceId: "ice-1",
              actionIds: ["install-ice"],
            },
          ],
        },
      },
    ],
    turnPlanCommitment: {
      commitmentId: "commitment",
      sourcePlanId: "plan",
      cursor: { phaseIndex: 0, nodeIndex: 0 },
      phases: [
        {
          phaseId: "phase",
          root: { planInstanceId: rootId },
          nodes: [
            {
              nodeId: "node",
              invocation: {
                routeKey: "route",
                semanticActionType: "install.card",
                sourceCardInstanceId: "ice-1",
              },
            },
          ],
        },
      ],
    },
    turnPlanExecutionLease: {
      commitmentId: "commitment",
      sourcePlanId: "plan",
      phaseId: "phase",
      nodeId: "node",
      routeKey: "route",
      actionType: "install_card",
      stateIdentity: { stateVersion: 9 },
      currentBinding: { stateVersion: 9, actionId: "install-ice" },
    },
  } as unknown as ResidentPlanPortfolio;
  return { currentInput, previous };
}

function doctrine(
  overrides: {
    dependency?: RemoteDoctrineProfile["dependency"];
    protectionTarget?: RemoteDoctrineProfile["protectionTarget"];
    purposes?: RemoteDoctrineProfile["purposes"];
    backgroundActionsPerTurn?: number;
    buildTiming?: RemoteDoctrineProfile["buildTiming"];
  } = {},
): RemoteDoctrineProfile {
  return {
    schemaVersion: "remote-doctrine-profile-v2",
    source: {
      deckStrategyProfile: "ai_internal_strategy_profile",
      deckCapabilities: "ai_internal",
      strategicIntentState: "strategic_intent_state_v1",
      plannerEffect: "plan_portfolio",
    },
    dependency: overrides.dependency ?? "primary",
    purposes: overrides.purposes ?? ["scoreline"],
    protectionTarget: overrides.protectionTarget ?? "taxing",
    buildTiming: overrides.buildTiming ?? "prebuild",
    investmentBudget: {
      maxTargetRemotes: 1,
      maxIceBeforePayload: 3,
      backgroundActionsPerTurn: overrides.backgroundActionsPerTurn ?? 1,
      targetRecoveryTurns: 2,
    },
    confidence: "high",
    evidence: [],
  };
}

function input(): AiDecisionInput {
  return {
    side: "corp",
    actionNumber: 10,
    playerView: {
      side: "corp",
      stateVersion: 10,
      turnSerial: 8,
      own: {
        gripOrHq: [{ instanceId: "agenda-in-hq", known: true, type: "agenda" }],
      },
      servers: [
        { id: "hq", ice: [], root: [] },
        { id: "rd", ice: [], root: [] },
        { id: "archives", ice: [], root: [] },
        { id: "r1", ice: [], root: [{ instanceId: "asset" }] },
        { id: "r2", ice: [{ instanceId: "ice-1" }], root: [] },
      ],
    },
    legalActions: [
      {
        actionId: "install-agenda-remote-2",
        side: "corp",
        type: "install_card",
        source: "agenda-in-hq",
        expiresAtStateVersion: 10,
        payload: { placement: "root", serverId: "r2" },
      },
    ],
  } as unknown as AiDecisionInput;
}

function pathQuote() {
  return {
    accessStatus: "reachable" as const,
    generalCreditsBefore: 10,
    generalCreditsAfter: 10,
    generalCreditTax: 0,
    restrictedCreditsSpent: { breaker: 0, stealth: 0, hosted: 0, other: 0 },
    futureClicksLost: 0,
    hazards: {
      unavoidableDamage: 0,
      expectedTags: 0,
      programTrashPressure: false,
      runLockOrActionTax: false,
      preventsFutureBreaking: false,
    },
    conditionalAccessReasons: [],
    conditionalRiskReasons: [],
  };
}
