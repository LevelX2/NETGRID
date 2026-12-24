import {
  parseFragment,
  serializeOuter,
  type DefaultTreeAdapterMap,
} from "parse5";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import {
  createDeckValidationIssue,
  type DeckFormatReport,
} from "@netgrid/decks";
import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { standardDeckName } from "../../i18n/standard-deck-names";
import { DeckSlotSelect } from "./DeckSelectionControls";

const messages = { de, en, fr };
const noop = () => {};
function pickerControl(markup: string) {
  function find(node: DefaultTreeAdapterMap["node"]): string | undefined {
    if (
      "attrs" in node &&
      node.tagName === "button" &&
      node.attrs.some(
        (attr) => attr.name === "aria-label" && attr.value === "Runner",
      ) &&
      node.attrs.some(
        (attr) => attr.name === "aria-haspopup" && attr.value === "dialog",
      )
    )
      return serializeOuter(node);
    if ("childNodes" in node) {
      for (const child of node.childNodes) {
        const match = find(child);
        if (match) return match;
      }
    }
  }
  return find(parseFragment(markup));
}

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
              loaded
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
      const trigger = pickerControl(missing);
      expect(trigger).toContain(messages[locale].Decks.selection.chooseDeck);
      expect(trigger).not.toContain(
        standardDeckName("standard_runner_umweg_uebers_archiv", locale),
      );
    },
  );
  it("binds two personal decks with the same visible name to their own selected slot", () => {
    const name = "Gleicher Deckname";
    const localDecks = [
      { deckId: "first", name, iconId: "Flame" as const },
      { deckId: "second", name, iconId: "Vault" as const },
    ];
    const render = (selectedLocalDeckId: string) =>
      pickerControl(
        renderToStaticMarkup(
          <IntlProvider locale="de" messages={de} timeZone="Europe/Berlin">
            <DeckSlotSelect
              loaded
              rulesFormatId="unlimited"
              label="Runner"
              side="runner"
              source="local"
              selectedLocalDeckId={selectedLocalDeckId}
              selectedSnapshotId=""
              snapshots={[]}
              localDecks={localDecks}
              onSource={noop}
              onSnapshot={noop}
              onLocalDeck={noop}
            />
          </IntlProvider>,
        ),
      );
    const first = render("first");
    const second = render("second");
    expect(first).toContain(name);
    expect(second).toContain(name);
    expect(first).toContain('data-deck-icon="Flame"');
    expect(second).toContain('data-deck-icon="Vault"');
    expect(second).not.toContain('data-deck-icon="Flame"');
  });
  it("shows a slot problem only while the current selection is unusable", () => {
    const report = (playable: boolean): DeckFormatReport => {
      const issues = playable
        ? []
        : [
            createDeckValidationIssue("minimum_deck_size", {
              actual: 3,
              minimum: 45,
            }),
          ];
      return {
        rulesFormatId: "unlimited",
        playable,
        aiPlayable: playable,
        validation: {
          ok: playable,
          issues,
          errors: issues.map((issue) => issue.code),
          warnings: [],
        },
      } as unknown as DeckFormatReport;
    };
    const problem = (props: {
      selected: string;
      loaded?: boolean;
      playable?: boolean;
    }) =>
      /class="deckSlotProblem"[^>]*>([^<]*)</.exec(
        renderToStaticMarkup(
          <IntlProvider locale="de" messages={de} timeZone="Europe/Berlin">
            <DeckSlotSelect
              loaded={props.loaded ?? true}
              rulesFormatId="unlimited"
              label="Runner"
              side="runner"
              source="local"
              selectedLocalDeckId={props.selected}
              selectedSnapshotId=""
              snapshots={[]}
              localDecks={[
                {
                  deckId: "draft",
                  name: "Entwurf",
                  formatReports: [report(props.playable ?? false)],
                },
              ]}
              onSource={noop}
              onSnapshot={noop}
              onLocalDeck={noop}
            />
          </IntlProvider>,
        ),
      )?.[1];
    expect(problem({ selected: "draft" })).toContain("45");
    expect(problem({ selected: "draft", playable: true })).toBeUndefined();
    expect(problem({ selected: "deleted" })).toBe(
      de.Decks.selection.noDeckSelected,
    );
    expect(problem({ selected: "deleted", loaded: false })).toBeUndefined();
  });
});
