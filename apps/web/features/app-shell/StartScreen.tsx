"use client";
import type { ReleaseChannel } from "@netgrid/shared";
import {
  Fragment,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react";
import {
  Play,
  Gamepad2,
  ListFilter,
  Layers3,
  Award,
  SlidersHorizontal,
  User,
  LogOut,
} from "lucide-react";
import { useTranslations } from "use-intl/react";
import { AppBrand, ConnectionStatus, type ConnectionState } from "./AppShell";
import { AppRuntimeStatus } from "./AppRuntimeStatus";
import { ServerOverview, type OverviewSummary } from "./ServerOverview";
import { LobbyScreen, type LobbyScreenProps } from "../match-start/LobbyScreen";
import { matchStartLobbyBlocksSetup } from "../../app/match-start";
import { useProfilePortrait } from "../settings/ProfilePreferences";
import { PlayerIdentity } from "../account/PlayerPortrait";
const tabs = [
  ["games", "games", Gamepad2],
  ["play", "play", Play],
  ["catalog", "catalog", ListFilter],
  ["decks", "deckEditor", Layers3],
  ["recent", "recent", Award],
  ["options", "options", SlidersHorizontal],
  ["account", "account", User],
] as const;
export type EntryTab = (typeof tabs)[number][0];
export function StartScreen({
  reportCsrf,
  publicReporting,
  privateDiagnostics,
  practiceStatus,
  entryTab,
  onTab,
  accountActive,
  accountName,
  menuLogout,
  topbarStickyEnabled,
  topbarRef,
  topbarHeightPx,
  colorScheme,
  backgroundStyle,
  brand,
  statusLabel,
  privateInternetBeta,
  releaseChannel,
  seatBlocked,
  overviewSummary,
  accessPanel,
  badgeState,
  statusText,
  connection,
  audioLab,
  lobbyProps,
  notice,
  onDismissNotice,
  panels,
  deckSwitchDialog,
}: {
  reportCsrf?: string | undefined;
  publicReporting?: boolean | undefined;
  privateDiagnostics?: boolean | undefined;
  practiceStatus?: ReactNode;
  entryTab: EntryTab;
  onTab: (tab: EntryTab) => void;
  accountActive: boolean;
  accountName?: string | undefined;
  menuLogout?:
    | { busy: boolean; error: string; perform: () => Promise<boolean> }
    | undefined;
  topbarStickyEnabled: boolean;
  topbarRef: Ref<HTMLElement>;
  topbarHeightPx: number;
  colorScheme: string;
  backgroundStyle?: CSSProperties;
  brand: React.ComponentProps<typeof AppBrand>;
  statusLabel: string;
  privateInternetBeta?: boolean;
  releaseChannel?: ReleaseChannel | null | undefined;
  seatBlocked?: boolean;
  overviewSummary?: OverviewSummary | undefined;
  accessPanel?: ReactNode;
  badgeState?: ConnectionState | "interrupted";
  statusText: string;
  connection: ConnectionState;
  audioLab?: ReactNode;
  lobbyProps: Omit<LobbyScreenProps, "connection"> | null;
  notice: ReactNode;
  onDismissNotice?: (() => void) | undefined;
  panels: Record<EntryTab, ReactNode>;
  deckSwitchDialog?: ReactNode;
}) {
  const serverT = useTranslations("ServerOverview");
  const navigationT = useTranslations("AppShell.navigation");
  const accountT = useTranslations("Account.panel");
  const logoutPending = useRef(false);
  const [logoutAttempted, setLogoutAttempted] = useState(false);
  const showMenuLogout = accountActive && Boolean(menuLogout) && !lobbyProps;
  async function logoutFromMenu() {
    if (
      !showMenuLogout ||
      !menuLogout ||
      menuLogout.busy ||
      logoutPending.current
    )
      return;
    logoutPending.current = true;
    setLogoutAttempted(true);
    try {
      await menuLogout.perform();
    } finally {
      logoutPending.current = false;
    }
  }
  const portraitId = useProfilePortrait();
  const blocked =
    entryTab === "play" &&
    lobbyProps &&
    matchStartLobbyBlocksSetup(lobbyProps.lobby.matchStatus);
  const [playersTarget, setPlayersTarget] = useState<HTMLDivElement | null>(null);
  const [historyTarget, setHistoryTarget] = useState<HTMLDivElement | null>(null);

  return (
    <main
      className={`app ${topbarStickyEnabled ? "" : "topbarStickyDisabled"}`}
      data-theme={colorScheme}
      style={backgroundStyle}
    >
      {audioLab}
      <header className="topbar" ref={topbarRef}>
        <div className="topbarStatusGroup">
          <AppBrand {...brand} />
          <div className="topbarMeta">
            <AppRuntimeStatus
              statusLabel={statusLabel}
              privateInternetBeta={privateInternetBeta}
              releaseChannel={releaseChannel}
            />
          </div>
        </div>
        {practiceStatus}
        <ConnectionStatus
          text={statusText}
          state={badgeState ?? connection}
          reportOptions={{
            csrf: reportCsrf,
            publicReporting,
            privateDiagnostics,
            area: blocked ? "lobby" : entryTab,
          }}
        />
        {accessPanel}
        <ServerOverview
          beta={privateInternetBeta}
          betaSummary={overviewSummary}
          playersTarget={!blocked && entryTab === "games" ? playersTarget : null}
          historyTarget={!blocked && entryTab === "games" ? historyTarget : null}
          csrf={publicReporting === false ? undefined : reportCsrf}
          seatBlocked={seatBlocked}
        />
      </header>
      <div className="setup v07Entry" data-testid="setup-screen">
        <nav
          className="entryTabs"
          aria-label={navigationT("startAriaLabel")}
          style={
            {
              "--entry-tabs-sticky-top": `${topbarHeightPx}px`,
            } as CSSProperties
          }
        >
          {tabs.map(([id, label, Icon]) => {
            const tab = (
              <button
                className={`entryTab ${entryTab === id ? "active" : ""}`}
                onClick={() => onTab(id)}
                type="button"
                aria-current={entryTab === id ? "page" : undefined}
              >
                {id === "account" && portraitId && accountName ? (
                  <PlayerIdentity portraitId={portraitId} name={accountName} />
                ) : (
                  <Icon size={16} aria-hidden="true" />
                )}
                {navigationT(
                  id === "account" && accountActive ? "profile" : label,
                )}
              </button>
            );
            if (id !== "account" || !showMenuLogout)
              return <Fragment key={id}>{tab}</Fragment>;
            return (
              <div className="entryAccountActions" key={id}>
                {tab}
                <button
                  className="entryTab entryLogout"
                  type="button"
                  aria-label={accountT("logout")}
                  title={accountT("logout")}
                  disabled={menuLogout?.busy}
                  onClick={() => void logoutFromMenu()}
                >
                  <LogOut size={18} aria-hidden="true" />
                  <span className="entryLogoutLabel">{accountT("logout")}</span>
                </button>
              </div>
            );
          })}
        </nav>
        {showMenuLogout &&
        logoutAttempted &&
        menuLogout?.error &&
        entryTab !== "account" ? (
          <div className="notice entryNotice" role="alert">
            {menuLogout.error}
          </div>
        ) : null}
        {lobbyProps ? (
          <LobbyScreen
            key={lobbyProps.lobby.matchId}
            {...lobbyProps}
            entryTab={entryTab}
            connection={connection}
          />
        ) : null}
        {(!blocked || notice) && (
          <div
            className={`entryContent workspaceSurface ${entryTab === "decks" ? "deckEntryContent" : ""}`}
          >
            {notice ? <div className="notice entryNotice" role="status">
              {notice}
              {onDismissNotice ? <button className="button" type="button" onClick={onDismissNotice}>
                {serverT("close")}
              </button> : null}
            </div> : null}
            {blocked ? null : entryTab === "games" ? (
              <div className="serverOverviewGamesLayout">
                <div ref={setPlayersTarget} className="serverOverviewPlayersSlot" />
                <div ref={setHistoryTarget} className="serverOverviewHistorySlot" />
                <div className="serverOverviewOpenGames">{panels.games}</div>
              </div>
            ) : panels[entryTab]}
          </div>
        )}
      </div>
      {deckSwitchDialog}
    </main>
  );
}
