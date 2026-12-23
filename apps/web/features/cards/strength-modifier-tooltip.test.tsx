import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import type { GameState, Side } from "@netgrid/shared";
import {
  apply,
  onrV1Game,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
} from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { markupAttributes } from "../../test-utils/markup";
import { CardView } from "./CardView";
import { enrichVisibleCard, type DisplayVisibleCard } from "./card-view-model";

const messages = { de, en, fr };
const labels = {
  de: {
    current: "Aktuelle Stärke: ",
    relative: "Änderung gegenüber dem gedruckten Wert: ",
    printed: "Gedruckte Stärke: ",
    debt: "Noch auszugleichender Verschleiß: ",
    after: "Nach dieser Begegnung: Stärke ",
    wear: "Bei Stärkeerhöhungen werden weiterhin alle Verschleißmarker angerechnet",
  },
  en: {
    current: "Current strength: ",
    relative: "Change from the printed value: ",
    printed: "Printed strength: ",
    debt: "Excess wear still to offset: ",
    after: "After this encounter: strength ",
    wear: "All wear counters still apply to later strength increases",
  },
  fr: {
    current: "Force actuelle : ",
    relative: "Variation par rapport à la valeur imprimée : ",
    printed: "Force imprimée : ",
    debt: "Tension excédentaire restant à compenser : ",
    after: "Après cette rencontre : force ",
    wear: "Tous les pions Tension restent pris en compte lors des augmentations de force",
  },
};

function render(
  card: DisplayVisibleCard,
  locale: keyof typeof messages,
  displayMode: "text-card" | "placeholder" | "compact" = "text-card",
  hidden = false,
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
        card={card}
        displayMode={displayMode}
        {...(hidden ? { forceCardBack: "runner" as const } : {})}
      />
    </IntlProvider>,
  );
}
function projectedBreaker(state: GameState, side: Side) {
  const view = buildMatchPlayerOffer(getPlayerView(state, side));
  const rig = side === "runner" ? view.own.rig : view.opponent.rig;
  const installed = rig!.find((card) => card.definitionId === 1322)!;
  return enrichVisibleCard(
    installed,
    {
      1322: {
        catalogCardId: 1322,
        title: "Prometheus",
        side: "runner",
        type: "program",
        subtypes: ["icebreaker"],
        text: installed.rulesText ?? "",
        setId: "maintenance_window",
        setName: "Maintenance Window",
        collectorNumber: "MW-R78",
        numeric: { strength: 5 },
      },
    },
    view,
  );
}
function encounter() {
  let state = toRunnerTurn(onrV1Game("strength-tooltip-wear"));
  const breaker = addInstalledRunnerProgramForTest(
    state,
    1322,
    "strength-tooltip-prometheus",
  );
  state.cardInstances[breaker]!.counters = { strain: 10 };
  state.runner.memoryUsed = 3;
  state.runner.credits = 30;
  addRezzedCorpIceForTest(state, 491, "hq", "strength-tooltip-ice");
  state = apply(
    state,
    "runner",
    (action) =>
      action.type === "start_run" && action.payload?.serverId === "hq",
  );
  return { state, breaker };
}

it.each(["de", "en", "fr"] as const)(
  "explains native excess wear and actual pump results in %s to both sides without additional badges",
  (locale) => {
    let { state, breaker } = encounter();
    for (const [strength, debt] of [
      [0, 5],
      [0, 3],
      [0, 1],
      [1, 0],
    ] as const) {
      for (const side of ["runner", "corp"] as const) {
        const card = projectedBreaker(state, side);
        expect(card.strength).toBe(strength);
        expect(card.strengthDebt ?? 0).toBe(debt);
        for (const mode of ["text-card", "placeholder", "compact"] as const) {
          const markup = render(card, locale, mode);
          const descriptions = [
            ...markupAttributes(markup, "span", "aria-label"),
            ...markupAttributes(markup, "button", "aria-label"),
          ].join(" ");
          expect(descriptions).toContain(labels[locale].current + strength);
          expect(descriptions).toContain(
            labels[locale].relative + (strength === 0 ? "−5" : "−4"),
          );
          expect(descriptions).toContain(labels[locale].printed + "5");
          expect(descriptions).toContain(labels[locale].wear);
          if (debt) expect(descriptions).toContain(labels[locale].debt + debt);
          else expect(descriptions).not.toContain(labels[locale].debt);
          if (strength)
            expect(descriptions).toContain(labels[locale].after + "0");
          expect(
            markup.match(/data-testid="strength-modifier-badge"/g),
          ).toHaveLength(1);
          expect(
            markup.match(/data-testid="strain-counter-badge"/g),
          ).toHaveLength(1);
          expect(markup).not.toContain('data-testid="ice-strength-badge"');
          expect(markup).toContain(
            'class="strengthBoostBadge counterHelpTooltipTrigger"',
          );
        }
        const hidden = render(card, locale, "text-card", true);
        expect(hidden).not.toContain(labels[locale].current);
        expect(hidden).not.toContain(labels[locale].debt);
      }
      if (strength === 0)
        state = apply(
          state,
          "runner",
          (action) =>
            action.type === "pump_breaker" && action.source === breaker,
        );
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "distinguishes an ICE penalty and a genuinely negative breaker strength in %s",
  (locale) => {
    for (const [type, strength, modifier] of [
      ["ice", 4, -1],
      ["program", -1, -6],
    ] as const) {
      const card: DisplayVisibleCard = {
        instanceId: "signed-strength",
        known: true,
        title: "Signed strength",
        type,
        strength,
        strengthModifier: modifier,
        printedStrength: 5,
      };
      const markup = render(card, locale);
      const descriptions = markupAttributes(markup, "span", "aria-label").join(
        " ",
      );
      expect(descriptions).toContain(labels[locale].current + strength);
      expect(descriptions).toContain(
        labels[locale].relative + (modifier === -1 ? "−1" : "−6"),
      );
      expect(descriptions).not.toContain(labels[locale].debt);
      expect(descriptions).not.toContain(labels[locale].wear);
    }
  },
);
