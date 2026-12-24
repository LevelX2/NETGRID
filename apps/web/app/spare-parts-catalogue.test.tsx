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
  add,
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

function choiceButtonClicks(testId: string) {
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
  return clicks;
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
    const buttons = choiceButtonClicks(`card-choice-${decision}`);
    expect(buttons).toHaveLength(1);
    buttons[0]!();
    const installing = decision === "install";
    expect(submit).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ actionId: action.actionId }),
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
        const action = view.legalActions.find(
          (a) => a.type === "resolve_choice",
        )!;
        const submit = vi.fn();
        const html = renderToStaticMarkup(
          <IntlProvider locale={locale} messages={messages} timeZone="UTC">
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
        expect(html).toContain(choicePromptPresentationLabel(choice, locale));
        expect(html).not.toMatch(/missing|undefined/);
        if (state === search) {
          expect(choicePromptPresentationLabel(choice, locale)).toContain("2");
          expect(html).toContain('data-testid="card-choice-submit"');
          expect(html).not.toContain('data-testid="card-choice-install"');
          continue;
        }
        expect(choice.options).toHaveLength(state === both ? 2 : 1);
        expect(html).toContain(messages.Actions.cardChoice.submit.installNow);
        expect(html).toContain(
          state === both
            ? messages.Actions.cardChoice.submit.skipInstall
            : messages.Actions.cardChoice.submit.keepInHand,
        );
        expect(html).not.toContain('data-testid="card-choice-option"');
        expect(html).not.toContain('data-testid="card-choice-submit"');
        const installs = choiceButtonClicks("card-choice-install");
        expect(installs).toHaveLength(choice.options.length);
        for (const [index, option] of choice.options.entries()) {
          const label = choiceOptionPresentationLabel(
            choice,
            option,
            locale,
            titles,
            view,
          );
          expect(label).toContain(
            boardCardActionLabel(
              view,
              option.runnerInstallAction!,
              titles,
              locale,
            ),
          );
          expect(html).toContain(renderToStaticMarkup(label));
          installs[index]!();
        }
        const keep = choiceButtonClicks("card-choice-keep");
        expect(keep).toHaveLength(1);
        keep[0]!();
        expect(submit.mock.calls).toEqual([
          ...choice.options.map((option) => [
            expect.objectContaining({ actionId: action.actionId }),
            choice.choiceId,
            [option.id],
          ]),
          [expect.objectContaining({ actionId: action.actionId }), choice.choiceId, []],
        ]);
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
        expect(state.runner.clicks).toBe(input.runner.clicks - 1);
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
          if (state === secondInstalled) {
            expect(state.runner.rig.hardware).toContain("second");
            expect(state.runner.grip).toContain("found");
          }
        }
        if (state === search || state === empty)
          expect(html).not.toContain("R&amp;D Interface");
      }
    }
  },
);
