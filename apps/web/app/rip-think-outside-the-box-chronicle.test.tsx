import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  rezPosition,
  think,
} from "../../../tests/cards/think-outside-the-box/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "explains both the applied discount and the actual public no-discount event in %s",
  (locale, messages) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const details = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    const title = cards[think]!.title;
    for (const copyRezzed of [false, true]) {
      const f = rezPosition({ copyRezzed, credits: 3 });
      const after = apply(
        f.approach,
        "corp",
        (a) => a.type === "rez_ice" && a.source === f.ice,
      );
      expect(after.cardInstances[f.ice]?.rezzed).toBe(true);
      expect(f.approach.corp.credits - after.corp.credits).toBe(
        copyRezzed ? 3 : 2,
      );
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(after, side);
        const events = view.publicEvents.slice(-1);
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="full"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = normalize(accessibleCreditText(html));
        const receipt = events[0]?.publicPayload;
        const applied = normalize(
          details("rezDiscountApplied", { sources: title, amount: 1 }),
        );
        const blocked = normalize(
          details("rezSameNameDiscountBlocked", { sources: title }),
        );
        expect(text).toContain(copyRezzed ? blocked : applied);
        expect(text).not.toContain(copyRezzed ? applied : blocked);
        if (copyRezzed) {
          expect(receipt?.rezCostReductionAmount ?? 0).toBe(0);
          expect(
            typeof receipt?.rezSameNameDiscountBlockedSourceDefinitionIds ===
              "string"
              ? receipt.rezSameNameDiscountBlockedSourceDefinitionIds.split(",")
              : [],
          ).toContain(String(think));
          expect(after.corp.credits).toBe(0);
        } else {
          expect(receipt?.rezCostReductionAmount).toBe(1);
          expect(
            typeof receipt?.rezCostReductionSourceDefinitionIds === "string"
              ? receipt.rezCostReductionSourceDefinitionIds.split(",")
              : [],
          ).toContain(String(think));
          expect(after.corp.credits).toBe(1);
        }
      }
    }
  },
);
