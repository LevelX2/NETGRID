import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { markupText, markupAttributes } from "../test-utils/markup";
import { expectDeckAndGameSetSymbols } from "../test-utils/printed-card-face";
import { testCardTitle } from "../../../tests/fixtures/card-title";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import { createRuntimeCardsById } from "@netgrid/catalog";
import {
  chrysalidMatrixCardImageData,
  repeatIntrusionPatternsCardImageData,
} from "@netgrid/runtime-data/display-assets";
import type { GameState } from "@netgrid/shared";
import { toPublicEventForSide } from "../../../packages/engine/src/game/view/public-event-view";
import {
  moveRunnerCardCopyToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "@netgrid/shared";
import { getLegalActions } from "../../../packages/engine/src/index";
import {
  ALL_IDS,
  apply,
  choose,
  encounteredIce,
  installedCorp,
  installedRunner,
  moveCorpCardToHq,
  offer,
  resolveUnopposedIce,
  scoredAgenda,
} from "../../../tests/expansion-import/fixture";
import { CardSetPicker } from "../features/cards/CardSetPicker";
import { CardView } from "../features/cards/CardView";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { DeckCardThumb } from "../features/decks/DeckCardThumb";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { fullCardImageAsset } from "./card-image-manifest";

const messages = { de, en, fr };
const catalog = createRuntimeCardsById();
const details = Object.fromEntries(
  Object.values(catalog).map((c) => {
    return [
      c.catalogCardId,
      {
        catalogCardId: c.catalogCardId,
        title: c.title,
        side: c.side,
        type: c.type,
        subtypes: c.subtypes,
        setId: c.setId,
        setName: c.setName,
        collectorNumber: c.collectorNumber,
        text: c.text,
        numeric: c.numeric,
        localizations: c.localizations,
      },
    ];
  }),
) as ComponentProps<typeof ChroniclePanel>["cardDetailsById"];

const renamedGermanChronicleTitles: Partial<Record<number, string>> = {
  1119: "Elektrischer Stolperdraht",
  1126: "Legionär",
  1133: "Vorhängeschloss",
  1139: "Schönling",
  1153: "Kurzer Entwicklungszyklus",
  1182: "Code-Net™-Prototyp",
  1183: "Verschlüsselungsalgorithmus",
  1215: "Bio-Status-Implantate",
};

function expectedChronicleTitle(id: number, locale: keyof typeof messages) {
  const approved =
    locale === "de" ? renamedGermanChronicleTitles[id] : undefined;
  return approved ?? testCardTitle(id, locale);
}

type Example = { id: number; before: GameState; after: GameState };
function nativeExample(id: number, drawAmount = 5): Example {
  if ([1023, 1119, 1126, 1133, 1139].includes(id)) {
    const f = encounteredIce(
      id as 1023 | 1119 | 1126 | 1133 | 1139,
      id === 1139 ? [226] : [],
    );
    return { id, before: f.state, after: resolveUnopposedIce(f.state) };
  }
  if (id === 1102 || id === 1108) {
    const f = scoredAgenda(id);
    return {
      id,
      before: f.before,
      after: id === 1108 ? choose(f.state, `draw_${drawAmount}`) : f.state,
    };
  }
  if (id === 1153) {
    const f = installedCorp(1164);
    moveCorpCardToHq(f.state, id);
    const before = structuredClone(f.state);
    return {
      id,
      before,
      after: apply(before, offer(before, "corp", "play_operation", id)),
    };
  }
  if (id === 1164) {
    const f = installedCorp(1164);
    let after = apply(f.state, offer(f.state, "corp", "advance_card", id));
    after = apply(after, offer(after, "corp", "rez_card", id));
    after = apply(after, offer(after, "corp", "activated_card_ability", id));
    return { id, before: f.before, after };
  }
  const f = installedRunner(id as 1182 | 1183 | 1188 | 1215);
  if (id === 1215)
    return {
      id,
      before: f.before,
      after: apply(
        f.state,
        offer(f.state, "runner", "activated_card_ability", id),
      ),
    };
  if (id === 1188)
    return {
      id,
      before: f.before,
      after: apply(
        f.state,
        getLegalActions(f.state, "runner").find(
          (action) =>
            action.type === "start_run" && action.payload?.serverId === "rd",
        )!,
      ),
    };
  return { id, before: f.before, after: f.state };
}

function renderChronicle(
  example: Example,
  side: "corp" | "runner",
  locale: keyof typeof messages,
) {
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="Europe/Berlin"
    >
      <ChroniclePanel
        events={example.after.eventLog
          .slice(example.before.eventLog.length)
          .map((event) => toPublicEventForSide(event, side))}
        side={side}
        cardDetailsById={details}
        cardLanguage={locale}
        displayMode="text-card"
        detailMode="full"
        onFocusCard={() => {}}
      />
    </IntlProvider>,
  );
}

