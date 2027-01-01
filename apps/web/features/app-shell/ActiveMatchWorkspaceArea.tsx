"use client";

import {
  CatalogPanel,
  DeckEditorPanel,
  OptionsPanel,
} from "./deferred-workspaces";
import type { ComponentProps } from "react";

import { AccountPanel } from "../account/AccountPanel";
import { PublicGamesPanel } from "../games/PublicGamesPanel";
import { PersonalGamesPanel } from "../recent/PersonalGamesPanel";

import type { ActiveMatchWorkspace } from "./AppShell";

export function ActiveMatchWorkspaceArea({
  workspace,
  catalogPanelProps,
  deckEditorPanelProps,
  publicGamesPanelProps,
  recentGamesPanelProps,
  optionsPanelProps,
  accountPanelProps,
}: {
  workspace: ActiveMatchWorkspace;
  catalogPanelProps: ComponentProps<typeof CatalogPanel>;
  deckEditorPanelProps: ComponentProps<typeof DeckEditorPanel>;
  publicGamesPanelProps: ComponentProps<typeof PublicGamesPanel>;
  recentGamesPanelProps: ComponentProps<typeof PersonalGamesPanel>;
  optionsPanelProps: ComponentProps<typeof OptionsPanel>;
  accountPanelProps: ComponentProps<typeof AccountPanel>;
}) {
  return (
    <div
      className={`activeMatchWorkspace workspaceSurface ${workspace === "decks" ? "deckWorkspaceView" : ""}`}
      data-testid={`active-match-${workspace}`}
    >
      {workspace === "catalog" ? <CatalogPanel {...catalogPanelProps} /> : null}
      {workspace === "decks" ? (
        <DeckEditorPanel {...deckEditorPanelProps} />
      ) : null}
      {workspace === "games" ? (
        <PublicGamesPanel {...publicGamesPanelProps} />
      ) : null}
      {workspace === "recent" ? (
        <PersonalGamesPanel {...recentGamesPanelProps} />
      ) : null}
      {workspace === "options" ? <OptionsPanel {...optionsPanelProps} /> : null}
      {workspace === "account" && accountPanelProps.accountSession.account ? (
        <AccountPanel {...accountPanelProps} />
      ) : null}
    </div>
  );
}
