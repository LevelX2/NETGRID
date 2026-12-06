import type { LegalAction } from "@netgrid/shared";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";

import type { ChronicleItem } from "../../app/chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { accessibleCreditMarkup } from "../../test-utils/credit-markup";
import {
  CostChips,
  OverflowAwareActionButton,
} from "../actions/ActionControls";
import { ChronicleEntry } from "../chronicle/ChronicleEntry";
import { CreditAmount, CreditText } from "./CreditAmount";

const messages = { de, en, fr };
const wording = {
  de: {
    gain: "2 Credits erhalten",
    pay: "1 Credit bezahlt",
    loss: "12 Credits verloren",
    unit: "Credits",
  },
  en: {
    gain: "gained 2 credits",
    pay: "paid 1 credit",
    loss: "lost 12 credits",
    unit: "credits",
  },
  fr: {
    gain: "2 crédits reçus",
    pay: "1 crédit payé",
    loss: "12 crédits perdus",
    unit: "crédits",
  },
};

const visibleText = (html: string) => html.replace(/<[^>]*>/g, "");

describe("credit amounts", () => {
  it("announces qualified amounts once with their original wording", () => {
    const text = "Pay 1 additional credit; 2 recurring credits.";
    const html = renderToStaticMarkup(<CreditText text={text} />);
    expect(visibleText(accessibleCreditMarkup(html))).toBe(text);
    expect(visibleText(html)).toBe("Pay 1 additional; 2 recurring.");
  });
  it.each([0, 1, 2, 12, 100, "X"])(
    "centres the complete amount %s in the black coin",
    (amount) => {
      const html = renderToStaticMarkup(
        <CreditAmount amount={amount} label={`${amount} credits`} />,
      );
      expect(visibleText(html)).toBe(String(amount));
      expect(html).toContain(`title="${amount} credits"`);
      expect(html).toContain(`aria-label="${amount} credits"`);
      expect(html).toContain('role="img"');
      expect(html).toContain('aria-hidden="true"');
      expect(html).toContain('fill="#141719"');
      expect(html).toContain('fill="#f5f5ee"');
    },
  );

  it.each([
    [
      "Remote 2: 2 Credits erhalten, 1 Karte gezogen, +3 Stärke.",
      "Remote 2: 2 erhalten, 1 Karte gezogen, +3 Stärke.",
      1,
    ],
    ["0 Credits bezahlt; 12 Credits verloren.", "0 bezahlt; 12 verloren.", 2],
    [
      "1 weiteren Credit, 2 temporäre Credits, 3 recurring credits.",
      "1 weiteren, 2 temporäre, 3 recurring.",
      3,
    ],
    [
      "Pay an additional credit; un crédit; einen Credit; X credits.",
      "Pay 1 additional; 1; 1; X.",
      4,
    ],
    ["+2 credits / −1 crédit / 1,000 credits", "+2 / −1 / 1,000", 3],
    [
      "2 Karten, Remote 12, 3 Agendapunkte, 1 MU, 4 Credit-Countertypen.",
      "2 Karten, Remote 12, 3 Agendapunkte, 1 MU, 4 Credit-Countertypen.",
      0,
    ],
  ])(
    "only converts complete localized credit amounts: %s",
    (text, expected, count) => {
      const html = renderToStaticMarkup(<CreditText text={text} />);
      expect(visibleText(html)).toBe(expected);
      expect(html.match(/data-credit-amount=/g) ?? []).toHaveLength(count);
    },
  );
});

