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
    },
  },
  444: {
    title: "Crystal Wall",
    type: "ice",
    localizations: { de: { title: "Kristallmauer", rulesText: "" } },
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
        cardLanguage={locale === "de" ? "de" : "en"}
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
      const openView = getPlayerView(open, side);
      const opened = render(locale, openView, side);
      expect(opened).toContain(
        locale === "de"
          ? "Wartung am kritischen Pfad"
          : "Critical Path Maintenance",
      );
      expect(opened).toContain(
        {
          de: "zufällige HQ-Karte",
          en: "one random HQ card",
          fr: "au hasard une carte",
        }[locale],
      );
      expect(opened).toContain(`data-credit-amount="${credits}"`);
      expect(opened).toContain("5 → 4");
      if (mode === "click")
        expect(opened).toContain(
          { de: "1 Aktion", en: "1 action", fr: "1 action" }[locale],
        );
      expect(opened).not.toContain("Crystal Wall");
      if (side === "corp") {
        const choice = openView.pendingChoice!;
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
        ).toContain(locale === "de" ? "Kristallmauer" : testCardTitle(444, locale));
      } else {
        expect(openView.pendingChoice?.options ?? []).toHaveLength(0);
      }
      const completed = getPlayerView(
        chooseCriticalTarget(open, f.target),
        side,
      );
      const html = render(locale, completed, side);
      expect(html).toContain(
        { de: "F&E gemischt", en: "shuffled R&D", fr: "mélangé R&D" }[
          locale
        ].replace(/&/g, "&amp;"),
      );
      expect(html).not.toContain("Crystal Wall");
      expect(html).not.toContain("Kristallmauer");
      expect(JSON.stringify(completed.publicEvents)).not.toContain(f.target);
      for (const hold of f.held)
        expect(JSON.stringify(completed.publicEvents)).not.toContain(hold);
    }
  },
);
