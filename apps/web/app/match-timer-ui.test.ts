import { describe, expect, it } from "vitest";
import { createTranslator } from "use-intl/core";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import type {
  LegalAction,
  PlayerView,
  PublicGameEvent,
  Side,
  VisibleCard,
} from "@netgrid/shared";
import {
  formatMatchTimerDuration,
  formatPlayerClockDuration,
  matchTimerDecisionKey,
  matchTimerScopeLabel,
  playerClockIsPaused,
  playerClockLiveConsumed,
  playerClockLiveElapsed,
  playerClockLiveRemaining,
} from "./match-timer-ui";

describe("UI-only match timer helpers", () => {
  it("formats compact match durations", () => {
    expect(formatMatchTimerDuration(-1)).toBe("00:00");
    expect(formatMatchTimerDuration(5_900)).toBe("00:05");
    expect(formatMatchTimerDuration(65_000)).toBe("01:05");
    expect(formatMatchTimerDuration(3_661_000)).toBe("1:01:01");
  });

  it("formats player clock durations for remaining and consumed displays", () => {
    expect(formatPlayerClockDuration(-1)).toBe("0:00");
    expect(formatPlayerClockDuration(5_001)).toBe("0:06");
    expect(formatPlayerClockDuration(65_000)).toBe("1:05");
  });

  it("counts no-limit consumed player time upward without reducing a budget", () => {
    const snapshot = {
      schemaVersion: "player-clock-v1",
      matchStartedAtMs: 0,
      serverNowMs: 5_000,
      mode: "none",
      consumedMs: { runner: 30_000, corp: 10_000 },
      decisionOwnerSide: "runner",
      activityStartedAtMs: 1_000,
      elapsedActivityMs: 4_000,
      warningLevel: "none",
    } as const;

    expect(playerClockLiveConsumed(snapshot, "runner", 8_500)).toBe(33_500);
    expect(playerClockLiveConsumed(snapshot, "corp", 8_500)).toBe(10_000);
    expect(playerClockLiveRemaining(snapshot, "runner", 8_500)).toBe(0);
  });

  it("stops both elapsed and remaining time at the last visibility deadline", () => {
    const snapshot = {
      schemaVersion: "player-clock-v1",
      matchStartedAtMs: 0,
      serverNowMs: 3_000,
      mode: "player_clock",
      decisionOwnerSide: "runner",
      activityStartedAtMs: 1_000,
      elapsedActivityMs: 2_000,
      gracePeriodMs: 5_000,
      chargeableElapsedMs: 0,
      remainingMs: { runner: 60_000, corp: 60_000 },
      warningLevel: "grace",
      visibilityExpiresAtMs: 8_000,
    } as const;
    expect(playerClockIsPaused(snapshot, 7_000)).toBe(false);
    expect(playerClockIsPaused(snapshot, 3_600_000)).toBe(true);
    expect(playerClockLiveElapsed(snapshot, 3_600_000)).toBe(7_000);
    expect(playerClockLiveRemaining(snapshot, "runner", 3_600_000)).toBe(
      58_000,
    );
  });

  it("uses only side-safe snapshot fields for the visible scope label", () => {
    const viewWithPrivateChoice = view("runner", {
      pendingChoice: {
        choiceId: "choice-hidden",
        side: "runner",
        source: "private-source",
        prompt: "Private Prompt",
        kind: "select_option",
        options: [
          { id: "secret-option", label: "Secret", value: "secret-card" },
        ],
        minSelections: 1,
        maxSelections: 1,
        stateVersion: 4,
        visibility: "hidden_info_barrier",
      },
    });

    for (const [locale, messages, expected] of [
      ["de", de, "Runner entscheidet"],
      ["en", en, "Runner is deciding"],
      ["fr", fr, "Runner décide"],
    ] as const) {
      const t = createTranslator({ locale, messages, namespace: "Board" });
      expect(matchTimerScopeLabel(viewWithPrivateChoice, [], t)).toBe(expected);
    }
  });

  it.each([
    [
      "de",
      de,
      "Setup",
      "Korp am Zug",
      "Korp entscheidet",
      "Runner im Run",
      "Spiel beendet",
    ],
    [
      "en",
      en,
      "Setup",
      "Corp to play",
      "Corp is deciding",
      "Runner in a run",
      "Game ended",
    ],
    [
      "fr",
      fr,
      "Mise en place",
      "Corp joue",
      "Corp décide",
      "Piratage en cours · Runner",
      "Jeu terminé",
    ],
  ] as const)(
    "localizes all timer states in %s",
    (locale, messages, setup, turn, choice, run, end) => {
      const t = createTranslator({ locale, messages, namespace: "Board" });
      expect(
        matchTimerScopeLabel(view("corp", { phase: "setup" }), [], t),
      ).toBe(setup);
      expect(matchTimerScopeLabel(view("corp"), [], t)).toBe(turn);
      expect(
        matchTimerScopeLabel(view("corp"), [legalAction("corp", "a1")], t),
      ).toBe(choice);
      expect(
        matchTimerScopeLabel(view("runner", { phase: "run" }), [], t),
      ).toBe(run);
      expect(
        matchTimerScopeLabel(view("runner", { winner: "corp" }), [], t),
      ).toBe(end);
    },
  );

  it("resets the decision key on state, side, choice and legal action changes", () => {
    const base = view("corp", { stateVersion: 2, activeSide: "corp" });
    const baseKey = matchTimerDecisionKey({
      matchId: "m1",
      playerView: base,
      legalActions: [legalAction("corp", "a1")],
    });

    expect(matchTimerDecisionKey({
      matchId: "m2", playerView: base, legalActions: [legalAction("corp", "a1")],
    })).not.toBe(baseKey);
    expect(matchTimerDecisionKey({
      matchId: "m1", playerView: base, legalActions: [{ ...legalAction("corp", "a1"), label: "Different display label" }],
    })).toBe(baseKey);
    expect(
      matchTimerDecisionKey({
        matchId: "m1",
        playerView: { ...base, stateVersion: 3 },
        legalActions: [legalAction("corp", "a1")],
      }),
    ).not.toBe(baseKey);
    expect(
      matchTimerDecisionKey({
        matchId: "m1",
        playerView: { ...base, activeSide: "runner" },
        legalActions: [legalAction("corp", "a1")],
      }),
    ).not.toBe(baseKey);
    expect(
      matchTimerDecisionKey({
        matchId: "m1",
        playerView: {
          ...base,
          pendingChoice: {
            choiceId: "choice-1",
            side: "corp",
            source: "visible",
            prompt: "Weiter?",
            kind: "select_option",
            options: [{ id: "pass", label: "Passen", value: "pass" }],
            minSelections: 1,
            maxSelections: 1,
            stateVersion: 2,
            visibility: "public",
          },
        },
        legalActions: [legalAction("corp", "a1")],
      }),
    ).not.toBe(baseKey);
    expect(
      matchTimerDecisionKey({
        matchId: "m1",
        playerView: base,
        legalActions: [legalAction("corp", "a2")],
      }),
    ).not.toBe(baseKey);
  });
});

