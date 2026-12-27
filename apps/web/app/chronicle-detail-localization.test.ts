import { chronicleCorpusTitles, testCardTitle } from "../../../tests/fixtures/card-title";
import { createTranslator } from "use-intl/core";
import { describe, expect, it } from "vitest";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import corpus from "./__fixtures__/chronicle-localization-corpus.json";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleContext,
  type ChronicleTranslate,
} from "./chronicle";
import type { PublicCardPresentationsById } from "./public-card-presentation";

const catalogs = corpus.catalogs as unknown as PublicCardPresentationsById[];
const locales = { de, en, fr };
type Locale = keyof typeof locales;

function translator(locale: Locale): ChronicleTranslate {
  return createTranslator({
    locale,
    messages: locales[locale],
    namespace: "Chronicle",
    onError: (error) => {
      throw error;
    },
  }) as unknown as ChronicleTranslate;
}

function example(id: number, override?: Record<string, unknown>) {
  const row = corpus.cases.find((row) => row.id === id)!;
  const event: PublicGameEvent = {
    eventId: id,
    type: row.payload.actionType,
    stateVersionBefore: 1,
    stateVersionAfter: 2,
    publicPayload: {
      ...row.payload,
      ...override,
    } as PublicGameEvent["publicPayload"],
  };
  return { row, event };
}

function render(id: number, locale: Locale, override?: Record<string, unknown>) {
  const { row, event } = example(id, override);
  const before = structuredClone(event);
  const translate = translator(locale);
  const cardPresentationsById = {
    ...chronicleCorpusTitles(locale),
    ...catalogs[row.catalog],
  };
  const side = row.side as Side;
  const items = row.kind === "event"
    ? [formatChronicleEvent(event, side, {
        ...row.context,
        cardPresentationsById,
        translate,
      } as Omit<ChronicleContext, "side">)]
    : formatChronicleEffectItems(event, side, cardPresentationsById, translate);
  expect(event).toEqual(before);
  return items;
}

