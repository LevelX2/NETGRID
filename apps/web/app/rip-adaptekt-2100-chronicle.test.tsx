import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  adaptekt,
  adaptektFixture,
  tycho,
} from "../../../tests/cards/adaptekt-2100/fixture";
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
  "shows source, receiver, actual payment and savings in %s",
  (locale, messages) => {
    const f = adaptektFixture();
    const target = f.targets[0]!;
    const baseOffer = getLegalActions(f.state, "runner").find(
      (a) => a.source === target && a.type === "install_card",
    )!;
    const base = baseOffer.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
    expect(base).toBe(5);
    const prep = apply(
      f.state,
      "runner",
      (a) => a.source === f.deck && a.type === "install_card",
    );
    expect(prep.runner.credits).toBe(f.state.runner.credits - 4);
    const offer = getLegalActions(prep, "runner").find(
      (a) => a.source === target && a.type === "install_card",
    )!;
    const paid = offer.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
    expect(paid).toBe(2);
    const s = apply(prep, "runner", (a) => a.actionId === offer.actionId);
    expect(s.runner.credits).toBe(prep.runner.credits - paid);
    expect(s.runner.rig.hardware).toContain(target);
    expect(s.runner.rig.hardware).toContain(f.deck);
    expect(s.runner.grip).toContain(f.targets[1]!);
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
      const events = getPlayerView(s, side).publicEvents.slice(-2);
      expect(events.at(-1)!.publicPayload).toMatchObject({
        hardwareInstallDiscountAmount: base - paid,
        hardwareInstallDiscountPaidCredits: paid,
        hardwareInstallDiscountTargetDefinitionId: tycho,
        hardwareInstallDiscountSourceDefinitionIds: String(adaptekt),
      });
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
      const plain = accessibleCreditText(html);
      const outcome = t("hardwareInstallCostDiscount", {
        target: cards[tycho]!.title,
        credits: paid,
        sources: cards[adaptekt]!.title,
        amount: base - paid,
      });
      expect(plain.split(outcome)).toHaveLength(2);
      expect(plain).not.toContain(t("installCost", { total: paid }).replace(/\.$/u, ""));
    }
  },
);
