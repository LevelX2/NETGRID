import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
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
  information: { open: false, inMatch: false, unread: 0, onOpen: noop },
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
type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;
function textOf(node: Node): string {
  return "value" in node ? node.value : "childNodes" in node
    ? node.childNodes.map(textOf).join("") : "";
}
const attr = (node: Element, name: string) =>
  node.attrs.find((attribute) => attribute.name === name)?.value;
function elements(html: string, predicate: (node: Element) => boolean) {
  const found: Element[] = [];
  function visit(node: Node) {
    if ("tagName" in node && predicate(node)) found.push(node);
    if ("childNodes" in node) node.childNodes.forEach(visit);
  }
  visit(parseFragment(html));
  return found;
}
const buttonsNamed = (html: string, label: string) =>
  elements(html, (node) => node.tagName === "button" &&
    (textOf(node).trim() === label || attr(node, "aria-label") === label));

describe("start screen", () => {
  it.each(["de", "en", "fr"] as const)(
    "links to the English update history once from the lobby in %s",
    (locale) => {
      const links = elements(screen({ lobbyProps: lobby }, locale), (node) =>
        node.tagName === "a" &&
        attr(node, "href") === "https://github.com/LevelX2/NETGRID/wiki/Update-History",
      );
      expect(links).toHaveLength(1);
      const link = links[0]!;
      expect(textOf(link)).toContain(messages[locale].Settings.whatsNew);
      expect(attr(link, "hreflang")).toBe("en");
      expect(attr(link, "target")).toBe("_blank");
      expect(attr(link, "rel")).toBe("noopener noreferrer");
    },
  );
  it.each(["de", "en", "fr"] as const)(
    "offers a new invitation only when the private host has no link in %s",
    (locale) => {
      const t = messages[locale].MatchStart.lobby;
      const waiting = {
        ...lobby,
        lobby: { ...lobby.lobby, matchStatus: "pending" as const },
      };
      const missing = screen({ lobbyProps: waiting }, locale);
      expect(buttonsNamed(missing, t.renewJoinLink)).toHaveLength(1);
      expect(missing).toContain(t.renewJoinLinkHint);
      expect(missing).not.toContain('data-testid="join-link"');
      const available = screen(
        {
          lobbyProps: { ...waiting, joinUrl: "https://example.invalid/invite" },
        },
        locale,
      );
      expect(buttonsNamed(available, t.copyJoinLink)).toHaveLength(1);
      expect(elements(available, (node) => attr(node, "data-testid") === "join-link").map((node) => attr(node, "value"))).toEqual(["https://example.invalid/invite"]);
      expect(buttonsNamed(available, t.renewJoinLink)).toHaveLength(0);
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
      expect(textOf(parseFragment(html))).toContain("Online");
      expect(buttonsNamed(html, de.IssueReport.title)).toHaveLength(1);
      expect(html).not.toContain("<dialog");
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
      const nav = messages[locale].AppShell.navigation;
      const tabs = elements(screen({ accountActive: true }, locale), (node) =>
        attr(node, "class")?.split(" ").includes("entryTab") === true,
      );
      expect(tabs.map((tab) => textOf(tab).trim())).toEqual([
        nav.games, nav.play, nav.recent, nav.catalog, nav.decks, nav.options, nav.profile,
      ]);
      for (const entryTab of Object.keys(
        defaults.panels,
      ) as (keyof Props["panels"])[]) {
        const html = screen({ entryTab, accountActive: true }, locale);
        const text = textOf(parseFragment(html));
        for (const [tab, panel] of Object.entries(defaults.panels))
          expect(text.includes(String(panel)), tab).toBe(tab === entryTab);
        const current = elements(html, (node) => attr(node, "aria-current") === "page");
        expect(current).toHaveLength(1);
        expect(html).toContain(messages[locale].AppShell.navigation.profile);
      }
      expect(screen({}, locale)).toContain(
        messages[locale].AppShell.navigation.account,
      );
    },
  );
  it.each(["de", "en", "fr"] as const)(
    "exposes a separate session-only logout in the normal authenticated start menu in %s",
    (locale) => {
      const logout = messages[locale].Account.panel.logout;
      const menuLogout = { busy: false, error: "", perform: async () => true };
      const html = screen({ accountActive: true, menuLogout }, locale);
      expect(html).toContain(`aria-label="${logout}"`);
      expect(html).toContain(`title="${logout}"`);
      expect(html).toContain(messages[locale].AppShell.navigation.profile);
      expect(screen({ menuLogout }, locale)).not.toContain(
        `aria-label="${logout}"`,
      );
      expect(
        screen({ accountActive: true, menuLogout, lobbyProps: lobby }, locale),
      ).not.toContain(`aria-label="${logout}"`);
      expect(
        screen(
          { accountActive: true, menuLogout: { ...menuLogout, busy: true } },
          locale,
        ),
      ).toMatch(new RegExp(`<button[^>]*aria-label="${logout}"[^>]*disabled`));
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
    for (const panel of Object.values(defaults.panels))
      expect(textOf(parseFragment(waiting))).not.toContain(String(panel));
    const warning = screen({ lobbyProps: lobby, noticeSurface: "save-error" });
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
      const participants = elements(html, (node) => attr(node, "data-ready") !== undefined);
      expect(participants).toHaveLength(2);
      expect(participants.find((node) => textOf(node).includes("Host"))).toBeDefined();
      const host = participants.find((node) => textOf(node).includes("Host"))!;
      const guest = participants.find((node) => textOf(node).includes("Ada"))!;
      expect(attr(host, "data-ready")).toBe("true");
      expect(textOf(host)).toContain(t.statusReady);
      expect(attr(guest, "data-ready")).toBe("false");
      expect(textOf(guest)).toContain(t.statusNotReady);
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
              onJoinLink={noop}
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
    const invitation = de.MatchStart.join.byLink;
    expect(setup({ mode: "host" })).toContain(invitation);
    expect(setup({ mode: "host", onJoinLink: null })).not.toContain(invitation);
    expect(setup({})).not.toContain(invitation);
    expect(setup({ hasRecentSession: true })).not.toContain(invitation);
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
