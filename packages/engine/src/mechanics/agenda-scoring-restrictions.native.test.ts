import type { CardInstanceId, GameState, LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../index";
import {
  apply,
  applyChoice,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  passRootRezWindowBeforeAccessIfOpen,
} from "../test-fixtures/index-test-helpers";
import { placeCorpRoot } from "../game/install/corp-root-placement";
import {
  removeFromAllZones,
  uninstallCorpInstalledCardToHq,
} from "../game/state/zone-mutation";
import { quoteCorpScoreDevelopment } from "../game/view/corp-score-development-quote";
import { visibleCorpScoreContinuationQuote } from "../game/view/visible-corp-score-continuation-quote";
import { agendaScoreRestrictionMet } from "./agenda-scoring-restrictions";

const SYNTHETIC_INTELLIGENCE = 1110;

/** Controlled opening resources; every install, advance, turn and score is native. */
function fixture(seed: string, definitionId = SYNTHETIC_INTELLIGENCE) {
  let state = createGameAfterSetup({ seed, agendaPointsToWin: 99 });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  state.corp.credits = 20;
  state.corp.maxHandSize = 99;
  const cardId = addCorpCardToHqForTest(state, definitionId, seed);
  return { state, cardId };
}

function installAction(state: GameState, cardId: CardInstanceId): LegalAction {
  const action = getLegalActions(state, "corp").find(
    (candidate) =>
      candidate.type === "install_card" &&
      candidate.source === cardId &&
      candidate.payload?.serverId === "new_remote" &&
      candidate.payload?.placement === "root",
  );
  if (!action) throw Error("Missing native root install");
  return action;
}

function install(state: GameState, cardId: CardInstanceId): GameState {
  const head = installAction(state, cardId);
  return apply(state, "corp", (action) => action.actionId === head.actionId);
}

function advance(state: GameState, cardId: CardInstanceId): GameState {
  return apply(
    state,
    "corp",
    (action) => action.type === "advance_card" && action.source === cardId,
  );
}

function hasScore(state: GameState, cardId: CardInstanceId): boolean {
  return getLegalActions(state, "corp").some(
    (action) => action.type === "score_agenda" && action.source === cardId,
  );
}

function expectReplay(before: GameState, after: GameState): void {
  const replay = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(after));
}

