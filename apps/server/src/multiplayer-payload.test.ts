import { describe, expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  createGame,
  createGameAfterSetup,
  getLegalActions,
} from "@netgrid/engine";
import {
  CURRENT_RULES_BASELINE,
  applyMatchChronicleDelta,
  buildMatchChronicleDelta,
  matchChronicleCursor,
  type CardInstanceId,
  type DeckPublicMetadata,
  type PublicGameEvent,
  type Side,
} from "@netgrid/shared";
import {
  buildSidePayload,
  SIDE_PAYLOAD_EVENT_TAIL_LIMIT,
} from "./multiplayer-payload";
import type { EventRecord, StoredMatch } from "./multiplayer";
import {
  advancePublicEventHistory,
  initialPublicEventHistory,
} from "./public-event-history";

describe("multiplayer side payload projection", () => {
  it("keeps a single portrait with each participant when sides change", () => {
    const record = storedMatchWithEvents(0);
    record.sessions = (["runner", "corp"] as const).map((side, i) => ({
      sessionId: String(i),
      matchId: record.match.matchId,
      side,
      displayName: "Player " + i,
      sessionTokenHash: "",
      reconnectTokenHash: "",
      connected: true,
      createdAt: "",
      lastSeenAt: "",
    }));
    record.match.participantPortraits = {
      player_a: "corp-17",
      player_b: "neutral-4",
    };
    for (const ownSide of ["runner", "corp"] as const) {
      const other = ownSide === "runner" ? "corp" : "runner";
      record.sessions[0]!.side = ownSide;
      record.sessions[1]!.side = other;
      const payload = buildSidePayload(record, ownSide, {
        isAiSide: () => false,
        safeDisplayNameFor: (side) =>
          side === ownSide ? "Player 0" : "Player 1",
        aiTurnPresentationFor: () => undefined,
        resultSummaryFor: () => undefined,
        retentionProtectionPayload: { retentionProtected: false },
      });
      expect(payload.ownPortrait).toEqual({
        portraitId: "corp-17",
        displayName: "Player 0",
      });
      expect(payload.opponentStatus).toMatchObject({
        side: other,
        portraitId: "neutral-4",
      });
      expect(JSON.stringify(payload.playerView)).not.toContain("portrait");
    }
  });

  it("appends only the side-visible R&D access and drops the oldest entry at the 80-event boundary", () => {
    const record = storedMatchWithEvents(SIDE_PAYLOAD_EVENT_TAIL_LIMIT);
    record.gameState.stateVersion = record.eventLog.length;
    const project = (side: Side) => {
      const payload = buildSidePayload(record, side, {
        isAiSide: () => false,
        safeDisplayNameFor: () => undefined,
        aiTurnPresentationFor: () => undefined,
        resultSummaryFor: () => undefined,
        retentionProtectionPayload: { retentionProtected: false },
      });
      return {
        ...payload,
        playerView: buildMatchPlayerOffer(payload.playerView),
      };
    };
    const bases = { corp: project("corp"), runner: project("runner") };
    const access = eventRecord(record.eventLog.length);
    access.publicPayload.publicPayload = {
      actor: "runner",
      actionType: "access_card",
      serverId: "rd",
      title: "Hidden R&D card",
    };
    record.eventLog.push(access);
    record.match.matchVersion++;
    record.gameState.stateVersion++;
    for (const side of ["corp", "runner"] as const) {
      const full = project(side);
      const cursor = matchChronicleCursor(bases[side])!;
      const delta = buildMatchChronicleDelta(cursor, full)!;
      expect(applyMatchChronicleDelta(bases[side], delta)).toEqual(full);
      expect(full.playerView.publicEvents[0]?.eventId).toBe(2);
      expect(JSON.stringify(delta).includes("Hidden R&D card")).toBe(
        side === "runner",
      );
      expect(
        buildMatchChronicleDelta(cursor, {
          ...full,
          matchVersion: full.matchVersion + 1,
        }),
      ).toBeUndefined();
      expect(
        buildMatchChronicleDelta(
          cursor,
          project(side === "corp" ? "runner" : "corp"),
        ),
      ).toBeUndefined();
    }
  });
  it("builds a live update from persisted tail context without traversing discarded public or Engine history", () => {
    const record = storedMatchWithEvents(SIDE_PAYLOAD_EVENT_TAIL_LIMIT + 7);
    let history = initialPublicEventHistory();
    for (const event of record.eventLog) {
      const next = advancePublicEventHistory(history, event.publicPayload);
      event.history = next.stored;
      history = next.after;
    }
    const deps = {
      isAiSide: () => false,
      safeDisplayNameFor: () => "Gegenüber",
      aiTurnPresentationFor: () => undefined,
      resultSummaryFor: () => undefined,
      retentionProtectionPayload: { retentionProtected: false },
    };
    const expected = buildSidePayload(record, "runner", deps);
    for (const event of record.eventLog.slice(0, 7))
      Object.defineProperty(event, "publicPayload", {
        get: () => {
          throw new Error("Discarded events must not be projected.");
        },
      });
    Object.defineProperty(record.gameState, "eventLog", {
      get: () => {
        throw new Error(
          "The Engine history must not be projected for a live update.",
        );
      },
    });
    expect(buildSidePayload(record, "runner", deps)).toEqual(expected);
  });

  it("limits normal playerView publicEvents to the side event tail", () => {
    const record = storedMatchWithEvents(SIDE_PAYLOAD_EVENT_TAIL_LIMIT + 7);
    const payload = buildSidePayload(record, "runner", {
      isAiSide: () => false,
      safeDisplayNameFor: () => "Gegenüber",
      aiTurnPresentationFor: () => undefined,
      resultSummaryFor: () => undefined,
      retentionProtectionPayload: { retentionProtected: false },
    });

    expect(payload.playerView.publicEvents).toHaveLength(
      SIDE_PAYLOAD_EVENT_TAIL_LIMIT,
    );
    expect(payload).not.toHaveProperty("eventTail");
    expect(payload).not.toHaveProperty("legalActions");
    expect(payload).not.toHaveProperty("pendingChoice");
    expect(payload.playerView.publicEvents[0]?.eventId).toBe(8);
    expect(payload.playerView.publicEvents.at(-1)?.eventId).toBe(87);
    expect(
      payload.playerView.publicEvents[0]?.publicPayload.chronicleTurnNumber,
    ).toBe(4);
    expect(
      payload.playerView.publicEvents[0]?.publicPayload.chronicleTurnSide,
    ).toBe("runner");
  });

  it("only offers actions for an active human side", () => {
    const record = storedMatchWithEvents(0);
    const deps = {
      isAiSide: (side: Side) => side === "runner",
      safeDisplayNameFor: () => undefined,
      aiTurnPresentationFor: () => undefined,
      resultSummaryFor: () => undefined,
      retentionProtectionPayload: { retentionProtected: false },
    };

    const human = buildSidePayload(record, "runner", {
      ...deps,
      isAiSide: () => false,
    });
    expect(human.playerView.legalActions).not.toHaveLength(0);
    expect(
      buildSidePayload(record, "runner", deps).playerView.legalActions,
    ).toEqual([]);

    record.match.status = "finished";
    const finished = buildSidePayload(record, "runner", {
      ...deps,
      isAiSide: () => false,
    });
    expect(finished.playerView.legalActions).toEqual([]);
  });

  it("projects only the explicitly supplied own deck guide reference", () => {
    const record = storedMatchWithEvents(0);
    const payload = buildSidePayload(record, "runner", {
      isAiSide: () => false,
      safeDisplayNameFor: () => "Gegenüber",
      aiTurnPresentationFor: () => undefined,
      resultSummaryFor: () => undefined,
      retentionProtectionPayload: { retentionProtected: false },
      ownDeckGuideRef: { standardDeckId: "standard_runner_fixture" },
    });

    expect(payload.playerView.ownDeckGuideRef).toEqual({
      standardDeckId: "standard_runner_fixture",
    });
    expect(JSON.stringify(payload.playerView)).not.toContain(
      "standard_corp_opponent_fixture",
    );
    expect(JSON.stringify(payload.playerView)).not.toContain("contentByLocale");
  });

  it("keeps a Data Fort optional-rez quote actor-private in side payloads", () => {
    const record = storedMatchWithEvents(0);
    const state = record.gameState;
    const corpCardIds = Object.entries(state.cardInstances)
      .filter(([, card]) => card.owner === "corp")
      .map(([cardId]) => cardId as CardInstanceId);
    const sourceAgendaId = corpCardIds[0] as CardInstanceId;
    const iceId = corpCardIds[1] as CardInstanceId;
    if (!sourceAgendaId || !iceId)
      throw new Error("Missing Corp cards for payload fixture");
    removeCorpCardFromZones(state, sourceAgendaId);
    removeCorpCardFromZones(state, iceId);
    state.stateVersion = 12;
    state.corp.credits = 5;
    state.corp.scoreArea = [sourceAgendaId];
    state.cardInstances[sourceAgendaId] = {
      ...state.cardInstances[sourceAgendaId]!,
      definitionId: 409,
      owner: "corp",
      controller: "corp",
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "scoreArea" },
    };
    state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      ice: [iceId],
      root: [],
    });
    state.cardInstances[iceId] = {
      ...state.cardInstances[iceId]!,
      definitionId: 589,
      owner: "corp",
      controller: "corp",
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "serverIce", serverId: "r1" },
    };
    state.hqInstallRezSequence = {
      sourceAgendaId,
      sourceDefinitionId: 409,
      serverId: "r1",
      selectedCardIds: [iceId],
      nextCardIndex: 1,
      temporaryCreditsProvided: 10,
      temporaryCreditsRemaining: 10,
      optionalRezContinuationProjection: {
        cardId: iceId,
        sequencePosition: 1,
        stateVersion: 12,
        complete: true,
        executable: true,
      },
    };
    state.pendingChoice = {
      choiceId: "choice_data_fort_optional_rez_12",
      side: "corp",
      source:
        "card_implementation_primitive.score_install_hq_cards_into_new_remote_then_rez.rez:opaque",
      prompt: "Installierte Karte rezzen?",
      kind: "select_cards",
      options: [
        {
          id: `card_${iceId}`,
          label: "Simple Barrier ICE",
          value: iceId,
        },
      ],
      minSelections: 0,
      maxSelections: 1,
      stateVersion: 12,
      visibility: "hidden_info_barrier",
    };

    const deps = {
      isAiSide: () => false,
      safeDisplayNameFor: () => "Gegenüber",
      aiTurnPresentationFor: () => undefined,
      resultSummaryFor: () => undefined,
      retentionProtectionPayload: { retentionProtected: false },
    };
    const corpPayload = buildSidePayload(record, "corp", deps);
    const runnerPayload = buildSidePayload(record, "runner", deps);
    expect(
      corpPayload.playerView.pendingChoice?.options[0]?.hqInstallRezOptionQuote,
    ).toMatchObject({
      choiceId: "choice_data_fort_optional_rez_12",
      cardId: iceId,
      cardDefinitionId: 589,
      targetServerId: "r1",
      installedZone: "serverIce",
      stateVersion: 12,
      complete: true,
      temporaryCreditsApplied: 3,
      regularCreditsRequired: 0,
      affordable: true,
      mandatoryContinuationComplete: true,
      rezAndMandatoryContinuationExecutable: true,
    });
    expect(runnerPayload.playerView.pendingChoice).toBeUndefined();
    expect(JSON.stringify(runnerPayload)).not.toContain(
      "corp-optional-rez-choice-quote-v2",
    );
    expect(JSON.stringify(runnerPayload)).not.toContain(iceId);
  });

  it("reconnects an open multi-card SPG choice only to the Corp", () => {
    const record = storedMatchWithEvents(0);
    let state = createGameAfterSetup({
      seed: "payload-spg-reconnect",
      agendaPointsToWin: 99,
    });
    state = applyFixtureAction(
      state,
      "corp",
      (action) => action.type === "mandatory_draw",
    );
    const spgId = "payload-spg" as CardInstanceId;
    state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      ice: [],
      root: [spgId],
    });
    state.cardInstances[spgId] = {
      instanceId: spgId,
      definitionId: 29,
      owner: "corp",
      controller: "corp",
      zone: { side: "corp", zone: "serverRoot", serverId: "r1" },
      faceup: true,
      rezzed: true,
      advancementCounters: 0,
      strengthModifier: 0,
    };
    state.corp.clicks = 3;
    state = applyFixtureAction(
      state,
      "corp",
      (action) => action.type === "draw_card",
    );
    record.gameState = state;
    const deps = {
      isAiSide: () => false,
      safeDisplayNameFor: () => "Gegenüber",
      aiTurnPresentationFor: () => undefined,
      resultSummaryFor: () => undefined,
      retentionProtectionPayload: { retentionProtected: false },
    };

    const corpPayload = buildSidePayload(record, "corp", deps);
    const runnerPayload = buildSidePayload(record, "runner", deps);
    const draw = state.pendingCorpDraw;
    const visibleChoice = corpPayload.playerView.pendingChoice;
    if (!draw || !visibleChoice)
      throw new Error("Missing Corporation draw choice");
    const candidates = draw.drawnCardIds;
    const candidateDefinitions = candidates.map(
      (id) => state.cardInstances[id]!.definitionId,
    );
    const expectHiddenCandidates = (payload: unknown) => {
      for (const candidate of candidates)
        expect(JSON.stringify(payload).includes(candidate)).toBe(false);
      // Private definition IDs must stay hidden even if their instance IDs
      // were removed. Inspect identity fields rather than arbitrary numbers
      // such as public counts or state versions in the serialized payload.
      const visit = (value: unknown) => {
        if (value === null || typeof value !== "object") return;
        for (const [key, child] of Object.entries(value)) {
          if (/definitionId$/iu.test(key))
            expect(candidateDefinitions).not.toContain(child);
          visit(child);
        }
      };
      visit(payload);
    };
    expect(candidates).toHaveLength(2);
    expect(
      visibleChoice.options.map((option) => option.card?.instanceId),
    ).toEqual(expect.arrayContaining(candidates));
    expect(visibleChoice.options).toHaveLength(candidates.length);
    expect(
      visibleChoice.options.every((option) => option.card?.known === true),
    ).toBe(true);
    expect(runnerPayload.playerView.pendingChoice).toBeUndefined();
    const hiddenCards = runnerPayload.playerView.specialZones?.setAside ?? [];
    expect(hiddenCards).toHaveLength(candidates.length);
    for (const card of hiddenCards) {
      expect(card.known).toBe(false);
      expect(card.definitionId).toBeUndefined();
      expect(card.title).toBeUndefined();
    }
    expectHiddenCandidates(runnerPayload);

    // Select the real offer for putting one of these cards under R&D. Only
    // the other card reaches HQ, and no identity becomes Runner-visible.
    const bottomed = candidates[0]!;
    const option = visibleChoice.options.find(
      (item) => item.card?.instanceId === bottomed,
    );
    if (!option) throw new Error("Missing bound draw option");
    const beforeHq = state.corp.hq.length;
    state = applyFixtureAction(
      state,
      "corp",
      (action) => action.type === "resolve_choice",
      { choiceId: visibleChoice.choiceId, selectedOptionIds: [option.id] },
    );
    record.gameState = state;
    record.match.matchVersion++;

    const resolvedCorp = buildSidePayload(record, "corp", deps).playerView;
    const resolvedRunner = buildSidePayload(record, "runner", deps).playerView;
    expect(state.corp.hq).toHaveLength(beforeHq + 1);
    expect(state.corp.rd.at(-1)).toBe(bottomed);
    expect(resolvedCorp.pendingChoice).toBeUndefined();
    expect(resolvedRunner.pendingChoice).toBeUndefined();
    expect(resolvedRunner.specialZones?.setAside ?? []).toEqual([]);
    const owned = resolvedCorp.own.gripOrHq.map((card) => card.instanceId);
    expect(owned).not.toContain(bottomed);
    expect(owned).toContain(candidates[1]);
    expectHiddenCandidates(resolvedRunner);
  });
});

