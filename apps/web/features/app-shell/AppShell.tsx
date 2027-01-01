"use client";

import {
  Award,
  Gamepad2,
  Layers3,
  ListFilter,
  Play,
  SlidersHorizontal,
  User,
} from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslations } from "use-intl/react";
import { InformationButton, type InformationAccess } from "./InformationDialog";
import { ReportIssue, type ReportOptions } from "./ReportIssue";
import { PlayerPortrait } from "../account/PlayerPortrait";
import { useProfilePortrait } from "../settings/ProfilePreferences";

export type ActiveMatchWorkspace =
  | "game"
  | "games"
  | "catalog"
  | "decks"
  | "recent"
  | "options"
  | "account";
export type ConnectionState = "offline" | "connecting" | "online";

export function AppBrand({
  appName,
  iconSrc,
  wordmarkSrc,
}: {
  appName: string;
  iconSrc: string;
  wordmarkSrc: string;
}) {
  return (
    <div className="brand">
      <div className="mark">
        <img className="brandLogo" src={iconSrc} alt="" aria-hidden="true" />
      </div>
      <div className="brandLockup">
        <img
          className="brandWordmark"
          src={wordmarkSrc}
          alt=""
          aria-hidden="true"
        />
        <h1 className="srOnly">{appName}</h1>
      </div>
    </div>
  );
}

export function ConnectionStatus({
  text,
  state,
  reportOptions,
  information,
}: {
  text: string;
  state: ConnectionState | "interrupted";
  reportOptions: ReportOptions;
  information: InformationAccess;
}) {
  return (
    <div className="topbarConnection">
      <InformationButton text={text} state={state} access={information} />
      {reportOptions.csrf && (
        <ReportIssue {...reportOptions} csrf={reportOptions.csrf} />
      )}
    </div>
  );
}

export function ActiveMatchWorkspaceNav({
  workspace,
  accountActive,
  onWorkspace,
}: {
  workspace: ActiveMatchWorkspace;
  accountActive: boolean;
  onWorkspace(workspace: ActiveMatchWorkspace): void;
}) {
  const t = useTranslations("AppShell.navigation");
  const portraitId = useProfilePortrait();
  const optionsButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (workspace !== "options") return;
    const returnToGame = (event: KeyboardEvent) => {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        event.isComposing ||
        event.repeat ||
        document.querySelector("dialog[open], :popover-open")
      )
        return;
      event.preventDefault();
      onWorkspace("game");
      optionsButton.current?.focus();
    };
    window.addEventListener("keydown", returnToGame);
    return () => window.removeEventListener("keydown", returnToGame);
  }, [workspace, onWorkspace]);
  const items: Array<{
    id: ActiveMatchWorkspace;
    label: string;
    title: string;
    description: string;
    icon: ReactNode;
  }> = [
    {
      id: "games",
      label: t("games"),
      title: t("openPublicGames"),
      description: t("gamesHelp"),
      icon: <Gamepad2 size={16} />,
    },
    {
      id: "recent",
      label: t("recent"),
      title: t("openRecent"),
      description: t("recentHelp"),
      icon: <Award size={16} />,
    },
    {
      id: "catalog",
      label: t("catalog"),
      title: t("openCatalog"),
      description: t("catalogHelp"),
      icon: <ListFilter size={16} />,
    },
    {
      id: "decks",
      label: t("decks"),
      title: t("openDecks"),
      description: t("decksHelp"),
      icon: <Layers3 size={16} />,
    },
    {
      id: "options",
      label: t("options"),
      title: t("openOptions"),
      description: t("optionsHelp"),
      icon: <SlidersHorizontal size={16} />,
    },
  ];
  if (workspace !== "game") {
    items.unshift({
      id: "game",
      label: t("activeGame"),
      title: t("backToActiveGame"),
      description: t("activeGameHelp"),
      icon: <Play size={16} />,
    });
  }
  if (accountActive) {
    items.push({
      id: "account",
      label: t("profile"),
      title: t("openProfile"),
      description: t("profileHelp"),
      icon: portraitId ? (
        <PlayerPortrait id={portraitId} />
      ) : (
        <User size={16} />
      ),
    });
  }

  return (
    <nav
      className={`activeWorkspaceNav ${workspace === "game" ? "compact" : ""}`}
      aria-label={t("ariaLabel")}
    >
      {items.map((item) => {
        const tooltipId = `workspace-nav-tooltip-${item.id}`;
        return (
          <button
            className={`button activeWorkspaceButton ${workspace === item.id ? "active" : ""} ${item.id === "game" && workspace !== "game" ? "runningGame" : ""}`}
            key={item.id}
            ref={item.id === "options" ? optionsButton : undefined}
            aria-keyshortcuts={
              item.id === "game" && workspace === "options" ? "Escape" : undefined
            }
            onClick={() => onWorkspace(item.id)}
            type="button"
            aria-label={item.title}
            aria-describedby={tooltipId}
            aria-current={workspace === item.id ? "page" : undefined}
          >
            {item.icon}
            <span className="workspaceLabel">{item.label}</span>
            <span className="workspaceNavTooltip" id={tooltipId} role="tooltip">
              <strong>{item.label}</strong>
              <span>{item.description}</span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}
