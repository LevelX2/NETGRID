import { testCardTitle } from "../../../../tests/fixtures/card-title";
import { getPlayerView, hashState } from "@netgrid/engine";
import { publicInstallationOf } from "../../../../packages/engine/src/game/state/public-installation";
import { listPublicCardViews } from "@netgrid/cards/server";
import type { GameState, Side, VisibleCard } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { markupElementTexts } from "../../test-utils/markup";
import {
  apply,
  choose,
  encounterFixture,
  repairFixture,
  repairs,
} from "../../../../tests/maintenance-window/running-on-borrowed-time/fixture";
import { addRezzedCorpRootForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import { encounterIce } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { iceModifierBadgesForServer } from "../../app/action-board-ui";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import type { CardDisplayMode } from "../settings/settings-model";
import { additionalIceEndRunBadgesForCard } from "./AdditionalIceEndRunBadges";
import { CardView } from "./CardView";

const messages = { de, en, fr };
const presentations = Object.fromEntries(
  listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
);
const badgeId = 'data-testid="additional-ice-subroutine-badge"';
function bonusText(markup: string, testId = "additional-ice-subroutine-badge") {
  return markupElementTexts(markup, "span", { name: "data-testid", value: testId });
}

function visibleIce(state: GameState, ice: string, side: Side = "runner") {
  const server = state.corp.servers.find((candidate) =>
    candidate.ice.includes(ice),
  )!;
  return getPlayerView(state, side).servers.find(
    (candidate) => candidate.id === server.id,
  )!.ice[server.ice.indexOf(ice)]!;
}

function renderIce(
  card: VisibleCard,
  locale: keyof typeof messages = "de",
  options: {
    displayMode?: CardDisplayMode;
    preview?: boolean;
    forceCardBack?: Side;
    inactiveZone?: "archives";
    modifierBadges?: ReturnType<typeof iceModifierBadgesForServer>;
  } = {},
) {
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="UTC"
      onError={(error) => {
        throw error;
      }}
    >
      <CatalogCardPresentationsProvider value={presentations}>
        <CardView card={card} displayMode="text-card" {...options} />
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

it.each(["de", "en", "fr"] as const)(
  "renders the native last-subroutine bonus with source and effect in %s for both sides",
  (locale) => {
    const f = repairFixture(703);
    const source =
      testCardTitle(702, locale);
    const effect = {
      de: "Run beenden",
      en: "End the run",
      fr: "Terminer le piratage",
    }[locale];
    const before = hashState(f.state);
    for (const side of ["corp", "runner"] as const) {
      const card = visibleIce(f.state, f.ice, side);
      expect(card.effectiveRunQuote!.subroutines.at(-1)).toMatchObject({
        sourceDefinitionId: 702,
        dynamicSourceKind: "additional_subroutine",
        type: "end_the_run",
      });
      for (const displayMode of [
        "text-card",
        "placeholder",
        "compact",
      ] as const) {
        const markup = renderIce(card, locale, { displayMode });
        expect(markup.match(new RegExp(badgeId, "g"))).toHaveLength(1);
        expect(bonusText(markup)).toEqual([expect.stringMatching(/\+1$/)]);
        expect(markup).toContain(source);
        expect(markup).toContain(effect);
        expect(markup).toContain('aria-label="Subroutine"');
        expect(markup).toContain('tabindex="0"');
        expect(markup).toContain('data-testid="strain-counter-badge"');
      }
    }
    expect(hashState(f.state)).toBe(before);
  },
);

it.each([
  [1, 1],
  [1, 4],
  [2, 1],
])("shows +%i for scored copies with %i wear counters", (copies, strain) => {
  const f = encounterFixture(copies, strain);
  const state = choose(encounterIce(f.state, "rd", 691), "decline");
  const card = visibleIce(state, f.ice);
  const badges = additionalIceEndRunBadgesForCard(card, "de", presentations);
  expect(badges).toHaveLength(1);
  expect(badges[0]!.shortLabel).toBe(`+${copies}`);
  expect(badges[0]!.tooltip).toContain(
    copies === 1 ? "Subroutine 3" : "Subroutinen (3, 4)",
  );
});

it("updates the badge through the native repair action and retains other ICE bonuses", () => {
  const f = repairFixture(703);
  const action = repairs(f.state).find(
    (candidate) => candidate.payload?.targetCardId === f.ice,
  )!;
  const repaired = apply(f.state, action);
  for (const side of ["corp", "runner"] as const) {
    expect(renderIce(visibleIce(f.state, f.ice, side))).toContain(badgeId);
    expect(renderIce(visibleIce(repaired, f.ice, side))).not.toContain(badgeId);
    expect(renderIce(visibleIce(repaired, f.other, side))).toContain(badgeId);
  }
});

it.each(["no wear", "unrezzed", "overloaded", "stolen source"] as const)(
  "shows no bonus when the Engine condition is absent: %s",
  (condition) => {
    const f = repairFixture(658);
    const target = f.state.cardInstances[f.ice]!;
    if (condition === "no wear") delete target.counters!.strain;
    if (condition === "unrezzed") {
      target.rezzed = false;
      target.faceup = false;
    }
    if (condition === "overloaded") target.maintenance = true;
    if (condition === "stolen source") {
      const source = f.sources[0]!;
      f.state.corp.scoreArea = [];
      f.state.runner.scoreArea.push(source);
      Object.assign(f.state.cardInstances[source]!, {
        controller: "runner",
        zone: { side: "runner", zone: "scoreArea" },
      });
    }
    for (const side of ["corp", "runner"] as const)
      expect(renderIce(visibleIce(f.state, f.ice, side))).not.toContain(
        badgeId,
      );
  },
);

it("keeps additive bonuses distinct from Ice Transmutation's multiplier", () => {
  const f = encounterFixture(2, 1);
  f.state.cardInstances[f.ice]!.counters!.mark = 1;
  const state = choose(encounterIce(f.state, "rd", 691), "decline");
  const card = visibleIce(state, f.ice);
  const markup = renderIce(card);
  expect(markup.match(new RegExp(badgeId, "g"))).toHaveLength(1);
  expect(markup).toContain('data-testid="ice-transmutation-badge"');
  expect(bonusText(markup, "ice-transmutation-badge")).toEqual([expect.stringMatching(/×2$/)]);
  expect(bonusText(markup)).toEqual([expect.stringMatching(/\+2$/)]);
  expect(markup).toContain("Subroutinen (5, 6)");
  expect(markup).toContain("Die Gesamtzahl der Subroutinen beträgt 6.");
});

it("keeps the run-ending bonus readable alongside Mule's optional program-trash subroutine", () => {
  const f = encounterFixture(1, 0);
  const state = choose(encounterIce(f.state, "rd", 691), "use");
  const card = visibleIce(state, f.ice);
  expect(card.effectiveRunQuote!.subroutines[0]).toMatchObject({
    type: "trash_installed_program",
    dynamicSourceKind: "additional_subroutine",
  });
  const markup = renderIce(card);
  expect(markup.match(new RegExp(badgeId, "g"))).toHaveLength(1);
  expect(bonusText(markup)).toEqual([expect.stringMatching(/\+1$/)]);
  expect(markup).toContain("Betrieb auf Verschleiß: zusätzliche Subroutine 4");
});

it("does not repeat an additional source already represented by a server badge", () => {
  const f = repairFixture(703);
  addRezzedCorpRootForTest(f.state, 582, "hq", "badge-tesseract");
  const server = getPlayerView(f.state, "runner").servers.find(
    (candidate) => candidate.id === "hq",
  )!;
  const card = server.ice.find((candidate) => candidate.instanceId === publicInstallationOf(f.state, f.ice))!;
  expect(card).toMatchObject({ known: true, definitionId: f.state.cardInstances[f.ice]!.definitionId });
  expect(card.instanceId).not.toBe(f.ice);
  const modifierBadges = iceModifierBadgesForServer(server);
  const markup = renderIce(card, "de", { modifierBadges });
  expect(
    markup.match(/data-testid="tesseract-ice-subroutine-badge"/g),
  ).toHaveLength(1);
  expect(markup.match(new RegExp(badgeId, "g"))).toHaveLength(1);
  expect(bonusText(markup)).toEqual([expect.stringMatching(/\+1$/)]);
  expect(
    additionalIceEndRunBadgesForCard(card, "de", presentations),
  ).toHaveLength(2);
});

it("hides state badges for concealed faces, previews and inactive zones", () => {
  const f = repairFixture(703);
  const card = visibleIce(f.state, f.ice);
  for (const options of [
    { preview: true },
    { forceCardBack: "corp" as const },
    { inactiveZone: "archives" as const },
  ])
    expect(renderIce(card, "de", options)).not.toContain(badgeId);
  expect(renderIce({ ...card, known: false })).not.toContain(badgeId);
});

it("diagnoses incomplete attribution and mismatched quotes", () => {
  const f = repairFixture(703);
  const card = visibleIce(f.state, f.ice);
  const quote = card.effectiveRunQuote!;
  const incomplete = structuredClone(card);
  delete incomplete.effectiveRunQuote!.subroutines.at(-1)!.sourceDefinitionId;
  expect(() => additionalIceEndRunBadgesForCard(incomplete, "de")).toThrow(
    "additional_ice_subroutine_badge_source_missing",
  );
  expect(() =>
    additionalIceEndRunBadgesForCard(
      {
        ...card,
        effectiveRunQuote: { ...quote, iceInstanceId: "another-ice" },
      },
      "de",
    ),
  ).toThrow("additional_ice_subroutine_badge_quote_binding_invalid");
});
