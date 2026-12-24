import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { gwenFixture, gwenPyro } from "../../../tests/cards/gwen-pyro/fixture";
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
  "records an attributed extra payment alongside the actual Operation in %s",
  (locale, messages) => {
    const f = gwenFixture();
    const offer = getLegalActions(f.state, "corp").find(
      (a) => a.source === f.sellOff && a.payload?.operationRdTrashAmount === 2,
    )!;
    expect(offer.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(3);
    expect(offer.payload).toMatchObject({
      corpOperationSurchargeBase: 1,
      corpOperationSurchargeAmount: 2,
    });
    const sold = apply(f.state, "corp", (a) => a.actionId === offer.actionId);
    expect(sold.corp.credits).toBe(f.state.corp.credits - 3 + 4);
    expect(sold.runner.credits).toBe(f.state.runner.credits);
    expect(sold.corp.rd).toEqual(f.before.slice(2));
    expect(sold.corp.archives).toContain(f.sellOff);
    for (const id of f.before.slice(0, 2)) {
      expect(sold.corp.archives).toContain(id);
      expect(sold.cardInstances[id]?.faceup).toBe(false);
    }
    const t = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(sold, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        corpOperationSurchargePaid: 2,
        corpOperationSurchargeDefinitionIds: String(gwenPyro),
        trashedCardsCount: 2,
        operationRdTrashCredits: 4,
        sourceDefinitionId: f.state.cardInstances[f.sellOff]!.definitionId,
      });
      if (side === "runner")
        for (const id of f.before.slice(0, 2))
          expect(JSON.stringify(event)).not.toContain(id);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={[event]}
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
      const plain = accessibleCreditText(html);
      expect(plain).toContain(
        t("corpOperationSurcharge", {
          source: cards[gwenPyro]!.title,
          amount: 2,
        }).replace(/\.$/u, ""),
      );
      expect(plain).toContain(
        t("operationRdTrashIncome", {
          source: cards[f.state.cardInstances[f.sellOff]!.definitionId]!.title,
          count: 2,
          credits: 4,
        }).replace(/\.$/u, ""),
      );
    }
  },
);
