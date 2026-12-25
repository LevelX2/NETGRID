import { afterEach, describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type GameEvent,
} from "@netgrid/shared";
import {
  moveCorpCardCopyToHq,
  keepOnlyCorpHqCards,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction, releaseAiMatchRuntime } from "../../index";
import {
  nativeInput,
  offered,
} from "../../../../../tests/maintenance-window/final-support/fixture";

import {
  activate,
  place,
} from "../../../../../tests/chrysalid-matrix/berlin-city-grid/fixture";

const LINE = 722;
const GRID = 1018;
const AGENDA = 656;

function play(state: GameState, action: LegalAction) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result;
}

let matchId: string;
afterEach(() => releaseAiMatchRuntime(matchId));

function fixture({
  rezzed,
  runnerCredits,
  mixed = false,
}: {
  rezzed: number;
  runnerCredits: number;
  mixed?: boolean;
}) {
  // Controlled prefix for match_4dab9b9f482e8440. The break costs have already
  // been paid. Keep just the observed four-marker threat in this model.
  let state = createGameAfterSetup({
    seed: `native-score-prevention-${rezzed}-${runnerCredits}-${mixed}`,
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: LINE, quantity: mixed ? 2 : 3 },
        ...(mixed ? [{ id: GRID, quantity: 1 }] : []),
        { id: AGENDA, quantity: 4 },
      ],
    },
  });
  matchId = state.matchId;
  state = play(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  ).state;
  keepOnlyCorpHqCards(state, []);
  const agendas = Array.from({ length: 4 }, () =>
    moveCorpCardCopyToHq(state, AGENDA),
  );
  const agenda = agendas.pop()!;
  for (const scored of agendas) {
    state = play(
      state,
      offered(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === scored &&
          a.payload?.serverId === "new_remote",
      ),
    ).state;
    state.cardInstances[scored]!.advancementCounters = 4;
    state = play(
      state,
      offered(
        state,
        "corp",
        (a) => a.type === "score_agenda" && a.source === scored,
      ),
    ).state;
  }
  state.corp.clicks = 3;
  state.corp.credits = 40;
  state.runner.credits = runnerCredits;
  const upgrades = (mixed ? [LINE, LINE, GRID] : [LINE, LINE, LINE]).map(
    (definition) => moveCorpCardCopyToHq(state, definition),
  );
  for (const [index, source] of upgrades.entries()) {
    state = play(
      state,
      offered(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === source &&
          a.payload?.serverId === (index === 0 ? "new_remote" : "r1"),
      ),
    ).state;
    if (index < rezzed && !state.cardInstances[source]!.rezzed)
      state = play(
        state,
        offered(
          state,
          "corp",
          (a) => a.type === "rez_card" && a.source === source,
        ),
      ).state;
  }
  state = play(
    state,
    offered(state, "corp", (a) => a.type === "end_turn"),
  ).state;
  state = play(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  ).state;
  const advance = getLegalActions(state, "runner").find(
    (a) => a.type === "continue_run",
  );
  if (advance) state = play(state, advance).state;
  const declineRez = getLegalActions(state, "corp").find(
    (a) => a.type === "decline_rez",
  );
  if (declineRez) state = play(state, declineRez).state;
  return { state, agenda };
}

function resolveBreach(
  initial: GameState,
  mode: "ai" | "keep-all" | "trash-first",
) {
  let state = initial;
  const events: GameEvent[] = [];
  const decisions: string[] = [];
  while (state.run) {
    const access = play(
      state,
      offered(state, "runner", (a) => a.type === "access_card"),
    );
    state = access.state;
    events.push(access.state.eventLog.at(-1) as GameEvent);
    const input = nativeInput(state, "runner");
    const quote = input.playerView.run?.agendaImpactQuote;
    if (input.legalActions.some((a) => a.type === "trash_accessed_card"))
      expect(quote?.score?.status).toBe("available");
    expect(
      getPlayerView(state, "runner").run?.agendaImpactQuote,
    ).toBeUndefined();
    const before = hashState(state);
    const decision = mode === "ai" ? chooseAiAction(input) : undefined;
    const controlAction =
      mode === "trash-first" && decisions.length === 0
        ? "trash_accessed_card"
        : "decline_trash";
    const action = input.legalActions.find((a) =>
      decision ? a.actionId === decision.actionId : a.type === controlAction,
    );
    if (!action) throw Error("Expected an offered access resolution");
    if (decision) {
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        selectedPlan: { moduleId: "runner.convert_run_window" },
        route: { actionId: action.actionId, stateVersion: state.stateVersion },
        executionOrigin: {
          stateVersion: state.stateVersion,
          windowKind: "access",
        },
      });
    }
    expect(hashState(state)).toBe(before);
    decisions.push(action.type);
    const resolution = play(state, action);
    state = resolution.state;
    events.push(resolution.state.eventLog.at(-1) as GameEvent);
  }
  const replay = replayEvents(initial, events);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
  return { state, decisions };
}

