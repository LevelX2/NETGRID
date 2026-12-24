import { accessibleCreditText } from "../test-utils/markup";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  CONCESSION,
  apply,
  concessionIncome,
  scoreConcession,
} from "../../../packages/engine/src/test-fixtures/night-operations-concession";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { boardCardActionLabel } from "./action-board-ui";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };

it.each(["de", "en", "fr"] as const)(
  "renders the native/numbered income menu and actual scored-agenda outcome in %s from both sides",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const f = scoreConcession();
    expect(f.state.corp.scoreArea).toContain(f.source);
    expect(f.state.corp.credits).toBe(f.before.corp.credits);
    expect(concessionIncome(f.before)).toHaveLength(0);
    const native = getPlayerView(f.state, "corp");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const actions = view.legalActions.filter(
        (a) => a.type === "activated_card_ability" && a.source === f.source,
      );
      expect(actions).toHaveLength(1);
      expect(actions[0]!.costs).toEqual(
        expect.arrayContaining([expect.objectContaining({ clicks: 1 })]),
      );
      const label = boardCardActionLabel(
        view,
        actions[0]!,
        presentations,
        locale,
      );
      expect(label).toContain("2");
      expect(label).toMatch(/Credits|credits|crédits/);
      expect(label).not.toContain(presentations[CONCESSION]!.title);
      const menu = renderToStaticMarkup(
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
      expect(menu).toContain(label);
      expect(menu.match(/role="menuitem"/g)).toHaveLength(1);
    }
    const action = concessionIncome(f.state).find(action => action.source === f.source)!;
    const state = apply(f.state, action);
    expect(state.corp.credits).toBe(f.state.corp.credits + 2);
    expect(state.corp.clicks).toBe(f.state.corp.clicks - 1);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(state, side).publicEvents.slice(
        f.state.eventLog.length,
      );
      expect(events).toHaveLength(1);
      expect(events[0]!.publicPayload).toMatchObject({
        sourceDefinitionId: CONCESSION,
        creditChanges: [{side: "corp", before: f.state.corp.credits, after: f.state.corp.credits + 2}],
      });
      for (const detailMode of ["simple", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
            onError={(error) => {
              throw error;
            }}
          >
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = accessibleCreditText(html);
        expect(text).toContain(presentations[CONCESSION]!.title);
        expect(text).toContain(
          { de: "2 Credits", en: "2 credits", fr: "2 crédits" }[locale],
        );
        expect(text).toMatch(/1\. Aktion|Action 1/);
        expect(text).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|undefined|missing/,
        );
        for (const id of [
          ...state.corp.hq,
          ...state.corp.rd,
          ...state.runner.grip,
        ]) {
          expect(html).not.toContain(id);
          expect(JSON.stringify(events)).not.toContain(id);
        }
      }
    }
  },
);
