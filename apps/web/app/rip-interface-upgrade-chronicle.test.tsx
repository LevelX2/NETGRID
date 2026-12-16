import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  adaptektDeck,
  chooseHardwareTrash,
  cyberDeck,
  enterInterfaceTrap,
  fixtureInstalled,
  interfaceUpgradeFixture,
  interfaceUpgradeHand,
  interfaceUpgradeInstall,
  normalHardware,
  startInterfaceTrap,
} from "../../../tests/cards/interface-upgrade/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { actionButtonLabel } from "./action-board/action-label";
import { counterDisplayTooltipText } from "./action-board/counters";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  [
    "de",
    de,
    "Schnittstellenerweiterung",
    "nur zum Installieren eines Decks",
    "Deck mit 4",
    "Als Folge werden diese Hardwarekarten getrasht",
  ],
  [
    "en",
    en,
    "Interface Upgrade",
    "only for installing a deck",
    "Install deck using 4",
    "This trashes the following additional hardware",
  ],
  [
    "fr",
    fr,
    "Interface Upgrade",
    "réservés à l’installation d’un deck",
    "Installer le deck avec 4",
    "cette destruction entraîne celle des matériels suivants",
  ],
] as const)(
  "shows the restricted source, numbered payment and actual collateral in %s",
  (locale, messages, title, tooltip, pay, collateral) => {
    const f = interfaceUpgradeFixture();
    const deck = interfaceUpgradeHand(
      f.state,
      "web-interface-deck",
      adaptektDeck,
    );
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const installed = interfaceUpgradeInstall(f.state, f.source);
    const current = getPlayerView(installed, "runner");
    const source = current.own.rig?.find(
      (card) => card.instanceId === f.source,
    );
    const display = source?.counterDisplays?.find((entry) =>
      entry.creditPool?.uses?.includes("install_decks"),
    );
    expect(display?.amount).toBe(4);
    expect(counterDisplayTooltipText(display!, locale)).toContain(tooltip);
    for (const list of [
      current.legalActions,
      buildMatchPlayerOffer(current).legalActions,
    ]) {
      const option = list.find(
        (a) =>
          a.source === deck &&
          a.payload?.runnerInstallPaymentHostedCredits === 4,
      )!;
      expect(actionButtonLabel(option, catalog, locale)).toContain(pay);
    }
    const paid = interfaceUpgradeInstall(installed, deck, 4);

    const g = interfaceUpgradeFixture({ installed: true });
    const spare = fixtureInstalled(
      g.state,
      "interface-web-other",
      normalHardware,
    );
    const collateralDeck = fixtureInstalled(
      g.state,
      "interface-web-cyber-deck",
      cyberDeck,
    );
    const { serverId } = startInterfaceTrap(g.state);
    const actual = chooseHardwareTrash(enterInterfaceTrap(g.state, serverId), [
      g.source,
    ]);
    expect(actual.runner.heap).toEqual(
      expect.arrayContaining([g.source, spare, collateralDeck]),
    );
    for (const side of ["runner", "corp"] as const) {
      const texts = [
        getPlayerView(paid, side).publicEvents.slice(-2),
        getPlayerView(actual, side).publicEvents.slice(-2),
      ].map((events) =>
        renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={catalog}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale === "de" ? "de" : "en"}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        )
          .replace(/<[^>]+>/gu, " ")
          .replace(/\s+/gu, " "),
      );
      expect(texts[0]).toContain(title);
      expect(texts[0]).toMatch(/\b4\b/u);
      expect(texts[1]).toContain(title);
      expect(texts[1]).toContain(collateral);
      expect(texts[1]).toContain(
        locale === "de" ? "Kortikales Cybermodem" : "Cortical Cybermodem",
      );
    }
  },
);
