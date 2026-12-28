import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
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
import { ChroniclePanel, chronicleContextByEventId } from "../features/chronicle/ChroniclePanel";
import { chronicleEventProjectionPlan, formatChronicleEvent, shouldSuppressChronicleEventItem, type ChronicleTranslate } from "./chronicle";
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
    }) as unknown as ChronicleTranslate;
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
      expect(new Set(actions.map(a => a.payload?.serverId))).toEqual(new Set(["hq", "rd"]));
      expect(new Set(labels).size).toBe(2);
      for (const [i, a] of actions.entries()) expect(labels[i]).toContain(
        a.payload?.serverId === "hq" ? (locale === "fr" ? "QG" : "HQ") : (locale === "de" ? "F&E" : "R&D"),
      );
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
        if (hand) {
          expect(state.run?.attackedServerId).toBe(server);
          expect(state.runner.grip).toHaveLength(hand - 1);
        } else {
          expect(state.winner).toBe("corp");
          expect(state.run).toBeUndefined();
        }
        for (const side of ["runner", "corp"] as const)
          for (const detailMode of ["simple", "medium", "full"] as const) {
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
            const plan = chronicleEventProjectionPlan(events, translate);
            const projected = events.map(e => plan.eventOverridesById[e.eventId] ?? e);
            const contexts = chronicleContextByEventId(projected, {}, {
              cardLanguage: "en", cardPresentationsById: presentations, translate, projectionPlan: plan,
            });
            const damageTitles = projected
              .filter(e => !withChroniclePresentationForTest(e, presentation => shouldSuppressChronicleEventItem(presentation.event, plan.suppressedEventIds, presentation.item.hasProjectedOutcome)))
              .map(e => formatChronicleEvent(e, side, {
                ...contexts[e.eventId], omitTurnActorPrefix: true, translate, cardPresentationsById: presentations,
              }).title)
              .filter(title => title.includes(`1 ${translate("damageType.net")}`));
            expect(damageTitles).toHaveLength(1);
            expect(damageTitles[0]).toContain(presentations[731]!.title);
            if (hand) {
              expect(damageTitles[0]).toContain(
                server === "hq" ? locale === "fr" ? "QG" : "HQ" : locale === "de" ? "F&E" : "R&D",
              );
            }
            if (hand) {
              const target = translate("server." + server);
              const heading = translate("group.run", { server: target });
              expect(text.split(target), text).toHaveLength(2);
              expect(text).toContain(heading);
              const groupedTitle = formatChronicleEvent(played, side, {
                ...contexts[played.eventId], omitTurnActorPrefix: true,
                translate, cardPresentationsById: presentations, runGroupServerId: server,
              }).title;
              expect(groupedTitle).toContain(presentations[731]!.title);
              expect(groupedTitle).toContain(`1 ${translate("damageType.net")}`);
              expect(groupedTitle).not.toContain(target);
              expect(text.split(groupedTitle)).toHaveLength(2);
            } else expect(text.split(damageTitles[0]!).length - 1).toBe(1);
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
