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
              "repeat-intrusion-patterns": true,
            }}
            variant="compact"
            testIdPrefix="expansion"
            onSelectionChange={() => {}}
          />
        </IntlProvider>,
      );
      expect(html).toContain("Chrysalid Matrix");
      expect(html).toContain("Repeat Intrusion Patterns");
      expect(html).toContain("chrysalid-matrix");
      expect(html).toContain("repeat-intrusion-patterns");
    },
  );

  it.each(ALL_IDS)(
    "renders native card %s events from both player views in DE/EN/FR",
    (id) => {
      const example = nativeExample(id);
      for (const side of ["corp", "runner"] as const)
        for (const locale of ["de", "en", "fr"] as const) {
          const html = renderChronicle(example, side, locale);
          expect(html).toContain(catalog[id]!.title);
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
          expect(html).toContain("Research Technology");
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
          expect(html).toContain("Code-Net™ Prototype");
          expect(html).toContain("Pretty Boy");
          if (targetDefinitionId === 226)
            expect(html).toContain(
              locale === "de" ? "Codeknacker" : "Codecracker",
            );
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
        expect(html).toContain("Encryption Algorithm");
        expect(html).toContain("Legionnaire");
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
      expect(fullCardImageAsset(entry.cardId, locale)).toEqual({
        printingId: entry.printingId,
        file: edition.file,
        sha256: edition.sha256,
      });
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages[locale]}>
          <CardImagePreferenceContext.Provider
            value={{
              cardLanguage: locale,
              cardImageSourcePreference: "netgrid",
              showSetBadges: true,
            }}
          >
            <DeckCardThumb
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
                setShortLabel: setId,
                rulesText: "Already printed in the full face",
              }}
              displayMode="placeholder"
            />
          </CardImagePreferenceContext.Provider>
        </IntlProvider>,
      );
      const images = html.match(/<img\b[^>]*>/g) ?? [];
      expect(images).toHaveLength(2);
      for (const image of images) {
        expect(image).toContain(`/api/card-images/${entry.cardId}?`);
        expect(image).toContain(`v=${edition.sha256}`);
        if (locale !== "en") expect(image).toContain(`skin=${locale}`);
      }
      expect(html).not.toContain('class="cardImageSetBadge"');
      expect(html).not.toContain('class="cardTitle"');
      expect(html).not.toContain('class="cardRulesPreview"');
    },
  );
});
