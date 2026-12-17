import { listPublicCardViews } from "@netgrid/cards/server";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  tokyoChibaFixture,
  tokyoChibaId,
  tokyoDrawOffer,
} from "../../../tests/cards/tokyo-chiba/fixture";
import { wastelandId } from "../../../tests/cards/wasteland/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { localizedCardCapabilityLabel } from "../i18n/card-capability-action-translations";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Ziehe drei Karten", "3 Karten gezogen"],
  ["en", en, "Draw three cards", "drew 3 cards"],
  ["fr", fr, "Piocher trois cartes", "3 cartes piochées"],
] as const)(
  "shows the actual public draw without leaking identities in %s",
  (locale, messages, label, count) => {
    const f = tokyoChibaFixture({ seed: `tokyo-web-${locale}` });
    const offer = getLegalActions(f.state, "runner").find(
      tokyoDrawOffer(f.source),
    )!;
    expect(offer.abilityRef?.sourceAbilityId).toBe(1105);
    expect(
      localizedCardCapabilityLabel(offer.abilityRef!.sourceAbilityId, locale),
    ).toBe(label);
    const revealed = f.state.runner.stack
      .slice(0, 3)
      .map((id) => f.state.cardInstances[id]!.definitionId);
    const after = apply(f.state, "runner", tokyoDrawOffer(f.source));
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["runner", "corp"] as const) {
      const markup = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={getPlayerView(after, side).publicEvents.slice(-2)}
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
        .replaceAll("&amp;", "&")
        .replace(/\s+/gu, " ");
      expect(markup).toContain(cards[tokyoChibaId]!.title);
      expect(markup).toContain(cards[wastelandId]!.title);
      expect(markup).toContain(count);
      for (const def of revealed)
        expect(markup).not.toContain(cards[def]!.title);
    }
  },
);
