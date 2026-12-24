import {
  accessibleCreditText,
  spacedMarkupText,
} from "../../test-utils/markup";
import { testCardTitle } from "../../../../tests/fixtures/card-title";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  activateCritical,
  chooseCriticalTarget,
  setupCritical,
} from "../../../../tests/chrysalid-matrix/critical-path-maintenance/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { choicePromptPresentationLabel } from "../../app/action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "../../app/action-board/choice-option";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1002: {
    title: "Critical Path Maintenance",
    type: "agenda",
    localizations: {
      de: { title: "Wartung am kritischen Pfad", rulesText: "" },
      fr: { title: testCardTitle(1002, "fr"), rulesText: "" },
    },
  },
  444: {
    title: "Crystal Wall",
    type: "ice",
    localizations: {
      de: { title: "Kristallmauer", rulesText: "" },
      fr: { title: testCardTitle(444, "fr"), rulesText: "" },
    },
  },
};
function render(
  locale: keyof typeof messages,
  view: ReturnType<typeof getPlayerView>,
  side: "corp" | "runner",
) {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <ChroniclePanel
        events={view.publicEvents}
        side={side}
        cardDetailsById={{}}
        cardPresentationsById={presentations}
        cardLanguage={locale}
        displayMode="text-card"
        detailMode="simple"
        onFocusCard={() => {}}
      />
    </IntlProvider>,
  );
}

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "in $locale for $side, separates actual alternative payment from private search and shuffle",
  ({ locale, side }) => {
    for (const { mode, credits } of [
      { mode: "click", credits: 2 },
      { mode: "credits", credits: 6 },
    ] as const) {
      const f = setupCritical(credits, `chronicle-${locale}-${side}-${mode}`);
      const open = activateCritical(f.state, mode);
      expect(open.corp.credits).toBe(f.state.corp.credits - credits);
      expect(open.corp.clicks).toBe(
        f.state.corp.clicks - (mode === "click" ? 1 : 0),
      );
      expect(open.corp.hq.length).toBe(f.state.corp.hq.length - 1);
      expect(
        f.held.filter((id) => open.corp.archives.includes(id)),
      ).toHaveLength(1);
      expect(open.corp.rd).toEqual(f.state.corp.rd);
      const openView = getPlayerView(open, side);
      expect(openView.publicEvents.at(-1)?.publicPayload).toMatchObject({
        criticalPathStatus: "paid",
        criticalPathMode: mode,
        criticalPathPaidCredits: credits,
        criticalPathDiscardedCount: 1,
        criticalPathHandLimitBefore: 5,
        criticalPathHandLimitAfter: 4,
      });
      const opened = render(locale, openView, side);
      expect(opened).toContain(testCardTitle(1002, locale));
      expect(opened).toContain(
        {
          de: "zufällige HQ-Karte",
          en: "one random HQ card",
          fr: "au hasard une carte",
        }[locale],
      );
      expect(accessibleCreditText(opened)).toContain(
        `${credits} ${{ de: "Credits", en: "credits", fr: "crédits" }[locale]}`,
      );
      expect(spacedMarkupText(opened)).toMatch(/\b5\s*→\s*4\b/u);
      if (mode === "click")
        expect(opened).toContain(
          { de: "1 Aktion", en: "1 action", fr: "1 action" }[locale],
        );
      expect(spacedMarkupText(opened)).not.toContain(
        testCardTitle(444, locale),
      );
      if (side === "corp") {
        const choice = openView.pendingChoice!;
        expect(choice.minSelections).toBe(1);
        expect(choice.maxSelections).toBe(1);
        expect(choicePromptPresentationLabel(choice, locale)).not.toContain(
          "missing choice",
        );
        const target = choice.options.find((o) => o.value === f.target)!;
        expect(
          choiceOptionPresentationLabel(
            choice,
            target,
            locale,
            presentations,
            openView,
          ),
        ).toContain(
          locale === "de" ? "Kristallmauer" : testCardTitle(444, locale),
        );
      } else {
        expect(openView.pendingChoice?.options ?? []).toHaveLength(0);
      }
      const resolved = chooseCriticalTarget(open, f.target);
      expect(resolved.corp.hq).toContain(f.target);
      expect(resolved.corp.rd.slice().sort()).toEqual(
        open.corp.rd.filter((id) => id !== f.target).sort(),
      );
      expect(resolved.randomCounter).toBeGreaterThan(open.randomCounter);
      expect(resolved.corp.credits).toBe(open.corp.credits);
      expect(resolved.corp.clicks).toBe(open.corp.clicks);
      const completed = getPlayerView(resolved, side);
      expect(completed.publicEvents.at(-1)?.publicPayload).toMatchObject({
        criticalPathStatus: "resolved",
        criticalPathSearchedCount: 1,
        criticalPathShuffledRd: true,
      });
      const html = render(locale, completed, side);
      expect(spacedMarkupText(html)).toContain(
        { de: "F&E gemischt", en: "shuffled R&D", fr: "mélangé R&D" }[locale],
      );
      expect(spacedMarkupText(html)).not.toContain(testCardTitle(444, locale));
      expect(JSON.stringify(completed.publicEvents)).not.toContain(f.target);
      for (const hold of f.held)
        expect(JSON.stringify(completed.publicEvents)).not.toContain(hold);
    }
  },
);
