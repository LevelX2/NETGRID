import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  roberto,
  robertoIncomeAndTrashFixture,
} from "../../../tests/cards/roberto-obvious-hacker/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "projects the paid removal and the remaining copy's income to both sides in %s",
  (locale, messages) => {
    const f = robertoIncomeAndTrashFixture();
    const catalog = Object.fromEntries(
      listPublicCardViews().map((c) => [c.cardDefinitionId, c]),
    );
    expect(f.corp.corp.credits - f.removed.corp.credits).toBe(2);
    expect(f.corp.corp.clicks - f.removed.corp.clicks).toBe(1);
    expect(f.removed.runner.heap).toContain(f.robertos[0]);
    expect(f.removed.runner.rig.resources).toContain(f.robertos[1]);
    expect(f.next.runner.credits - f.removed.runner.credits).toBe(1);
    const title =
      catalog[roberto]!.localizations?.[locale]?.title ??
      catalog[roberto]!.title;
    const details = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    for (const side of ["corp", "runner"] as const) {
      const gain = getPlayerView(f.next, side).publicEvents.filter((e) =>
        e.publicPayload.resolvedEffects?.some(
          (effect) =>
            effect.kind === "gain_credits" &&
            effect.sourceDefinitionId === roberto,
        ),
      );
      const trash = getPlayerView(f.removed, side).publicEvents.slice(-1);
      expect(gain).toHaveLength(1);
      const removal = trash[0]?.publicPayload;
      expect(removal?.sourceDefinitionId).toBe(roberto);
      expect(removal?.trashCostPaid ?? removal?.amounts?.trashCostPaid).toBe(2);
      expect(
        removal?.trashedCardDefinitionId ??
          removal?.targets?.trashedCardDefinitionId,
      ).toBe(roberto);
      const receipt = gain[0]?.publicPayload.resolvedEffects?.find(
        (effect) =>
          effect.kind === "gain_credits" &&
          effect.sourceDefinitionId === roberto,
      );
      expect(receipt).toMatchObject({ side: "runner", amount: 1 });
      for (const [events, paid] of [
        [trash, 2],
        [gain, 1],
      ] as const) {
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
        const html = normalize(accessibleCreditText(markup));
        expect(html).toContain(title);
        const expected =
          paid === 2
            ? details("corpResourceTrashed", {
                subject: "",
                card: title,
                amount: 2,
              }).replace(/^\s*:\s*/u, "")
            : createTranslator({
                locale,
                messages,
                namespace: "Chronicle.effect",
              })("creditsGained", {
                subject: "",
                source: title,
                amount: 1,
              }).replace(/^\s*:\s*/u, "");
        expect(html.toLocaleLowerCase(locale)).toContain(
          normalize(expected).toLocaleLowerCase(locale),
        );
      }
    }
  },
);
