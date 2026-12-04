import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  pump,
  offer,
  apply,
  isOverload,
} from "../../../tests/maintenance-window/crowbar/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders native Crowbar effects for both perspectives and the unchanged numbered menu in %s",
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
    const pumped = pump(f.state, f.breaker);
    const ordinary = apply(
      pumped,
      offer(pumped, (a) => a.type === "break_subroutine" && !isOverload(a)),
    );
    const full = apply(pumped, offer(pumped, isOverload));
    const partial = apply(ordinary, offer(ordinary, isOverload));
    const passed = apply(
      full,
      offer(full, (a) => a.type === "continue_run"),
    );
    const ended = apply(
      passed,
      offer(passed, (a) => a.type === "jack_out"),
    );
    const repaired = apply(
      ended,
      offer(ended, (a) => a.type === "repair_card"),
    );
    const title = presentations[710]!.title;
    const ice = presentations[481]!.title;
    for (const [kind, state] of [
      ["pump", pumped],
      ["ordinary", ordinary],
      ["full", full],
      ["partial", partial],
      ["repair", repaired],
    ] as const) {
      for (const side of ["runner", "corp"] as const) {
        const view = getPlayerView(state, side);
        const event = view.publicEvents.at(-1)!;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        });
        expect(item.title).toContain(title);
        if (kind === "pump") expect(item.title).toContain("3");
        if (kind === "ordinary" || kind === "full" || kind === "partial")
          expect(item.title).toContain(ice);
        if (kind === "ordinary") expect(item.title).toContain("1");
        if (kind === "full") expect(item.title).toContain("1, 2");
        if (kind === "partial") expect(item.title).toContain("2");
        if (kind === "full" || kind === "partial") {
          expect(event.publicPayload.breakerEnteredMaintenance).toBe(true);
          expect(item.title).toMatch(/überlastet|overloaded|surcharge/);
          expect(item.title).toMatch(/abgeschaltet|inactive|inactif/);
          expect(formatChronicleEvent(event, side).title).toMatch(
            /überlastet.*abgeschaltet/,
          );
        } else if (kind !== "repair")
          expect(event.publicPayload.breakerEnteredMaintenance).toBeUndefined();
        if (kind === "repair")
          expect(item.title).toMatch(/entfernt|removed|retiré/);
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={[event]}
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
        expect(html).toContain(title);
        expect(html).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
        );
        if (kind === "full" || kind === "partial")
          expect(html).toMatch(/überlastet|overloaded|surcharge/);
        const hidden =
          side === "runner"
            ? [...state.corp.hq, ...state.corp.rd]
            : state.runner.grip;
        for (const id of hidden)
          expect(JSON.stringify(event)).not.toContain('"' + id + '"');
      }
    }
    for (const numbered of [false, true]) {
      const native = getPlayerView(pumped, "runner");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const actions = view.legalActions.filter((a) => a.source === f.breaker);
      const original = structuredClone(actions);
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, presentations, locale),
      );
      expect(new Set(labels).size).toBe(actions.length);
      expect(labels.every((label) => !label.includes(title))).toBe(true);
      for (const label of labels) {
        expect(label).toContain(ice);
        expect(label).toMatch(/(?:HQ|QG) ICE 1/);
      }
      actions.forEach((action, i) =>
        expect(
          runAwareActionButtonLabel(view, action, presentations, locale),
        ).toBe(labels[i]),
      );
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <CatalogCardPresentationsProvider value={presentations}>
            <CardImagePreferenceContext.Provider
              value={{
                cardImageSourcePreference: "netgrid",
                cardLanguage: locale,
                showSetBadges: false,
              }}
            >
              <CardActionsPopover
                actions={actions}
                anchorRef={{ current: null }}
                disabled={false}
                onAction={() => {}}
                actionLabelForAction={(a) =>
                  boardCardActionLabel(view, a, presentations, locale)
                }
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(html.match(/role="menuitem"/g)).toHaveLength(actions.length);
      expect(html).toMatch(
        /Quelle überlasten|Overload source|Surcharger la source/,
      );
      expect(actions).toEqual(original);
    }
  },
);
