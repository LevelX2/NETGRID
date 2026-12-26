import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  adaptektDeck,
  chooseHardwareTrash,
  cyberDeck,
  cyberHardware,
  interfaceUpgrade,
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
  ["de", de, "nur zum Installieren eines Decks", "Deck mit 4"],
  ["en", en, "only for installing a deck", "Install deck using 4"],
  ["fr", fr, "réservés à l’installation d’un deck", "Installer le deck avec 4"],
] as const)(
  "shows the restricted source, numbered payment and actual collateral in %s",
  (locale, messages, tooltip, pay) => {
    const f = interfaceUpgradeFixture();
    const t = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const deck = interfaceUpgradeHand(
      f.state,
      "web-interface-deck",
      adaptektDeck,
    );
    const cardLanguage = locale === "de" ? "de" : "en";
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        {
          ...card,
          title: card.localizations?.[cardLanguage]?.title ?? card.title,
        },
      ]),
    );
    const installed = interfaceUpgradeInstall(f.state, f.source);
    expect(installed.runner.credits).toBe(f.state.runner.credits - 1);
    expect(installed.cardInstances[f.source]?.counters?.bit).toBe(4);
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
    expect(paid.runner.credits).toBe(installed.runner.credits);
    expect(paid.cardInstances[f.source]?.counters?.bit ?? 0).toBe(0);
    expect(paid.runner.rig.hardware).toContain(deck);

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
    const preservedCyber = fixtureInstalled(
      g.state,
      "interface-web-preserved-cyber",
      cyberHardware,
    );
    const { serverId } = startInterfaceTrap(g.state);
    const actual = chooseHardwareTrash(enterInterfaceTrap(g.state, serverId), [
      g.source,
    ]);
    for (const id of [g.source, spare, collateralDeck]) {
      expect(actual.runner.heap).toContain(id);
      expect(actual.runner.rig.hardware).not.toContain(id);
    }
    expect(actual.runner.rig.hardware).toContain(preservedCyber);
    for (const side of ["runner", "corp"] as const) {
      expect(
        getPlayerView(paid, side).publicEvents.at(-1)?.publicPayload,
      ).toMatchObject({
        runnerInstallHostedCreditsPaid: 4,
        runnerInstallNormalCreditsPaid: 0,
        runnerInstallPaymentSourceDefinitionIds: String(interfaceUpgrade),
      });
      const receipt = getPlayerView(actual, side).publicEvents.at(
        -1,
      )?.publicPayload;
      expect(receipt?.runnerHardwareCollateralSourceDefinitionId).toBe(
        interfaceUpgrade,
      );
      const ids = String(receipt?.runnerHardwareCollateralTrashedDefinitionIds)
        .split(",")
        .map(Number);
      expect([...ids].sort((a, b) => a - b)).toEqual(
        [cyberDeck, normalHardware].sort((a, b) => a - b),
      );
      const texts = [
        getPlayerView(paid, side).publicEvents.slice(-2),
        getPlayerView(actual, side).publicEvents.slice(-2),
      ].map((events) =>
        accessibleCreditText(
          renderToStaticMarkup(
            <IntlProvider locale={locale} messages={messages} timeZone="UTC">
              <ChroniclePanel
                events={events}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={catalog}
                displayMode="text-card"
                detailMode="full"
                cardLanguage={cardLanguage}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          ),
        ),
      );
      const sourceTitle = catalog[interfaceUpgrade]!.title;
      expect(texts[0]).toContain(sourceTitle);
      expect(texts[0]).toContain(
        t("paymentHosted", { amount: 4, sources: sourceTitle }).replace(/\.$/u, ""),
      );
      expect(texts[1]).toContain(
        t("runnerHardwareCollateral", {
          source: sourceTitle,
          targets: ids.map((id) => catalog[id]!.title).join(", "),
        }).replace(/\.$/u, ""),
      );
    }
  },
);
