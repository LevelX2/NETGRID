import { getPlayerView } from "../../../../packages/engine/src/index";
import { addCorpCardToHqForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  choose,
  playMulticompile,
  selectCopy,
  setupMulticompile,
} from "../../../../tests/chrysalid-matrix/outsourced-multicompile/fixture";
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
  1035: {
    title: "Outsourced Multicompile",
    type: "operation",
    localizations: {
      de: { title: "Ausgelagerte Mehrfachkompilierung", rulesText: "" },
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
  "in $locale for $side, distinguishes the private plan from the actual installed/reezzed fort and both payments",
  ({ locale, side }) => {
    const f = setupMulticompile(13, "chronicle", 2, 444);
    const decoy = addCorpCardToHqForTest(
      f.state,
      435,
      "unrelated-hidden-card-chronicle",
    );
    const open = playMulticompile(f.state, f.source);
    const openView = getPlayerView(open, side);
    const opened = render(locale, openView, side);
    expect(opened).toContain(
      {
        de: "plant die gleichnamigen HQ-Karten verdeckt",
        en: "same-title HQ copies privately",
        fr: "planifie en privé",
      }[locale],
    );
    expect(opened).not.toContain("Crystal Wall");
    const queue = selectCopy(
      selectCopy(open, f.copies[0]!, "hq"),
      f.copies[1]!,
      "hq",
    );
    const planned = getPlayerView(queue, side);
    if (side === "corp") {
      const choice = openView.pendingChoice!;
      const option = choice.options.find(
        (o) => o.value === f.copies[0] && o.metadata?.targetServerId === "hq",
      )!;
      expect(choicePromptPresentationLabel(choice, locale)).not.toContain(
        "missing choice",
      );
      expect(
        choiceOptionPresentationLabel(
          choice,
          option,
          locale,
          presentations,
          openView,
        ),
      ).toMatch(/HQ|QG/);
      const commit = planned.pendingChoice!.options.find(
        (o) => o.id === "commit",
      )!;
      expect(
        choiceOptionPresentationLabel(
          planned.pendingChoice!,
          commit,
          locale,
          presentations,
          planned,
        ),
      ).toContain("(2)");
    } else {
      expect(openView.pendingChoice?.options ?? []).toHaveLength(0);
      expect(planned.pendingChoice?.options ?? []).toHaveLength(0);
    }
    expect(render(locale, planned, side)).not.toContain("Crystal Wall");
    const completed = getPlayerView(choose(queue, "commit"), side);
    const html = render(locale, completed, side);
    expect(html).toContain(
      locale === "de"
        ? "Ausgelagerte Mehrfachkompilierung"
        : "Outsourced Multicompile",
    );
    expect(html).toContain(locale === "de" ? "Kristallmauer" : "Crystal Wall");
    expect(html).toContain(
      {
        de: "installiert und gerezzt",
        en: "installed and rezzed",
        fr: "installé et activé",
      }[locale],
    );
    expect(html).toContain('data-credit-amount="1"');
    expect(html).toContain('data-credit-amount="8"');
    expect(JSON.stringify(completed.publicEvents)).not.toContain(decoy);
  },
);
