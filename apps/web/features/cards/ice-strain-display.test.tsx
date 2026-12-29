import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { markupElementTexts } from "../../test-utils/markup";
import {
  CARD_DEFINITIONS_BY_ID,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import type { CardInstanceId, GameState, Side } from "@netgrid/shared";
import { publicInstallationOf } from "../../../../packages/engine/src/game/state/public-installation";
import {
  apply,
  choose,
  fixture,
  offer,
  passCorp,
} from "../../../../tests/maintenance-window/sheet-pile/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import type { CardDisplayMode } from "../settings/settings-model";
import { CardView } from "./CardView";
import { markupAttributes } from "../../test-utils/markup";
import { enrichVisibleCard } from "./card-view-model";

const messages = { de, en, fr };

function visibleIce(state: GameState, ice: CardInstanceId, side: Side) {
  const view = getPlayerView(state, side);
  const ref = side === "corp" ? ice : publicInstallationOf(state, ice);
  const card = view.servers
    .flatMap((server) => server.ice)
    .find((candidate) => candidate.instanceId === ref)!;
  expect(card).toMatchObject({ known: true, definitionId: 703 });
  if (side === "runner") expect(ref).not.toBe(ice);
  const definition = CARD_DEFINITIONS_BY_ID[703]!;
  return enrichVisibleCard(
    card,
    {
      703: {
        catalogCardId: 703,
        title: definition.title,
        side: "corp",
        type: "ice",
        subtypes: definition.subtypes,
        text: card.rulesText ?? "",
        setId: "maintenance_window",
        setName: "Maintenance Window",
        collectorNumber: "MW-C42",
        numeric: { strength: definition.strength },
      },
    },
    view,
  );
}

function renderIce(
  state: GameState,
  ice: CardInstanceId,
  side: Side = "runner",
  locale: keyof typeof messages = "de",
  options: {
    displayMode?: CardDisplayMode;
    preview?: boolean;
    forceCardBack?: Side;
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
      <CardView
        card={visibleIce(state, ice, side)}
        displayMode="text-card"
        {...options}
      />
    </IntlProvider>,
  );
}

function boostTwice() {
  const f = fixture();
  f.state.runner.clicks = 10;
  let state = choose(f.state, "use");
  state = apply(state, offer(state, "runner", "continue_run"));
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "rd"),
  );
  state = choose(state, "use");
  state = apply(state, offer(state, "runner", "continue_run"));
  return { state, ice: f.ice };
}

it("projects both accumulated Sheet Pile counters without changing the state", () => {
  const { state, ice } = boostTwice();
  const before = hashState(state);
  expect(state.cardInstances[ice]!.counters?.strain).toBe(2);
  for (const side of ["runner", "corp"] as const) {
    const card = visibleIce(state, ice, side);
    expect(card.counterDisplays ?? []).toContainEqual(expect.objectContaining({
      amount: 2,
      counterType: "strain",
    }));
    expect(card.strength).toBe(0);
  }
  expect(hashState(state)).toBe(before);
});

it.each(["de", "en", "fr"] as const)(
  "renders two visible markers alongside the strength penalty in %s for both sides",
  (locale) => {
    const { state, ice } = boostTwice();
    const label = {
      de: "2 Verschleißmarker",
      en: "Wear counters: 2",
      fr: "Pions Tension : 2",
    }[locale];
    for (const side of ["runner", "corp"] as const) {
      for (const displayMode of [
        "text-card",
        "placeholder",
        "compact",
      ] as const) {
        const markup = renderIce(state, ice, side, locale, { displayMode });
        expect(markup).toContain('data-testid="strain-counter-badge"');
        expect(markup.match(/class="strainCounterMarker"/g)).toHaveLength(2);
        expect(markup).toContain(label);
        expect(markup).toContain('data-testid="strength-modifier-badge"');
        expect(markupElementTexts(markup, "span", {name: "data-testid", value: "strength-modifier-badge"})).toEqual([expect.stringContaining("−2")]);
        const descriptions = [
          ...markupAttributes(markup, "span", "aria-label"),
          ...markupAttributes(markup, "button", "aria-label"),
        ].join(" ");
        expect(descriptions).toContain(
          {
            de: "Aktuelle Stärke: 0",
            en: "Current strength: 0",
            fr: "Force actuelle : 0",
          }[locale],
        );
        expect(descriptions).toContain(
          {
            de: "Gedruckte Stärke: 2",
            en: "Printed strength: 2",
            fr: "Force imprimée : 2",
          }[locale],
        );
        expect(descriptions).toContain(
          {
            de: "Bei Stärkeerhöhungen werden weiterhin alle Verschleißmarker angerechnet",
            en: "All wear counters still apply to later strength increases",
            fr: "Tous les pions Tension restent pris en compte lors des augmentations de force",
          }[locale],
        );
      }
    }
  },
);

