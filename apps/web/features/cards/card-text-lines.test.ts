import { listPublicCardViews } from "@netgrid/cards/server";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";

import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

import { cardMetricLine, formatCardTypeLine } from "./card-text-lines";

describe("card text lines", () => {
  it.each([
    [
      "de",
      de,
      "Node – Transaktionen – Einzigartig",
      "Node – Hinterhalt",
      "Node – Anlage",
    ],
    ["en", en, "Node – Transactions – Unique", "Node – Ambush", "Node – Asset"],
    [
      "fr",
      fr,
      "Node – Transactions – Unique",
      "Node – Embuscade",
      "Node – Actif",
    ],
  ] as const)(
    "formats the printed Node type and its localized attributes in %s",
    (locale, messages, transactions, ambush, facility) => {
      const t = createTranslator({
        locale,
        messages,
        namespace: "Cards.classification",
      });
      expect(t("type.asset")).toBe("Node");
      expect(
        formatCardTypeLine(
          { type: "asset", subtypes: ["node"], unique: false },
          t,
        ),
      ).toBe("Node");
      expect(
        formatCardTypeLine(
          {
            type: "asset",
            subtypes: ["node", "transactions", "unique"],
            unique: true,
          },
          t,
        ),
      ).toBe(transactions);
      expect(
        formatCardTypeLine({ type: "asset", subtypes: ["ambush"] }, t),
      ).toBe(ambush);
      expect(
        formatCardTypeLine({ type: "asset", subtypes: ["asset"] }, t),
      ).toBe(facility);
    },
  );

  it.each([
    ["de", de],
    ["en", en],
    ["fr", fr],
  ] as const)(
    "covers the registered public card classifications in %s",
    (locale, messages) => {
      const t = createTranslator({
        locale,
        messages,
        namespace: "Cards.classification",
        onError: (error) => {
          throw error;
        },
      });
      for (const card of listPublicCardViews()) {
        expect(
          formatCardTypeLine(
            { type: card.cardType, subtypes: card.subtypes },
            t,
          ),
        ).not.toBe("");
      }
    },
  );

  it("keeps the relevant numeric card values in one compact line", () => {
    expect(
      cardMetricLine({
        numeric: {
          rezCost: 4,
          strength: 3,
          trashCost: 2,
          agendaPoints: undefined,
        },
      }),
    ).toBe("Stärke 3 · Rez 4 · Trashkosten 2");
  });
});