function view(side: Side, overrides: Partial<PlayerView> = {}): PlayerView {
  const opponent = side === "corp" ? "runner" : "corp";
  return {
    side,
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    stateVersion: 1,
    timingPoint: side === "corp" ? "corp_action.main" : "runner_action.main",
    activeSide: side,
    phase: side === "corp" ? "corp_action_phase" : "runner_action_phase",
    own: {
      identity: card(`${side}-identity`, `${side} identity`, "identity"),
      credits: 5,
      clicks: side === "corp" ? 3 : 4,
      agendaPoints: 0,
      gripOrHq: [],
      stackOrRdCount: 0,
      heapOrArchives: [],
      scoreArea: [],
      maxHandSize: 5,
      tags: 0,
    },
    opponent: {
      identity: card(
        `${opponent}-identity`,
        `${opponent} identity`,
        "identity",
      ),
      credits: 5,
      clicks: opponent === "corp" ? 3 : 4,
      agendaPoints: 0,
      tags: 0,
      handCount: 0,
      maxHandSize: 5,
      deckCount: 0,
      discardCount: 0,
      scoreArea: [],
    },
    servers: [],
    publicEvents: [] as PublicGameEvent[],
    legalActions: [],
    winner: null,
    agendaPointsToWin: 7,
    ...overrides,
  };
}

function card(
  instanceId: string,
  title: string,
  type: NonNullable<VisibleCard["type"]>,
): VisibleCard {
  return { instanceId, known: true, title, type };
}

function legalAction(side: Side, actionId: string): LegalAction {
  return {
    actionId,
    side,
    type: "gain_credit",
    label: "Credit nehmen",
    source: "basic_action",
    timingPoint: side === "corp" ? "corp_action.main" : "runner_action.main",
    costs: [],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: 2,
  };
}
