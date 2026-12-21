"use client";
import type { CSSProperties, ReactNode, Ref } from "react";
import {
  Play,
  Gamepad2,
  ListFilter,
  Layers3,
  Award,
  SlidersHorizontal,
  User,
} from "lucide-react";
import { useTranslations } from "use-intl/react";
import { AppBrand, ConnectionStatus, type ConnectionState } from "./AppShell";
import { AppRuntimeStatus } from "./AppRuntimeStatus";
import { ServerOverview } from "./ServerOverview";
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
  topbarStickyEnabled,
  topbarRef,
  topbarHeightPx,
  colorScheme,
  backgroundStyle,
  brand,
  statusLabel,
  privateInternetBeta,
  seatBlocked,
  accessPanel,
  badgeState,
  statusText,
  connection,
  audioLab,
  lobbyProps,
  notice,
  panels,
}: {
  reportCsrf?: string | undefined;
  publicReporting?: boolean | undefined;
  privateDiagnostics?: boolean | undefined;
  practiceStatus?: ReactNode;
  entryTab: EntryTab;
  onTab: (tab: EntryTab) => void;
  accountActive: boolean;
  accountName?: string | undefined;
  topbarStickyEnabled: boolean;
  topbarRef: Ref<HTMLElement>;
  topbarHeightPx: number;
  colorScheme: string;
  backgroundStyle?: CSSProperties;
  brand: React.ComponentProps<typeof AppBrand>;
  statusLabel: string;
  privateInternetBeta?: boolean;
  seatBlocked?: boolean;
  accessPanel?: ReactNode;
  badgeState?: ConnectionState | "interrupted";
  statusText: string;
  connection: ConnectionState;
  audioLab?: ReactNode;
  lobbyProps: Omit<LobbyScreenProps, "connection"> | null;
  notice: ReactNode;
  panels: Record<EntryTab, ReactNode>;
}) {
  const navigationT = useTranslations("AppShell.navigation");
  const portraitId = useProfilePortrait();
  const blocked =
    entryTab === "play" &&
    lobbyProps &&
    matchStartLobbyBlocksSetup(lobbyProps.lobby.matchStatus);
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
          initiallyOpen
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
          {tabs.map(([id, label, Icon]) => (
            <button
              key={id}
              className={`entryTab ${entryTab === id ? "active" : ""}`}
              onClick={() => onTab(id)}
              type="button"
              aria-current={entryTab === id ? "page" : undefined}
            >
              {id === "account" && portraitId && accountName ? (
                <PlayerIdentity portraitId={portraitId} name={accountName} />
              ) : (
                <Icon size={16} />
              )}
              {navigationT(
                id === "account" && accountActive ? "profile" : label,
              )}
            </button>
          ))}
        </nav>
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
            {notice ? <p className="notice entryNotice">{notice}</p> : null}
            {blocked ? null : panels[entryTab]}
          </div>
        )}
      </div>
    </main>
  );
}