describe.each(Object.keys(locales) as Locale[])(
  "chronicle detail corpus in %s",
  (locale) => {
    it.each(corpus.cases)("$id: $name ($kind)", ({ id }) => {
      const items = render(id, locale);
      for (const item of items) {
        if (locale !== "de")
          expect(
            [item.title, item.description, item.groupLabel, ...item.chips].join(
              " ",
            ),
          ).not.toMatch(
            /\b(?:Zug|übrig|gewürfelt|beiseitegelegt|bezahlt|verhindert|aufgelöst|getrasht|Stärke|Schaden|Auswahl|Aktionen)\b/,
          );
        expect(item.title).not.toMatch(/Chronicle\.|\[missing|undefined|NaN/);
        if (item.visibility === "redacted") {
          expect(item.cardDefinitionId).toBeUndefined();
          expect(item.cardTitle).toBeUndefined();
          expect(item.cardText).toBeUndefined();
          expect(item.cardDetailLines).toEqual([]);
        }
      }
    });

    it("keeps the trace outcome and the Highlighter access positions", () => {
      const t = translator(locale);
      const [hit] = render(358, locale);
      expect(hit?.cardTitle).toBe(testCardTitle(440, locale));
      expect(hit?.title).toContain(t("details.traceHardwareNone"));
      expect(hit?.title).toContain(t("details.runCreditRepaymentDamage", { amount: 2 }));
      for (const [id, number] of [[417, 1], [418, 2]] as const) {
        const [access] = render(id, locale);
        expect(access?.title).toContain(t("access.cardPosition", { number, total: 3 }));
        expect(access?.description).toContain(
          t("details.highlighterAccess", { counters: 3, number, total: 3 }),
        );
      }
    });

    it("retains the actual choice, rolls and remaining dice", () => {
      const item = render(144, locale)[0]!;
      expect(item.title).toContain("1");
      expect(item.title).toContain("2");
      expect(item.description).toContain("4,5");
      const partial = render(144, locale, {
        randomDiceLoopComplete: false,
        randomDiceLoopRemainingDice: 1,
      })[0]!;
      expect(partial.description).toContain("1");
      expect(partial.description).not.toBe(item.description);
    });

    it("distinguishes failed Blink, all-subroutine breaks and their run outcome", () => {
      const item = render(218, locale)[0]!;
      expect(item.title).toContain("Dropp");
      expect(item.title).toContain("Banpei");
      expect(item.title).toContain(
        ["Run beendet", "ended the run", "piratage terminé"][
          Object.keys(locales).indexOf(locale)
        ],
      );
      const failure = render(217, locale)[0]!;
      expect(failure.title).toContain(
        ["nicht gebrochen", "failed to break", "échec de Blink"][
          Object.keys(locales).indexOf(locale)
        ],
      );
      expect(failure.description).toContain("2");
    });

    it("reports Gypsy's revealed cards and the agenda destination", () => {
      const item = render(155, locale)[0]!;
      expect(item.title).toContain("Simple Agenda");
      expect(item.title).toContain(locale === "fr" ? "QG" : "HQ");
      expect(item.description).toContain("Simple Economy Operation");
      expect(item.description).toContain("Simple Barrier ICE");
      expect(item.description).toContain("2");
    });

    it("assigns original, prevented and final damage to the correct roles", () => {
      const t = translator(locale);
      const [item] = render(168, locale);
      // The fixture is Bug Zapper's first routine: Shield prevents two of
      // three net damage, so the Runner actually suffers one.
      expect(item).toMatchObject({
        visibility: "public",
        category: "danger",
        cardDefinitionId: 70,
        cardTitle: "Bug Zapper",
        title: t("details.subroutinePrevented", {
          source: "Bug Zapper",
          number: 1,
          original: 3,
          prevention: "Shield",
          prevented: 2,
          amount: 1,
          damage: t("damageType.net"),
        }),
      });
    });

    it("distinguishes a redirect, an open choice and a declined redirect", () => {
      const redirected = render(61, locale)[0]!;
      expect(redirected.title).toContain(`${translator(locale)("server.remote")} 1`);
      expect(redirected.title).toContain("2");
      expect(render(63, locale)[0]!.title).not.toBe(redirected.title);
      expect(render(67, locale)[0]!.title).not.toBe(redirected.title);
    });

    it.each([1, 3])(
      "reports %i performed draws when five were planned",
      (amount) => {
        const row = corpus.cases.find((entry) => entry.id === 257)!;
        const item = render(257, locale, {
          drawnCount: amount,
          resolvedEffects: row.payload.resolvedEffects!.map((effect) => ({
            ...effect,
            amount,
          })),
        })[0]!;
        expect(item.title).toContain(String(amount));
        expect(item.title).not.toContain("5");
      },
    );

    it("names cards from the public outcome even without a catalog entry", () => {
      for (const [id, title] of [
        [41, "Strategic Planning Group"],
        [98, "Bioweapons Engineering"],
        [112, "Worm"],
        [113, "Worm"],
        [151, "Weather-to-Finance Pipe"],
        [252, "Jack 'n' Joe"],
        [340, "Jackhammer"],
      ] as const) {
        const [item] = render(id, locale);
        expect(item!.title, `Case ${id}`).toContain(title);
        expect(item!.title, `Case ${id}`).not.toContain(
          locales[locale].Chronicle.card.unknown,
        );
      }
    });

    it("shows the prevention source and its trash once", () => {
      const [item] = render(261, locale, { trashedCardTitle: "Fall Guy" });
      expect(item).toMatchObject({
        cardDefinitionId: 373,
        cardTitle: "Fall Guy",
      });
      expect(item!.title).toContain("Fall Guy");
      expect(item!.title).not.toContain("City Surveillance");
      expect(item!.description?.match(/Fall Guy/g)).toHaveLength(1);
    });

    it("shows the stack shuffle once", () => {
      const [item] = render(345, locale);
      expect(item!.description).toBe(
        locales[locale].Chronicle.details.stackShuffled,
      );
    });

    it("keeps damage visible without disclosing an unconfirmed access source", () => {
      const { event } = example(416);
      const formats = [render(416, locale)];
      if (locale === "de") formats.push(formatChronicleEffectItems(event, "runner"));
      for (const items of formats) {
        expect(items).toHaveLength(1);
        expect(items[0]).toMatchObject({ visibility: "redacted", category: "danger" });
        expect(items[0]?.title).toContain("1");
        expect(items[0]?.cardDefinitionId).toBeUndefined();
        expect(JSON.stringify(items)).not.toContain("Bel-Digmo");
      }
    });

    it("does not turn hidden card identities into public prose", () => {
      for (const id of [399, 400]) {
        const text = JSON.stringify(render(id, locale));
        expect(text).not.toMatch(
          /Secret Region|Runner Secret|Jackhammer|Simple Agenda|secret_region|runner_secret/,
        );
      }
      expect(JSON.stringify(render(404, locale))).not.toContain(
        "runner_grip_secret",
      );
    });

    it("preserves economy, MU, trace locks and installed-target details", () => {
      const cases: Array<[number, string[]]> = [
        [133, ["Simple Decoder", "4/4", "1"]],
        [197, ["Coyote", "HQ", "2"]],
        [215, ["0", "3", "6"]],
        [360, ["2", "1", testCardTitle(537, locale)]],
        [381, ["Garbage", "Highlighter", "2", "1"]],
        [421, ["2", "1", "Pattel"]],
      ];
      for (const [id, facts] of cases)
        for (const fact of facts)
          expect(
            JSON.stringify(render(id, locale)),
            `${id}: ${fact}`,
          ).toContain(fact);
    });
  },
);
