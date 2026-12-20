import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect } from "vitest";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { assessCorpAgendaProtectionWindow } from "../corp/defense/agenda-install-risk-projection";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

export function apply(state: GameState, action: LegalAction) {
  expect(action.side).toBe(state.activeSide);
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  expect(
    offered(state, action.side, (a) => a.actionId === action.actionId),
  ).toMatchObject({
    source: action.source,
    type: action.type,
    costs: action.costs,
    expiresAtStateVersion: state.stateVersion,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  expect(validateGameState(result.state).ok).toBe(true);
  expect(result.state.stateVersion).toBe(state.stateVersion + 1);
  expect(result.event.stateHashAfter).toBe(hashState(result.state));
  return result.state;
}

const AGENDA = 65;
export const REQUIRED = 4;
export const STOP = { numerator: 0, denominator: 1 } as const;
export const cost = (action: LegalAction) =>
  action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);

export function protectionPosition(
  cash: number,
  clicks: number,
  seed: string,
  extra: number[],
) {
  const given = [AGENDA, ...extra];
  const setup = createGameAfterSetup({
    seed,
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter((c) => !given.includes(c.id)),
        ...given.map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  const state = apply(
    setup,
    offered(setup, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(cash)
    .withCorpCardInHq(AGENDA);
  state.corp.clicks = clicks;
  state.eventLog = [];
  return state;
}

export function verifyReplay(initial: GameState, state: GameState) {
  expect(validateGameState(state).ok).toBe(true);
  const replay = replayEvents(initial, state.eventLog);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
}

export function assess(
  f: { agenda: string },
  start: GameState,
  fort: string,
  reserve: number,
  view = nativeInput(start, "corp").playerView as Omit<
    ReturnType<typeof nativeInput>["playerView"],
    "legalActions" | "publicEvents"
  >,
) {
  const quote = assessCorpAgendaProtectionWindow(
    nativeInput(start, "corp"),
    view,
    fort,
    {
      creditBreakdown:
        reserve > 0
          ? [
              {
                reserveId: "remaining_advancement:" + f.agenda,
                credits: reserve,
              },
            ]
          : [],
      hardClickReserve: 0,
    },
    STOP,
    0,
  );
  if (quote.knowledge !== "known") throw Error(quote.unknownReason);
  return {
    cash: quote.availableCorpCredits,
    reserve: quote.totalScoreReserveCredits,
    funded: quote.fundedProtection,
    access: quote.protection.runnerAccessSuccessProbability,
    rez: quote.selectedRezCosts.map((x) => [x.iceInstanceId, x.credits]),
    gap: quote.minimumAdditionalCreditsToSatisfy,
    afterDefense: quote.creditsAfterDefense,
  };
}

export function attack(
  initial: GameState,
  start: GameState,
  fort: string,
  ice: string | undefined,
  rezCredits: number,
) {
  let s = apply(
    start,
    offered(
      start,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === fort,
    ),
  );
  let paid = false;
  for (let n = 0; n < 16 && s.run; n++) {
    const actions = getLegalActions(s, s.activeSide);
    if (
      actions.some((a) => a.type === "access_card") ||
      s.eventLog
        .slice(start.eventLog.length)
        .some((e) => e.publicPayload.runSuccessful === true)
    ) {
      expect(ice).toBeUndefined();
      verifyReplay(initial, s);
      return "access";
    }
    const rez = actions.find((a) => a.type === "rez_ice" && a.source === ice);
    if (!paid && rez) {
      expect(cost(rez)).toBe(rezCredits);
      paid = true;
      s = apply(s, rez);
    } else {
      const advance = actions.find(
        (a) => a.type === "decline_rez" || a.type === "continue_run",
      );
      if (!advance)
        throw Error("Missing native run continuation: " + s.timingPoint);
      s = apply(s, advance);
    }
  }
  expect(paid).toBe(true);
  expect(s.run).toBeUndefined();
  expect(s.corp.credits).toBe(start.corp.credits - rezCredits);
  expect(
    s.eventLog
      .slice(start.eventLog.length)
      .some((e) => e.publicPayload.runSuccessful === true),
  ).toBe(false);
  verifyReplay(initial, s);
  return "stopped";
}
