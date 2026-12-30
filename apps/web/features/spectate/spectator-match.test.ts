import { createGameAfterSetup, getPlayerView } from "@netgrid/engine";
import {
  DEMO_DECKS,
  SIDE_PAYLOAD_EVENT_TAIL_LIMIT,
  type ApiSpectatorView,
  type PublicGameEvent,
} from "@netgrid/shared";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import type { ChronicleViewer } from "../chronicle/chronicle";
import { ChroniclePanel } from "../chronicle/ChroniclePanel";
import { BoardLayoutContext } from "../game-board/BoardLayout";
import { defaultLayout } from "../match-rail/layout";
import type { MatchWindows } from "../match-rail/useMatchWindows";
import { DEFAULT_REPLAY_BOARD_SETTINGS } from "../replay/replay-board-settings";
import { DEFAULT_GAMEPLAY_PREFERENCES } from "../settings/useGameplayPreferences";
import { SpectatorTable } from "./SpectatorTable";
import { nextSpectatorState } from "./useSpectatorMatch";

describe("spectator polling", () => {
  const view = { matchId: "watched" } as ApiSpectatorView;

  it("keeps the last position when nothing changed or the game ended", () => {
    const live = nextSpectatorState(
      { status: "loading" },
      { version: "a", status: "active", view, onlyNewEvents: false },
    );
    expect(live).toEqual({ status: "live", view });
    expect(
      nextSpectatorState(live, { version: "a", status: "unchanged" }),
    ).toBe(live);
    expect(
      nextSpectatorState(live, {
        version: "b",
        status: "ended",
        replayAvailable: true,
      }),
    ).toEqual({ status: "ended", view, replayAvailable: true });
    expect(nextSpectatorState(live, { version: "b", status: "ended" })).toEqual(
      { status: "ended", view },
    );
  });

  it("discards the previous board for server interruptions and waits for a new authorized view", () => {
    const paused = nextSpectatorState(
      { status: "live", view },
      {
        status: "interrupted",
        version: "b",
      },
    );
    expect(paused.status).toBe("matchInterrupted");
    expect(paused.view).toBeUndefined();
    const direct = nextSpectatorState(
      { status: "loading" },
      {
        status: "interrupted",
        version: "b",
      },
    );
    expect(direct.status).toBe("matchInterrupted");
    expect(direct.view).toBeUndefined();
    expect(
      nextSpectatorState(paused, { status: "unchanged", version: "b" }).view,
    ).toBeUndefined();
    const resumed = nextSpectatorState(paused, {
      status: "active",
      version: "c",
      view,
      onlyNewEvents: false,
    });
    expect(resumed.status).toBe("live");
    expect(resumed.view?.matchId).toBe("watched");
  });

  it("adds new events to the ones it holds and keeps the visible limit", () => {
    const limit = SIDE_PAYLOAD_EVENT_TAIL_LIMIT;
    const events = (from: number, to: number) =>
      Array.from({ length: to - from + 1 }, (_, index) => ({
        eventId: from + index,
      })) as PublicGameEvent[];
    const next = (publicEvents: PublicGameEvent[], onlyNewEvents: boolean) =>
      nextSpectatorState(
        { status: "live", view: { ...view, publicEvents: events(1, limit - 1) } },
        {
          version: "b",
          status: "active",
          view: { ...view, publicEvents },
          onlyNewEvents,
        },
      ).view?.publicEvents;
    expect(next(events(limit, limit + 2), true)).toEqual(events(3, limit + 2));
    expect(next(events(40, 60), false)).toEqual(events(40, 60));
  });

  it("returns to live after an interruption without a new position", () => {
    expect(
      nextSpectatorState(
        { status: "interrupted", view },
        { version: "a", status: "unchanged" },
      ),
    ).toEqual({ status: "live", view });
  });
});

