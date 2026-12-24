import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  mirrorsFixture,
  mirrors,
  traceTarget,
} from "../../../tests/cards/house-of-mirrors/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "names the actual paid profile and real decline on both sides in %s",
  (locale, messages) => {
    const f = mirrorsFixture(true);
    const t = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const quote = f.offered.pendingChoice?.options.find(
      (o) => o.value === f.trace,
    )!;
    const catalog = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    expect(quote.metadata?.targetCardInstanceId).toBe(f.trace);
    expect(quote.metadata?.targetDefinitionId).toBe(traceTarget);
    const price = quote.metadata!.creditCost as number;
    for (const option of [quote.id, "decline"] as const) {
      const result = applyChoice(f.offered, "corp", option);
      const declined = option === "decline";
      const reason = declined
        ? "profile_copy_declined"
        : "profile_copy_resolved";
      expect(result.corp.credits).toBe(
        f.offered.corp.credits - (declined ? 0 : price),
      );
      expect(result.run?.encounteredIceId).toBe(f.source);
      if (declined) {
        expect(result.run?.encounterIceProfileCopy).toBeUndefined();
      } else {
        expect(result.run?.encounterIceProfileCopy).toMatchObject({
          sourceIceId: f.source,
          targetDefinitionId: traceTarget,
        });
      }
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(result, side).publicEvents.filter((e) =>
          e.publicPayload.resolvedEffects?.some(
            (effect) => effect.reason === reason,
          ),
        );
        expect(events).toHaveLength(1);
        const effect = events[0]!.publicPayload.resolvedEffects!.find(
          (e) => e.reason === reason,
        )!;
        expect(effect).toMatchObject({
          kind: "ice_strength_copy",
          sourceDefinitionId: mirrors,
          side: "corp",
        });
        if (declined) {
          expect(effect.paidCredits).toBeUndefined();
          expect(effect.cardDefinitionId).toBeUndefined();
        } else {
          expect(effect).toMatchObject({
            paidCredits: price,
            cardDefinitionId: traceTarget,
            amount: quote.metadata!.strength,
          });
        }
        const markup = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={catalog}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = accessibleCreditText(markup);
        const source = catalog[mirrors]!.title;
        expect(text).toContain(
          (declined
            ? t("encounterProfileCopyDeclined", { source })
            : t("encounterProfileCopied", {
                source,
                target: catalog[traceTarget]!.title,
                paid: price,
              })
          ).replace(/\.$/u, ""),
        );
        expect(markup).not.toContain(f.hidden);
      }
    }
  },
);
