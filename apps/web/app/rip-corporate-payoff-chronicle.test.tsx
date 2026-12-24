import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  bindCounterOccurrences,
  bindExchangeTargets,
  chooseExchangeValue,
  corporateBribery,
  payoffFixture,
  playPayoff,
  publicKnowledge,
  playRunnerNegotiation,
  runnerNegotiationFixture,
  insiderNegotiationFixture,
  retractionOffer,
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
    "Pot-de-vin",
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
    expect(accepted.corp.credits).toBe(response.corp.credits - 4);
    expect(accepted.runner.credits).toBe(response.runner.credits + 4);
    expect(declined.corp.credits).toBe(response.corp.credits);
    expect(declined.runner.credits).toBe(response.runner.credits);
    expect(accepted.specialZones?.removedFromGame).toContain(f.ownUnrezzed);
    expect(accepted.specialZones?.removedFromGame).not.toContain(f.alternate);
    expect(declined.cardInstances[f.ownUnrezzed]!.zone).toMatchObject({ side: "corp", zone: "serverIce" });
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
      for (const [s, expected, stage] of [
        [response, offeredText, "offered"],
        [accepted, paidText, "accepted"],
        [declined, declineText, "declined"],
      ] as const) {
        const view = getPlayerView(s, side);
        const receipt = view.publicEvents.at(-1)!.publicPayload.resolvedEffects?.find(effect => effect.kind === "negotiated_exchange");
        expect(receipt).toMatchObject({ sourceDefinitionId: 1286, negotiationStage: stage, amount: 4, negotiationTargetCount: 1 });
        if (stage === "accepted") expect(receipt?.targetCardDefinitionId).toBe(635);
        else expect(receipt?.targetCardDefinitionId).toBeUndefined();
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={view.publicEvents.slice(-1)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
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

it.each([
  [
    "de",
    de,
    "Agendapunkt",
    "1 Agendapunkt angeboten",
    "1 Agendapunkt übertragen",
    "Keine Karten entfernt",
    "wurde abgelehnt",
  ],
  [
    "en",
    en,
    "agenda point",
    "Offered 1 agenda point",
    "Transferred 1 agenda point",
    "No cards were removed",
    "was declined",
  ],
  [
    "fr",
    fr,
    "point de projet",
    "1 point de projet proposé",
    "1 point de projet transféré",
    "Aucune carte retirée",
    "a été refusée",
  ],
] as const)(
  "shows Bribery's terms and publicly exposed titles, never the private bound card in %s",
  (locale, messages, point, offered, paid, zero, decline) => {
    const f = payoffFixture(corporateBribery);
    f.start.corpBonusAgendaPoints = 1;
    const opened = playPayoff(f);
    const offer = bindExchangeTargets(opened, [f.ownUnrezzed, f.hardware]);
    const accepted = chooseExchangeValue(offer, "accept");
    const declined = chooseExchangeValue(offer, "decline");
    const zeroTerms = chooseExchangeValue(
      bindExchangeTargets(opened, []),
      "accept",
    );
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const actor of [
      getPlayerView(offer, "runner"),
      buildMatchPlayerOffer(getPlayerView(offer, "runner")),
    ]) {
      const current = actor.pendingChoice!;
      const option = current.options.find((item) => item.value === "accept")!;
      const label = choiceOptionPresentationLabel(
        current,
        option,
        locale,
        cards,
        actor,
      );
      expect(label).toContain(point);
      expect(label).toContain(cards[668]!.title);
      expect(label).not.toContain(cards[635]!.title);
    }
    for (const side of ["corp", "runner"] as const) {
      for (const [s, expected] of [
        [offer, offered],
        [accepted, paid],
        [declined, decline],
        [zeroTerms, zero],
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
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        )
          .replace(/<[^>]+>/gu, " ")
          .replace(/\s+/gu, " ");
        expect(html).toContain(expected);
        if (s === accepted) {
          expect(html).toContain(cards[635]!.title);
          expect(html).toContain(cards[668]!.title);
        } else expect(html).not.toContain(cards[635]!.title);
      }
    }
  },
);

it.each([
  [
    "de",
    de,
    "Exponierung von 2 Karten angeboten",
    "Exponiert:",
    "keine Credits",
    "wurde abgelehnt",
  ],
  [
    "en",
    en,
    "Offered to expose 2 cards",
    "Exposed:",
    "no credits",
    "was declined",
  ],
  [
    "fr",
    fr,
    "Proposé de révéler 2 cartes",
    "Cartes révélées",
    "aucun crédit",
    "a été refusée",
  ],
] as const)(
  "presents exposed cards and earned credits only on actual Public Knowledge acceptance in %s",
  (locale, messages, offered, paid, zero, decline) => {
    const f = payoffFixture(publicKnowledge);
    const opened = playPayoff(f);
    const offer = bindExchangeTargets(opened, [f.ownUnrezzed, f.alternate]);
    const accepted = chooseExchangeValue(offer, "accept");
    const declined = chooseExchangeValue(offer, "decline");
    const zeroTerms = chooseExchangeValue(
      bindExchangeTargets(opened, []),
      "accept",
    );
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const displayedTitle = cards[1162]!.title;
    for (const actor of [
      getPlayerView(offer, "runner"),
      buildMatchPlayerOffer(getPlayerView(offer, "runner")),
    ]) {
      const current = actor.pendingChoice!;
      const option = current.options.find((item) => item.value === "accept")!;
      const label = choiceOptionPresentationLabel(
        current,
        option,
        locale,
        cards,
        actor,
      );
      expect(label).toContain("1");
      expect(label).toContain("2");
      expect(label).not.toContain(cards[1162]!.title);
    }
    for (const side of ["corp", "runner"] as const) {
      for (const [s, expected] of [
        [offer, offered],
        [accepted, paid],
        [declined, decline],
        [zeroTerms, zero],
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
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        )
          .replace(/<[^>]+>/gu, " ")
          .replace(/\s+/gu, " ");
        expect(html).toContain(
          expected.replace(/\s(?:Credits?|credits?|crédits?)\b/g, ""),
        );
        if (s === accepted) expect(html).toContain(displayedTitle);
        else expect(html).not.toContain(displayedTitle);
      }
    }
  },
);

it.each([
  [
    "de",
    de,
    "2 Credits von der Korp verlangen",
    "2 Credits zahlen",
    "Entfernte Virusmarker: 2",
    "wurde abgelehnt",
  ],
  [
    "en",
    en,
    "Request 2 credits from the Corp",
    "Pay 2 credits",
    "Virus counters removed: 2",
    "was declined",
  ],
  [
    "fr",
    fr,
    "Demander 2 crédits au Corps",
    "Payer 2 crédits",
    "Compteurs virus retirés : 2",
    "a été refusée",
  ],
] as const)(
  "shows both roles and paid/unpaid Hidden Information results in %s",
  (locale, messages, priceText, acceptText, paid, declinedText) => {
    const f = runnerNegotiationFixture();
    const pricing = playRunnerNegotiation(f);
    const targets = chooseExchangeValue(pricing, 2);
    const offer = bindCounterOccurrences(targets, [
      `ice:${f.ownUnrezzed}:bug`,
      `ice:${f.alternate}:bug`,
    ]);
    const accepted = chooseExchangeValue(offer, "accept");
    const declined = chooseExchangeValue(offer, "decline");
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const [s, side, expected] of [
      [pricing, "runner", priceText],
      [offer, "corp", acceptText],
    ] as const) {
      const current = getPlayerView(s, side);
      for (const view of [current, buildMatchPlayerOffer(current)]) {
        const c = view.pendingChoice!;
        expect(
          c.options
            .map((o) =>
              choiceOptionPresentationLabel(c, o, locale, cards, view),
            )
            .some((label) => label.includes(expected)),
        ).toBe(true);
        expect(JSON.stringify(c)).not.toContain(f.ownUnrezzed);
      }
    }
    for (const side of ["corp", "runner"] as const) {
      for (const [s, expected] of [
        [accepted, paid],
        [declined, declinedText],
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
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        )
          .replace(/<[^>]+>/gu, " ")
          .replace(/\s+/gu, " ");
        expect(html).toContain(expected);
        expect(html).not.toContain(cards[635]!.title);
      }
    }
  },
);