const event = {
  eventId: 1,
  type: "gain_credit",
  stateVersionBefore: 0,
  stateVersionAfter: 1,
  stateHashAfter: "fnv1a:00000000",
  publicPayload: {
    actor: "runner",
    actionType: "gain_credit",
    gameEndReason: "flatline",
  },
} as unknown as PublicGameEvent;

describe("spectator chronicle", () => {
  it.each([
    ["de", de],
    ["en", en],
    ["fr", fr],
  ] as const)(
    "never addresses the viewer as a player in %s",
    (locale, messages) => {
      const render = (side: ChronicleViewer) =>
        renderToStaticMarkup(
          createElement(IntlProvider, {
            locale,
            messages,
            timeZone: "UTC",
            children: createElement(ChroniclePanel, {
              events: [event],
              side,
              cardDetailsById: {},
              displayMode: "placeholder",
              detailMode: "full",
              cardLanguage: "en",
              onFocusCard: () => undefined,
            }),
          }),
        );
      const { flatlineLost, flatlineObserved } = messages.Chronicle.outcome;
      expect(render("runner")).toContain(flatlineLost);
      expect(render("observer")).toContain(flatlineObserved);
      expect(render("observer")).not.toContain(flatlineLost);
    },
  );
});

describe("spectator table", () => {
  const state = createGameAfterSetup({
    seed: "spectator-table",
    corpDeck: DEMO_DECKS.demo_corp_001,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  const render = (options: { playerBars: boolean; openHands: boolean }) => {
    const match: ApiSpectatorView = {
      matchId: "watched",
      mode: "human_vs_human",
      stateVersion: state.stateVersion,
      historyRevision: 0,
      openHands: options.openHands,
      participantNames: { runner: "Nova", corp: "Kestrel" },
      aiSides: [],
      playerViews: {
        runner: getPlayerView(state, "runner"),
        corp: getPlayerView(state, "corp"),
      },
      publicEvents: [],
    };
    const props: ComponentProps<typeof SpectatorTable> = {
      match,
      perspective: "runner",
      settings: DEFAULT_REPLAY_BOARD_SETTINGS,
      gameplay: DEFAULT_GAMEPLAY_PREFERENCES,
      playerBars: options.playerBars,
      inlineRun: true,
      rail: {
        inline: ["chronicle"],
        available: ["chronicle"],
        popups: new Map(),
        layout: defaultLayout,
        blocked: null,
        host: null,
      } as unknown as MatchWindows,
      chronicleWidth: "wide",
      topbarHeight: 50,
      topbar: null,
      notices: null,
      cardDetailsById: {},
      cardDetailRequests: {
        failedDetailIds: new Set(),
        requestCardDetail: () => undefined,
      },
      cardPresentationsById: {},
      cardPresentationStatus: "ready",
    };
    return renderToStaticMarkup(
      createElement(IntlProvider, {
        locale: "de",
        messages: de,
        timeZone: "UTC",
        children: createElement(
          BoardLayoutContext.Provider,
          {
            value: {
              columns: true,
              phone: false,
              preferColumns: true,
              handInfo: options.playerBars,
              playerBars: options.playerBars,
            },
          },
          createElement(SpectatorTable, props),
        ),
      }),
    );
  };

  it("follows the viewer's choice of bars or side panels", () => {
    const bars = render({ playerBars: true, openHands: false });
    expect(bars).toContain("playerBar opponentBar side-corp");
    expect(bars).not.toContain("replay-action-status");
    const panels = render({ playerBars: false, openHands: false });
    expect(panels).not.toContain("playerBar opponentBar");
    expect(panels).toContain("replay-action-status");
    for (const html of [bars, panels]) {
      expect(html).toContain("Nova");
      expect(html).toContain("Kestrel");
    }
  });

  it("counts a closed hand instead of laying it out", () => {
    expect(render({ playerBars: true, openHands: false })).toContain(
      "Hand: 5 von 5",
    );
    expect(render({ playerBars: true, openHands: false })).not.toContain(
      "runnerGripZone",
    );
    expect(render({ playerBars: true, openHands: true })).toContain(
      "runnerGripZone",
    );
  });
});
