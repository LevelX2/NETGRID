import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import {
  add,
  fixture,
  play,
  choose,
  installOption,
} from "../../../tests/maintenance-window/spare-parts-catalogue/fixture";
import { CardChoicePanel } from "../features/actions/CardChoicePanel";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
  shouldUseCardChoicePanel,
  boardCardActionLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  createPortal: (children: unknown) => children,
}));
beforeEach(() => vi.stubGlobal("document", { body: {} }));
afterEach(() => vi.unstubAllGlobals());

it.each(["de", "en", "fr"] as const)(
  "renders native and numbered choices and the actual public chronicle in %s",
  (locale) => {
    const messages = { de, en, fr }[locale];
    const titles = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages,
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate;
    const input = fixture(5);
    add(input, 668, "second", "stack");
    const search = play(input);
    const both = choose(search, ["card_found", "card_second"]);
    const secondInstalled = choose(both, [installOption(both, "second")]);
    const bothKept = choose(both, []);
    const poor = fixture(1);
    add(poor, 668, "second", "stack");
    const neither = choose(play(poor), ["card_found", "card_second"]);
    const offered = choose(search, ["card_found"]);
    for (const state of [search, offered, both])
      for (const view of [
        getPlayerView(state, "runner"),
        buildMatchPlayerOffer(getPlayerView(state, "runner")),
      ]) {
        const choice = view.pendingChoice!;
        expect(shouldUseCardChoicePanel(choice)).toBe(true);
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <CatalogCardPresentationsProvider value={titles}>
              <CardChoicePanel
                choice={choice}
                action={view.legalActions[0]!}
                view={view}
                disabled={false}
                highlighted={false}
                enrichCard={(card) => card}
                onChoiceOptions={() => undefined}
              />
            </CatalogCardPresentationsProvider>
          </IntlProvider>,
        );
        expect(html).toContain(choicePromptPresentationLabel(choice, locale));
        expect(html).not.toMatch(/missing|undefined/);
        if (state === search)
          expect(choicePromptPresentationLabel(choice, locale)).toContain("2");
        if (state === both) expect(choice.options).toHaveLength(2);
        if (state === offered) {
          expect(choice.options).toHaveLength(1);
          const option = choice.options[0]!;
          expect(
            choiceOptionPresentationLabel(choice, option, locale, titles, view),
          ).toContain(
            boardCardActionLabel(
              view,
              option.runnerInstallAction!,
              titles,
              locale,
            ),
          );
          expect(html).toContain("card-choice-install-route");
        }
      }
    const installed = choose(offered, [installOption(offered, "found")]);
    const declined = choose(offered, []);
    const unavailable = choose(play(fixture(1)), ["card_found"]);
    const empty = choose(search, []);
    for (const state of [
      search,
      offered,
      installed,
      declined,
      unavailable,
      empty,
      both,
      secondInstalled,
      bothKept,
      neither,
    ]) {
      for (const side of ["runner", "corp"] as const) {
        const events = getPlayerView(state, side).publicEvents;
        const event = events.at(-1)!;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: titles,
        });
        const status = event.publicPayload.drawInstallStatus;
        if (typeof status === "string")
          expect(item.title).toContain(
            translate(`details.searchInstall_${status}`, {
              source: titles[1247]!.title,
              target: titles[state === secondInstalled ? 668 : 351]!.title,
              credits: state === secondInstalled ? 2 : 4,
            }),
          );
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={titles}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).toContain(titles[1247]!.title);
        expect(html).toContain("turnActionBadge");
        expect(html).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
        );
        if (
          state === installed ||
          state === declined ||
          state === unavailable
        ) {
          expect(html).toContain(titles[351]!.title.replace(/&/g, "&amp;"));
          // The reveal/move/shuffle result must survive the subsequent install decision.
          expect(html).toContain(
            {
              de: "Stack gemischt",
              en: "shuffled the stack",
              fr: "pile mélangée",
            }[locale],
          );
        }
        if ([both, secondInstalled, bothKept, neither].includes(state)) {
          for (const id of [351, 668])
            expect(html).toContain(titles[id]!.title.replace(/&/g, "&amp;"));
          if (state === secondInstalled)
            expect(html.split(titles[668]!.title).length).toBeGreaterThan(2);
        }
        if (state === search || state === empty)
          expect(html).not.toContain("R&amp;D Interface");
      }
    }
  },
);
