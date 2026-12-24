import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  cardCounterAmount,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  rifle,
  riflePass,
  rifleRoll,
} from "../../../tests/cards/rifle/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "renders the actual Rifle outcome, payment and Stealth drain in %s for both sides",
  (locale, messages) => {
    const catalog = Object.fromEntries(
      listPublicCardViews().map((c) => [c.cardDefinitionId, c]),
    );
    const details = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    const title = (id: number) =>
      catalog[id]!.localizations?.[locale]?.title ?? catalog[id]!.title;
    for (const die of [4, 5] as const) {
      const f = rifleRoll(die);
      const before = f.encounter;
      const next = apply(
        before,
        "runner",
        (a) => a.payload?.runnerAbility === riflePass,
      );
      const paid = before.runner.credits - next.runner.credits;
      const drained = f.stealthSources.reduce(
        (sum, id) =>
          sum +
          cardCounterAmount(before, id, "bit") -
          cardCounterAmount(next, id, "bit"),
        0,
      );
      expect(paid).toBe(2);
      expect(drained).toBe(7);
      expect(
        f.stealthSources.map((id) => cardCounterAmount(next, id, "bit")),
      ).toEqual([0, 0]);
      expect(next.runner.coreDamage - before.runner.coreDamage).toBe(
        die === 4 ? 0 : 1,
      );
      if (die === 4)
        expect(next.run?.lastIcePassage).toMatchObject({
          kind: "bypassed",
          iceId: f.ice,
          executedSubroutineCount: 0,
        });
      else expect(next.run?.encounteredIceId).toBe(f.ice);
      const ice = before.cardInstances[f.ice]!.definitionId;
      for (const side of ["corp", "runner"] as const) {
        const reason = die === 4 ? "rifle_die_pass" : "rifle_die_backfire";
        const e = getPlayerView(next, side).publicEvents.filter((event) =>
          event.publicPayload.resolvedEffects?.some(
            (effect) => effect.reason === reason,
          ),
        );
        expect(e).toHaveLength(1);
        expect(
          e[0]?.publicPayload.resolvedEffects?.find(
            (effect) => effect.reason === reason,
          ),
        ).toMatchObject({
          sourceDefinitionId: rifle,
          cardDefinitionId: ice,
          dieRoll: die,
          paidCredits: 2,
          amount: 7,
        });
        const markup = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={e}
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
        const text = normalize(accessibleCreditText(markup));
        expect(text).toContain(
          normalize(
            details(die === 4 ? "riflePass" : "rifleBackfire", {
              source: title(rifle),
              target: title(ice),
              die,
              paid,
              amount: drained,
            }),
          ),
        );
      }
    }
  },
);