it("shows the full wear count even when strength has reached zero", () => {
  const f = fixture({ strain: 7 });
  const state = choose(f.state, "decline");
  const markup = renderIce(state, f.ice);
  expect(visibleIce(state, f.ice, "runner").strength).toBe(0);
  expect(markup).toContain("7 Verschleißmarker");
  expect(markupElementTexts(markup, "span", {name: "data-testid", value: "strain-counter-badge"})).toEqual([expect.stringContaining("7")]);
  expect(markup.match(/class="strainCounterMarker"/g)).toHaveLength(1);
});

it.each(["regulator", "sheet-pile", "both"] as const)(
  "shows the %s encounter bonus separately from existing wear and expires it exactly",
  (source) => {
    const f = fixture({ strain: 2, regulator: source !== "sheet-pile" });
    let state = choose(f.state, source === "regulator" ? "decline" : "use");
    if (f.regulator) {
      state = apply(
        state,
        offer(
          state,
          "corp",
          "activated_card_ability",
          (a) => a.source === f.regulator,
        ),
      );
    }
    const bonus = source === "both" ? 8 : 4;
    const before = hashState(state);
    for (const locale of ["de", "en", "fr"] as const) {
      const label = {
        de: `+${bonus} diese Begegnung`,
        en: `+${bonus} this encounter`,
        fr: `+${bonus} cette rencontre`,
      }[locale];
      for (const side of ["runner", "corp"] as const) {
        const card = visibleIce(state, f.ice, side);
        expect(card.encounterStrengthModifier).toBe(bonus);
        expect(card.strength).toBe(bonus);
        expect(card.counters?.strain).toBe(2);
        for (const displayMode of [
          "text-card",
          "placeholder",
          "compact",
        ] as const) {
          const markup = renderIce(state, f.ice, side, locale, { displayMode });
          expect(markup).toContain('data-testid="encounter-strength-badge"');
          expect(markup).toContain(label);
          expect(markup).toContain('data-testid="ice-strength-badge"');
          expect(markup).not.toContain('data-testid="strength-modifier-badge"');
          expect(markup.match(/class="strainCounterMarker"/g)).toHaveLength(2);
        }
      }
    }
    expect(hashState(state)).toBe(before);
    for (const options of [
      { preview: true },
      { forceCardBack: "corp" as const },
    ]) {
      expect(renderIce(state, f.ice, "runner", "de", options)).not.toContain(
        'data-testid="encounter-strength-badge"',
      );
    }
    state = passCorp(state);
    state = apply(state, offer(state, "runner", "continue_run"));
    const expectedStrain = source === "both" ? 4 : 3;
    for (const side of ["runner", "corp"] as const) {
      const card = visibleIce(state, f.ice, side);
      expect(card.encounterStrengthModifier).toBeUndefined();
      expect(card.counters?.strain).toBe(expectedStrain);
      const markup = renderIce(state, f.ice, side);
      expect(markup).not.toContain('data-testid="encounter-strength-badge"');
      expect(markup.match(/class="strainCounterMarker"/g)).toHaveLength(
        expectedStrain,
      );
    }
  },
);

it("removes the markers after a native repair", () => {
  const f = fixture({ strain: 2, regulator: true });
  let state = choose(f.state, "decline");
  state = apply(state, offer(state, "corp", "continue_run"));
  state = apply(state, offer(state, "runner", "continue_run"));
  expect(renderIce(state, f.ice)).toContain(
    'data-testid="strain-counter-badge"',
  );
  state = apply(state, offer(state, "runner", "end_turn"));
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state = apply(
    state,
    offer(
      state,
      "corp",
      "activated_card_ability",
      (a) => a.source === f.regulator,
    ),
  );
  expect(state.cardInstances[f.ice]!.counters?.strain ?? 0).toBe(0);
  for (const side of ["runner", "corp"] as const) {
    expect(renderIce(state, f.ice, side)).not.toContain(
      'data-testid="strain-counter-badge"',
    );
    expect(renderIce(state, f.ice, side)).not.toContain(
      'data-testid="strength-modifier-badge"',
    );
  }
});

it("hides wear on an unrevealed ICE, previews and forced card backs", () => {
  const f = fixture({ strain: 2 });
  const hidden = getPlayerView(f.before, "runner").servers.find(
    (server) => server.id === "rd",
  )!.ice[0]!;
  expect(hidden.known).toBe(false);
  expect(hidden.counterDisplays).toBeUndefined();
  const hiddenMarkup = renderToStaticMarkup(
    <IntlProvider locale="de" messages={de} timeZone="UTC">
      <CardView card={hidden} displayMode="text-card" />
    </IntlProvider>,
  );
  expect(hiddenMarkup).not.toContain('data-testid="strain-counter-badge"');
  expect(renderIce(f.before, f.ice, "corp")).toContain(
    'data-testid="strain-counter-badge"',
  );
  expect(
    renderIce(f.state, f.ice, "runner", "de", { preview: true }),
  ).not.toContain('data-testid="strain-counter-badge"');
  expect(
    renderIce(f.state, f.ice, "runner", "de", { forceCardBack: "corp" }),
  ).not.toContain('data-testid="strain-counter-badge"');
});
