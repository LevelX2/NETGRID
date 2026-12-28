import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  TOLLKEEPER,
  fixture,
  breakSubroutine,
  resolveEncounter,
} from "../../../tests/maintenance-window/tollkeeper/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import {
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders native Tollkeeper rez, breaks and actual subroutine outcomes in %s for both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const source = presentations[TOLLKEEPER]!.title;
    for (const { credits, broken } of [
      { credits: 0, broken: [] },
      { credits: 2, broken: [] },
      { credits: 5, broken: [0] },
      { credits: 5, broken: [1] },
      { credits: 5, broken: [0, 1] },
    ]) {
      const f = fixture(credits, broken.length > 0);
      expect(f.state.cardInstances[f.ice]?.rezzed).toBe(true);
      let state = f.state;
      for (const index of broken) state = breakSubroutine(state, index);
      for (const index of broken)
        expect(state.run?.brokenSubroutineIndexes).toContain(index);
      const beforeResolution = state;
      state = resolveEncounter(state);
      const lost = broken.includes(0)
        ? 0
        : Math.min(beforeResolution.runner.credits, 1);
      expect(state.runner.credits).toBe(beforeResolution.runner.credits - lost);
      expect(Boolean(state.run)).toBe(broken.includes(1));
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(state, side);
        const event = view.publicEvents.at(-1)!;
        const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate);
        const expected = [];
        if (!broken.includes(0)) {
          expected.push(
            translate("details.subroutineOutcome", {
              source,
              number: 1,
              outcome: translate("details.subroutine_runner_lose_credits", {
                amount: lost,
              }),
            }),
          );
        }
        if (!broken.includes(1)) {
          expected.push(
            translate("effect.numberedEndRunSubroutine", {
              source,
              number: 2,
            }),
          );
        }
        const titles = effects.map((effect) => effect.title);
        for (const title of expected) expect(titles).toContain(title);
        if (broken.includes(0)) {
          for (const amount of [0, 1])
            expect(titles).not.toContain(
              translate("details.subroutineOutcome", {
                source,
                number: 1,
                outcome: translate("details.subroutine_runner_lose_credits", {
                  amount,
                }),
              }),
            );
        }
        if (broken.includes(1))
          expect(titles).not.toContain(
            translate("effect.numberedEndRunSubroutine", { source, number: 2 }),
          );
        if (expected.length > 0)
          expect(publicChronicleCardDefinitionIds(event)).toContain(TOLLKEEPER);

        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={view.publicEvents.slice(f.approach.eventLog.length)}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const renderedText = accessibleCreditText(html);
        expect(renderedText).toContain(source);
        for (const outcome of expected) expect(renderedText).toContain(outcome);
        expect(renderedText).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
        );
      }
    }

    const hidden = fixture().installed;
    const runnerEvent = getPlayerView(hidden, "runner").publicEvents.at(-1)!;
    expect(publicChronicleCardDefinitionIds(runnerEvent)).not.toContain(
      TOLLKEEPER,
    );
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={[runnerEvent]}
          side="runner"
          cardDetailsById={{}}
          cardPresentationsById={presentations}
          displayMode="text-card"
          detailMode="simple"
          cardLanguage="en"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
    expect(html).not.toContain(source);
    expect(html).not.toContain("The Tollkeeper");
  },
);
