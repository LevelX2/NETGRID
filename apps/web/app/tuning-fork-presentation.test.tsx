import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { markupText, accessibleCreditText, markupElementTexts } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  assertReplay,
  breakOffer,
  fixture,
  offer,
} from "../../../tests/maintenance-window/tuning-fork/fixture";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
} from "./action-board-ui";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders native and numbered Tuning Fork menus and actual pump/single/pair outcomes in %s",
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
    const source = presentations[711]!.title;
    const target = presentations[442]!.title;
    const f = fixture(442);
    expect(f.state.run?.encounteredIceId).toBe(f.target);
    expect(getPlayerView(f.state, "runner").legalActions.some((a) => a.source === f.source && a.type === "break_subroutine")).toBe(false);
    const pumped = apply(f.state, offer(f.state, "pump_breaker", (a) => a.source === f.source));
    expect(pumped.runner.credits).toBe(f.state.runner.credits - 2);
    expect(pumped.run?.brokenSubroutineIndexes).toEqual([]);
    const native = getPlayerView(pumped, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const actions = view.legalActions.filter((a) => a.source === f.source);
      const original = structuredClone(actions);
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, presentations, locale),
      );
      expect(actions).toHaveLength(7);
      expect(new Set(labels).size).toBe(7);
      expect(labels.every((label) => !label.includes(source))).toBe(true);
      for (const action of actions.filter(
        (a) => a.type === "break_subroutine",
      )) {
        const label = boardCardActionLabel(view, action, presentations, locale);
        expect(label).toContain(target);
        expect(label).toContain("ICE 1");
        expect(
          runAwareActionButtonLabel(view, action, presentations, locale),
        ).toContain(label.slice(label.lastIndexOf("(")));
      }
      const markup = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <CardActionsPopover
            actions={actions}
            anchorRef={{ current: null }}
            disabled={false}
            actionLabelForAction={(a) =>
              boardCardActionLabel(view, a, presentations, locale)
            }
            onAction={() => {}}
          />
        </IntlProvider>,
      );
      const rendered = markupText(markup);
      for (const label of labels) expect(rendered).toContain(label);
      expect(markupElementTexts(markup, "button", { name: "role", value: "menuitem" })).toHaveLength(7);
      expect(actions).toEqual(original);
    }

    let state = pumped;
    const single = breakOffer(state, 1);
    state = apply(state, single);
    expect(state.runner.credits).toBe(pumped.runner.credits - 1);
    expect(state.run?.brokenSubroutineIndexes.slice().sort()).toEqual(single.subroutineIndexes!.slice().sort());
    const pair = breakOffer(state, 2);
    expect(pair.subroutineIndexes?.some((i) => state.run!.brokenSubroutineIndexes.includes(i))).toBe(false);
    const beforePair = state;
    state = apply(state, pair);
    expect(state.runner.credits).toBe(beforePair.runner.credits - 1);
    expect(state.runner.credits).toBe(f.state.runner.credits - 4);
    expect(state.run?.brokenSubroutineIndexes).toEqual([0, 1, 2]);
    assertReplay(f.beforeRun, state);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(state, side).publicEvents.slice(-3);
      expect(events.map((e) => e.type)).toEqual([
        "pump_breaker",
        "break_subroutine",
        "break_subroutine",
      ]);
      const context = {
        translate,
        cardPresentationsById: presentations,
      };
      const items = events.map((event) => {
        expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        return formatChronicleEvent(event, side, context);
      });
      for (const item of items) expect(item.title).toContain(source);
      expect(items[0]!.title).toMatch(/\b1\b/);
      expect(items[0]!.description).toContain(
        translate("details.pumpDetails", {
          strength: "+1",
          duration: "current_encounter",
          after: 3,
        }),
      );
      const payment = translate("event.breakerPaymentPoolOnly", { amount: 2 });
      expect(items[0]!.title.split(payment)).toHaveLength(2);
      expect(items[0]!.description).not.toContain(payment);
      for (const item of items.slice(1)) {
        expect(item.title).toContain(target);
        const cost = translate("details.breakCost", { amount: 1 });
        expect(item.title).toContain(cost);
        expect(item.description ?? "").not.toContain(cost);
        expect(item.title).not.toContain(
          translate("event.breakerPaymentPoolOnly", { amount: 1 }),
        );
      }
      expect(items[1]!.title).toMatch(/1/);
      expect(items[2]!.title).toMatch(/2.*3/);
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
            cardLanguage="en"
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const rendered = accessibleCreditText(html);
      for (const item of items) expect(rendered).toContain(item.title);
      expect(rendered).not.toMatch(
        /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
      );
    }
    const hidden = JSON.stringify(getPlayerView(f.beforeRun, "runner"));
    expect(hidden).not.toContain("Cortical Scanner");
    expect(hidden).not.toContain("Kortexscanner");
  },
);
