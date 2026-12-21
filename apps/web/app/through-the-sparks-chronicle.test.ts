import { markupText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  play,
  eventId,
  toAccess,
  assertReplay,
} from "../../../tests/maintenance-window/through-the-sparks/fixture";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders native and numbered target menus, damage, run/access and flatline in %s from both sides",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    });
    const presentations = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    const provider = (child: ReactNode) =>
      createElement(IntlProvider, {
        locale,
        messages: messages[locale],
        timeZone: "UTC",
        children: child,
      });
    const native = getPlayerView(fixture(), "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const actions = view.legalActions.filter((a) => a.source === eventId);
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, presentations, locale),
      );
      expect(actions).toHaveLength(2);
      expect(new Set(labels).size).toBe(2);
      expect(
        labels.some((label) => label.includes(locale === "fr" ? "QG" : "HQ")),
      ).toBe(true);
      expect(
        labels.some((label) => label.includes(locale === "de" ? "F&E" : "R&D")),
      ).toBe(true);
      const menu = renderToStaticMarkup(
        provider(
          createElement(CardActionsPopover, {
            actions,
            anchorRef: { current: null },
            disabled: false,
            actionLabelForAction: (a) =>
              boardCardActionLabel(view, a, presentations, locale),
            onAction: () => {},
          }),
        ),
      );
      for (const label of labels) expect(markupText(menu)).toContain(label);
      expect(menu.match(/role="menuitem"/g)).toHaveLength(2);
    }
    for (const server of ["hq", "rd"])
      for (const hand of [0, 4]) {
        const before = fixture(hand);
        const state = hand
          ? toAccess(play(before, server))
          : play(before, server);
        assertReplay(before, state);
        for (const side of ["runner", "corp"] as const)
          for (const detailMode of ["simple", "full"] as const) {
            const events = getPlayerView(state, side).publicEvents.slice(
              before.eventLog.length,
            );
            const played = events.find((e) => e.type === "play_event")!;
            expect(played.publicPayload).toMatchObject({
              damageAmount: 1,
              cardsTrashed: hand ? 1 : 0,
              unpreventableDamage: true,
            });
            const html = renderToStaticMarkup(
              provider(
                createElement(ChroniclePanel, {
                  events,
                  side,
                  cardDetailsById: {},
                  cardPresentationsById: presentations,
                  displayMode: "text-card",
                  detailMode,
                  cardLanguage: "en",
                  onFocusCard: () => {},
                }),
              ),
            );
            const text = markupText(html);
            const titles = [...html.matchAll(/<strong>(.*?)<\/strong>/gs)].map(
              (match) =>
                markupText(match[1]!),
            );
            const damageTitles = titles.filter((title) =>
              title.includes(`1 ${translate("damageType.net")}`),
            );
            expect(damageTitles).toHaveLength(1);
            expect(damageTitles[0]).toContain(presentations[731]!.title);
            if (hand) {
              expect(damageTitles[0]).toContain(
                server === "hq" ? locale === "fr" ? "QG" : "HQ" : locale === "de" ? "F&E" : "R&D",
              );
              expect(
                titles.filter((title) =>
                  title.includes(presentations[731]!.title),
                ),
              ).toHaveLength(1);
            }
            expect(text).toContain(presentations[731]!.title);
            expect(text).toContain(`1 ${translate("damageType.net")}`);
            if (hand) {
              expect(text).toContain(
                server === "hq" ? locale === "fr" ? "QG" : "HQ" : locale === "de" ? "F&E" : "R&D",
              );
              if (detailMode === "full")
                expect(text).toContain(
                  translate("details.storedAccessCount", { amount: 3 }),
                );
            } else {
              expect(text).toMatch(/flatlin/i);
              expect(played.publicPayload.runnerEventRun).not.toBe(true);
              expect(state.run).toBeUndefined();
            }
            expect(text).not.toMatch(
              /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
            );
            for (const id of [
              ...state.runner.grip,
              ...state.corp.hq,
              ...state.corp.rd,
            ]) {
              expect(html).not.toContain(id);
              expect(JSON.stringify(events)).not.toContain(id);
            }
          }
      }
  },
);
