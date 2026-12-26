import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  hardwiredFixture,
  hardwiredId,
  stimulatorId,
} from "../../../tests/cards/hardwired/fixture";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board/card-menu";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Kernschaden entfernen"],
  ["en", en, "remove 1 core damage"],
  ["fr", fr, "retirer 1 dégât cérébral"],
] as const)(
  "displays payment, recovered capacity and the free Cybernetics install in both views (%s)",
  (locale, messages, button) => {
    const t = createTranslator({ locale, messages, namespace: "Chronicle" });
    const f = hardwiredFixture(`hardwired-web-${locale}`);
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const runner = getPlayerView(f.state, "runner");
    const legal = runner.legalActions.find(
      (a) => a.payload?.runnerCoreDamageRepair === true,
    )!;
    expect(boardCardActionLabel(runner, legal, cards, locale)).toContain(
      button,
    );
    expect(legal.source).toBe(f.source);
    expect(legal.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(6);
    expect(boardCardActionLabel(runner, legal, cards, locale)).toContain("6");
    const healed = apply(
      f.state,
      "runner",
      (a) => a.actionId === legal.actionId,
    );
    expect(healed.runner.credits).toBe(f.state.runner.credits - 6);
    expect(healed.runner.coreDamage).toBe(2);
    expect(getPlayerView(healed, "runner").own.maxHandSize).toBe(3);
    const installed = apply(
      healed,
      "runner",
      (a) => a.type === "install_card" && a.source === f.hand.cheap,
    );
    expect(installed.runner.credits).toBe(healed.runner.credits);
    expect(installed.cardInstances[f.hand.cheap]?.definitionId).toBe(
      stimulatorId,
    );
    expect(installed.cardInstances[f.hand.cheap]?.zone.zone).toBe("rig");
    for (const side of ["runner", "corp"] as const) {
      const events = getPlayerView(installed, side).publicEvents.slice(-2);
      expect(events[0]?.publicPayload).toMatchObject({
        sourceDefinitionId: hardwiredId,
        coreRepairResolved: true,
        coreRepairCreditsPaid: 6,
        coreRepairBefore: 3,
        coreRepairAfter: 2,
        coreRepairHandLimitAfter: 3,
      });
      expect(events.at(-1)?.publicPayload).toMatchObject({
        hardwareInstallDiscountSourceDefinitionIds: String(hardwiredId),
        hardwareInstallDiscountAmount: 1,
        hardwareInstallDiscountPaidCredits: 0,
        hardwareInstallDiscountTargetDefinitionId: stimulatorId,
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
      expect(plain).toContain(
        t("details.runnerCoreDamageRepair", {
          subject: t(side === "runner" ? "actor.you" : "actor.runner"),
          source: cards[hardwiredId]!.title,
          cost: 6,
          before: 3,
          remaining: 2,
          limit: 3,
        }).replace(/\.$/u, ""),
      );
      expect(plain).not.toContain(t("details.installCost", { total: 0 }).replace(/\.$/u, ""));
      expect(plain.split(
        t("details.hardwareInstallCostDiscount", {
          sources: cards[hardwiredId]!.title,
          target: cards[stimulatorId]!.title,
          amount: 1,
          credits: 0,
        }).replace(/\.$/u, ""),
      )).toHaveLength(2);
      for (const hidden of [f.hand.costed, f.hand.plain])
        expect(html).not.toContain(hidden);
    }
  },
);
