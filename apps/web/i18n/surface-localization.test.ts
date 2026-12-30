import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { LocaleSelect } from "./LocaleSelect";
import { markupAttributes, markupElementTexts } from "../test-utils/markup";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

import deMessages from "../messages/de.json";
import enMessages from "../messages/en.json";
import frMessages from "../messages/fr.json";
import deMaintenanceMessages from "../messages/maintenance/de.json";
import enMaintenanceMessages from "../messages/maintenance/en.json";
import frMaintenanceMessages from "../messages/maintenance/fr.json";
import { buildMaintenanceFilterOptions } from "../app/maintenance/maintenance-filter-options";

const localizedSurfaces = [
  "../features/app-shell/StartScreen.tsx",
  "../features/match-start/MatchSetup.tsx",
  "../features/game-board/BoardField.tsx",
  "../features/app-shell/AppShell.tsx",
  "../features/app-shell/ActiveMatchTopbar.tsx",
  "../features/app-shell/OptionsDialog.tsx",
  "../features/app-shell/ConfirmationDialog.tsx",
  "../features/app-shell/UndoPanel.tsx",
  "../features/settings/OptionsPanel.tsx",
  "../features/account/AccountPanel.tsx",
  "../features/account/AccountStatisticsPanel.tsx",
  "../features/games/PublicGamesPanel.tsx",
  "../features/recent/RecentGamesPanel.tsx",
  "../features/match-start/MatchResumePanel.tsx",
  "../features/match-start/MatchStartChoiceSections.tsx",
  "../features/match-start/StandardDeckCatalogStatus.tsx",
  "../features/match-start/MatchJoinConsole.tsx",
  "../features/match-start/MatchHostConsole.tsx",
  "../features/match-start/MatchStartAdvancedOptions.tsx",
  "../features/match-start/StartLobbyPanel.tsx",
  "../features/catalog/CatalogPanel.tsx",
  "../features/decks/DeckSelectionControls.tsx",
  "../features/decks/DeckAgendaStatusBadge.tsx",
  "../features/decks/DeckValidationSummary.tsx",
  "../features/decks/StandardDeckGuideDialog.tsx",
  "../features/decks/DeckBuilderCards.tsx",
  "../features/decks/DeckCardTooltipTrigger.tsx",
  "../features/decks/DeckTableBoard.tsx",
  "../features/decks/DeckEditorPanel.tsx",
  "../features/game-board/ActiveRunnerZoneBoard.tsx",
  "../features/game-board/ActiveServerGrid.tsx",
  "../features/game-board/ArchivesDualStackLane.tsx",
  "../features/game-board/CounterStrips.tsx",
  "../features/game-board/PlayerClock.tsx",
  "../features/game-board/ResourceStrip.tsx",
  "../features/game-board/RunnerBoardStrips.tsx",
  "../features/game-board/RunnerHostedCardCluster.tsx",
  "../features/game-board/RunTimelineOverlay.tsx",
  "../features/game-board/ScoredAgendaOverlay.tsx",
  "../features/game-board/SideStatusPanels.tsx",
  "../features/game-board/SpecialZonesStrip.tsx",
  "../features/game-board/ZoneFrame.tsx",
  "../features/actions/AccessReviewModals.tsx",
  "../features/actions/ActionControls.tsx",
  "../features/actions/CardChoicePanel.tsx",
  "../features/actions/ChoicePanels.tsx",
  "../features/actions/DamageImpactOverlay.tsx",
  "../features/actions/FloatingActionPanelOverlay.tsx",
  "../features/actions/LegalActionsPanel.tsx",
  "../features/actions/OpponentActionOverlay.tsx",
  "../features/actions/SecurityPurgeChoicePanel.tsx",
  "../features/actions/SuccessfulRunOutcomeModal.tsx",
  "../features/results/GameOverModal.tsx",
  "../features/chronicle/ChroniclePanel.tsx",
  "../features/match-rail/MatchPanels.tsx",
  "../features/match-rail/Divider.tsx",
  "../features/match-rail/ChatPanel.tsx",
  "../features/match-rail/useMatchWindows.ts",
  "../features/chronicle/ChronicleEntry.tsx",
  "../features/chronicle/ChronicleCardTrigger.tsx",
  "../features/replay/ReplayBoard.tsx",
  "../app/replays/page.tsx",
  "../features/cards/CardPreviewPanel.tsx",
  "../features/cards/CardTextPreview.tsx",
  "../features/cards/CardView.tsx",
  "../features/cards/CardBadges.tsx",
  "../app/maintenance-auth-ui.tsx",
  "../app/maintenance/page.tsx",
  "../app/maintenance/maintenance-shell.tsx",
  "../app/maintenance/accounts/page.tsx",
  "../app/maintenance/card-images/page.tsx",
  "../app/maintenance/ai-traces/page.tsx",
] as const;

