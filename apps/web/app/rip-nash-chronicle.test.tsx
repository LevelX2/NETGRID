import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  hollow,
  nash,
  prepareNash,
} from "../../../tests/cards/negotiated-exchange/installed-resource-shield-fixture";
import {
  apply,
  toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import en from "../messages/en.json";
import de from "../messages/de.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "shows confirmed Nash trash and the actual cost in %s without naming protected cards",
  (locale, messages) => {
    const f = prepareNash(1);
    const corp = toCorpTurnFromRunnerMain(f.runner);
    corp.corp.credits = 6;
    corp.runner.tags = 0;
    const after = apply(
      corp,
      "corp",
      (a) =>
        a.source === f.copies[0] &&
        a.payload?.abilityKind === "corp_trash_installed_runner_resource",
    );
    const t = createTranslator({ locale, messages, namespace: "Chronicle" });
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { ...card, title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    expect(after.corp.credits).toBe(corp.corp.credits - 2);
    expect(after.corp.clicks).toBe(corp.corp.clicks - 1);
    expect(after.runner.heap).toContain(f.copies[0]);
    expect(after.runner.rig.resources).not.toContain(f.copies[0]);
    for (const id of [f.visible, f.returned, f.hidden])
      expect(after.runner.rig.resources).toContain(id);
    expect(
      getPlayerView(after, "corp").opponent.rig?.some(
        (card) => card.definitionId === hollow,
      ) ?? false,
    ).toBe(false);
    for (const side of ["corp", "runner"] as const) {
      const view = getPlayerView(after, side);
      expect(view.publicEvents.at(-1)?.publicPayload).toMatchObject({
        actionCostClicks: 1,
        amounts: { trashCostPaid: 2 },
        targets: { trashedCardDefinitionId: nash },
      });
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={view.publicEvents.slice(-1)}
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
      const text = accessibleCreditText(html);
      expect(text.toLocaleLowerCase(locale)).toContain(
        t("details.corpResourceTrashed", {
          subject: "",
          card: cards[nash]!.title,
          amount: 2,
        })
          .replace(/^\s*:\s*/u, "")
          .replace(/\.$/u, "")
          .toLocaleLowerCase(locale),
      );
      expect(text).not.toContain("Hollow Victory");
      expect(text).not.toContain(cards[hollow]!.localizations![locale]!.title);
      expect(html).not.toContain(f.hidden);
    }
  },
);