describe("imported expansion presentation", () => {
  it.each(["de", "en", "fr"] as const)(
    "shows both sets in the real shared picker in %s",
    (locale) => {
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages[locale]}>
          <CardSetPicker
            selection={{
              "originalset-v1": true,
              "chrysalid-matrix": true,
              "repeat-intrusion-patterns": false,
            }}
            variant="compact"
            testIdPrefix="expansion"
            onSelectionChange={() => {}}
          />
        </IntlProvider>,
      );
      const inputs = (
        nodes: DefaultTreeAdapterTypes.ChildNode[],
      ): DefaultTreeAdapterTypes.Element[] =>
        nodes.flatMap((node) =>
          "tagName" in node
            ? [
                ...(node.tagName === "input" ? [node] : []),
                ...inputs(node.childNodes),
              ]
            : [],
        );
      const controls = inputs(parseFragment(html).childNodes);
      for (const [setId, name, checked] of [
        ["chrysalid-matrix", "Chrysalid Matrix", true],
        ["repeat-intrusion-patterns", "Repeat Intrusion Patterns", false],
      ] as const) {
        expect(markupText(html)).toContain(name);
        const option = controls.find((node) =>
          node.attrs.some(
            ({ name, value }) =>
              name === "data-testid" && value === `expansion-${setId}`,
          ),
        );
        expect(option?.attrs.find((a) => a.name === "type")?.value).toBe(
          "checkbox",
        );
        expect(option?.attrs.some((a) => a.name === "checked")).toBe(checked);
        expect(option?.attrs.some((a) => a.name === "disabled")).toBe(false);
      }
    },
  );

  it.each(ALL_IDS)(
    "renders native card %s events from both player views in DE/EN/FR",
    (id) => {
      const example = nativeExample(id);
      for (const side of ["corp", "runner"] as const)
        for (const locale of ["de", "en", "fr"] as const) {
          const html = renderChronicle(example, side, locale);
          expect(html).toContain(expectedChronicleTitle(id, locale));
          expect(html).not.toContain("UNKNOWN_FUNCTION");
          expect(html).not.toContain("MISSING_MESSAGE");
        }
    },
  );

  it.each([0, 1, 2, 3, 4, 5])(
    "renders Research Technology's actual draw result %s in every view and locale",
    (count) => {
      const example = nativeExample(1108, count);
      for (const side of ["corp", "runner"] as const)
        for (const locale of ["de", "en", "fr"] as const) {
          const html = renderChronicle(example, side, locale);
          expect(html).toContain(expectedChronicleTitle(1108, locale));
          expect(html).toContain(String(count));
        }
    },
  );

  it.each([1182, 226])(
    "renders Code-Net's selection, protected program %s and return to hand in every view and locale",
    (targetDefinitionId) => {
      const f = encounteredIce(1139, [1182, 226]);
      const before = f.state;
      const source = before.runner.rig.programs.find(
        (id) => before.cardInstances[id]!.definitionId === 1182,
      )!;
      const target = before.runner.rig.programs.find(
        (id) => before.cardInstances[id]!.definitionId === targetDefinitionId,
      )!;
      let after = apply(before, offer(before, "runner", "continue_run"));
      const selected = after.pendingChoice!.options.find((option) =>
        JSON.stringify(option).includes(target),
      )!;
      after = choose(after, selected.id);
      const prevention = after.pendingChoice!.options.find((option) =>
        JSON.stringify(option).includes(source),
      )!;
      after = choose(after, prevention.id);
      after = choose(after, target);
      for (const side of ["corp", "runner"] as const)
        for (const locale of ["de", "en", "fr"] as const) {
          const html = renderChronicle(
            { id: 1182, before, after },
            side,
            locale,
          );
          expect(html).toContain(expectedChronicleTitle(1182, locale));
          expect(html).toContain(expectedChronicleTitle(1139, locale));
          if (targetDefinitionId === 226)
            expect(html).toContain(testCardTitle(226, locale));
        }
    },
  );

  it("renders Encryption Algorithm's base-link activation and printed connection payment in every view and locale", () => {
    const f = encounteredIce(1126, [1183]);
    const before = f.state;
    const source = before.runner.rig.programs.find(
      (id) => before.cardInstances[id]!.definitionId === 1183,
    )!;
    let after = apply(before, offer(before, "runner", "continue_run"));
    after = choose(after, "bid_3");
    const baseLink = after.pendingChoice!.options.find((option) =>
      JSON.stringify(option).includes(source),
    )!;
    after = choose(after, baseLink.id);
    after = choose(after, "bid_2");
    for (const side of ["corp", "runner"] as const)
      for (const locale of ["de", "en", "fr"] as const) {
        const html = renderChronicle({ id: 1183, before, after }, side, locale);
        expect(html).toContain(expectedChronicleTitle(1183, locale));
        expect(html).toContain(expectedChronicleTitle(1126, locale));
      }
  });

  it("shows all three third-wave outcomes from real actions in DE, EN and FR for both sides", () => {
    let state = createGameAfterSetup({
      seed: "rip-third-wave-chronicle",
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: 1167, quantity: 1 },
          { id: 1173, quantity: 1 },
        ],
      },
      runnerDeck: {
        ...DEMO_DECKS.demo_runner_001,
        cards: [
          ...DEMO_DECKS.demo_runner_001.cards,
          { id: 1211, quantity: 1 },
          { id: 1258, quantity: 1 },
        ],
      },
    });
    state = apply(state, offer(state, "corp", "mandatory_draw"));
    state.corp.credits = 20;
    const node = moveCorpCardToHq(state, 1167);
    state = apply(
      state,
      getLegalActions(state, "corp").find(
        (a) =>
          a.source === node &&
          a.type === "install_card" &&
          a.payload?.serverId === "new_remote",
      )!,
    );
    const fort = state.corp.servers.find((s) => s.root.includes(node))!.id;
    const before = structuredClone(state);
    const grid = moveCorpCardToHq(state, 1173);
    state = apply(
      state,
      getLegalActions(state, "corp").find(
        (a) =>
          a.source === grid &&
          a.type === "install_card" &&
          a.payload?.serverId === fort,
      )!,
    );
    state = apply(state, offer(state, "corp", "rez_card", 1167));
    const drawn = state.corp.rd.at(-1)!;
    state = apply(state, offer(state, "corp", "activated_card_ability", 1167));
    expect(state.corp.hq).toContain(drawn);
    state = toRunnerTurnFromCorpMain(state);
    state.runner.credits = 10;
    moveRunnerCardCopyToGrip(state, 1258);
    state = apply(state, offer(state, "runner", "install_card", 1258));
    moveRunnerCardCopyToGrip(state, 1211);
    state = apply(state, offer(state, "runner", "play_event", 1211));
    expect(state.runner.credits).toBe(10);
    for (const side of ["corp", "runner"] as const) {
      for (const locale of ["de", "en", "fr"] as const) {
        const html = renderChronicle(
          { id: 1167, before, after: state },
          side,
          locale,
        );
        const titles =
          locale === "de"
            ? [
                "Externes Forschungszentrum",
                "Stadtnetz von Long Island",
                "Teamarbeit",
              ]
            : locale === "fr"
              ? [
                  "Centre de recherche à distance",
                  "Réseau de Long Island City",
                  "Travail d’équipe",
                ]
              : ["Remote Research Center", "Long Island City Grid", "Teamwork"];
        for (const title of titles) expect(html).toContain(title);
        expect(html).toContain('data-credit-amount="1"');
        expect(html).toContain('data-credit-amount="2"');
        expect(html).toContain(
          {
            de: "Ziehposition: unten in F&amp;E.",
            en: "Draw position: bottom of R&amp;D.",
            fr: "Pioche effectuée sous la R&amp;D.",
          }[locale],
        );
        expect(html).toContain(
          {
            de: "Rezrabatt durch",
            en: "Rez discount from",
            fr: "Réduction du coût de rezz par",
          }[locale],
        );
      }
    }
  });

  // Keep the published faces as a minimum, independently of growing manifests.
  it.each([
    1023, 1102, 1108, 1119, 1126, 1133, 1139, 1153, 1164, 1182, 1183, 1188,
    1215,
  ])("retains the published DE/EN full faces for imported card %s", (id) => {
    for (const locale of ["de", "en"] as const) {
      const card = catalog[id]!;
      expect(fullCardImageAsset(id, locale)).toMatchObject({
        printingId: card.printingId,
      });
    }
  });

  it.each(
    [
      chrysalidMatrixCardImageData,
      repeatIntrusionPatternsCardImageData,
    ].flatMap((manifest) =>
      manifest.cards.flatMap((entry) => {
        const editions: Partial<
          Record<keyof typeof messages, { file: string; sha256: string }>
        > = entry;
        return (["de", "en", "fr"] as const).flatMap((locale) => {
          const edition = editions[locale];
          return edition
            ? [{ setId: manifest.setId, entry, locale, edition }]
            : [];
        });
      }),
    ),
  )(
    "binds declared $entry.printingId ($locale) to deck and game rendering",
    ({ setId, entry, locale, edition }) => {
      const card = catalog[entry.cardId]!;
      expect(card).toMatchObject({ printingId: entry.printingId, setId });
      expect(fullCardImageAsset(entry.cardId, locale)).toMatchObject({
        printingId: entry.printingId,
        file: edition.file,
        sha256: edition.sha256,
      });
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <CardImagePreferenceContext.Provider
            value={{
              cardLanguage: locale,
              cardImageSourcePreference: "netgrid",
              showSetBadges: true,
            }}
          >
            <DeckCardThumb
              setId={setId}
              cardId={entry.cardId}
              title={card.title}
              cardType={card.type}
              rulesText="Already printed in the full face"
            />
            <CardView
              card={{
                instanceId: "visible",
                definitionId: entry.cardId,
                title: card.title,
                type: card.type,
                known: true,
                setId,
                rulesText: "Already printed in the full face",
              }}
              displayMode="placeholder"
            />
          </CardImagePreferenceContext.Provider>
        </IntlProvider>,
      );
      const sources = markupAttributes(html, "img", "src").filter((src) =>
        src.startsWith("/api/card-images/"),
      );
      expect(sources).toHaveLength(2);
      for (const source of sources) {
        const url = new URL(source, "http://netgrid.local");
        expect(url.pathname).toBe(`/api/card-images/${entry.cardId}`);
        expect(url.searchParams.get("v")).toBe(edition.sha256);
        expect(url.searchParams.get("skin")).toBe(
          locale === "en" ? null : locale,
        );
      }
      expectDeckAndGameSetSymbols(html, setId);
      expect(markupText(html)).not.toContain(
        "Already printed in the full face",
      );
    },
  );
});
