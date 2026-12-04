import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { fixture } from "../../../tests/maintenance-window/made-to-measure-blueprint/fixture";
import { applyChoices } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";

const messages = { de, en, fr };
it.each(["draw", "install"] as const)(
  "renders real %s choice and result in DE/EN/FR for both sides",
  (mode) => {
    const f = fixture([671]);
    const option =
      mode === "draw"
        ? f.state.pendingChoice!.options[0]!
        : f.state.pendingChoice!.options.find(
            (o) => o.metadata?.targetServerId === "new_remote",
          )!;
    const after = applyChoices(f.state, "corp", [option.id]);
    for (const locale of ["de", "en", "fr"] as const) {
      const presentations = {
        697: {
          title:
            locale === "de" ? "Bauplan nach Maß" : "Made-to-Measure Blueprint",
        },
        671: { title: locale === "de" ? "Vorrangrelais" : "Priority Relay" },
      };
      const t = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
        onError: (error) => {
          throw error;
        },
      }) as unknown as ChronicleTranslate;
      const view = getPlayerView(f.state, "corp");
      for (const choice of [
        view.pendingChoice!,
        buildMatchPlayerOffer(view).pendingChoice!,
      ]) {
        expect(choicePromptPresentationLabel(choice, locale)).not.toMatch(
          /missing|Optional|Facultatif/,
        );
        const labels = choice.options.map((o) =>
          choiceOptionPresentationLabel(choice, o, locale, presentations),
        );
        expect(labels[0]).toMatch(
          /2 Karten ziehen|Draw 2 cards|Piocher 2 cartes/,
        );
        expect(
          labels.some((label) => label.includes(presentations[671].title)),
        ).toBe(true);
        expect(labels.join(" ")).not.toContain("[missing");
      }
      for (const side of ["corp", "runner"] as const) {
        expect(getPlayerView(f.state, "runner").pendingChoice).toBeUndefined();
        const events = getPlayerView(after, side).publicEvents.slice(
          f.before.eventLog.length,
        );
        expect(events).toHaveLength(2);
        for (const event of events) {
          expect(publicChronicleCardDefinitionIds(event)).toContain(697);
          expect(publicChronicleCardDefinitionIds(event)).not.toContain(671);
          const item = formatChronicleEvent(event, side, {
            translate: t,
            cardPresentationsById: presentations,
          });
          expect(item.title).toContain(presentations[697].title);
          expect(item.title).not.toContain(presentations[671].title);
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={[event]}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={presentations}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage="en"
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          expect(html.match(/class="chronicleEntry /g)).toHaveLength(1);
          expect(html).toContain(presentations[697].title);
        }
        const result = formatChronicleEvent(events[1]!, side, {
          translate: t,
          cardPresentationsById: presentations,
        });
        expect(result.title).toMatch(
          mode === "draw"
            ? /2 Karten|2 cards|2 cartes/
            : /0 Credits|0 credits|0 crédits/,
        );
        if (mode === "install")
          expect(result.title).toMatch(/Remote|À distance/);
      }
    }
  },
);