it.each([
  [
    "de",
    de,
    "2 Credits zahlen",
    "1 Punkt schlechte Publicity entfernt",
    "wurde abgelehnt",
    "keinen Punkt schlechte Publicity",
  ],
  [
    "en",
    en,
    "Pay 2 credits",
    "Removed 1 Bad Publicity point",
    "was declined",
    "no Bad Publicity point",
  ],
  [
    "fr",
    fr,
    "Payer 2 crédits",
    "1 point de mauvaise publicité retiré",
    "a été refusée",
    "aucun point de mauvaise publicité",
  ],
] as const)(
  "shows Retraction Offer and its actual payment and publicity change in %s",
  (locale, messages, acceptText, paid, declinedText, zeroText) => {
    const f = runnerNegotiationFixture(retractionOffer);
    const zero = playRunnerNegotiation(f);
    f.start.corp.badPublicity = 3;
    const offer = chooseExchangeValue(playRunnerNegotiation(f), 2);
    const accepted = chooseExchangeValue(offer, "accept");
    const declined = chooseExchangeValue(offer, "decline");
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const corp = getPlayerView(offer, "corp");
    for (const view of [corp, buildMatchPlayerOffer(corp)]) {
      const current = view.pendingChoice!;
      expect(
        current.options
          .map((o) =>
            choiceOptionPresentationLabel(current, o, locale, cards, view),
          )
          .some((label) => label.includes(acceptText)),
      ).toBe(true);
    }
    for (const side of ["corp", "runner"] as const) {
      for (const [s, expected] of [
        [accepted, paid],
        [declined, declinedText],
        [zero, zeroText],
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
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        )
          .replace(/<[^>]+>/gu, " ")
          .replace(/\s+/gu, " ");
        expect(html).toContain(expected);
      }
    }
  },
);

