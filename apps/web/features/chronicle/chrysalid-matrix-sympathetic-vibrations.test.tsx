import { localizedActionButtonLabel } from "../../app/action-board/localized-label";
import { installedIceActionTargetDetail } from "../../app/action-board/targets";
import { choicePromptPresentationLabel } from "../../app/action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "../../app/action-board/choice-option";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  choose,
  offer,
  offers,
  vibrations,
} from "../../../../tests/chrysalid-matrix/sympathetic-vibrations/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1070: {
    title: "Sympathetic Vibrations",
    type: "event",
    localizations: { de: { title: "Resonanzschwingungen", rulesText: "" } },
  },
  1025: {
    title: "Acid Wall",
    type: "ice",
    localizations: { de: { title: "Säurewand", rulesText: "" } },
  },
};

const f = vibrations();
const played = apply(
  f.state,
  offers(f.state, f.source).find((a) => a.payload?.targetCardId === f.rd)!,
);
const opened = apply(
  played,
  offer(played, "runner", (a) => a.type === "end_turn"),
);
const rezzed = choose(opened, "rez:fixed");
const end = choose(rezzed, "decline");

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["runner", "corp"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows both actual public targets, cost and independent decisions to $side in $locale",
  ({ locale, side }) => {
    const events = getPlayerView(end, side).publicEvents;
    expect(
      events.some((e) => e.publicPayload.namedIceDerezAdditionalCredits === 6),
    ).toBe(true);
    expect(
      events.some((e) => e.publicPayload.namedIceRezCreditsPaid === 0),
    ).toBe(true);
    expect(
      events.some((e) => e.publicPayload.namedIceRezResolved === false),
    ).toBe(true);
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={events}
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
    expect(html).toContain(
      locale === "de" ? "Resonanzschwingungen" : "Sympathetic Vibrations",
    );
    expect(html).toContain('data-credit-amount="7"');
    expect(html).toContain('data-credit-amount="6"');
    expect(html).toContain(
      { de: "für die ICE", en: "for the ICE", fr: "pour les glaces" }[locale],
    );
    const opening = {
      de: "jetzt kostenlos rezzen",
      en: "for free.",
      fr: "gratuitement.",
    }[locale];
    expect(html.split(opening)).toHaveLength(3);
    expect(html).toContain(
      { de: "derezzt gelassen", en: "derezzed after", fr: "reste dérézzée" }[
        locale
      ],
    );
    expect(html).not.toContain(f.concealed);
  },
);

it("distinguishes the publicly known same-title slots and renders both localized choices", () => {
  const view = getPlayerView(f.state, "runner");
  const offered = view.legalActions.filter(
    (a) => a.source === f.source && a.payload?.targetCardDefinitionId === 1025,
  );
  expect(offered).toHaveLength(2);
  const label = localizedActionButtonLabel(offered[0]!, "de", presentations);
  expect(label).toBe("2 gleichnamige ICE derezzen");
  const slots = offered.map((a) =>
    installedIceActionTargetDetail(view, a, presentations, "de", label),
  );
  expect(slots[0]).toContain("ICE 1");
  expect(slots[1]).toContain("ICE 2");
  const corp = getPlayerView(opened, "corp");
  const choice = corp.pendingChoice!;
  expect(choicePromptPresentationLabel(choice, "de", presentations)).toContain(
    "Säurewand kostenlos rezzen",
  );
  expect(
    choiceOptionPresentationLabel(
      choice,
      choice.options[0]!,
      "de",
      presentations,
      corp,
    ),
  ).toContain("kostenlos rezzen");
  expect(
    choiceOptionPresentationLabel(
      choice,
      choice.options[1]!,
      "fr",
      presentations,
      corp,
    ),
  ).toBe("Laisser dérézzée");
});
