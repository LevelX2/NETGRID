import { expect, it } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";
import {
  fixture,
  hunter,
  avoid,
  choose,
  definitionId,
} from "../../../tests/maintenance-window/not-my-address/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "presents hidden installation, avoidance choices and actual results in %s from both sides",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const f = fixture();
    const installed = f.state,
      opened = hunter(installed);
    const title = cards[definitionId]!.title;
    for (const view of [
      getPlayerView(opened, "runner"),
      buildMatchPlayerOffer(getPlayerView(opened, "runner")),
    ]) {
      const choice = view.pendingChoice!;
      const option = choice.options.find(
        (o) => o.metadata?.tagAvoidanceDrawAmount === 1,
      )!;
      const label = choiceOptionPresentationLabel(
        choice,
        option,
        locale,
        cards,
        view,
      );
      expect(label).toContain(title);
      expect(label).toMatch(/1.*(Karte|card|carte)/i);
      expect(label).toMatch(/trash|effac/i);
      expect(choicePromptPresentationLabel(choice, locale)).not.toMatch(
        /missing|undefined/,
      );
    }
    expect(
      JSON.stringify(buildMatchPlayerOffer(getPlayerView(opened, "runner"))),
    ).not.toContain("runnerPreventionQuote");
    const drawn = opened.runner.stack[0]!;
    const used = avoid(opened, f.sources[0]!);
    const passed = choose(opened, "pass");
    const taxed = fixture(1, true),
      taxOpened = hunter(taxed.state);
    const drawing = avoid(taxOpened, taxed.sources[0]!);
    const completed = choose(drawing, "pay_credit");
    for (const [mode, state] of [
      ["installed", installed],
      ["opened", opened],
      ["used", used],
      ["passed", passed],
      ["drawing", drawing],
      ["completed", completed],
    ] as const) {
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(-1);
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = accessibleCreditMarkup(html).replace(/<[^>]*>/g, "");
        expect(text).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
        );
        expect(html).not.toContain("runnerPreventionQuote");
        if (mode === "installed") {
          expect(text).toMatch(
            /verdeckte Ressource|hidden resource|ressource installée face cachée/i,
          );
          expect(text).not.toContain(title);
        }
        if (mode === "opened") {
          expect(text).toMatch(/Tag|tag|marquage/);
          expect(text).not.toContain(title);
          expect(JSON.stringify(events)).not.toContain(String(definitionId));
        }
        if (mode === "used") {
          expect(text).toContain(title);
          expect(text).toMatch(/1.*(Tag|tag|marquage)/);
          expect(text).toMatch(/trash|effac/i);
          expect(text).toMatch(/1.*(Karte|card|carte)/i);
          expect(JSON.stringify(events)).not.toContain(drawn);
        }
        if (mode === "passed")
          expect(text).toMatch(/verzichtet|declined|refusé/i);
        if (mode === "drawing") expect(text).toContain(title);
        if (mode === "completed") {
          expect(text).toContain(title);
          expect(text).toMatch(/1.*(Karte|card|carte)/i);
        }
      }
    }
  },
);
