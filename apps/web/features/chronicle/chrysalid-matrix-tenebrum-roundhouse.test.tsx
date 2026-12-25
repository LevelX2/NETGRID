import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { publicInstallationOf } from "../../../../packages/engine/src/game/state/public-installation";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  choose,
  dualDecks,
  switchDeck,
} from "../../../../tests/chrysalid-matrix/tenebrum-roundhouse/fixture";
import { choicePromptPresentationLabel } from "../../app/action-board/choice-prompt";
import { choiceOptionPresentationLabel } from "../../app/action-board/choice-option";
import { RunnerHostedCardCluster } from "../game-board/RunnerHostedCardCluster";
import { accessibleCreditText } from "../../test-utils/markup";
import { createTranslator } from "use-intl";
import { ChroniclePanel } from "./ChroniclePanel";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
const messages = { de, en, fr };
const presentations = {
  1051: {
    title: "TENEBRUM™ Roundhouse",
    type: "hardware",
    localizations: {
      de: { title: "TENEBRUM™ Ringlokschuppen", rulesText: "" },
    },
  },
  1053: { title: "TENEBRUM™ Runabout", type: "hardware" },
  1054: {
    title: "TENEBRUM™ Sidecar",
    type: "hardware",
    localizations: { de: { title: "TENEBRUM™ Beiwagen", rulesText: "" } },
  },
};
it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows the actual paid switch, result and public slot count for $side in $locale",
  ({ locale, side }) => {
    const f = dualDecks();
    const again = switchDeck(f.state, f.source);
    const end = choose(again, `restore:${f.first}`);
    expect(f.opened.runner.credits - f.state.runner.credits).toBe(5);
    expect(end.runner.credits).toBe(again.runner.credits);
    expect(end.runner.rig.hardware).toContain(f.first);
    expect(end.specialZones?.setAside).toContain(f.second);
    expect(end.runner.rig.hardware).not.toContain(f.second);
    const view = getPlayerView(end, side);
    const cards = (side === "runner" ? view.own.rig : view.opponent.rig) ?? [];
    expect(end.runner.rig.hardware).toContain(f.source);
    const hostRef =
      side === "runner" ? f.source : publicInstallationOf(end, f.source);
    const host = cards.find((c) => c.instanceId === hostRef)!;
    expect(host.deckHost).toMatchObject({
      capacity: 2,
      activeDeckCount: 1,
      parkedDeckCount: 1,
    });
    const html = renderToStaticMarkup(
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
        <RunnerHostedCardCluster
          hostCard={host}
          rig={cards}
          renderCard={(card) => <span>{card.title}</span>}
        />
      </IntlProvider>,
    );
    const visible = accessibleCreditText(html)
      .replace(/\s+/gu, " ")
      .replace(/\s+([.,;:])/gu, "$1");
    expect(visible).toContain(
      locale === "de" ? "TENEBRUM™ Ringlokschuppen" : "TENEBRUM™ Roundhouse",
    );
    expect(visible).toContain(
      {
        de: "muss jetzt für",
        en: "has to choose an active Deck",
        fr: "doit maintenant choisir",
      }[locale],
    );
    expect(visible).toContain(
      {
        de: "kostenlos aufgedeckt",
        en: "face up at no cost",
        fr: "face visible gratuitement",
      }[locale],
    );
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
    });
    expect(visible).toContain(
      t("details.deckHostSwitchInstalled", {
        source:
          locale === "de"
            ? "TENEBRUM™ Ringlokschuppen"
            : "TENEBRUM™ Roundhouse",
        deck: locale === "de" ? "TENEBRUM™ Beiwagen" : "TENEBRUM™ Sidecar",
        paid: 5,
      })
        .replace(/\s+([.,;:])/gu, "$1")
        .replace(/\.$/u, ""),
    );
    expect(visible).toContain(
      {
        de: "geparkt (Platz für 2)",
        en: "parked (capacity 2)",
        fr: "en réserve (capacité: 2)",
      }[locale],
    );
    expect(view.specialZones?.setAside[0]?.known).toBe(side === "runner");
    if (side === "runner")
      expect(view.specialZones?.setAside[0]?.instanceId).toBe(f.second);
    else expect(view.specialZones?.setAside[0]?.definitionId).toBeUndefined();
  },
);

it("localizes the mandatory switch and distinguishes the paid new Deck from the free restore", () => {
  const f = dualDecks();
  const view = getPlayerView(f.opened, "runner");
  const choice = view.pendingChoice!;
  expect(choicePromptPresentationLabel(choice, "de", presentations)).toContain(
    "TENEBRUM™ Ringlokschuppen",
  );
  const restore = choice.options.find((o) => o.id === `restore:${f.first}`)!;
  expect(
    choiceOptionPresentationLabel(choice, restore, "fr", presentations, view),
  ).toContain("gratuit");
  const add = choice.options.find((o) => o.id === `install:${f.second}`)!;
  expect(
    choiceOptionPresentationLabel(choice, add, "en", presentations, view),
  ).toContain("5 credits");
});
