import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  oldSentry,
  wax,
  waxEncounter,
} from "../../../tests/cards/house-of-wax/fixture";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Stärke 5", "2 Credits", "Stärke 0 beibehalten"],
  ["en", en, "strength 5", "2 credits", "kept current strength 0"],
  ["fr", fr, "force 5", "2 crédits", "force actuelle 0 conservée"],
] as const)(
  "shows the chosen copy, total payment and free refusal in %s",
  (locale, messages, strength, credits, decline) => {
    const f = waxEncounter();
    const choice = getPlayerView(f.encounter, "corp").pendingChoice!;
    const o = choice.options.find((o) => o.value === f.copyTarget)!;
    expect(choiceOptionPresentationLabel(choice, o, locale)).toContain(
      strength,
    );
    expect(choiceOptionPresentationLabel(choice, o, locale)).toContain(credits);
    const yes = applyChoice(f.encounter, "corp", o.id);
    const no = applyChoice(f.encounter, "corp", "decline");
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const render = (state: typeof yes) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={getPlayerView(state, side).publicEvents.slice(-1)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale === "de" ? "de" : "en"}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
      expect(render(f.encounter)).toContain(cards[wax]!.title);
      expect(render(yes)).toContain(cards[oldSentry]!.title);
      expect(render(yes)).toContain(cards[wax]!.title);
      expect(render(yes).toLowerCase()).toContain(
        `aria-label="${credits.toLowerCase()}"`,
      );
      expect(render(no)).toContain(decline);
    }
  },
);