function attemptImmediateScore(initial: GameState, agenda: string) {
  let state = initial;
  while (state.runner.clicks) {
    state = play(
      state,
      offered(state, "runner", (a) => a.type === "gain_credit"),
    ).state;
  }
  state = play(
    state,
    offered(state, "runner", (a) => a.type === "end_turn"),
  ).state;
  state = play(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  ).state;
  const server = state.corp.servers.find((s) => s.id === "r1")!;
  for (const id of server.root) {
    if (!state.cardInstances[id]!.rezzed)
      state = play(
        state,
        offered(state, "corp", (a) => a.type === "rez_card" && a.source === id),
      ).state;
  }
  state = play(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === agenda &&
        a.payload?.serverId === "r1",
    ),
  ).state;
  while (state.corp.clicks) {
    const actions = getLegalActions(state, "corp");
    const best = actions
      .filter((a) => a.type === "advance_card" && a.source === agenda)
      .sort(
        (a, b) =>
          Number(b.payload?.normalAdvanceCounterAmount ?? 1) -
          Number(a.payload?.normalAdvanceCounterAmount ?? 1),
      )[0];
    if (!best) throw Error("Expected native advance");
    state = play(state, best).state;
  }
  const grid = state.corp.servers
    .find((s) => s.id === "r1")
    ?.root.find((id) => state.cardInstances[id]!.definitionId === GRID);
  if (grid) state = place(activate(state, grid, grid), agenda);
  const score = getLegalActions(state, "corp").find(
    (a) => a.type === "score_agenda" && a.source === agenda,
  );
  return { state, score };
}

describe("Runner access denial of basic same-turn scoring", () => {
  it.each([
    { rezzed: 3, runnerCredits: 14 },
    { rezzed: 2, runnerCredits: 14 },
  ])(
    "pays for exactly two necessary copies with $rezzed publicly rezzed",
    (position) => {
      const { state, agenda } = fixture(position);
      const played = resolveBreach(state, "ai");
      expect(
        played.decisions.filter((a) => a === "trash_accessed_card"),
      ).toHaveLength(2);
      expect(played.state.runner.credits).toBe(8);
      expect(
        played.state.corp.servers.find((s) => s.id === "r1")?.root,
      ).toHaveLength(1);
      const denied = attemptImmediateScore(played.state, agenda);
      expect(denied.state.cardInstances[agenda]?.advancementCounters).toBe(3);
      expect(denied.score).toBeUndefined();

      const control = resolveBreach(state, "keep-all");
      const enabled = attemptImmediateScore(control.state, agenda);
      expect(enabled.score?.type).toBe("score_agenda");
      expect(play(enabled.state, enabled.score!).state.winner).toBe("corp");
    },
  );

  it("removes the cheaper mixed score support and leaves an equivalent spare copy", () => {
    const { state, agenda } = fixture({
      rezzed: 3,
      runnerCredits: 14,
      mixed: true,
    });
    const played = resolveBreach(state, "ai");
    // Either identical LINE copy can remain. The strategic requirement is
    // removing GRID and one LINE, not a particular access chronology.
    expect(played.decisions.filter((a) => a === "trash_accessed_card")).toHaveLength(2);
    expect(played.state.corp.servers.find((s) => s.id === "r1")!.root
      .map((id) => played.state.cardInstances[id]!.definitionId)).toEqual([LINE]);
    expect(played.state.runner.credits).toBe(10);
    const denied = attemptImmediateScore(played.state, agenda);
    expect(denied.state.cardInstances[agenda]?.advancementCounters).toBe(3);
    expect(denied.score).toBeUndefined();

    const control = resolveBreach(state, "trash-first");
    const enabled = attemptImmediateScore(control.state, agenda);
    expect(enabled.state.cardInstances[agenda]?.advancementCounters).toBe(4);
    expect(play(enabled.state, enabled.score!).state.winner).toBe("corp");
  });

  it("keeps the money when an affordable single trash still permits the win", () => {
    const { state } = fixture({ rezzed: 3, runnerCredits: 3 });
    const played = resolveBreach(state, "ai");
    expect(played.decisions).toEqual([
      "decline_trash",
      "decline_trash",
      "decline_trash",
    ]);
    expect(played.state.runner.credits).toBe(3);
  });
});
