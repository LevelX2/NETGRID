import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { standardDeckName } from "../../i18n/standard-deck-names";
import { DeckSlotSelect } from "./DeckSelectionControls";

const messages = { de, en, fr };
const noop = () => {};

describe("personal deck slot display", () => {
  it.each(["de", "en", "fr"] as const)(
    "shows the exact personal selection or requests a new selection in %s",
    (locale) => {
      const render = (
        available: boolean,
        source: "local" | "snapshot" = "local",
      ) =>
        renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="Europe/Berlin"
          >
            <DeckSlotSelect
              rulesFormatId="unlimited"
              label="Runner"
              side="runner"
              source={source}
              selectedLocalDeckId="personal_fulltest_runner"
              selectedSnapshotId="standard_runner"
              snapshots={[
                {
                  deckSnapshotId: "standard_runner",
                  sourceDeckId: "standard_runner_umweg_uebers_archiv",
                  name: "Unselected standard",
                },
              ]}
              localDecks={
                available
                  ? [
                      {
                        iconId: "Flame",
                        deckId: "personal_fulltest_runner",
                        name: "Wartungsfenster – Volltest Runner",
                      },
                    ]
                  : []
              }
              onSource={noop}
              onSnapshot={noop}
              onLocalDeck={noop}
            />
          </IntlProvider>,
        );
      expect(render(true, "snapshot")).toContain(
        standardDeckName("standard_runner_umweg_uebers_archiv", locale),
      );
      expect(render(true)).toContain("Wartungsfenster – Volltest Runner");
      expect(render(true)).toContain('data-deck-icon="Flame"');
      const missing = render(false);
      expect(missing).toContain(messages[locale].Decks.selection.chooseDeck);
      const trigger = missing.match(
        /<button\b[^>]*class="deckSlotTrigger[^>]*>[\s\S]*?<\/button>/,
      )?.[0];
      expect(trigger).toContain(messages[locale].Decks.selection.chooseDeck);
      expect(trigger).not.toContain("Unselected standard");
    },
  );
});
