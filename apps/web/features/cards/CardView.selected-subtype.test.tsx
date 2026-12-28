import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { getPlayerView, toPublicEventForSide } from "@netgrid/engine";
import { publicInstallationOf } from "../../../../packages/engine/src/game/state/public-installation";
import type { GameState, Side, VisibleCard } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  fixture,
  install,
  rez,
  select,
} from "../../../../tests/maintenance-window/calibration-station/fixture";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "../../app/chronicle";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CardView } from "./CardView";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";

const messages = { de, en, fr };
const locales = ["de", "en", "fr"] as const;
const modes = ["placeholder", "text-card", "compact"] as const;
const sides = ["corp", "runner"] as const;
const presentations = {
  672: { title: "Calibration Station", setId: "maintenance-window" },
};

function visibleStation(state: GameState, source: string, side: Side) {
  const ref = side === "corp" ? source : publicInstallationOf(state, source);
  const card = getPlayerView(state, side)
    .servers.flatMap((server) => server.root)
    .find((card) => card.instanceId === ref);
  if (!card) throw Error("Installed station missing from PlayerView");
  expect(card.definitionId).toBe(672);
  if (side === "runner") expect(ref).not.toBe(source);
  return card;
}

function renderCard(
  card: VisibleCard,
  locale: (typeof locales)[number] = "de",
  displayMode: (typeof modes)[number] = "placeholder",
  options: { preview?: boolean; forceCardBack?: "corp" } = {},
) {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <CatalogCardPresentationsProvider value={presentations}>
        <CardView
          card={card}
          displayMode={displayMode}
          installedCorpCard
          {...options}
        />
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

function selectedBadge(markup: string) {
  return /data-testid="selected-subtype-badge"[^>]*>([^<]+)<\/span>/u.exec(
    markup,
  )?.[1];
}

describe("selected ICE subtype on the board card", () => {
  it.each([
    ["wall", "Wall", "Mauer"],
    ["sentry", "Sentry", "Wächter"],
    ["code_gate", "Code Gate", "Code-Tor"],
  ])(
    "shows the native %s choice in every card mode, locale and player view",
    (subtype, label, germanLabel) => {
      const installed = install(fixture().s);
      const after = select(rez(installed.s, installed.source), subtype);
      for (const locale of locales) {
        const expected = locale === "de" ? germanLabel : label;
        for (const side of sides) {
          const card = visibleStation(after, installed.source, side);
          for (const mode of modes) {
            const markup = renderCard(card, locale, mode);
            expect(selectedBadge(markup)).toBe(expected);
            expect(
              markup.match(/data-testid="selected-subtype-badge"/gu),
            ).toHaveLength(1);
            expect(markup).toContain(
              messages[locale].Cards.detail.selectedSubtype.replace(
                "{subtype}",
                expected,
              ),
            );
            expect(markup).toContain('data-testid="card-badge-layout"');
            if (mode === "placeholder") expect(markup).toContain("withImage");
          }
        }
      }
    },
  );

  it("shows Wartungsfenster classification in the German text face", () => {
    const card = {
      instanceId: "breaker",
      known: true,
      title: "Flechtwerk",
      type: "program" as const,
      subtypes: ["icebreaker"],
      setId: "maintenance-window",
    };
    expect(renderCard(card, "de", "text-card")).toContain("ICE-Brecher");
    expect(renderCard(card, "en", "text-card")).toContain("icebreaker");
  });

  it("shows no setting before the choice or on a hidden face or preview", () => {
    const installed = install(fixture().s);
    const pending = rez(installed.s, installed.source);
    for (const state of [installed.s, pending])
      for (const side of sides) {
        const card = getPlayerView(state, side).servers.find(
          (server) => server.id === "hq",
        )!.root[0]!;
        expect(selectedBadge(renderCard(card))).toBeUndefined();
      }
    const chosen = visibleStation(
      select(pending, "wall"),
      installed.source,
      "corp",
    );
    for (const markup of [
      renderCard({ ...chosen, known: false }),
      renderCard(chosen, "de", "placeholder", { forceCardBack: "corp" }),
      renderCard(chosen, "de", "placeholder", { preview: true }),
    ])
      expect(selectedBadge(markup)).toBeUndefined();
  });

  it("replaces the badge after a new rez and keeps overload visible beside it", () => {
    const installed = install(fixture().s);
    let state = select(rez(installed.s, installed.source), "wall");
    state.cardInstances[installed.source]!.rezzed = false;
    state.cardInstances[installed.source]!.faceup = false;
    state = rez(state, installed.source);
    expect(
      selectedBadge(
        renderCard(visibleStation(state, installed.source, "corp")),
      ),
    ).toBeUndefined();
    state = select(state, "sentry");
    for (const side of sides) {
      const markup = renderCard({
        ...visibleStation(state, installed.source, side),
        maintenance: true,
      });
      expect(selectedBadge(markup)).toBe("Wächter");
      expect(markup).toContain('data-testid="card-maintenance-badge"');
    }
  });

  it("also renders other cards' visible subtype choices without a card-specific binding", () => {
    expect(
      selectedBadge(
        renderCard({
          instanceId: "adaptive-breaker",
          known: true,
          title: "Adaptive breaker",
          type: "program",
          selectedSubtype: "code_gate",
          selectedSubtypeLabel: "Code Gate",
        }),
      ),
    ).toBe("Code Gate");
  });

  it("keeps different settings on multiple copies attached to their own card", () => {
    const first = install(fixture().s);
    const second = install(select(rez(first.s, first.source), "wall"), "rd");
    const state = select(rez(second.s, second.source), "sentry");
    for (const side of sides) {
      expect(
        selectedBadge(renderCard(visibleStation(state, first.source, side))),
      ).toBe("Mauer");
      expect(
        selectedBadge(renderCard(visibleStation(state, second.source, side))),
      ).toBe("Wächter");
    }
  });
});

describe("Calibration Station's native choice in the chronicle", () => {
  it("shows the public start of the choice without publishing a selected type", () => {
    const installed = install(fixture().s);
    const pending = rez(installed.s, installed.source);
    for (const locale of locales) {
      const translate = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
        onError: (error) => {
          throw error;
        },
      }) as unknown as ChronicleTranslate;
      for (const side of sides) {
        const event = toPublicEventForSide(pending.eventLog.at(-1)!, side);
        expect(event.publicPayload).not.toHaveProperty("selectedSubtype");
        expect(event.publicPayload.rezSubtypeChoiceOpened).toBe(true);
        expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: { 672: { title: "Calibration Station" } },
        });
        expect(item.title).toContain("Calibration Station");
        for (const subtype of ["wall", "sentry", "code_gate"] as const)
          expect(item.title).toContain(
            messages[locale].Chronicle.details[`subtype_${subtype}`],
          );
      }
    }
  });

  it.each(["wall", "sentry", "code_gate"] as const)(
    "names the source and selected %s in DE/EN/FR from both sides",
    (subtype) => {
      const installed = install(fixture().s);
      const after = select(rez(installed.s, installed.source), subtype);
      const presentations = { 672: { title: "Calibration Station" } };
      for (const locale of locales) {
        const label = messages[locale].Chronicle.details[`subtype_${subtype}`];
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError: (error) => {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        for (const side of sides) {
          const event = toPublicEventForSide(after.eventLog.at(-1)!, side);
          const context = { translate, cardPresentationsById: presentations };
          const primary = withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))
            ? []
            : [formatChronicleEvent(event, side, context)];
          const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate, context);
          const titles = [...primary, ...effects]
            .map((item) => item.title)
            .join("\n");
          expect(titles).toContain("Calibration Station");
          expect(titles).toContain(label);
          expect(titles).not.toMatch(/Chronicle\.|missing|undefined/u);
        }
      }
    },
  );
});
