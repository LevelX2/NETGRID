import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, it, expect } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { LobbyBadges, LobbyControls, selectLobbyTag } from "./LobbyControls";

describe("lobby controls", () => {
  it("replaces a group, removes a selection and limits the total", () => {
    const full = selectLobbyTag(["beginner", "relaxed"], "fast");
    expect(selectLobbyTag(full, "rules")).toEqual(full);
    expect(selectLobbyTag(full, "normal")).toEqual([
      "beginner",
      "relaxed",
      "normal",
    ]);
    expect(selectLobbyTag(full, "beginner")).toEqual(["relaxed", "fast"]);
  });
  it.each(["de", "en", "fr"] as const)(
    "shows localized access choices and a PIN field only when required in %s",
    (locale) => {
      const messages = { de, en, fr }[locale];
      for (const access of ["public", "pin", "private"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider messages={messages} locale={locale}>
            <LobbyControls
              options={{ access, tags: ["beginner", "fast", "rules"] }}
              pin=""
              setPin={() => {}}
              setOptions={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).toContain(messages.MatchStart.access[access]);
        expect(html).toContain(messages.MatchStart.access.beginner);
        expect(html.includes('type="password"')).toBe(access === "pin");
        expect(html.match(/aria-pressed="true"/g)).toHaveLength(4);
      }
    },
  );
  it("marks a lobby without spectators even when it shows nothing else", () => {
    const render = (spectatorsAllowed?: boolean) =>
      renderToStaticMarkup(
        <IntlProvider messages={de} locale="de">
          <LobbyBadges
            options={{ access: "public", tags: [] }}
            hideAccess
            spectatorsAllowed={spectatorsAllowed}
          />
        </IntlProvider>,
      );
    expect(render()).toBe("");
    expect(render(false)).toContain(de.MatchStart.access.noSpectators);
  });
});
