import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  bufferCore,
  chooseRecallTarget,
  makeStackRecallFixture,
  playSelectiveRecall,
} from "../../../tests/cards/negotiated-exchange/stack-recall-fixture";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "bekannt installiert: 2",
    "2 installierte Kopien getrasht",
    "2 Kopien aus dem Stack in den Heap",
  ],
  [
    "en",
    en,
    "known installed: 2",
    "2 installed copies trashed",
    "2 stack copies moved to the heap",
  ],
  [
    "fr",
    fr,
    "installées connues : 2",
    "2 copies installées détruites",
    "2 copies de la pile placées dans le tas",
  ],
] as const)(
  "shows private options and the two public trash counts in %s",
  (locale, messages, privateLabel, installed, stack) => {
    const f = makeStackRecallFixture();
    const offered = playSelectiveRecall(f.state, f.source);
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
    );
    const view = getPlayerView(offered, "corp");
    const choice = view.pendingChoice!;
    const option = choice.options.find((item) => item.value === bufferCore)!;
    expect(
      choiceOptionPresentationLabel(choice, option, locale, cards, view),
    ).toContain(privateLabel);
    expect(getPlayerView(offered, "runner").pendingChoice).toBeUndefined();
    const after = chooseRecallTarget(offered, bufferCore);
    for (const side of ["corp", "runner"] as const) {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(after, side).publicEvents.slice(-1)}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale === "de" ? "de" : "en"}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      )
        .replace(/<[^>]+>/gu, " ")
        .replace(/\s+/gu, " ");
      expect(html).toContain(installed);
      expect(html).toContain(stack);
    }
  },
);
