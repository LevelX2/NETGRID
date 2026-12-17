import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  choose,
  installFigureTarget,
  moveFigure,
  startFigureRun,
} from "../../../../tests/chrysalid-matrix/figure-in-the-shadows/fixture";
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
  1010: {
    title: "Figure in the Shadows",
    type: "asset",
    localizations: { de: { title: "Gestalt im Schatten", rulesText: "" } },
  },
  1016: { title: "lady@butterfield.bm", type: "upgrade" },
  30: {
    title: "Street Enforcer",
    type: "upgrade",
    localizations: { de: { title: "Straßen-Vollstrecker", rulesText: "" } },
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
  "shows real install, move and re-rez decisions in $locale to $side without exposing HQ alternatives",
  ({ locale, side }) => {
    const f = startFigureRun(2, "chronicle");
    const open = getPlayerView(f.open, side);
    const window = render(locale, open, side);
    expect(window).not.toContain("lady@butterfield.bm");
    expect(JSON.stringify(open.publicEvents)).not.toContain(f.secret);
    expect(JSON.stringify(open.pendingChoice ?? {})).not.toContain(f.secret);
    if (side === "corp") {
      const choice = open.pendingChoice!;
      const option = choice.options.find((o) => o.value === f.target)!;
      expect(choicePromptPresentationLabel(choice, locale)).toContain("Sysop");
      expect(
        choiceOptionPresentationLabel(
          choice,
          option,
          locale,
          presentations,
          open,
        ),
      ).toContain("lady@butterfield.bm");
      expect(
        choiceOptionPresentationLabel(
          choice,
          option,
          locale,
          presentations,
          open,
        ),
      ).toMatch(/2 [Cc]r[eé]dits/);
    } else {
      expect(open.pendingChoice?.options ?? []).toHaveLength(0);
    }

    const installed = getPlayerView(
      installFigureTarget(f.open, f.target, "hq"),
      side,
    );
    const install = render(locale, installed, side);
    expect(install).toContain(
      locale === "de" ? "Gestalt im Schatten" : "Figure in the Shadows",
    );
    expect(install).toContain("lady@butterfield.bm");
    expect(install).toContain(
      {
        de: "für Installation und Rez",
        en: "trashed to install and rez",
        fr: "détruite pour installer et activer",
      }[locale],
    );
    expect(install).toContain('data-credit-amount="2"');
    expect(JSON.stringify(installed.publicEvents)).not.toContain(f.secret);

    const fMove = moveFigure(3, "chronicle-move");
    const view = getPlayerView(choose(fMove.moved, "rez"), side);
    const accepted = render(locale, view, side);
    expect(accepted).toContain(
      { de: "derezzt und von HQ", en: "moved it from HQ", fr: "déplacé de HQ" }[
        locale
      ],
    );
    expect(accepted).toContain(
      {
        de: "den verschobenen Sysop",
        en: "rezzed the moved Sysop",
        fr: "a activé le Sysop déplacé",
      }[locale],
    );
    expect(accepted).toContain('data-credit-amount="2"');
    expect(accepted).toContain('data-credit-amount="1"');
    const declined = render(
      locale,
      getPlayerView(choose(fMove.moved, "decline"), side),
      side,
    );
    expect(declined).toContain(
      { de: "ungerezzt gelassen", en: "derezzed in R", fr: "inactif dans R" }[
        locale
      ],
    );
  },
);
