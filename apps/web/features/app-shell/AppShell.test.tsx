import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { markupElementTexts } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ActiveMatchWorkspaceNav, type ActiveMatchWorkspace } from "./AppShell";

it.each(["de", "en", "fr"] as const)(
  "offers the profile and a return to the match for signed-in players in %s",
  (locale) => {
    const messages = { de, en, fr }[locale];
    const t = messages.AppShell.navigation;
    const nav = (workspace: ActiveMatchWorkspace, accountActive: boolean) =>
      renderToStaticMarkup(
        <IntlProvider messages={messages} locale={locale} timeZone="UTC">
          <ActiveMatchWorkspaceNav
            workspace={workspace}
            accountActive={accountActive}
            onWorkspace={() => {}}
          />
        </IntlProvider>,
      );

    expect(nav("game", false)).not.toContain(t.openProfile);
    expect(nav("options", false)).not.toContain(t.openProfile);
    expect(nav("game", true)).toContain(`aria-label="${t.openProfile}"`);
    const profile = nav("account", true);
    expect(profile).toContain(t.profileHelp);
    expect(markupElementTexts(profile, "span", {
      name: "class",
      value: "workspaceLabel",
    })).toEqual([t.activeGame, t.games, t.recent, t.catalog, t.decks, t.options, t.profile]);
    expect(nav("options", true)).toContain('aria-keyshortcuts="Escape"');
    expect(profile).not.toContain('aria-keyshortcuts="Escape"');
    expect(profile).toContain(`aria-label="${t.backToActiveGame}"`);
    expect(
      markupElementTexts(profile, "button", {
        name: "aria-current",
        value: "page",
      }),
    ).toEqual([expect.stringContaining(t.profileHelp)]);
  },
);