function applyFixtureAction(
  state: StoredMatch["gameState"],
  side: Side,
  predicate: (action: ReturnType<typeof getLegalActions>[number]) => boolean,
  selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"],
): StoredMatch["gameState"] {
  const action = getLegalActions(state, side).find(predicate);
  if (!action) throw new Error(`Missing ${side} fixture action`);
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `payload:${side}:${state.stateVersion}:${action.actionId}`,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function removeCorpCardFromZones(
  state: StoredMatch["gameState"],
  cardId: CardInstanceId,
): void {
  state.corp.hq = state.corp.hq.filter((id) => id !== cardId);
  state.corp.rd = state.corp.rd.filter((id) => id !== cardId);
  state.corp.archives = state.corp.archives.filter((id) => id !== cardId);
  state.corp.scoreArea = state.corp.scoreArea.filter((id) => id !== cardId);
  for (const server of state.corp.servers) {
    server.ice = server.ice.filter((id) => id !== cardId);
    server.root = server.root.filter((id) => id !== cardId);
  }
}

function storedMatchWithEvents(count: number): StoredMatch {
  const now = "2026-05-22T00:00:00.000Z";
  const runnerMetadata = deckMetadata("runner");
  const corpMetadata = deckMetadata("corp");
  return {
    match: {
      matchId: "payload_tail_match",
      status: "active",
      mode: "human_vs_human",
      matchVersion: 1,
      isPublic: true,
      baseline: CURRENT_RULES_BASELINE,
      settings: {
        rulesFormatId: "unlimited",
        agendaPointsToWin: 7,
        matchFormat: "single_game",
      },
      deckSetup: {
        runnerSnapshotId: "runner_snapshot",
        corpSnapshotId: "corp_snapshot",
        runner: runnerMetadata,
        corp: corpMetadata,
      },
      createdAt: now,
      updatedAt: now,
    },
    sessions: [session("runner", true, now), session("corp", true, now)],
    tokens: [],
    gameState: createGame({ seed: "payload-tail" }),
    eventLog: Array.from({ length: count }, (_, index) => eventRecord(index)),
    actionReceipts: [],
    undoSnapshots: [],
    stateSnapshots: [],
  };
}

function deckMetadata(side: Side): DeckPublicMetadata {
  return {
    side,
    identityCardId: side === "runner" ? 587 : 3,
    deckName: `${side} deck`,
    cardPoolSnapshotId: "test",
    formatProfileId: "test",
    deckHash: `${side}_hash`,
  };
}

function session(
  side: Side,
  connected: boolean,
  now: string,
): StoredMatch["sessions"][number] {
  return {
    sessionId: `${side}_session`,
    matchId: "payload_tail_match",
    side,
    displayName: side,
    sessionTokenHash: `${side}_session_hash`,
    reconnectTokenHash: `${side}_reconnect_hash`,
    connected,
    createdAt: now,
    lastSeenAt: now,
  };
}

function eventRecord(index: number): EventRecord {
  const publicEvent: PublicGameEvent = {
    eventId: index + 1,
    type: "action",
    stateVersionBefore: index,
    stateVersionAfter: index + 1,
    publicPayload: {
      actor: index % 4 < 2 ? "corp" : "runner",
      actionType: index % 2 === 0 ? "gain_credit" : "end_turn",
      ...(index % 2 === 1
        ? { nextTurnSide: index % 4 === 1 ? "runner" as const : "corp" as const }
        : {}),
    },
  };
  return {
    eventId: publicEvent.eventId,
    matchId: "payload_tail_match",
    stateVersionBefore: publicEvent.stateVersionBefore,
    stateVersionAfter: publicEvent.stateVersionAfter,
    stateHashAfter: `hash_${index}`,
    publicPayload: publicEvent,
    privatePayloadLocalOnly: false,
    hiddenInfoBarrier: false,
  };
}