describe("installation-turn agenda scoring restriction", () => {
  it("blocks a fully developed new installation, then scores next Corp turn with replay parity", () => {
    const opening = fixture("synthetic-native-score");
    const initial = structuredClone(opening.state);
    const { cardId } = opening;
    expect(installAction(opening.state, cardId).payload).toMatchObject({
      agendaInstallScoreHorizonQuoteScoreTimingBlockedThisTurn: true,
    });
    let state = advance(
      advance(install(opening.state, cardId), cardId),
      cardId,
    );
    expect(state.cardInstances[cardId]).toMatchObject({
      advancementCounters: 2,
      installedAtTurnSerial: state.turnSerial,
    });
    expect(hasScore(state, cardId)).toBe(false);
    const serverId = state.corp.servers.find((server) =>
      server.root.includes(cardId),
    )!.id;
    expect(
      visibleCorpScoreContinuationQuote(state, cardId, serverId),
    ).toMatchObject({
      complete: true,
      remainingAdvancementCounters: 0,
      scoreTimingBlockedThisTurn: true,
    });
    expect(JSON.stringify(getPlayerView(state, "corp"))).toContain(
      '"scoreTimingBlockedThisTurn":true',
    );
    expect(JSON.stringify(getPlayerView(state, "runner"))).not.toContain(
      "scoreTimingBlockedThisTurn",
    );
    const installed = structuredClone(state);
    state = toRunnerTurnFromCorpMain(state);
    expect(agendaScoreRestrictionMet(state, cardId)).toBe(true);
    state = toCorpTurnFromRunnerMain(state);
    expect(
      visibleCorpScoreContinuationQuote(state, cardId, serverId),
    ).not.toHaveProperty("scoreTimingBlockedThisTurn");
    const score = getLegalActions(state, "corp").find(
      (action) => action.type === "score_agenda" && action.source === cardId,
    )!;
    expect(score).toBeDefined();
    expect(state.corp.scoreArea).not.toContain(cardId);
    expect(getPlayerView(state, "corp").own.agendaPoints).toBe(0);
    expect(state.corp.servers.find((server) => server.id === serverId)?.root).toContain(cardId);
    // Controlled missing advancement, not a second native score.
    const incomplete = structuredClone(state);
    incomplete.cardInstances[cardId]!.advancementCounters = 1;
    expect(hasScore(incomplete, cardId)).toBe(false);
    // Even a later valid score ID cannot be replayed against the installation turn.
    const forbidden = applyAction(installed, {
      matchId: installed.matchId,
      side: "corp",
      actionId: score.actionId,
      clientKnownStateVersion: installed.stateVersion,
      idempotencyKey: "forged-score",
    });
    expect(forbidden.ok).toBe(false);
    state = apply(
      state,
      "corp",
      (action) => action.actionId === score.actionId,
    );
    expect(state.corp.scoreArea).toContain(cardId);
    expect(state.corp.servers.find((server) => server.id === serverId)?.root ?? []).not.toContain(cardId);
    expect(getPlayerView(state, "corp").own.agendaPoints).toBe(2);
    expect(state.cardInstances[cardId]!.installedAtTurnSerial).toBeUndefined();
    expect(validateGameState(state).ok).toBe(true);
    expectReplay(initial, state);
  });

  it("renews the receipt after real uninstall/reinstall, even for the same copy", () => {
    const opening = fixture("synthetic-reinstall");
    const { cardId } = opening;
    let state = install(opening.state, cardId);
    const firstSerial = state.cardInstances[cardId]!.installedAtTurnSerial!;
    state = toCorpTurnFromRunnerMain(toRunnerTurnFromCorpMain(state));
    expect(agendaScoreRestrictionMet(state, cardId)).toBe(true);
    // Controlled effect boundary, using the production uninstall owner.
    uninstallCorpInstalledCardToHq(state, cardId);
    expect(state.cardInstances[cardId]!.installedAtTurnSerial).toBeUndefined();
    const beforeReinstall = structuredClone(state);
    state = advance(advance(install(state, cardId), cardId), cardId);
    expect(state.cardInstances[cardId]!.installedAtTurnSerial).toBe(
      state.turnSerial,
    );
    expect(state.turnSerial).toBeGreaterThan(firstSerial);
    expect(hasScore(state, cardId)).toBe(false);
    expectReplay(beforeReinstall, state);
  });

  it("recognizes an installation in the Runner turn and permits scoring in the following Corp turn", () => {
    const opening = fixture("synthetic-runner-turn");
    const { cardId } = opening;
    let state = toRunnerTurnFromCorpMain(opening.state);
    // Controlled effect boundary: the same placement owner used by native HQ replacement.
    const server = {
      id: "r1" as const,
      label: "Remote 1",
      kind: "remote" as const,
      root: [],
      ice: [],
    };
    state.corp.servers.push(server);
    removeFromAllZones(state, cardId);
    placeCorpRoot(state, cardId, server, false);
    expect(agendaScoreRestrictionMet(state, cardId)).toBe(false);
    expect(state.cardInstances[cardId]!.installedAtTurnSerial).toBe(
      state.turnSerial,
    );
    expect(validateGameState(state).ok).toBe(true);
    state = toCorpTurnFromRunnerMain(state);
    state = advance(advance(state, cardId), cardId);
    expect(hasScore(state, cardId)).toBe(true);
  });

  it("records native Pavit installation during Runner priority and allows immediate theft", () => {
    const opening = fixture("synthetic-pavit-steal");
    const { cardId } = opening;
    const pavitId = addCorpCardToHqForTest(opening.state, 127, "pavit");
    let state = install(opening.state, pavitId);
    const serverId = state.corp.servers.find((server) =>
      server.root.includes(pavitId),
    )!.id;
    const iceId = addCorpCardToHqForTest(state, 491, "pavit-ice");
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === iceId &&
        action.payload?.serverId === serverId,
    );
    const initial = structuredClone(state);
    state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === serverId,
    );
    for (
      let step = 0;
      step < 8 &&
      !getLegalActions(state, "corp").some(
        (action) =>
          action.type === "rez_card" && action.payload?.cardId === pavitId,
      );
      step++
    ) {
      const decline = getLegalActions(state, "corp").find(
        (action) => action.type === "decline_rez",
      );
      state = decline
        ? apply(state, "corp", (action) => action.actionId === decline.actionId)
        : apply(state, "runner", (action) => action.type === "continue_run");
    }
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "rez_card" && action.payload?.cardId === pavitId,
    );
    if (state.pendingChoice) {
      const option = state.pendingChoice.options.find(
        (candidate) => candidate.value === cardId,
      );
      expect(option).toBeDefined();
      state = applyChoice(state, "corp", option!.id);
    }
    expect(
      state.corp.servers.find((server) => server.id === serverId)!.root,
    ).toContain(cardId);
    expect(state.cardInstances[cardId]!.installedAtTurnSerial).toBe(
      state.turnSerial,
    );
    expect(agendaScoreRestrictionMet(state, cardId)).toBe(false);
    const runnerView = JSON.stringify(getPlayerView(state, "runner"));
    expect(runnerView).not.toContain("installedAtTurnSerial");
    expect(runnerView).not.toContain("Synthetic Intelligence");
    expect(runnerView).not.toContain("Synthetische Intelligenz");
    state = passRootRezWindowBeforeAccessIfOpen(state);
    state = apply(state, "runner", (action) => action.type === "access_card");
    state = apply(state, "runner", (action) => action.type === "steal_agenda");
    expect(state.runner.scoreArea).toContain(cardId);
    expect(getPlayerView(state, "runner").own.agendaPoints).toBe(2);
    expect(state.cardInstances[cardId]!.installedAtTurnSerial).toBeUndefined();
    expect(validateGameState(state).ok).toBe(true);
    expectReplay(initial, state);
  });

  it("leaves ordinary agendas eligible to score in their installation turn", () => {
    const opening = fixture("ordinary-immediate-score", 415);
    opening.state.corp.clicks = 4;
    const { cardId } = opening;
    expect(installAction(opening.state, cardId).payload).not.toHaveProperty(
      "agendaInstallScoreHorizonQuoteScoreTimingBlockedThisTurn",
    );
    let state = install(opening.state, cardId);
    for (let counter = 0; counter < 3; counter++)
      state = advance(state, cardId);
    expect(hasScore(state, cardId)).toBe(true);
    expect(state.cardInstances[cardId]!.installedAtTurnSerial).toBeUndefined();
    state = apply(
      state,
      "corp",
      (action) => action.type === "score_agenda" && action.source === cardId,
    );
    expect(state.corp.scoreArea).toContain(cardId);
  });

  it("clears the installation receipt when Self-Destruct trashes the agenda, including replay", () => {
    const opening = fixture("synthetic-native-trash");
    const { cardId } = opening;
    const selfDestructId = addCorpCardToHqForTest(
      opening.state,
      26,
      "self-destruct",
    );
    const initial = structuredClone(opening.state);
    let state = install(opening.state, selfDestructId);
    const serverId = state.corp.servers.find((server) =>
      server.root.includes(selfDestructId),
    )!.id;
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "install_card" &&
        action.source === cardId &&
        action.payload?.serverId === serverId,
    );
    state = apply(
      state,
      "corp",
      (action) =>
        action.type === "rez_card" && action.payload?.cardId === selfDestructId,
    );
    expect(state.cardInstances[cardId]!.installedAtTurnSerial).toBe(
      state.turnSerial,
    );
    state = toRunnerTurnFromCorpMain(state);
    state = apply(
      state,
      "runner",
      (action) =>
        action.type === "start_run" && action.payload?.serverId === serverId,
    );
    state = passRootRezWindowBeforeAccessIfOpen(state);
    state = apply(state, "runner", (action) => action.type === "access_card");
    expect(state.pendingChoice?.source).toContain("p3_35.access_activation");
    state = applyChoice(state, "corp", "use");
    expect(state.corp.archives).toEqual(
      expect.arrayContaining([cardId, selfDestructId]),
    );
    expect(state.cardInstances[cardId]!.installedAtTurnSerial).toBeUndefined();
    expect(validateGameState(state).ok).toBe(true);
    expectReplay(initial, state);
  });

  it.each([undefined, -1, 0.5, 999])(
    "rejects malformed or missing installation receipt %s",
    (serial) => {
      const opening = fixture(`synthetic-invalid-${serial}`);
      const state = install(opening.state, opening.cardId);
      if (serial === undefined)
        delete state.cardInstances[opening.cardId]!.installedAtTurnSerial;
      else state.cardInstances[opening.cardId]!.installedAtTurnSerial = serial;
      expect(() => agendaScoreRestrictionMet(state, opening.cardId)).toThrow(
        "agenda_installation_turn_receipt_invalid",
      );
      expect(validateGameState(state).ok).toBe(false);
    },
  );

  it.each(["install", "advance"])(
    "quotes a zero-advance next-turn continuation for a native %s head",
    (headKind) => {
      const opening = fixture(`synthetic-quote-${headKind}`);
      opening.state.corp.clicks = 5;
      const { cardId } = opening;
      const state =
        headKind === "install" ? opening.state : install(opening.state, cardId);
      const head =
        headKind === "install"
          ? installAction(state, cardId)
          : getLegalActions(state, "corp").find(
              (action) =>
                action.type === "advance_card" && action.source === cardId,
            )!;
      const hash = hashState(state);
      const quote = quoteCorpScoreDevelopment(state, head);
      expect(quote).toMatchObject({
        complete: true,
        serverRemains: true,
        after: { advancement: 2, agendaPoints: 0, clicks: 2 },
        steps:
          headKind === "install"
            ? ["advance_agenda", "advance_agenda"]
            : ["advance_agenda"],
        outcome: {
          kind: "conditional_next_corp_turn",
          advancementRemaining: 0,
          creditClicks: 0,
          minimumOpeningCredits: 0,
        },
      });
      expect(hashState(state)).toBe(hash);
    },
  );
});
