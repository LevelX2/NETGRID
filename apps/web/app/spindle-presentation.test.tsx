import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { accessibleCreditText } from "../test-utils/markup";
import type { PublicGameEvent, Side } from "@netgrid/shared";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  install,
  encounter,
  endRun,
  nextSideTurn,
  apply,
  offer,
  SPINDLE,
  HARDWARE,
  strength,
} from "../../../tests/maintenance-window/spindle/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
} from "./action-board-ui";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
const plain = (html: string) =>
  accessibleCreditText(html);

function chronicleFor(locale: keyof typeof messages) {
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
    onError: (error) => {
      throw error;
    },
  }) as unknown as ChronicleTranslate;
  const render = (events: PublicGameEvent[], side: Side) =>
    plain(
      renderToStaticMarkup(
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
      ),
    );
  return { presentations, translate, render };
}

it.each(["de", "en", "fr"] as const)(
  "names a self-boosting breaker once and keeps distinct sources in %s",
  (locale) => {
    const { presentations, translate, render } = chronicleFor(locale);
    const card = presentations[SPINDLE]!.title;
    const effect = {
      kind: "icebreaker_strength_change" as const,
      visibility: "public" as const,
      side: "runner" as const,
      sourceDefinitionId: SPINDLE,
      cardDefinitionId: SPINDLE,
      sourceCardInstanceId: "spindle-a",
      targetCardInstanceId: "spindle-a",
    };
    // Synthetic public strength receipts, deliberately distinct physical sources.
    const event: PublicGameEvent = {
      eventId: 1,
      type: "end_turn",
      stateVersionBefore: 1,
      stateVersionAfter: 2,
      publicPayload: {
        actor: "runner",
        actionType: "end_turn",
        resolvedEffects: [
          { ...effect, effectId: 0, amount: 2 },
          { ...effect, effectId: 1, amount: -2 },
          {
            ...effect,
            effectId: 2,
            amount: 1,
            sourceCardInstanceId: "spindle-b",
          },
        ],
      },
    };
    for (const side of ["runner", "corp"] as const) {
      const items = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate);
      expect(items).toHaveLength(3);
      for (const [effectId, count, amount] of [[0,1,"+2"], [1,1,"−2"], [2,2,"+1"]] as const) {
        const item = items.find((item) => item.id === `${event.eventId}:effect:${effectId}`)!;
        expect(item.title.split(card).length - 1).toBe(count);
        expect(item.title).toContain(amount);
      }
      if (locale === "de") {
        expect(
          withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, undefined).map(
            (item) => item.title,
          ),
        ).toEqual(items.map((item) => item.title));
      }
      const rendered = render([event], side);
      for (const item of items) expect(rendered).toContain(item.title);
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "renders turn-bonus gain/loss, pumps, numbered breaks and native/numbered menus in %s",
  (locale) => {
    const { presentations, translate, render } = chronicleFor(locale);
    const f = fixture([SPINDLE, SPINDLE, HARDWARE]);
    const installed = install(install(install(f.state, f.cards[0]!), f.cards[1]!), f.cards[2]!);
    const encountered = encounter(installed, f.ice);
    const pumped = apply(
      encountered,
      offer(
        encountered,
        "runner",
        "pump_breaker",
        (a) => a.source === f.cards[0],
      ),
    );
    const broken = apply(
      pumped,
      offer(
        pumped,
        "runner",
        "break_subroutine",
        (a) => a.source === f.cards[0] && a.payload?.subroutineIndex === 0,
      ),
    );
    const allBroken = apply(
      broken,
      offer(
        broken,
        "runner",
        "break_subroutine",
        (a) => a.source === f.cards[0],
      ),
    );
    const ended = nextSideTurn(endRun(allBroken));
    expect(encountered.run?.encounteredIceId).toBe(f.ice);
    expect(encountered.run?.attackedServerId).toBe("rd");
    expect(pumped.run?.encounteredIceId).toBe(f.ice);
    expect(broken.run?.brokenSubroutineIndexes).toEqual([0]);
    expect(allBroken.run?.brokenSubroutineIndexes.slice().sort()).toEqual([0,1]);
    expect(allBroken.runner.credits).toBe(encountered.runner.credits - 3);
    for (const [state, expected] of [[installed, [4, 4]], [pumped, [5, 4]], [ended, [2, 2]]] as const) {
      for (const side of ["corp", "runner"] as const) {
        const refs = f.cards.slice(0, 2).map(id => {
          expect(state.runner.rig.programs).toContain(id);
          return side === "runner" ? id : publicInstallationOf(state, id);
        });
        expect(new Set(refs).size).toBe(2);
        expect(strength(state, refs[0]!, side)).toBe(expected[0]);
        expect(strength(state, refs[1]!, side)).toBe(expected[1]);
      }
    }
    const title = presentations[SPINDLE]!.title,
      iceTitle = presentations[17]!.title;
    for (const side of ["runner", "corp"] as const) {
      for (const state of [pumped, broken, allBroken]) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
        });
        expect(item.title).toContain(title);
        if (state !== pumped) {
          expect(item.title).toContain(iceTitle);
          expect(event.publicPayload.breakerCreditsPaid).toBe(1);
          expect(item.title).toContain(
            {
              de: "1 Credit bezahlt.",
              en: "Paid 1 credit.",
              fr: "1 crédit payé.",
            }[locale],
          );
          expect(item.title).toContain(state === broken ? "1" : "2");
        } else expect(item.title).toContain("1");
        const rendered = render([event], side);
        expect(rendered).toContain(item.title);
      }
      const events = getPlayerView(ended, side).publicEvents.filter(
        (e) => e.stateVersionAfter > f.before.stateVersion,
      );
      const changes = events
        .flatMap((e) =>
          withChroniclePresentationForTest(e, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, presentations, translate),
        )
        .filter((item) => item.cardDefinitionId === SPINDLE);
      const gain = translate("effect.icebreakerSelfStrengthAdded", {
        card: title,
        amount: 2,
      });
      const loss = translate("effect.icebreakerSelfStrengthEnded", {
        card: title,
        amount: 2,
      });
      expect(changes.some((item) => item.title.includes(gain))).toBe(true);
      expect(changes.some((item) => item.title.includes(loss))).toBe(true);
      const rendered = render(events, side);
      expect(rendered).toContain(gain);
      expect(rendered).toContain(loss);
      expect(rendered).not.toMatch(
        /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
      );
      const hidden =
        side === "runner"
          ? [...ended.corp.hq, ...ended.corp.rd]
          : ended.runner.grip;
      for (const id of hidden)
        expect(JSON.stringify(events)).not.toContain('"' + id + '"');
    }
    for (const numbered of [false, true]) {
      const native = getPlayerView(pumped, "runner");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const actions = view.legalActions.filter((a) => a.source === f.cards[0]);
      const original = structuredClone(actions);
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, presentations, locale),
      );
      expect(new Set(labels).size).toBe(actions.length);
      actions.forEach((action, i) => {
        expect(labels[i]).not.toContain(title);
        if (action.type === "break_subroutine") {
          expect(labels[i]).toContain(iceTitle);
          expect(labels[i]).toMatch(/ICE 1/);
        }
        expect(
          runAwareActionButtonLabel(view, action, presentations, locale),
        ).toBe(labels[i]);
      });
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
      expect(actions).toEqual(original);
    }
  },
);
