import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { Children, isValidElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
import {
  assertReplay,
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

const portal = vi.hoisted(() => vi.fn((children: ReactNode) => children));
vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  createPortal: portal,
}));
beforeEach(() => vi.stubGlobal("document", { body: {} }));
afterEach(() => {
  vi.unstubAllGlobals();
  portal.mockClear();
});

function clickChoiceButton(testId: string) {
  const clicks: (() => void)[] = [];
  function visit(children: ReactNode) {
    Children.forEach(children, (node) => {
      if (
        !isValidElement<{
          children?: ReactNode;
          "data-testid"?: string;
          disabled?: boolean;
          onClick?: () => void;
        }>(node)
      )
        return;
      const props = node.props;
      if (
        node.type === "button" &&
        props["data-testid"] === testId &&
        !props.disabled &&
        props.onClick
      )
        clicks.push(props.onClick);
      visit(props.children);
    });
  }
  visit(portal.mock.lastCall![0]);
  expect(clicks).toHaveLength(1);
  clicks[0]!();
}

it.each(["install", "keep"] as const)(
  "resolves the numbered Fragment Catcher offer in one click (%s)",
  (decision) => {
    const initial = fixture(3);
    initial.runner.clicks = 4;
    initial.cardInstances.found!.definitionId = 733;
    const search = play(initial);
    const offered = choose(search, [
      search.pendingChoice!.options.find((o) => o.value === "found")!.id,
    ]);
    const view = buildMatchPlayerOffer(getPlayerView(offered, "runner"));
    const choice = view.pendingChoice!;
    const action = view.legalActions.find((a) => a.type === "resolve_choice")!;
    const submit = vi.fn();
    const titles = {
      733: { title: "Splitterfänger" },
      1247: { title: "Ersatzteilkatalog" },
    };
    const html = renderToStaticMarkup(
      <IntlProvider locale="de" messages={de} timeZone="UTC">
        <CatalogCardPresentationsProvider value={titles}>
          <CardChoicePanel
            choice={choice}
            action={action}
            view={view}
            disabled={false}
            highlighted={false}
            enrichCard={(card) => card}
            onChoiceOptions={submit}
          />
        </CatalogCardPresentationsProvider>
      </IntlProvider>,
    );
    expect(html).toMatch(/Splitterfänger[^<]*2 Credits/);
    expect(html).toContain("keine zusätzliche Aktion");
    expect(submit).not.toHaveBeenCalled();
    clickChoiceButton(`card-choice-${decision}`);
    const installing = decision === "install";
    expect(submit).toHaveBeenCalledExactlyOnceWith(
      action,
      choice.choiceId,
      installing ? [choice.options[0]!.id] : [],
    );
    const [submitted, choiceId, selectedOptionIds] = submit.mock.calls[0]!;
    const result = applyMatchActionOffer(offered, {
      matchId: offered.matchId,
      side: "runner",
      actionId: submitted.actionId,
      clientKnownStateVersion: offered.stateVersion,
      clientKnownMatchVersion: 1,
      idempotencyKey: `catalogue-${decision}`,
      selectedChoices: { choiceId, selectedOptionIds },
    });
    if (!result.ok) throw Error(result.error.code);
    const final = result.state;
    expect(final.pendingChoice).toBeUndefined();
    expect(final.runner.clicks).toBe(initial.runner.clicks - 1);
    expect(final.runner.credits).toBe(installing ? 0 : 2);
    expect(
      installing ? final.runner.rig.hardware : final.runner.grip,
    ).toContain("found");
    for (const side of ["runner", "corp"] as const) {
      expect(
        getPlayerView(final, side).publicEvents.at(-1)!.publicPayload
          .drawInstallStatus,
      ).toBe(installing ? "installed" : "declined");
    }
    assertReplay(initial, final);
  },
);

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
    const search = play(fixture(5));
    const offered = choose(search, ["card_found"]);
    for (const state of [search, offered])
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
          expect(html).toContain(messages.Actions.cardChoice.submit.installNow);
          expect(html).toContain(messages.Actions.cardChoice.submit.keepInHand);
          expect(html).not.toContain('data-testid="card-choice-option"');
          expect(html).not.toContain('data-testid="card-choice-submit"');
        } else {
          expect(html).toContain('data-testid="card-choice-submit"');
          expect(html).not.toContain('data-testid="card-choice-install"');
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
              target: titles[351]!.title,
              credits: 4,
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
        if (state === search || state === empty)
          expect(html).not.toContain("R&amp;D Interface");
      }
    }
  },
);
