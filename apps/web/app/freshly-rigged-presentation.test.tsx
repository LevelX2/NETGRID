import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  freshlyRiggedFixture,
  freshlyRiggedFromHand,
  playFreshlyRigged,
  freshlyRiggedAccess,
} from "../../../packages/engine/src/test-fixtures/freshly-rigged-fixture";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each([
  ["de", "grip"],
  ["en", "grip"],
  ["fr", "grip"],
  ["de", "spare"],
  ["en", "spare"],
  ["fr", "spare"],
] as const)(
  "renders native/numbered central targets and the actual source, run and stored access count in %s after installation from %s",
  (locale, origin) => {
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
    const f =
      origin === "grip" ? freshlyRiggedFromHand() : freshlyRiggedFixture();
    const native = getPlayerView(f.state, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const actions = view.legalActions.filter((a) => a.source === f.id);
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, presentations, locale),
      );
      expect(actions).toHaveLength(2);
      expect(new Set(labels).size).toBe(2);
      for (const server of ["HQ", locale === "de" ? "F&E" : "R&D"])
        expect(labels.some((label) => label.includes(server))).toBe(true);
      for (const label of labels)
        expect(label).not.toContain(presentations[1240]!.title);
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
      ).replace(/&amp;/g, "&");
      for (const label of labels) expect(menu).toContain(label);
      expect(menu.match(/role="menuitem"/g)).toHaveLength(2);
    }
    for (const server of ["hq", "rd"])
      for (const side of ["runner", "corp"] as const)
        for (const detailMode of ["simple", "full"] as const) {
          const state = freshlyRiggedAccess(
            playFreshlyRigged(f.state, f.id, server),
          );
          const stored = origin === "grip" && server === "rd" ? 4 : 3;
          expect(
            state.run!.breach!.queue.filter((entry) => entry.zone === server),
          ).toHaveLength(stored);
          const events = getPlayerView(state, side).publicEvents.slice(
            f.state.eventLog.length,
          );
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
          const text = html.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&");
          expect(text).toContain(presentations[1240]!.title);
          expect(text).toContain(
            server === "hq" ? "HQ" : locale === "de" ? "F&E" : "R&D",
          );
          if (detailMode === "full")
            expect(text).toContain(
              translate("details.storedAccessCount", { amount: stored }),
            );
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
          );
          for (const id of [...state.corp.hq, ...state.corp.rd]) {
            expect(html).not.toContain(id);
            expect(JSON.stringify(events)).not.toContain(id);
          }
        }
  },
);