describe.each(["de", "en", "fr"] as const)(
  "credit presentation in %s",
  (locale) => {
    const words = wording[locale];
    const render = (children: ReactNode) =>
      renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          {children}
        </IntlProvider>,
      );

    it.each(["simple", "medium", "full"] as const)(
      "uses coins throughout the %s chronicle",
      (detailMode) => {
        const item: ChronicleItem = {
          id: "credit-test",
          category: "economy",
          importance: "normal",
          visibility: "public",
          title: `Remote 2: ${words.gain}.`,
          description: `${words.pay}; ${words.loss}.`,
          chips: [`0 ${words.unit}`, "3 MU"],
          cardText: `X ${words.unit}`,
          cardDetailLines: [],
          groupLabel: "",
        };
        const before = structuredClone(item);
        const html = render(
          <ChronicleEntry
            item={item}
            card={null}
            displayMode="text-card"
            detailMode={detailMode}
            groupKind="corp"
            onFocusCard={() => {}}
          />,
        );
        const text = visibleText(html);
        expect(text).toContain("Remote 2: ");
        expect(text).not.toMatch(/credits?|crédits?/i);
        expect(html).toContain('data-credit-amount="2"');
        expect(html).toContain(`aria-label="2 ${words.unit}"`);
        const expectedCount =
          detailMode === "simple" ? 1 : detailMode === "full" ? 5 : 4;
        expect(html.match(/data-credit-amount=/g)).toHaveLength(expectedCount);
        if (detailMode !== "simple") {
          expect(html).toContain('data-credit-amount="12"');
          expect(text).toContain("3 MU");
        }
        expect(item).toEqual(before);
      },
    );

    it("keeps publicly bound card titles intact even when they contain credit amounts", () => {
      const title = `Test 12 ${words.unit}`;
      const item: ChronicleItem = {
        id: "credit-card-title",
        category: "economy",
        importance: "normal",
        visibility: "public",
        title: `${title}: ${words.gain}.`,
        cardDefinitionId: 493,
        cardTitle: title,
        cardDetailLines: [],
        chips: [],
        groupLabel: "",
      };
      const html = render(
        <ChronicleEntry
          item={item}
          card={null}
          displayMode="text-card"
          detailMode="simple"
          groupKind="corp"
          onFocusCard={() => {}}
        />,
      );
      expect(html.match(/data-credit-amount=/g)).toHaveLength(1);
      expect(html).toContain('data-credit-amount="2"');
      expect(visibleText(html)).toContain(title);
    });

    it.each([
      "button actionButton",
      "button actionButton cardActionButton",
      "button actionButton runActionButton",
    ])("uses a single black price coin in %s", (className) => {
      const action: LegalAction = {
        actionId: "credit-action",
        side: "corp",
        source: "source",
        type: "activated_card_ability",
        label: words.pay,
        timingPoint: "corp_action.main",
        costs: [{ clicks: 1 }, { credits: 12 }],
        targetRequirements: [],
        visibility: "public",
        expiresAtStateVersion: 1,
      };
      const before = structuredClone(action);
      const html = render(
        <OverflowAwareActionButton
          action={action}
          label={words.pay}
          className={className}
        />,
      );
      expect(html).toContain(`aria-label="${words.pay}"`);
      expect(html).toContain('data-credit-amount="1"');
      expect(html).toContain('data-credit-amount="12"');
      expect(html).toContain(`title="12 ${words.unit}"`);
      expect(html).toMatch(
        new RegExp(`aria-description="[^"]*12 ${words.unit}`),
      );
      expect(html).toContain('class="costActionIcon"');
      expect(html).not.toContain('class="creditCoin"');
      expect(visibleText(html)).not.toMatch(/credits?|crédits?/i);
      expect(visibleText(html).match(/12/g)).toHaveLength(1);
      expect(action).toEqual(before);
    });

    it("uses the offered override amount including zero, while keeping state costs", () => {
      const action = {
        costs: [{ credits: 12 }, { maintenanceSourceCardId: "source" }],
      };
      const html = render(
        <CostChips
          action={action}
          displayCostChips={[
            { kind: "credit", amount: 0, label: `0 ${words.unit}` },
          ]}
        />,
      );
      expect(html).toContain('data-credit-amount="0"');
      expect(html).not.toContain('data-credit-amount="12"');
      expect(html).toContain('class="costChip maintenance"');
    });
  },
);