describe("localized app shell, settings, and account surfaces", () => {
  it("binds every migrated surface to typed translations", () => {
    for (const relativePath of localizedSurfaces) {
      const source = readFileSync(
        new URL(relativePath, import.meta.url),
        "utf8",
      );
      expect(source, relativePath).toContain("useTranslations");
    }
  });

  it("provides distinct German, English, and French surface messages", () => {
    expect(deMessages.AppShell.navigation.options).toBe("Optionen");
    expect(enMessages.AppShell.navigation.options).toBe("Options");
    expect(deMessages.Settings.aiPacing.fast).toBe("Schnell");
    expect(enMessages.Settings.aiPacing.fast).toBe("Fast");
    expect(deMessages.Account.panel.login).toBe("Anmelden");
    expect(enMessages.Account.panel.login).toBe("Sign in");
    expect(deMessages.Games.public.refresh).toBe("Aktualisieren");
    expect(enMessages.Games.public.refresh).toBe("Refresh");
    expect(deMessages.MatchStart.host.createMatch).toBe("Spiel starten");
    expect(enMessages.MatchStart.host.createMatch).toBe("Start game");
    expect(deMessages.Decks.editor.save).toBe("Speichern");
    expect(enMessages.Decks.editor.save).toBe("Save");
    expect(deMessages.Catalog.title).toBe("Katalog");
    expect(enMessages.Catalog.title).toBe("Catalog");
    expect(deMessages.Actions.controls.possible).toBe("Mögliche Aktionen");
    expect(enMessages.Actions.controls.possible).toBe("Possible actions");
    expect(deMessages.Board.run.autoPassRest).toBe(
      "Restlichen Run automatisch passen",
    );
    expect(enMessages.Board.run.autoPassRest).toBe(
      "Auto-pass the rest of the run",
    );
    expect(deMessages.AppShell.navigation.account).toBe("Konto");
    expect(deMessages.Account.panel.account).toBe("Konto");
    expect(deMessages.MatchStart.resume.savedGame).toBe("Gespeicherte Partie");
    expect(deMessages.Games.public.rejoin).toBe("Partie fortsetzen");
    expect(deMessages.Results.gameOver.viewBoard).toBe("Spielfeld ansehen");
    expect(enMessages.Results.gameOver.viewBoard).toBe("View board");
    expect(deMessages.Chronicle.panel.title).toBe("Spielchronik");
    expect(enMessages.Chronicle.panel.title).toBe("Game chronicle");
    expect(deMessages.Replay.controls).toBe("Replay-Steuerung");
    expect(enMessages.Replay.controls).toBe("Replay controls");
    expect(deMessages.Cards.preview.title).toBe("Vorschau");
    expect(enMessages.Cards.preview.title).toBe("Preview");
    expect(deMessages.Notices.matchCreateFailed).toBe(
      "Die Partie konnte nicht erstellt werden.",
    );
    expect(enMessages.Notices.matchCreateFailed).toBe(
      "The match could not be created.",
    );
    expect(deMessages.AppShell.topbar.openDeckGuide).toBe(
      "Deck-Anleitung öffnen",
    );
    expect(enMessages.AppShell.topbar.openDeckGuide).toBe("Open deck guide");
    expect(frMessages.AppShell.navigation.options).toBe("Options");
    expect(frMessages.Settings.aiPacing.fast).toBe("Rapide");
    expect(frMessages.Account.panel.login).toBe("Se connecter");
    expect(frMessages.Games.public.refresh).toBe("Actualiser");
    expect(frMessages.MatchStart.host.createMatch).toBe("Lancer la partie");
    expect(frMessages.Decks.editor.save).toBe("Enregistrer");
    expect(frMessages.Catalog.title).toBe("Catalogue");
    expect(frMessages.Actions.controls.possible).toBe("Actions possibles");
    expect(frMessages.Board.run.autoPassRest).toBe(
      "Passer automatiquement le reste du piratage",
    );
    expect(frMessages.Results.gameOver.viewBoard).toBe("Voir le plateau");
    expect(frMessages.Chronicle.panel.title).toBe("Chronique de la partie");
    expect(frMessages.Replay.controls).toBe("Commandes du replay");
    expect(frMessages.Cards.preview.title).toBe("Aperçu");
    expect(frMessages.Notices.matchCreateFailed).toBe(
      "Le match n’a pas pu être créé.",
    );
    expect(frMessages.AppShell.topbar.openDeckGuide).toBe(
      "Ouvrir le guide du deck",
    );
    expect(deMessages.Maintenance.auth.signIn).toBe("Anmelden");
    expect(enMessages.Maintenance.auth.signIn).toBe("Sign in");
    expect(frMessages.Maintenance.auth.signIn).toBe("Se connecter");
    expect(deMaintenanceMessages.storage.m032).toBe("Storage Maintenance");
    expect(enMaintenanceMessages.storage.m032).toBe("Storage maintenance");
    expect(frMaintenanceMessages.storage.m032).toBe("Entretien du stockage");
  });

  it("keeps the game selector and uses SVG flags for the maintenance menu", () => {
    const source = readFileSync(
      new URL("./LocaleSelect.tsx", import.meta.url),
      "utf8",
    );
    expect(source).toContain("<select");
    expect(source).toContain("APP_LOCALES.map");
    expect(source).toContain('role="menuitemradio"');
    expect(source).toContain("data-locale-flag={locale}");
    expect(source).not.toMatch(/[\u{1F1E6}-\u{1F1FF}]/u);
    for (const [locale, messages] of [["de", deMessages], ["en", enMessages], ["fr", frMessages]] as const) {
      const html = renderToStaticMarkup(createElement(IntlProvider, { locale, messages, timeZone: "UTC", children: createElement(LocaleSelect, { presentation: "header" }) }));
      expect(markupAttributes(html, "option", "value").sort()).toEqual(["de", "en", "fr"]);
      expect(markupElementTexts(html, "option")).toEqual(["Deutsch", "English", "Français"]);
      expect(markupAttributes(html, "select", "aria-label")).toEqual([messages.LocaleSettings.groupLabel]);
      const selected = html.match(/<option\b[^>]*selected=""[^>]*>/g) ?? [];
      expect(selected).toHaveLength(1);
      expect(selected[0]).toContain(`value="${locale}"`);
      const menuHtml = renderToStaticMarkup(createElement(IntlProvider, { locale, messages, timeZone: "UTC", children: createElement(LocaleSelect) }));
      expect(markupAttributes(menuHtml, "svg", "data-locale-flag")).toEqual([locale]);
      expect(markupAttributes(menuHtml, "button", "aria-haspopup")).toEqual(["menu"]);
    }
    expect(source).toContain("router.refresh()");
  });

  it("derives maintenance dropdown labels from the active locale", () => {
    const options = buildMaintenanceFilterOptions("fr", {
      allOption: "Tous",
      nonTerminalOption: "Non terminaux",
      terminalOption: "Terminaux",
    });
    expect(options.statusOptions).toContainEqual(["active", "Actif"]);
    expect(options.modeOptions).toContainEqual([
      "human_vs_human",
      "Humain contre humain",
    ]);
    expect(options.statusOptions[0]).toEqual(["", "Tous"]);
    expect(options.terminalOptions).toEqual([
      ["all", "Tous"],
      ["false", "Non terminaux"],
      ["true", "Terminaux"],
    ]);
    expect(deMaintenanceMessages.storage.loadedCount).toBe("Geladen: {count}");
    expect(enMaintenanceMessages.storage.loadedCount).toBe("Loaded: {count}");
    expect(frMaintenanceMessages.storage.loadedCount).toBe("Chargés : {count}");
  });
});
