import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  installNew,
  openNextCorpTurn,
  advance,
  place,
  apply,
} from "../../../tests/maintenance-window/prototype-works/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders native discounts and actual turn-start overload in %s without hidden identities",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const f = fixture();
    const advanced = apply(f.state, advance(f.state, f.agenda));
    const open = openNextCorpTurn(advanced);
    const state = place(open, f.agenda);
    expect(advanced.corp.credits).toBe(f.state.corp.credits);
    expect(advanced.cardInstances[f.agenda]!.advancementCounters).toBe(
      f.state.cardInstances[f.agenda]!.advancementCounters + 1,
    );
    expect(state.corp.credits).toBe(open.corp.credits - 2);
    expect(state.corp.clicks).toBe(open.corp.clicks - 1);
    expect(state.cardInstances[f.source]!.maintenance).toBe(true);
    expect(state.cardInstances[f.agenda]!.advancementCounters).toBe(
      open.cardInstances[f.agenda]!.advancementCounters + 2,
    );
    expect(state.cardInstances[f.bank]!.advancementCounters).toBe(
      open.cardInstances[f.bank]!.advancementCounters,
    );
    for (const side of ["corp", "runner"] as const) {
      const history = getPlayerView(state, side).publicEvents;
      const events = [
        history.find(
          (event) => event.eventId === advanced.eventLog.at(-1)?.eventId,
        )!,
        history.at(-1)!,
      ];
      expect(events[1]!.publicPayload.actionType).toBe("resolve_choice");
      const effects = events[1]!.publicPayload.resolvedEffects;
      const placement = effects?.find(
        (e) => e.kind === "counter_change" && e.sourceDefinitionId === 721,
      );
      expect(placement).toMatchObject({
        counterMutation: {
          counterType: "advancement",
          operation: "add",
          amount: 2,
          scope: {
            kind: "installed_corp_card",
            serverId: "r2",
            area: "root",
            positionKey: "root:0",
          },
        },
      });
      expect(placement?.targetCardDefinitionId).toBeUndefined();
      expect(effects).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: "lose_actions",
            sourceDefinitionId: 721,
            side: "corp",
            amount: 1,
          }),
        ]),
      );
      const items = events.map((event) =>
        formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        }),
      );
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
            cardPresentationsById={presentations}
            displayMode="text-card"
            detailMode="simple"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      expect(html).toContain(
        renderToStaticMarkup(<>{presentations[721]!.title}</>),
      );
      expect(html).toContain("2");
      expect(html).toMatch(/Remote 2|Serveur distant 2|Außenfort 2/);
      expect(html).not.toContain(
        renderToStaticMarkup(<>{presentations[432]!.title}</>),
      );
      expect(html).not.toMatch(
        /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
      );
      expect(items[0]!.title).toContain(presentations[721]!.title);
      expect(items[0]!.title).toContain("0");
      expect(items[1]!.title).toContain(presentations[721]!.title);
      expect(items[1]!.title).toMatch(/Remote 2|Serveur distant 2|Außenfort 2/);
      expect(items[1]!.title).toMatch(/2 [Cc]r[eé]dits/);
      expect(items[1]!.title).toMatch(
        /erste Aktion|first action|première action/,
      );
    }
    expect(getPlayerView(open, "runner").pendingChoice).toBeUndefined();
    const options = getPlayerView(open, "corp").pendingChoice!.options;
    const agenda = options.find((o) => o.value === f.agenda);
    expect(agenda?.metadata?.placements).toMatchObject([
      { serverId: "r2", rootPosition: 1, amount: 2 },
    ]);
    expect(options.filter((o) => o.value === "decline")).toHaveLength(1);
  },
);
it.each(["de", "en", "fr"] as const)(
  "distinguishes identical installed targets in native and numbered %s choices",
  (locale) => {
    const f = fixture();
    const installed = installNew(f.state, 432);
    const state = openNextCorpTurn(installed.state);
    const native = getPlayerView(state, "corp");
    const catalog = Object.fromEntries(
      listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
    );
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const choice = view.pendingChoice!;
      expect(
        choicePromptPresentationLabel(choice, locale, catalog),
      ).not.toMatch(/Choose none|Passen|[[]missing/);
      const labels = choice.options
        .filter(
          (option) => option.metadata?.placements?.[0]?.definitionId === 432,
        )
        .map((option) =>
          choiceOptionPresentationLabel(choice, option, locale, catalog),
        );
      expect(labels).toHaveLength(2);
      expect(new Set(labels).size).toBe(2);
      const decline = choice.options.find(
        (option) => option.value === "decline",
      );
      expect(decline).toBeDefined();
      expect(
        choiceOptionPresentationLabel(choice, decline!, locale, catalog),
      ).toMatch(/Passen|Pass|Passer/);
      for (const label of labels) {
        expect(label).toMatch(/Außenfort|Remote|Serveur distant/);
        expect(label).toContain(
          catalog[432]!.localizations?.[locale]?.title ?? catalog[432]!.title,
        );
        expect(label).toMatch(/2 [Cc]r[eé]dits/);
        expect(label).toMatch(
          /2 (Entwicklungsmarker|advancement counters|pions avancement)/,
        );
      }
    }
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
  },
);

it("does not publish an overload, target identity, or paid effect on decline", () => {
  const f = fixture();
  const open = openNextCorpTurn(f.state);
  const state = place(open, "decline");
  for (const side of ["corp", "runner"] as const) {
    const events = getPlayerView(state, side).publicEvents;
    expect(
      events.slice(getPlayerView(open, side).publicEvents.length),
    ).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          publicPayload: expect.objectContaining({
            corpStartOverloadAdvancePaid: true,
          }),
        }),
      ]),
    );
  }
  expect(state.corp.credits).toBe(open.corp.credits);
  expect(state.corp.clicks).toBe(open.corp.clicks);
  expect(state.cardInstances[f.agenda]!.advancementCounters).toBe(
    open.cardInstances[f.agenda]!.advancementCounters,
  );
});
