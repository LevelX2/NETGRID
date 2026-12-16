import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  chooseExchangeValue,
  payoffFixture,
  playPayoff,
} from "../../../tests/cards/negotiated-exchange/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Schmiergeld",
    "4 Credits anbieten",
    "4 Credits für die Entfernung annehmen",
    "4 Credits angeboten",
    "4 Credits übertragen",
    "Angebot über 4 Credits wurde abgelehnt",
  ],
  [
    "en",
    en,
    "Corporate Payoff",
    "Offer 4 credits",
    "Accept 4 credits for the removal",
    "Offered 4 credits",
    "Transferred 4 credits",
    "offer of 4 credits was declined",
  ],
  [
    "fr",
    fr,
    "Corporate Payoff",
    "Proposer 4 crédits",
    "Accepter 4 crédits pour le retrait",
    "4 crédits proposés",
    "4 crédits transférés",
    "offre de 4 crédits a été refusée",
  ],
] as const)(
  "shows a sealed negotiated offer on both sides and its actual settlement in %s",
  (
    locale,
    messages,
    title,
    amountText,
    acceptText,
    offeredText,
    paidText,
    declineText,
  ) => {
    const f = payoffFixture();
    const paid = playPayoff(f);
    const targeting = chooseExchangeValue(paid, 4);
    const response = chooseExchangeValue(targeting, f.ownUnrezzed);
    const accepted = chooseExchangeValue(response, "accept");
    const declined = chooseExchangeValue(response, "decline");
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const [s, side, expected] of [
      [paid, "corp", amountText],
      [response, "runner", acceptText],
    ] as const) {
      const own = getPlayerView(s, side);
      for (const view of [own, buildMatchPlayerOffer(own)]) {
        const c = view.pendingChoice!;
        expect(choicePromptPresentationLabel(c, locale)).not.toContain(
          "[missing",
        );
        expect(
          c.options.map((o) =>
            choiceOptionPresentationLabel(c, o, locale, cards, view),
          ),
        ).toContain(expected);
      }
    }
    const targetTitle = cards[635]!.title;
    for (const side of ["corp", "runner"] as const) {
      for (const [s, expected] of [
        [response, offeredText],
        [accepted, paidText],
        [declined, declineText],
      ] as const) {
        const view = getPlayerView(s, side);
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={view.publicEvents.slice(-1)}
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
        expect(html).toContain(title);
        // Chronicle replaces credit words with the shared credit symbol.
        expect(html).toContain(
          expected.replace(/\s(?:Credits?|credits?|crédits?)\b/g, ""),
        );
        if (s === accepted) expect(html).toContain(targetTitle);
        else expect(html).not.toContain(targetTitle);
      }
    }
  },
);
