import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { accessibleCreditText } from "../test-utils/markup";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  cardCounterAmount,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { poodle, poodleEncounter } from "../../../tests/cards/poodle/fixture";
import { formatCardTypeLine } from "../features/cards/card-text-lines";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "uses the exact source, credits lost and credits left in %s",
  (locale, messages) => {
    const f = poodleEncounter({ temporary: true, stealth: [2, 1, 0] });
    const result = apply(
      f.encounter,
      "runner",
      (a) => a.type === "continue_run",
    );
    expect(result.runner.credits).toBe(f.encounter.runner.credits);
    expect(
      f.stealthSources.map((id) => cardCounterAmount(result, id, "bit")),
    ).toEqual([1, 0, 0]);
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const card = titles[poodle]!;
    const classify = createTranslator({
      locale,
      messages,
      namespace: "Cards.classification",
    });
    const typeLine = formatCardTypeLine(
      { type: card.cardType, subtypes: card.subtypes },
      classify,
      locale,
    );
    for (const component of [
      classify("type.ice"),
      classify("subtype.sentry"),
      classify("subtype.watchdog"),
      classify("subtype.rip"),
    ])
      expect(typeLine).toContain(component);
    const details = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(result, side).publicEvents.slice(-1);
      const losses =
        events[0]?.publicPayload.resolvedEffects?.filter(
          (e) => e.reason === "ice_stealth_source_loss",
        ) ?? [];
      expect(losses).toHaveLength(2);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={titles}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const text = accessibleCreditText(html)
        .replace(/\s+/gu, " ")
        .replace(/\s+([:.;])/gu, "$1");
      for (const [definition, remaining, index] of [
        [223, 1, 0],
        [247, 0, 1],
      ] as const) {
        const receipt = losses.find((e) => e.cardDefinitionId === definition);
        expect(receipt).toMatchObject({
          sourceDefinitionId: poodle,
          cardDefinitionId: definition,
          counterMutation: {
            operation: "remove",
            amount: 1,
            after: remaining,
            scope: {
              kind: "public_card",
              side: "runner",
              cardInstanceId:
                side === "runner"
                  ? f.stealthSources[index]
                  : publicInstallationOf(result, f.stealthSources[index]!),
            },
          },
        });
        const expected = details("stealthSourceCreditLoss", {
          source: card.title,
          target: titles[definition]!.title,
          amount: 1,
          remaining,
        });
        expect(text).toContain(
          expected.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1"),
        );
      }
      expect(text).not.toContain("unknown");
      expect(text).not.toContain(titles[283]!.title);
    }
  },
);
