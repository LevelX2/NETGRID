import { getPlayerView } from "../../../packages/engine/src/index";
import { choiceOptionPresentationLabel } from "./action-board/choice-option";
import { choicePromptPresentationLabel } from "./action-board/choice-prompt";
import {
  apply,
  setCardCounterForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { expect, it } from "vitest";
import { chroniclePerspectives } from "../../../tests/project-lion/schlaghund-chronicle";
import {
  markerFixture,
  start,
  answer,
} from "../../../tests/project-lion/marker-fixture";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { markupText } from "../test-utils/markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

function renderedChronicleText(
  events: PublicGameEvent[],
  side: Side,
  locale: keyof typeof messages,
  detailMode: "simple" | "full",
  cards: Record<number, { title: string; type: string }>,
) {
  return markupText(
    renderToStaticMarkup(
      <IntlProvider
        locale={locale}
        messages={messages[locale]}
        timeZone="UTC"
        onError={(error) => {
          throw error;
        }}
      >
        <ChroniclePanel
          events={events}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={cards}
          displayMode="text-card"
          detailMode={detailMode}
          cardLanguage="en"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    ),
  );
}

const cards = {
  64: { title: "Please Don't Choke Anyone", type: "agenda" },
  342: { title: "Lifesaver Nanosurgeons", type: "hardware" },
  340: { title: "Green Knight Surge Buffers", type: "hardware" },
  439: { title: "Cerberus", type: "ice" },
  467: { title: "Mastiff", type: "ice" },
  724: { title: "Emergency Mandate", type: "agenda" },
  525: { title: "City Surveillance", type: "asset" },
  732: { title: "All-Night Pharmacy", type: "resource" },
};
it("sacrifices the protection, not the marker source", () => {
  const window = start(
    markerFixture({ kind: "mastiff", hardware: 342, count: 1 }),
  );
  const hit = answer(window, "use");
  for (const events of chroniclePerspectives(
    hit,
    window.eventLog.length,
    "runner",
  )) {
    const text = renderedChronicleText(events, "runner", "de", "full", cards);
    expect(text).toContain("Lifesaver Nanosurgeons wurde getrasht");
    expect(text).not.toContain("Mastiff wurde getrasht");
    expect(text).toContain("0 Schaden");
  }
});

const cases = () => {
  const full = start(
    markerFixture({ kind: "mastiff", hardware: 342, count: 1 }),
  );
  const part = start(markerFixture({ hand: 5, hardware: 340, count: 1 }));
  const pass = start(markerFixture({ kind: "mastiff", hardware: 342 }));
  const first = answer(pass, "pass");
  const decline = answer(first, "decline");
  const pdca = start(markerFixture({ kind: "mastiff", count: 1, agendas: [64], hardware: 342 }));
  const corp = answer(pdca, "pass");
  const direct = start(markerFixture({ count: 1, agendas: [64] }));
  const partial = answer(start(markerFixture({ count: 1, agendas: [64], hardware: 340 })), "use");
  const triple = markerFixture({ copies: 0, count: 2, hand: 5 });
  setCardCounterForTest(triple, triple.runner.identity, "mastiff", 1);
  const mixed = markerFixture({ copies: 0, count: 1, hand: 5 });
  setCardCounterForTest(mixed, mixed.runner.identity, "mastiff", 1);
  return {
    full: answer(full, "use"),
    part: answer(part, "use"),
    first,
    decline,
    draw: answer(first, "draw"),
    lethal: answer(decline, "pass"),
    pdcaDirect: direct,
    pdcaAfterProtection: partial,
    pdcaPass: answer(corp, corp.pendingChoice!.options[0]!.id),
    pdcaPartial: answer(direct, direct.pendingChoice!.options[1]!.id),
    pdca: answer(corp, corp.pendingChoice!.options[1]!.id),
    mixAgain: answer(start(triple), "marker_cerberus"),
    mixReverse: answer(start(mixed), "marker_mastiff"),
    mixOrder: start(mixed),
    mix: answer(start(mixed), "marker_cerberus"),
    tag: answer(
      answer(
        start(markerFixture({ hand: 4, tax: true, agendas: [724], copies: 2 })),
        "draw",
      ),
      "take_tag",
    ),
    tagLethal: answer(
      answer(
        start(markerFixture({ hand: 2, tax: true, agendas: [724], copies: 2 })),
        "draw",
      ),
      "take_tag",
    ),
  };
};
const outcomes = cases();
it.each(["de", "en", "fr"] as const)("names both public marker options in %s", locale => {
  const view = getPlayerView(outcomes.mixOrder, "corp");
  const choice = view.pendingChoice!;
  expect(choicePromptPresentationLabel(choice, locale, cards)).toContain({
    de: "Welcher Marker", en: "Which run-start counter", fr: "Quel pion",
  }[locale]);
  const labels = choice.options.map(option => choiceOptionPresentationLabel(choice, option, locale, cards, view));
  expect(labels).toContainEqual(expect.stringMatching(locale === "fr" ? /Cerbère · 2 / : /Cerberus · 2 /));
  expect(labels).toContainEqual(expect.stringMatching(locale === "fr" ? /Molosse · 1 / : /Mastiff · 1 /));
});
for (const side of ["runner", "corp"] as const)
  for (const locale of ["de", "en", "fr"] as const)
    for (const mode of ["simple", "full"] as const) {
      it(`renders marker packets in live and replay for ${side} ${locale} ${mode}`, () => {
        for (const [key, state] of Object.entries(outcomes)) {
          const versions = chroniclePerspectives(
            state,
            state.eventLog.length - 1,
            side,
          );
          const texts = versions.map((events) =>
            renderedChronicleText(events, side, locale, mode, cards),
          );
          const text = texts[0]!;
          const [net, core] = {
            de: ["Netzwerkschaden", "Hirnschaden"],
            en: ["net damage", "core damage"],
            fr: ["dégâts réseau", "dégâts cérébraux"],
          }[locale];
          const receipt = state.eventLog.at(-1)!.publicPayload;
          expect(texts[1]).toEqual(text);
          if (key === "tag" || key === "tagLethal") {
            expect(text).toContain("Emergency Mandate");
            expect(text).toContain("2 " + net);
            expect(text).not.toContain("Cerberus");
            expect(receipt.cardsTrashed).toBe(key === "tag" ? 2 : 1);
            if (key === "tagLethal") expect(text).toMatch(/flatlin/i);
            else expect(text).not.toMatch(/flatlin/i);
          } else if (key === "full" || key === "part") {
            const hardware =
              key === "full" ? cards[342].title : cards[340].title;
            const source = key === "full" ? "Mastiff" : "Cerberus";
            const verb = {
              de: "wurde getrasht",
              en: "was trashed",
              fr: "a été effacé",
            }[locale];
            expect(text.split(hardware + " " + verb)).toHaveLength(
              key === "full" ? 2 : 1,
            );
            expect(text).not.toContain(source + " " + verb);
            expect(text).toContain(source);
            expect(text).toContain(key === "full" ? "0 " + core : "1 " + net);
            expect(receipt.damageProtectionDefinitionId).toBe(
              key === "full" ? 342 : 340,
            );
            expect(
              state.runner.heap.filter(
                (id) => state.cardInstances[id]!.definitionId === 342,
              ),
            ).toHaveLength(key === "full" ? 1 : 0);
            if (key === "part")
              expect(
                state.runner.rig.hardware.some(
                  (id) => state.cardInstances[id]!.definitionId === 340,
                ),
              ).toBe(true);
          } else if (key === "decline" || key === "draw") {
            expect(text).toContain("All-Night Pharmacy");
            expect(text).not.toContain("0 " + core);
            expect(receipt.damageAmount).toBeUndefined();
            expect(state.runner.grip).toHaveLength(key === "draw" ? 1 : 0);
            expect(text).toContain(
              key === "draw"
                ? {
                    de: "1 Karte gezogen",
                    en: "drew 1 card",
                    fr: "a pioché 1 carte",
                  }[locale]
                : { de: "verzichtet", en: "declined", fr: "renonce" }[locale],
            );
          } else if (key === "pdcaDirect" || key === "pdcaAfterProtection") {
            expect(text).toContain("Cerberus");
            expect(text).toContain("Please Don't Choke Anyone");
            expect(text).toContain("PDCA");
            expect(text).toContain((key === "pdcaDirect" ? "2 " : "1 ") + net);
          } else if (key === "pdcaPass") {
            expect(text).toContain("Mastiff");
            expect(text).toContain("1 " + core);
            expect(text).not.toContain("PDCA");
          } else if (key === "pdcaPartial") {
            expect(text).toContain("Cerberus");
            expect(text).toContain("1 " + net);
            expect(text).toContain("PDCA");
            expect(receipt.cardsTrashed).toBe(1);
          } else if (key === "pdca") {
            expect(text).toContain("Mastiff");
            expect(text).toContain("Please Don't Choke Anyone");
            expect(text).toContain("PDCA");
            expect(text).toContain("0 " + core);
            expect(text).not.toContain("All-Night Pharmacy");
          } else if (key === "mixOrder") {
            expect(text).toContain({ de: "Reihenfolge", en: "order", fr: "ordre" }[locale]);
            expect(receipt.damageAmount).toBeUndefined();
          } else if (key === "mixAgain") {
            expect(text).toContain({ de: "Reihenfolge", en: "order", fr: "ordre" }[locale]);
            expect(text).toContain("Cerberus");
            expect(text).toContain("2 " + net);
            expect(receipt.damageAmount).toBe(2);
          } else if (key === "mix" || key === "mixReverse") {
            expect(receipt.resolvedEffects?.map(e => e.sourceDefinitionId)).toEqual(
              key === "mix" ? [439, 467] : [467, 439],
            );
            // ChroniclePanel renders newest first. Read the packets bottom-up.
            expect(text.indexOf("Cerberus") > text.indexOf("Mastiff")).toBe(key === "mix");
            expect(text).toContain("Cerberus");
            expect(text).toContain("Mastiff");
            expect(text).toContain("2 " + net);
            expect(text).toContain("1 " + core);
            expect(text).not.toContain("3 " + core);
            expect(state.runner.grip).toHaveLength(2);
          } else {
            expect(text).toContain("Mastiff");
            expect(receipt.damageAmount).toBe(1);
            expect(receipt.cardsTrashed).toBe(key === "lethal" ? 0 : 1);
            if (key === "lethal") {
              expect(text).toMatch(/flatlin/i);
              expect(state.winner).toBe("corp");
            } else expect(text).toContain("1 " + core);
          }
        }
      });
    }

it("renders both taxed tag hits and the intervening pharmacy in live and replay", () => {
  const initial = markerFixture({
    hand: 2,
    count: 0,
    ice: false,
    tax: true,
    agendas: [724, 724],
  });
  const first = answer(
    apply(initial, "runner", (a) => a.type === "draw_card"),
    "take_tag",
  );
  const end = answer(answer(first, "draw"), "pay_credit");
  for (const side of ["runner", "corp"] as const)
    for (const locale of ["de", "en", "fr"] as const)
      for (const mode of ["simple", "full"] as const) {
        const texts = chroniclePerspectives(
          end,
          initial.eventLog.length,
          side,
        ).map((events) =>
          renderedChronicleText(events, side, locale, mode, cards),
        );
        expect(texts[0]).toBe(texts[1]);
        const text = texts[0]!;
        expect(text.split("Emergency Mandate")).toHaveLength(3);
        expect(text.split("Emergency Mandate")[1]).toContain(
          "All-Night Pharmacy",
        );
        if (locale === "en" && side === "runner") {
          expect(text).toContain("paid 1, received 0 tags");
          expect(text).toContain("paid 0, received 1 tag");
        }
        expect(text).toContain("All-Night Pharmacy");
        expect(text).toContain("Emergency Mandate");
        expect(text).toContain("City Surveillance");
        expect(text).not.toMatch(/flatlin|tagReturn|receiptPublished/i);
      }
});
