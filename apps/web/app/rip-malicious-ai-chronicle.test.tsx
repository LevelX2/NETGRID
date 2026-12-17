import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  malicious,
  maliciousAccess,
} from "../../../tests/cards/malicious-ai/fixture";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "4 Credits", "Aufpreis"],
  ["en", en, "4 credits", "surcharge"],
  ["fr", fr, "4 crédits", "supplément"],
] as const)(
  "shows the price of the actual prevention and paid result for both players in %s",
  (locale, messages, total, surcharge) => {
    const f = maliciousAccess({ credits: 4, defense: "paid", rd: true });
    const choice = getPlayerView(f.access, "runner").pendingChoice!;
    const option = choice.options.find(
      (o) => o.metadata?.optionKind === "prevent_damage",
    )!;
    expect(choiceOptionPresentationLabel(choice, option, locale)).toContain(
      total,
    );
    const paid = applyChoice(f.access, "runner", option.id);
    const pass = applyChoice(f.access, "runner", "pass");
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const render = (state: typeof f.access) =>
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
      expect(render(f.access)).toContain(cards[malicious]!.title);
      expect(render(paid)).toContain(cards[malicious]!.title);
      expect(render(paid).toLowerCase()).toContain(
        `aria-label="${total.toLowerCase()}"`,
      );
      expect(render(paid)).toContain(surcharge);
      expect(render(pass).toLowerCase()).not.toContain(
        `aria-label="${total.toLowerCase()}"`,
      );
    }
  },
);
