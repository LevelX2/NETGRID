import {
  CLASSIC_CARD_IDS,
  ORIGINALSET_V1_CARD_IDS,
  PROTEUS_CARD_IDS,
  createRuntimeCardsById,
} from "@netgrid/catalog";
import { resolveCardDisplayText } from "../features/cards/card-display-text";
import { cardSpecDefinitionById } from "@netgrid/cards/engine";
import additionalFr from "./card-rule-translations/additional.fr.json";
import { describe, expect, it } from "vitest";

import {
  CARD_RULE_TRANSLATION_SET_CATALOGS,
  cardRuleTranslationCoverage,
  cardRulesText,
  type CardRuleTranslationLocale,
} from "./card-rule-translations";
import { cardRuleTranslationIssues } from "./card-rule-translation-validation";

const expectedIds = {
  "originalset-v1": new Set(ORIGINALSET_V1_CARD_IDS),
  classic: new Set(CLASSIC_CARD_IDS),
  proteus: new Set(PROTEUS_CARD_IDS),
};

describe("card rule translation catalogs", () => {
  it.each([
    ["repeat-intrusion-patterns", 154],
    ["chrysalid-matrix", 74],
  ] as const)(
    "keeps %s actions, prices and separate printed subroutines clear in DE and FR",
    (setId, count) => {
      const cards = Object.values(createRuntimeCardsById()).filter(
        (card) => card.setId === setId,
      );
      const costs = (text: string) =>
        text
          .replace(/\b(\d+) cr[eé]dits?\b/giu, "[$1]")
          .match(/\[[^\]\n]+\]/gu) ?? [];
      expect(cards).toHaveLength(count);
      for (const card of cards) {
        const id = card.catalogCardId;
        const definition = cardSpecDefinitionById(id);
        if (!definition) throw Error("Missing card definition " + id);
        const { localizations } = card;
        if (!localizations)
          throw Error("Missing localizations for " + card.collectorNumber);
        for (const locale of ["de", "fr"] as const) {
          const label = card.collectorNumber + "/" + locale;
          const translation = localizations[locale];
          const text = translation?.rulesText;
          if (!translation?.title.trim() || !text?.trim())
            throw Error("Missing " + label);
          expect(
            resolveCardDisplayText(id, card.title, card.text, locale, {
              [id]: { title: card.title, localizations },
            }),
            label,
          ).toMatchObject({ title: translation.title, rulesText: text });
          expect(costs(text), label).toEqual(costs(card.text));
          const de = locale === "de";
          // A quoted self-reference such as « Projet Metaframe » is a title.
          const ruleTerms = text.replaceAll(
            "« " + translation.title + " »",
            "",
          );
          expect(ruleTerms, label).not.toMatch(
            de
              ? /(?:(?:^|→|\n)\s*Runende\b|\bKein Effekt im Archiv\b|\bBei Erfolg kein Zugriff\b|\bNur eine einzigartige Karte je Titel im Spiel\b|\bBei jedem Rez:|\bNebenfort\b|\bBruch\b|\bNach Begegnung\b|\bNetzschaden\b|\bBreche\b|Schalte .*Subroutine.* aus\b)/iu
              : /(?:\bmarqueurs?\b|\bpions? d[’']avancement\b|\bLe Corps\b|\bprojet\b|\bsous-routines?\b|\bdétrui\w*|\bbrisez\b|\bpar neutralisation\b|\bQG\b)/iu,
          );
          if (/^When you score this agenda,/u.test(card.text) && de)
            expect(text, label).toMatch(/^Wenn du diese Agenda wertest,/u);
          if (/:\s*Break .*?subroutine/iu.test(card.text))
            expect(text, label).toMatch(
              de ? /Brich .*Subroutine/u : /Neutralisez .*routine/u,
            );
          const lines = text.split("\n").filter((line) => line.startsWith("→"));
          const subs = definition.subroutines ?? [];
          expect(lines, label).toHaveLength(subs.length);
          subs.forEach((sub, index) => {
            const line = lines[index]!;
            if (
              sub.type === "end_the_run" ||
              sub.type === "end_the_run_if_runner_icebreaker_counter" ||
              (sub.type === "do_damage" && sub.endRunAfterDamage)
            )
              expect(line, label).toMatch(
                de ? /beende den Run/iu : /mettez fin au piratage/iu,
              );
            if (sub.type === "end_the_run_if_runner_icebreaker_counter")
              expect(line, label).toMatch(
                de
                  ? /falls .*Icebreaker .*RIP-Marker/u
                  : /si .*brise-glace .*pion RIP/u,
              );
            if (sub.type === "do_damage") {
              expect(line, label).toMatch(de ? /Verursache/u : /Infligez/u);
              if (sub.damagePerRunnerIcebreakerCounter === "rip")
                expect(line, label).toMatch(
                  de
                    ? /pro RIP-Marker auf Icebreakern/u
                    : /par pion RIP sur les brise-glaces/u,
                );
            }
            if (sub.type === "set_run_rip_break_subroutine_cost_modifier") {
              expect(line, label).toMatch(
                de ? /Brechen jeder Subroutine/u : /neutraliser une routine/u,
              );
              expect(line, label).toMatch(
                de ? /solange .*RIP-Marker/u : /tant qu.*pion RIP/u,
              );
            }
          });
        }
      }
    },
  );

  it("keeps the optional HQ permission and the cost per breaker use in Chrysalid Matrix", () => {
    const cards = createRuntimeCardsById();
    const vault = cards[1003]!.localizations;
    expect(vault?.de?.rulesText).toMatch(
      /Du darfst .*Operationen wie aus dem HQ spielen/u,
    );
    expect(vault?.fr?.rulesText).toMatch(
      /Vous pouvez jouer .*opération .*dans le HQ/u,
    );
    const jest = cards[1040]!.localizations;
    expect(jest?.de?.rulesText).toMatch(
      /Jeder Einsatz .*einer oder mehrerer Subroutinen .*kostet zusätzlich \[X\]/u,
    );
    expect(jest?.fr?.rulesText).toMatch(
      /Chaque utilisation .*une ou plusieurs routines .*coûte \[X\] de plus/u,
    );
  });

  it("accepts an explicitly bound localized self-reference while rejecting unrelated names", () => {
    const source = {
      definitionId: 104,
      title: "Corporate Guard(R) Temps",
      localizedTitle: "Corporate Guard®-Zeitarbeiter",
      englishRulesText: "Pay [X] when you play Corporate Guard(R) Temps.",
    };
    expect(
      cardRuleTranslationIssues(
        source,
        "Zahle beim Ausspielen von Corporate Guard®-Zeitarbeiter [X].",
      ),
    ).toEqual([]);
    expect(
      cardRuleTranslationIssues(
        source,
        "Zahle beim Ausspielen von Mietkaufvertrag [X].",
      ),
    ).toEqual([expect.objectContaining({ code: "card_title_changed" })]);
    const { localizedTitle, ...unbound } = source;
    expect(
      cardRuleTranslationIssues(
        unbound,
        `Zahle beim Ausspielen von ${localizedTitle} [X].`,
      ),
    ).toEqual([expect.objectContaining({ code: "card_title_changed" })]);
  });
  it("keeps every partial catalog scoped to its product set", () => {
    for (const [setId, catalogs] of Object.entries(
      CARD_RULE_TRANSLATION_SET_CATALOGS,
    )) {
      for (const [locale, catalog] of Object.entries(catalogs)) {
        for (const definitionId of Object.keys(catalog)) {
          expect(
            expectedIds[setId as keyof typeof expectedIds].has(
              Number(definitionId),
            ),
            `${locale}:${definitionId} must belong to ${setId}`,
          ).toBe(true);
        }
      }
    }
  });

  it("reports the current confirmed coverage without counting fallback text", () => {
    expect(cardRuleTranslationCoverage()).toEqual({
      de: 582,
      fr: 582,
    });
  });

  it("uses explicit French Classic CardSpecs without changing rule tokens", () => {
    const cards = createRuntimeCardsById();
    const frenchCatalog = CARD_RULE_TRANSLATION_SET_CATALOGS.classic.fr;
    for (const id of CLASSIC_CARD_IDS) {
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
      expect(
        canonical!.rulesText.split("\n").filter((line) => line.startsWith("*")),
        String(id),
      ).toHaveLength((card.text.match(/\*/g) ?? []).length);
    }
  });

  it("resolves Classic preview and tooltip text only for the selected visible card", () => {
    const card = createRuntimeCardsById()[8]!;
    if (!card.localizations?.fr) throw Error("Missing French Theorem Proof");
    const presentations = {
      8: { title: card.title, localizations: card.localizations },
    };
    expect(
      resolveCardDisplayText(8, card.title, card.text, "fr", presentations),
    ).toEqual({
      title: "Démonstration de théorème",
      rulesText: CARD_RULE_TRANSLATION_SET_CATALOGS.classic.fr[8],
    });
    expect(
      resolveCardDisplayText(8, card.title, card.text, "en", presentations),
    ).toEqual({ title: "Theorem Proof", rulesText: card.text });
    expect(
      resolveCardDisplayText(8, card.title, card.text, "de", presentations)
        .title,
    ).toBe("Theorembeweis");
    expect(
      resolveCardDisplayText(undefined, "", "", "fr", presentations),
    ).toEqual({ title: "", rulesText: "" });
  });

  it("provides unique French titles and canonical rules for all six sets", () => {
    expect(additionalFr).toEqual({});
    const sets = new Set([
      "originalset-v1",
      "classic",
      "proteus",
      "repeat-intrusion-patterns",
      "chrysalid-matrix",
      "maintenance-window",
    ]);
    const cards = Object.values(createRuntimeCardsById()).filter((card) =>
      sets.has(card.setId),
    );
    expect(cards).toHaveLength(976);
    const titles = new Map<string, number>();
    for (const card of cards) {
      const id = card.catalogCardId;
      const french = card.localizations?.fr;
      if (!french?.title.trim() || !french.rulesText.trim())
        throw Error("Missing French card " + id);
      const key = french.title
        .normalize("NFD")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
      expect(titles.get(key), french.title + " #" + id).toBeUndefined();
      titles.set(key, id);
      expect(
        cardRulesText({
          definitionId: card.catalogCardId,
          englishRulesText: card.text,
          locale: "fr",
          localizations: card.localizations,
        }),
      ).toBe(french.rulesText);
    }
  });

  it("resolves all Chrysalid Matrix cards from their canonical French CardSpecs", () => {
    const cards = Object.values(createRuntimeCardsById());
    const chrysalid = cards.filter((card) => card.setId === "chrysalid-matrix");
    expect(
      chrysalid.map((card) => card.catalogCardId).sort((a, b) => a - b),
    ).toEqual(Array.from({ length: 74 }, (_, offset) => 1001 + offset));

    const normalized = (title: string) =>
      title
        .normalize("NFD")
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");

    for (const card of chrysalid) {
      const id = card.catalogCardId;
      const french = card.localizations?.fr;
      expect(additionalFr).not.toHaveProperty(String(id));
      expect(french?.title?.trim(), String(id)).toBeTruthy();
      expect(french?.rulesText?.trim(), String(id)).toBeTruthy();
      expect(
        cardRulesText({
          definitionId: id,
          englishRulesText: card.text,
          locale: "fr",
          localizations: card.localizations,
        }),
        String(id),
      ).toBe(french?.rulesText);
      const collisions = cards.filter(
        (other) =>
          other.catalogCardId !== id &&
          normalized(other.localizations?.fr?.title ?? other.title) ===
            normalized(french!.title!),
      );
      expect(
        collisions.map((other) => other.catalogCardId),
        french?.title,
      ).toEqual([]);
    }
  });

  it("resolves each translated card to the current text in the selected language", () => {
    const cards = createRuntimeCardsById();
    for (const catalogs of Object.values(CARD_RULE_TRANSLATION_SET_CATALOGS)) {
      for (const [locale, catalog] of Object.entries(catalogs)) {
        for (const [id, translation] of Object.entries(catalog)) {
          expect(
            cardRulesText({
              definitionId: Number(id),
              englishRulesText: cards[id]!.text,
              locale,
            }),
            `${locale}:${id}`,
          ).toBe(translation);
        }
      }
    }
  });

  it("covers every product-set card exactly once in every translated locale", () => {
    for (const [setId, catalogs] of Object.entries(
      CARD_RULE_TRANSLATION_SET_CATALOGS,
    )) {
      const expected = [...expectedIds[setId as keyof typeof expectedIds]].sort(
        (a, b) => a - b,
      );
      for (const [locale, catalog] of Object.entries(catalogs)) {
        expect(
          Object.keys(catalog)
            .map(Number)
            .sort((a, b) => a - b),
          `${locale}:${setId} must cover the complete product set`,
        ).toEqual(expected);
      }
    }
  });

  it("binds canonical translations exactly and preserves original tokens in older catalogs", () => {
    const cardsById = createRuntimeCardsById();
    for (const catalogs of Object.values(CARD_RULE_TRANSLATION_SET_CATALOGS)) {
      for (const [locale, catalog] of Object.entries(catalogs)) {
        for (const [definitionId, translation] of Object.entries(catalog)) {
          const card = cardsById[definitionId];
          expect(
            card,
            `${definitionId} must exist in the runtime catalog`,
          ).toBeDefined();
          if (!card) throw new Error(`Missing runtime card ${definitionId}.`);
          const canonicalText =
            card.localizations?.[locale as CardRuleTranslationLocale]
              ?.rulesText;
          if (canonicalText !== undefined) {
            expect(
              translation,
              `${locale}:${definitionId} must match its canonical CardSpec text`,
            ).toBe(canonicalText);
            continue;
          }
          expect(
            cardRuleTranslationIssues(
              {
                definitionId: Number(definitionId),
                title: card.title,
                englishRulesText: card.text,
              },
              translation,
            ),
            `${locale}:${definitionId}`,
          ).toEqual([]);
        }
      }
    }
  });
});
