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
          locale,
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
          locale,
        ),
      ).toBe(transactions);
      expect(
        formatCardTypeLine({ type: "asset", subtypes: ["ambush"] }, t, locale),
      ).toBe(ambush);
      expect(
        formatCardTypeLine({ type: "asset", subtypes: ["asset"] }, t, locale),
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
            locale,
          ),
        ).not.toBe("");
      }
    },
  );

  it("sets the German Wartungsfenster classifications without changing other sets", () => {
    const t = createTranslator({
      locale: "de",
      messages: de,
      namespace: "Cards.classification",
    });
    const setId = "maintenance-window";
    for (const [type, subtypes, expected] of [
      ["asset", ["node"], "Datenknoten"],
      ["event", [], "Vorbereitung"],
      ["program", ["icebreaker"], "Programm – ICE-Brecher"],
      ["ice", ["sentry"], "ICE – Wächter"],
      ["ice", ["code_gate"], "ICE – Code-Tor"],
      ["ice", ["wall"], "ICE – Mauer"],
    ] as const) {
      expect(formatCardTypeLine({ setId, type, subtypes }, t, "de")).toBe(
        expected,
      );
    }
    expect(
      formatCardTypeLine(
        { setId: "proteus", type: "ice", subtypes: ["sentry"] },
        t,
        "de",
      ),
    ).toBe("ICE – Sentry");
  });

  it("keeps the relevant numeric card values in one compact line", () => {
    const line = cardMetricLine({
      numeric: { rezCost: 4, strength: 3, trashCost: 2, agendaPoints: undefined },
    });
    expect(line).toMatch(/\bStärke\s+3\b/u);
    expect(line).toMatch(/\bRez\s+4\b/u);
    expect(line).toMatch(/\bTrashkosten\s+2\b/u);
    expect(line).not.toMatch(/\bAgenda\b|\bundefined\b/u);
  });
});