it.each([
  [
    "de",
    de,
    "Erzielte Agendapunkte anbieten: 1",
    "Agendapunkte annehmen: 1",
    "Von F&E verdeckt getrasht: 6 Karten",
    "wurde abgelehnt",
  ],
  [
    "en",
    en,
    "Offer scored agenda points: 1",
    "Accept agenda points: 1",
    "Cards trashed from R&D face down: 6",
    "was declined",
  ],
  [
    "fr",
    fr,
    "Points de projet marqués proposés : 1",
    "Accepter les points de projet : 1",
    "Cartes détruites de R&D face cachée : 6",
    "a été refusée",
  ],
] as const)(
  "shows Insider Negotiations' direction, bound amount and hidden trash count in %s",
  (locale, messages, priceText, acceptText, paid, declinedText) => {
    const f = insiderNegotiationFixture();
    const pricing = playRunnerNegotiation(f);
    const offer = chooseExchangeValue(pricing, 1);
    const accepted = chooseExchangeValue(offer, "accept");
    const declined = chooseExchangeValue(offer, "decline");
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const [s, side, expected] of [
      [pricing, "runner", priceText],
      [offer, "corp", acceptText],
    ] as const) {
      const current = getPlayerView(s, side);
      for (const view of [current, buildMatchPlayerOffer(current)]) {
        const c = view.pendingChoice!;
        expect(
          c.options
            .map((o) =>
              choiceOptionPresentationLabel(c, o, locale, cards, view),
            )
            .some((label) => label.includes(expected)),
        ).toBe(true);
        expect(JSON.stringify(c)).not.toContain("scoredPointShares");
      }
    }
    for (const side of ["corp", "runner"] as const) {
      for (const [s, expected] of [
        [accepted, paid],
        [declined, declinedText],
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
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        )
          .replace(/<[^>]+>/gu, " ")
          .replace(/\s+/gu, " ");
        expect(html.replace(/&amp;/gu, "&")).toContain(expected);
      }
    }
  },
);
