import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { expect, it } from "vitest";
import {
  icepick,
  icepickEncounter,
  icepickInstallFixture,
} from "../../../tests/cards/icepick-prototype/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { localizedActionButtonLabel } from "./action-board/localized-label";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows the install credit and real return-to-hand consequence in %s",
  (locale, messages) => {
    const { encounter, breaker } = icepickEncounter();
    const t = createTranslator({ locale, messages, namespace: "Chronicle" });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const action = buildMatchPlayerOffer(
      getPlayerView(encounter, "runner"),
    ).legalActions.find(
      (a) =>
        a.type === "break_subroutine" &&
        a.source === breaker &&
        a.payload?.subroutineIndex === 1,
    )!;
    const label = localizedActionButtonLabel(action, locale, cards);
    expect(label).toMatch(/return|zurück|reprendre/i);
    const broken = apply(
      encounter,
      "runner",
      (a) =>
        a.type === "break_subroutine" &&
        a.source === breaker &&
        a.payload?.subroutineIndex === 1,
    );
    const { next: installed } = icepickInstallFixture();
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(broken, side).publicEvents.slice(-1);
      expect(
        getPlayerView(installed, side).publicEvents.at(-1)?.publicPayload
          .resolvedEffects,
      ).toContainEqual(
        expect.objectContaining({
          sourceDefinitionId: icepick,
          kind: "gain_credits",
          amount: 1,
        }),
      );
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage={locale === "de" ? "de" : "en"}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const plain = html.replace(/<[^>]+>/gu, " ").replace(/\s+/gu, " ");
        expect(plain).toContain(
          t("details.breakerReturnedToGrip", { source: cards[icepick]!.title }),
        );
        expect(plain).not.toContain(
          t("details.sourceTrashed", { source: cards[icepick]!.title }),
        );
      }
    }
  },
);
