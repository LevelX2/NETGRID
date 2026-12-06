import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { afterEach, expect, it, vi } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { postPassDerezFixture } from "../../../tests/maintenance-window/polymorph/quote-fixture";
import { apply } from "../../../tests/maintenance-window/repair-reactive-group/fixture";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import * as registry from "../../../packages/engine/src/card-implementations/registry";

afterEach(() => vi.restoreAllMocks());
const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "shows the complete continuing derez result for both source costs and both viewers in %s",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const definition of [686, 37]) {
      const f = postPassDerezFixture(definition),
        after = apply(f.state, f.action);
      for (const side of ["runner", "corp"] as const) {
        const event = getPlayerView(after, side).publicEvents.at(-1)!;
        expect(event.publicPayload).toMatchObject({
          sourceDefinitionId: definition,
          targetIceDefinitionId: 446,
          derezzedCount: 1,
        });
        expect(event.publicPayload).toMatchObject(
          definition === 686
            ? { enteredMaintenance: true, paidCredits: 2 }
            : { sourceTrashed: true },
        );
        const result = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: titles,
        });
        expect(result.title).toContain(titles[definition]!.title);
        expect(result.title).toContain(titles[446]!.title);
        expect(result.title).toContain(
          {
            de: "der Run läuft weiter",
            en: "the run continues",
            fr: "le run continue",
          }[locale],
        );
        expect(result.title).toContain(
          definition === 686
            ? { de: "2 Credits", en: "2 credits", fr: "2 crédits" }[locale]
            : {
                de: "Quelle getrasht",
                en: "trashed the source",
                fr: "mise à la poubelle",
              }[locale],
        );
        expect(result.title).not.toMatch(
          /Aktion ausgeführt|Action executed|Action effectuée/,
        );
        const html = renderToStaticMarkup(
          createElement(IntlProvider, {
            locale,
            messages: messages[locale],
            timeZone: "UTC",
            onError: (e) => {
              throw e;
            },
            children: createElement(ChroniclePanel, {
              events: [event],
              side,
              cardDetailsById: {},
              cardPresentationsById: titles,
              displayMode: "text-card",
              detailMode: "simple",
              cardLanguage: "en",
              onFocusCard: () => {},
            }),
          }),
        );
        expect(html).toContain(titles[definition]!.title);
        expect(html).toContain(titles[446]!.title);
        expect(JSON.stringify(event)).not.toContain("runnerPostPassDerezQuote");
      }
    }
  },
);

it.each([0, 5])(
  "presents the actual parameterized post-pass credit price %s in every locale",
  (amount) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const impl = original(id);
        if (
          id !== 686 ||
          impl?.runnerUtilityLongtail?.kind !== "derez_fully_broken_passed_ice"
        )
          return impl;
        return {
          ...impl,
          runnerUtilityLongtail: {
            ...impl.runnerUtilityLongtail,
            cost: { kind: "credit", amount, enterMaintenance: true },
          },
        };
      },
    );
    const f = postPassDerezFixture(686),
      after = apply(f.state, f.action);
    for (const locale of ["de", "en", "fr"] as const) {
      const translate = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
        onError: (e) => {
          throw e;
        },
      }) as unknown as ChronicleTranslate;
      const titles = Object.fromEntries(
        listPublicCardViews().map((c) => [
          c.cardDefinitionId,
          { title: c.localizations?.[locale]?.title ?? c.title },
        ]),
      );
      for (const side of ["runner", "corp"] as const) {
        const event = getPlayerView(after, side).publicEvents.at(-1)!;
        expect(event.publicPayload).toMatchObject({
          paidCredits: amount,
          enteredMaintenance: true,
        });
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: titles,
        });
        expect(item.title).toContain(String(amount));
        expect(item.title).toContain(titles[446]!.title);
      }
    }
  },
);
