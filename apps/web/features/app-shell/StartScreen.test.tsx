import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, it, expect } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { NETGRID_APP_STATUS_LABEL } from "../../lib/app-build-info";
import { StartScreen } from "./StartScreen";
import { MatchSetup } from "../match-start/MatchSetup";
type Props = ComponentProps<typeof StartScreen>;
const noop = () => {};
const lobby: NonNullable<Props["lobbyProps"]> = {
  lobby: {
    matchId: "example",
    matchStatus: "waiting_for_runner",
    matchVersion: 1,
    isPublic: false,
    side: "corp",
    eventTail: [],
    opponentStatus: { side: "runner", connected: false },
  },
  send: () => true,
  onCancelMatch: noop,
  onLeaveMatch: noop,
  onRecreate: noop,
  onDiscardLocal: noop,
  onCopyJoinLink: noop,
  onRenewJoinLink: async () => undefined,
};
const defaults: Props = {
  entryTab: "play",
  onTab: noop,
  accountActive: false,
  topbarStickyEnabled: true,
  topbarRef: null,
  topbarHeightPx: 63,
  colorScheme: "dark",
  brand: {
    appName: "NETGRID",
    iconSrc: "/icon.png",
    wordmarkSrc: "/wordmark.png",
  },
  statusLabel: NETGRID_APP_STATUS_LABEL,
  statusText: "Online",
  connection: "online",
  notice: null,
  lobbyProps: null,
  panels: {
    play: "setup-visible",
    games: "games-visible",
    catalog: "catalog-visible",
    decks: "decks-visible",
    recent: "recent-visible",
    options: "options-visible",
    account: "account-visible",
  },
};
const messages = { de, en, fr };
function screen(props: Partial<Props>, locale: keyof typeof messages = "de") {
  return renderToStaticMarkup(
    <IntlProvider messages={messages[locale]} locale={locale} timeZone="UTC">
      <StartScreen {...defaults} {...props} />
    </IntlProvider>,
  );
}
describe("start screen", () => {
  it.each(["de", "en", "fr"] as const)(
    "offers a new invitation only when the private host has no link in %s",
    (locale) => {
      const t = messages[locale].MatchStart.lobby;
      const waiting = {
        ...lobby,
        lobby: { ...lobby.lobby, matchStatus: "pending" as const },
      };
      const missing = screen({ lobbyProps: waiting }, locale);
      expect(missing).toContain(t.renewJoinLink);
      expect(missing).toContain(t.renewJoinLinkHint);
      expect(missing).not.toContain('data-testid="join-link"');
      const available = screen(
        {
          lobbyProps: { ...waiting, joinUrl: "https://example.invalid/invite" },
        },
        locale,
      );
      expect(available).toContain(t.copyJoinLink);
      expect(available).not.toContain(t.renewJoinLink);
      expect(
        screen(
          {
            lobbyProps: {
              ...waiting,
              lobby: { ...waiting.lobby, isPublic: true },
            },
          },
          locale,
        ),
      ).not.toContain(t.renewJoinLink);
    },
  );

  it("offers manual recovery in both offline lobby layouts", () => {
    const lobbyProps = { ...lobby, onReconnect: noop };
    for (const entryTab of ["play", "games"] as const) {
      expect(screen({ entryTab, lobbyProps, connection: "offline" })).toContain(
        'data-testid="lobby-reconnect"',
      );
      expect(
        screen({ entryTab, lobbyProps, connection: "online" }),
      ).not.toContain('data-testid="lobby-reconnect"');
    }
  });
  it("shows one report trigger beside the status only when direct reporting is enabled", () => {
    expect(screen({ accountActive: true })).not.toContain(de.IssueReport.title);
    for (const entryTab of Object.keys(
      defaults.panels,
    ) as Props["entryTab"][]) {
      const html = screen({
        entryTab,
        accountActive: true,
        reportCsrf: "test",
        lobbyProps: lobby,
      });
      expect(html).toContain('class="connection online">Online</span><button');
      expect(
        html.match(/<button[^>]*aria-label="Fehler melden oder Feedback geben"/g),
      ).toHaveLength(1);
      expect(html.match(/<dialog/g)).toHaveLength(1);
    }
  });
  it("shows the current build and aligns navigation with the measured header", () => {
    const html = screen({});
    expect(html).toContain(NETGRID_APP_STATUS_LABEL);
    expect(html).toContain("--entry-tabs-sticky-top:63px");
    expect(html).not.toContain("topbarStickyDisabled");
    expect(screen({ topbarStickyEnabled: false })).toContain(
      "topbarStickyDisabled",
    );
  });
  it.each(["de", "en", "fr"] as const)(
    "shows exactly the selected workspace and account label in %s",
    (locale) => {
      for (const entryTab of Object.keys(
        defaults.panels,
      ) as (keyof Props["panels"])[]) {
        const html = screen({ entryTab, accountActive: true }, locale);
        expect(html.match(/\w+-visible/g)).toEqual([defaults.panels[entryTab]]);
        expect(html.match(/aria-current="page"/g)).toHaveLength(1);
        expect(html).toContain(messages[locale].AppShell.navigation.profile);
      }
      expect(screen({}, locale)).toContain(
        messages[locale].AppShell.navigation.account,
      );
    },
  );
  it("keeps practice in the compact row on other tabs and preserves real notices", () => {
    const lobbyProps = {
      ...lobby,
      practiceAction: <button>practice-start</button>,
    };
    const decks = screen({ entryTab: "decks", lobbyProps });
    expect(decks.match(/practice-start/g)).toHaveLength(1);
    expect(decks).not.toContain(de.MatchStart.practice.help);
    expect(decks).toContain("decks-visible");

    const waiting = screen({ lobbyProps: lobby });
    expect(waiting).not.toContain("entryContent");
    const warning = screen({ lobbyProps: lobby, notice: "save-error" });
    expect(warning).toContain("save-error");
    expect(warning).not.toContain("setup-visible");
  });
  it("keeps the lobby while browsing decks and only blocks setup until the lobby ends", () => {
    const waiting = screen({ lobbyProps: lobby });
    expect(waiting).toContain('data-testid="start-lobby"');
    expect(waiting).not.toContain("setup-visible");
    const decks = screen({ entryTab: "decks", lobbyProps: lobby });
    expect(decks).toContain('data-testid="start-lobby"');
    expect(decks).toContain("decks-visible");
    expect(decks).toContain('aria-expanded="false"');
    expect(decks).toContain(de.MatchStart.access.expand);
    expect(waiting).toContain('aria-expanded="true"');
    expect(waiting).toContain(de.MatchStart.access.collapse);
    const participant = {
      runnerDeckReady: true,
      corpDeckReady: true,
      ready: false,
      connected: true,
      connectionQuality: "online" as const,
    };
    const joinedLobby: NonNullable<Props["lobbyProps"]> = {
      ...lobby,
      lobby: {
        ...lobby.lobby,
        matchStatus: "ready_check",
        opponentStatus: {
          side: "runner",
          displayName: "Ada",
          connected: true,
        },
        startLobby: {
          hostReady: true,
          joinerReady: false,
          participants: {
            player_a: {
              ...participant,
              displayName: "Host",
              portraitId: "corp-1",
              side: "corp",
              ready: true,
            },
            player_b: { ...participant, displayName: "Ada", side: "runner" },
          },
          sideAssignment: {
            runnerPlayer: "player_b",
            corpPlayer: "player_a",
          },
          matchFormat: "rules_match",
          countdownSeconds: 3,
          cardPool: "originalset",
          rulesFormatId: "revised_constructed",
          chatMessages: [],
          agendaPointsToWin: 7,
          traceRulesProfile: "modern_open",
        },
      },
    };
    for (const matchStatus of [
      "pending",
      "ready_check",
      "countdown",
    ] as const) {
      const html = screen({
        lobbyProps: {
          ...joinedLobby,
          lobby: { ...joinedLobby.lobby, matchStatus },
        },
      });
      expect(html).toContain("Regelformat · Revised Constructed");
      expect(html).not.toContain('<select aria-label="Regelformat"');
    }
    for (const locale of ["de", "en", "fr"] as const) {
      const t = messages[locale].MatchStart.lobby;
      const html = screen({ lobbyProps: joinedLobby }, locale);
      expect(html).not.toContain(t.renewJoinLink);
      expect(html).toContain('data-portrait="corp-1"');
      expect(html.match(/class="playerPortrait lobbyGuest"/g)).toHaveLength(1);
      expect(html.match(/class="lobbyReadyBadge"/g)).toHaveLength(2);
      expect(html).toContain(t.statusReady);
      expect(html).toContain(t.statusNotReady);
      expect(html).toContain(t.withdrawReady);
      expect(html).not.toContain(t.connection.offline);
      const paused = {
        ...joinedLobby,
        lobby: {
          ...joinedLobby.lobby,
          side: "runner" as const,
          opponentStatus: { side: "corp" as const, connected: false },
          hostReturnDeadline: "2026-12-01T10:05:00Z",
        },
      };
      for (const entryTab of ["play", "games"] as const) {
        const waiting = screen({ lobbyProps: paused, entryTab }, locale);
        expect(waiting).toContain(t.hostReturn.split("{time}")[0]);
        expect(waiting).not.toContain("{time}");
      }
    }
    const host = screen({ lobbyProps: joinedLobby });
    const guest = screen({
      lobbyProps: {
        ...joinedLobby,
        lobby: {
          ...joinedLobby.lobby,
          side: "runner",
          opponentStatus: { side: "corp", displayName: "Host", connected: true },
        },
      },
    });
    for (const html of [host, guest]) {
      expect(html).not.toContain("Zurück zur Auswahl");
      expect(html).toContain('data-testid="ready-toggle"');
    }
    expect(host).toContain('data-testid="cancel-match"');
    expect(host).not.toContain('data-testid="leave-lobby"');
    expect(guest).toContain('data-testid="leave-lobby"');
    expect(guest).not.toContain('data-testid="cancel-match"');
    const joined = screen({ entryTab: "games", lobbyProps: joinedLobby });
    expect(joined).toContain("Ada ist beigetreten");
    expect(joined).toContain("games-visible");
    expect(
      screen({
        lobbyProps: {
          ...lobby,
          lobby: { ...lobby.lobby, matchStatus: "cancelled" },
        },
      }),
    ).toContain("setup-visible");
  });
  it("resumes only while a recoverable session exists and otherwise preserves the setup mode", () => {
    const setup = (props: Partial<ComponentProps<typeof MatchSetup>>) =>
      screen({
        panels: {
          ...defaults.panels,
          play: (
            <MatchSetup
              mode="join"
              recoverySelected
              hasRecentSession={false}
              showingSessionRecovery={false}
              selectStartTab={noop}
              formatError={null}
              preferencesLoadFailed={false}
              preferencesLoading={false}
              retry={noop}
              host="host-visible"
              join="join-visible"
              resume="resume-visible"
              {...props}
            />
          ),
        },
      });
    expect(setup({})).toContain("join-visible");
    expect(setup({ hasRecentSession: true })).toContain("resume-visible");
    expect(setup({ showingSessionRecovery: true })).toContain(
      de.Board.page.reconnect,
    );
    expect(setup({ mode: "host", preferencesLoadFailed: true })).toContain(
      de.Board.page.retryPreferences,
    );
    expect(setup({ mode: "host", preferencesLoading: true })).toContain(
      de.Board.page.preferencesLoading,
    );
  });
});
