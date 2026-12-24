import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  encounterIce,
  breakCurrentSubroutine,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  encounterFixture,
  repairFixture,
  repairs,
  apply,
  offer,
  choose,
} from "../../../tests/maintenance-window/running-on-borrowed-time/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders encounter and repair results and real target menus in %s",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const title = presentations[702]!.title;
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const f = encounterFixture(2, 1);
    const opened = encounterIce(f.state, "rd", 691);
    const accepted = choose(opened, "use"),
      declined = choose(opened, "decline");
    let ended = declined;
    for (const index of [0, 1])
      ended = breakCurrentSubroutine(ended, 266, index);
    ended = apply(ended, offer(ended, "runner", "continue_run"));
    const ordinary = encounterFixture(1, 1);
    Object.assign(ordinary.state.cardInstances[ordinary.ice]!, {
      definitionId: 658,
      rezzed: true,
      faceup: true,
    });
    const entered = apply(
      ordinary.state,
      offer(
        ordinary.state,
        "runner",
        "start_run",
        (a) => a.payload?.serverId === "rd",
      ),
    );
    const repair = repairFixture();
    repair.state.cardInstances[repair.ice]!.rezzed = false;
    repair.state.cardInstances[repair.ice]!.faceup = false;
    const repaired = apply(
      repair.state,
      repairs(repair.state).find(
        (a) => a.payload?.targetCardId === repair.ice,
      )!,
    );
    expect(repaired.cardInstances[repair.ice]!.counters?.strain ?? 0).toBe(0);
    expect(repaired.cardInstances[repair.other]!.counters?.strain).toBe(1);
    for (const [kind, state] of [
      ["ordinary", entered],
      ["opened", opened],
      ["accepted", accepted],
      ["declined", declined],
      ["ended", ended],
      ["repaired", repaired],
    ] as const) {
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        });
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
        expect(html).not.toMatch(/Aktion ausgeführt|Auswahl aufgelöst|missing/);
        if (kind !== "opened") {
          expect(publicChronicleCardDefinitionIds(event)).toContain(702);
          expect(html).toContain(title);
        }
        if (kind === "ordinary") {
          expect(item.title).toContain("Argus");
          expect(item.title).not.toMatch(
            /für diese Begegnung|for this encounter|pour cette rencontre/u,
          );
          expect(item.title).toContain(
            locale === "de"
              ? "durch Verschleiß"
              : locale === "en"
                ? "while worn"
                : "marqueurs de tension",
          );
        }
        if (kind === "accepted" || kind === "declined") {
          expect(item.title).toContain("2");
          expect(item.title).toContain(presentations[691]!.title);
          expect(item.title).toMatch(
            /Beende den Run|End the run|Terminez le piratage/,
          );
        }
        if (kind === "repaired") {
          expect(JSON.stringify(event.publicPayload)).not.toContain("Mule");
          expect(JSON.stringify(event.publicPayload)).not.toContain(
            "corpIceCounterRepairQuoteJson",
          );
          expect(item.title).toContain("3");
          expect(html).toContain("3");
          expect(html).toContain(locale === "fr" ? "QG" : "HQ");
          expect(html).not.toContain(repair.ice);
        }
      }
    }
    for (const numbered of [false, true]) {
      const native = getPlayerView(repair.state, "corp");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const actions = view.legalActions.filter(
        (a) => a.source === repair.sources[0],
      );
      const binding = (a: (typeof actions)[number]) => ({
        actionId: a.actionId,
        source: a.source,
        target: a.payload?.targetCardId,
      });
      const original = actions.map(binding);
      expect(new Set(original.map((a) => a.target))).toEqual(
        new Set([repair.ice, repair.other]),
      );
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, presentations, locale),
      );
      expect(new Set(labels).size).toBe(2);
      for (const [i, a] of actions.entries()) {
        const fort = a.payload?.targetCardId === repair.ice
          ? (locale === "fr" ? "QG" : "HQ")
          : (locale === "de" ? "F&E" : "R&D");
        expect(labels[i]).toContain(fort);
      }
      expect(
        labels.every(
          (label) =>
            label.includes("ICE 1") &&
            label.includes(presentations[691]!.title),
        ),
      ).toBe(true);
      expect(labels.every((label) => !label.includes(title))).toBe(true);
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
                actionLabelForAction={(a) =>
                  boardCardActionLabel(view, a, presentations, locale)
                }
                onAction={() => {}}
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(html.match(/role="menuitem"/g)).toHaveLength(2);
      expect(html).toContain(locale === "fr" ? "QG" : "HQ");
      expect(html).toContain(presentations[691]!.title);
      expect(actions.map(binding)).toEqual(original);
    }
  },
);
