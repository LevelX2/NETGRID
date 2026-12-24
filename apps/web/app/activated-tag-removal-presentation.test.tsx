import { markupText } from "../test-utils/markup";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
import { activatedTagRemovalFixture } from "../../../packages/engine/src/test-fixtures/activated-tag-removal-fixture";
import { actionButtonLabel, boardCardActionLabel } from "./action-board-ui";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
const cards = {
  370: {
    title: "Danshi’s Second ID",
    localizations: { de: { title: "Danshis Zweitidentität", rulesText: "" } },
  },
};

it.each(["de", "en", "fr"] as const)(
  "shows every activated amount, source cost and actual outcome in %s",
  (locale) => {
    const { state, source } = activatedTagRemovalFixture(3);
    const native = getPlayerView(state, "runner");
    const numbered = buildMatchPlayerOffer(native);
    const render = (content: React.ReactNode) =>
      renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
          onError={(e) => {
            throw e;
          }}
        >
          {content}
        </IntlProvider>,
      );
    for (const view of [native, numbered]) {
      const actions = view.legalActions.filter(
        (a) => a.source === source && a.type === "activated_card_ability",
      );
      const menu = render(
        <CardActionsPopover
          actions={actions}
          anchorRef={{ current: null }}
          disabled={false}
          actionLabelForAction={(action) =>
            boardCardActionLabel(view, action, cards, locale)
          }
          onAction={() => {}}
        />,
      );
      expect(menu.match(/data-testid="card-action-button"/g)).toHaveLength(4);
      expect(new Set(actions.map((a) => a.actionId)).size).toBe(4);
      // Danshi allows any amount from zero through three, bounded by tags held.
      expect(actions.map(action => Number(action.payload?.removeTagAmount)).sort((a,b) => a-b)).toEqual(
        [0, 1, 2, 3].filter(amount => amount <= state.runner.tags),
      );
      for (const action of actions) {
        const n = Number(action.payload?.removeTagAmount);
        const tags = n === 1 ? "tag" : "tags";
        const expected = {
          de: `Diese Karte trashen · ${n} ${n === 1 ? "Tag" : "Tags"} entfernen`,
          en: `Trash this card · Remove ${n} ${tags}`,
          fr: `Effacer cette carte · Retirer ${n} ${tags}`,
        }[locale];
        expect(boardCardActionLabel(view, action, cards, locale)).toBe(
          expected,
        );
        expect(actionButtonLabel(action, cards, locale)).toContain(expected);
        expect(menu).toContain(expected);
      }
    }
    for (const action of numbered.legalActions.filter(
      (a) => a.source === source && a.type === "activated_card_ability",
    )) {
      const amount = Number(action.payload?.removeTagAmount);
      const result = applyMatchActionOffer(state, {
        matchId: state.matchId,
        side: "runner",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
        clientKnownMatchVersion: 1,
        idempotencyKey: `danshi-${amount}`,
      });
      if (!result.ok) throw Error(result.error.code);
      expect(result.state.runner.tags).toBe(state.runner.tags - amount);
      expect(result.state.runner.credits).toBe(state.runner.credits);
      expect(result.state.runner.clicks).toBe(state.runner.clicks - 1);
      expect(result.state.runner.heap).toContain(source);
      expect(result.state.runner.rig.resources).not.toContain(source);
      for (const side of ["runner", "corp"] as const) {
        const event = getPlayerView(result.state, side).publicEvents.at(-1)!;
        expect(event.publicPayload).toMatchObject({
          sourceDefinitionId: 370,
          sourceTrashed: true,
          removedTags: amount,
          runnerTagsAfter: state.runner.tags - amount,
        });
        for (const detailMode of ["simple", "full"] as const) {
          const html = render(
            <ChroniclePanel
              events={[event]}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage="en"
              onFocusCard={() => {}}
            />,
          );
          const text = markupText(html);
          expect(text).toContain("Danshi");
          expect(text).toMatch(
            { de: /getrasht/, en: /trashed/, fr: /effacé/ }[locale],
          );
          expect(text).toContain(
            amount === 0
              ? { de: "keine Tags", en: "no tags", fr: "aucun tag" }[locale]
              : `${amount} ${locale === "de" ? "Tag" : "tag"}`,
          );
          expect(text).toContain(
            `${3 - amount} ${locale === "de" ? "Tag" : "tag"}`,
          );
          expect(text).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|choice resolved|missing/i,
          );
        }
      }
    }
  },
);
