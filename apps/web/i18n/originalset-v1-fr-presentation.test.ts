import { listPublicCardViews } from "@netgrid/cards/server";
import {
  createRuntimeCardsById,
  ORIGINALSET_V1_CARD_IDS,
} from "@netgrid/catalog";
import { describe, expect, it } from "vitest";

import { GET } from "../app/api/cards/catalog/presentation/route";
import { resolveCardDisplayText } from "../features/cards/card-display-text";
import { cardRuleTranslationIssues } from "./card-rule-translation-validation";
import { CARD_RULE_TRANSLATION_SET_CATALOGS } from "./card-rule-translations";

describe("Originalset French presentation", () => {
  it("binds the French catalog, ordered symbols and explicit titles to unchanged card IDs", () => {
    const cards = createRuntimeCardsById();
    const frenchCatalog =
      CARD_RULE_TRANSLATION_SET_CATALOGS["originalset-v1"].fr;
    const tokens = (rules: string) =>
      rules.match(/\[[^\]\n]+\]|\bA(?=[:,])|(?<!\[)\bT:|\*/g);
    for (const id of ORIGINALSET_V1_CARD_IDS) {
      const card = cards[id]!;
      const canonical = card.localizations?.fr;
      expect(canonical?.title.trim(), String(id)).toBeTruthy();
      expect(canonical?.rulesText, String(id)).toBe(frenchCatalog[id]);
      expect(
        cardRuleTranslationIssues(
          {
            definitionId: id,
            title: card.title,
            localizedTitle: canonical!.title,
            englishRulesText: card.text,
          },
          canonical!.rulesText,
        ),
        String(id),
      ).toEqual([]);
      expect(tokens(canonical!.rulesText), String(id)).toEqual(
        tokens(card.text),
      );
      expect(
        canonical!.rulesText
          .split("\n")
          .filter((line) => /^(?:\*|\[Subroutine\])/u.test(line)),
        String(id),
      ).toHaveLength(
        card.text
          .split("\n")
          .filter((line) => /^(?:\*|\[Subroutine\])/u.test(line)).length,
      );
    }
  });

  it("keeps all 68 capability bindings and the confirmed Accounts Receivable flavor", () => {
    const ids = new Set(ORIGINALSET_V1_CARD_IDS);
    const cards = listPublicCardViews().filter((card) =>
      ids.has(card.cardDefinitionId),
    );
    let total = 0;
    for (const card of cards) {
      const primary = card.capabilityText ?? [];
      const fr = card.localizations?.fr?.capabilityText ?? [];
      expect(fr.map((item) => item.capabilityKey)).toEqual(
        primary.map((item) => item.capabilityKey),
      );
      expect(fr.every((item) => item.actionLabel.trim())).toBe(true);
      total += fr.length;
    }
    expect(total).toBe(68);
    expect(
      cards.find((card) => card.cardDefinitionId === 493)?.localizations?.fr
        ?.flavorText,
    ).toBe("« Vous pouvez garder le café. Pour le moment. »");
  });

  it.each([
    [257, "A: Gagnez [2]."],
    [418, "A, A: Gagnez [3]."],
    [422, "A: Gagnez [3]."],
    [555, "A, A, A: Gagnez [6]."],
  ] as const)(
    "uses the explicit French gain for card %i without dropping any action",
    (id, rule) => {
      expect(CARD_RULE_TRANSLATION_SET_CATALOGS["originalset-v1"].fr[id]).toBe(
        rule,
      );
    },
  );

  it("resolves Joan of Arc in the card or tooltip language, not for hidden cards", () => {
    const card = createRuntimeCardsById()[250]!;
    if (!card.localizations?.fr) throw Error("Missing French Joan of Arc");
    const dto = {
      250: { title: card.title, localizations: card.localizations },
    };
    const fr = resolveCardDisplayText(250, card.title, card.text, "fr", dto);
    expect(fr.title).toBe("Jeanne d’Arc");
    expect(fr.rulesText).toContain("Jeanne d’Arc");
    expect(
      resolveCardDisplayText(250, card.title, card.text, "en", dto),
    ).toEqual({ title: "Joan of Arc", rulesText: card.text });
    expect(
      resolveCardDisplayText(250, card.title, card.text, "de", dto).title,
    ).toBe(card.localizations!.de!.title);
    expect(resolveCardDisplayText(undefined, "", "", "fr", dto)).toEqual({
      title: "",
      rulesText: "",
    });
  });

  it("indexes a localized title and keeps the original title on the same ID", async () => {
    const url =
      "http://netgrid.local/api/cards/catalog/presentation?view=browse";
    const { cards } = await GET(new Request(url)).json();
    expect(
      cards.find(
        (card: { catalogCardId: number }) => card.catalogCardId === 250,
      ),
    ).toMatchObject({
      title: "Joan of Arc",
      localizedTitles: { fr: "Jeanne d’Arc" },
    });
    const result = await GET(
      new Request(url + "&q=" + encodeURIComponent("Jeanne d’Arc")),
    ).json();
    expect(result.cards).toContainEqual(expect.objectContaining({ catalogCardId: 250 }));
    const setup = await GET(
      new Request(url + "&q=" + encodeURIComponent("Coup monté")),
    ).json();
    expect(setup.cards.map((card: { catalogCardId: number }) => card.catalogCardId)).toEqual([552]);
  });
});
