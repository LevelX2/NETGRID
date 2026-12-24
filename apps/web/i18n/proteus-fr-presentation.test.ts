import { listPublicCardViews } from "@netgrid/cards/server";
import { createRuntimeCardsById, PROTEUS_CARD_IDS } from "@netgrid/catalog";
import { describe, expect, it } from "vitest";

import { GET } from "../app/api/cards/catalog/presentation/route";
import messages from "../messages/fr.json";
import { resolveCardDisplayText } from "../features/cards/card-display-text";
import { CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS } from "./card-capability-action-translations";
import { cardRuleTranslationIssues } from "./card-rule-translation-validation";
import { CARD_RULE_TRANSLATION_SET_CATALOGS } from "./card-rule-translations";

describe("Proteus French presentation", () => {
  it("binds every French rule, number and printed token to the same Proteus ID", () => {
    const cards = createRuntimeCardsById();
    const frenchCatalog = CARD_RULE_TRANSLATION_SET_CATALOGS.proteus.fr;
    for (const id of PROTEUS_CARD_IDS) {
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
      // An inline quoted routine is not a new printed routine line.
      expect(
        canonical!.rulesText.split("\n").filter((line) => line.startsWith("*")),
        String(id),
      ).toHaveLength(
        card.text.split("\n").filter((line) => line.startsWith("*")).length,
      );
      expect(
        canonical!.rulesText.match(/\[[^\]\n]+\]|\bA:|(?<!\[)\bT:|\*/g),
        String(id),
      ).toEqual(card.text.match(/\[[^\]\n]+\]|\bA:|(?<!\[)\bT:|\*/g));
    }
  });

  it("keeps all capability keys and both visible named agenda markers", () => {
    const cards = listPublicCardViews().filter((card) =>
      PROTEUS_CARD_IDS.includes(card.cardDefinitionId),
    );
    let total = 0;
    for (const card of cards) {
      const source = card.capabilityText ?? [];
      const fr = card.localizations?.fr?.capabilityText ?? [];
      expect(fr.map((item) => item.capabilityKey)).toEqual(
        source.map((item) => item.capabilityKey),
      );
      expect(fr.every((item) => item.actionLabel.trim())).toBe(true);
      total += fr.length;
    }
    expect(total).toBe(39);
    expect(
      cards.find((card) => card.cardDefinitionId === 65)?.localizations?.fr
        ?.markCounterDisplay,
    ).toEqual({
      id: "project_venice_actions_per_turn",
      label: "Action/tour",
      ariaLabelName:
        "Projet Venise : action supplémentaire par tour de la Corpo",
    });
    expect(
      cards.find((card) => card.cardDefinitionId === 66)?.localizations?.fr
        ?.markCounterDisplay,
    ).toEqual({
      id: "project_zurich_credits_per_turn",
      label: "Crédit/tour",
      ariaLabelName:
        "Projet Zurich : crédit supplémentaire par tour de la Corpo",
    });
  });

  it("resolves the selected visible card and separate tooltip text without exposing hidden text", () => {
    const card = createRuntimeCardsById()[62]!;
    if (!card.localizations?.fr) throw Error("Missing French Fetal AI");
    const dto = {
      62: { title: card.title, localizations: card.localizations },
    };
    expect(
      resolveCardDisplayText(62, card.title, card.text, "fr", dto),
    ).toEqual({
      title: "IA fœtale",
      rulesText: CARD_RULE_TRANSLATION_SET_CATALOGS.proteus.fr[62],
    });
    expect(
      resolveCardDisplayText(62, card.title, card.text, "en", dto),
    ).toEqual({ title: "Fetal AI", rulesText: card.text });
    expect(
      resolveCardDisplayText(62, card.title, card.text, "de", dto).title,
    ).toBe(card.localizations!.de!.title);
    expect(resolveCardDisplayText(undefined, "", "", "fr", dto)).toEqual({
      title: "",
      rulesText: "",
    });
  });

  it("uses the bound French names in action labels, chronicle details and format rules", () => {
    const cards = createRuntimeCardsById();
    const { fr } = CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS;
    const details = messages.Chronicle.details;
    const formats = messages.Decks.formats;
    for (const [id, texts] of [
      [119, [fr[167], fr[168]]],
      [188, [fr[251], fr[252]]],
      [196, [fr[259], fr[260]]],
      [206, [fr[268], fr[269]]],
      [210, [fr[272], fr[273]]],
      [126, [details.pattelTargets]],
      [147, [details.freeAccessTrash]],
      [148, [details.highlighterAccess]],
      [144, [formats.rules.revised_constructed]],
      [157, [formats.rules.revised_constructed]],
      [204, [formats.generalErrata]],
    ] as const) {
      for (const text of texts)
        expect(text, String(id)).toContain(cards[id]!.localizations!.fr!.title);
    }
  });

  it("distinguishes Frame-Up from Setup! in French title searches", async () => {
    const search = async (title: string) => {
      const url = new URL("http://netgrid.local/api/cards/catalog/presentation");
      url.searchParams.set("view", "browse");
      url.searchParams.set("q", title);
      return ((await GET(new Request(url)).json()).cards as { catalogCardId: number }[]).map(card => card.catalogCardId);
    };
    expect(await search("Fausse accusation")).toEqual([167]);
    expect(await search("Coup monté")).not.toContain(167);
  });

  it("indexes the canonical localized title and keeps the English action fallback independent", async () => {
    const url =
      "http://netgrid.local/api/cards/catalog/presentation?view=browse";
    const { cards } = await GET(new Request(url)).json();
    expect(
      cards.find(
        (card: { catalogCardId: number }) => card.catalogCardId === 63,
      ),
    ).toMatchObject({
      title: "Marked Accounts",
      localizedTitles: { fr: "Comptes surveillés" },
    });
    const result = await GET(
      new Request(url + "&q=" + encodeURIComponent("Comptes surveillés")),
    ).json();
    expect(result.cards).toContainEqual(expect.objectContaining({ catalogCardId: 63 }));
    const { fr, en } = CARD_CAPABILITY_ACTION_TRANSLATION_CATALOGS;
    expect(fr[251]).toBe(
      "Porte dérobée des rivaux : utiliser le Link de base 2",
    );
    expect(fr[252]).toBe("Porte dérobée des rivaux : +1 Link");
    expect(en[251]).toBe("Back Door to Rivals: use base link 2");
  });
});
