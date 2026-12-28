import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
} from "@netgrid/engine";
import { toPublicEventForSide } from "../../../../packages/engine/src/game/view/public-event-view";
import { bufferReservationFixture } from "../../../../tests/maintenance-window/final-support/buffer-reservation.fixture";
import {
  apply,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { visibleRunnerRunCreditPool } from "../../../../packages/ai/src/runtime/visible-run-credit-facts";
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
} from "../../app/action-board-ui";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "../../app/chronicle";
import type { PlayerView } from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "./card-display-settings";
import { CardView } from "./CardView";
import { CounterDisplayBadge } from "./CardBadges";

const captured = vi.hoisted(() => ({
  buttons: [] as ComponentProps<
    typeof import("../actions/ActionControls").OverflowAwareActionButton
  >[],
}));
vi.mock("../actions/ActionControls", async (original) => {
  const actual = await original<typeof import("../actions/ActionControls")>();
  return {
    ...actual,
    OverflowAwareActionButton: (
      props: ComponentProps<typeof actual.OverflowAwareActionButton>,
    ) => {
      captured.buttons.push(props);
      return <actual.OverflowAwareActionButton {...props} />;
    },
  };
});

const languages = [
  {
    locale: "de",
    messages: de,
    reserve: "Vorrat aufbewahren",
    release: "Vorrat freigeben",
    reservedResult: "automatische Zahlung gesperrt",
    releasedResult: "wieder zur automatischen Zahlung freigegeben",
  },
  {
    locale: "en",
    messages: en,
    reserve: "Keep credits in reserve",
    release: "Release credits",
    reservedResult: "automatic payment disabled",
    releasedResult: "for automatic payment",
  },
  {
    locale: "fr",
    messages: fr,
    reserve: "Conserver les crédits",
    release: "Libérer les crédits",
    reservedResult: "paiement automatique désactivé",
    releasedResult: "à nouveau disponibles",
  },
] as const;
const publicCards = listPublicCardViews();
const presentations = Object.fromEntries(
  publicCards.map((card) => [card.cardDefinitionId, card]),
);
function renderMenu(
  view: PlayerView,
  source: string,
  language: (typeof languages)[number],
  onAction = vi.fn(),
) {
  return renderToStaticMarkup(
    <IntlProvider
      locale={language.locale}
      messages={language.messages}
      timeZone="Europe/Berlin"
    >
      <CatalogCardPresentationsProvider value={presentations}>
        <CardImagePreferenceContext.Provider
          value={{
            cardImageSourcePreference: "netgrid",
            cardLanguage: language.locale,
            showSetBadges: false,
          }}
        >
          <CardView
            card={view.own.rig!.find((card) => card.instanceId === source)!}
            displayMode="compact"
            selected
            actions={view.legalActions.filter((a) => a.source === source)}
            actionDisabled={false}
            actionLabelForAction={(a) =>
              boardCardActionLabel(view, a, presentations, language.locale)
            }
            onAction={onAction}
          />
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}
beforeEach(() => {
  captured.buttons.length = 0;
});

describe("finite credit reservation card menu", () => {
  it.each(languages)(
    "renders and submits an actual checkbox in $locale for native and numbered offers",
    (language) => {
      const f = bufferReservationFixture();
      for (const numbered of [false, true]) {
        const native = getPlayerView(f.state, "runner");
        const view = numbered ? buildMatchPlayerOffer(native) : native;
        const onAction = vi.fn();
        const html = renderMenu(view, f.core, language, onAction);
        expect(html).toContain('role="menuitemcheckbox"');
        expect(html).toContain('data-testid="card-action-marker"');
        expect(html).toContain('aria-checked="false"');
        expect(html).toContain(language.reserve);
        expect(html).toContain("data-tooltip=");
        const button = captured.buttons.at(-1)!;
        const originalAction = structuredClone(button.action);
        expect(button.displayLabel).not.toContain("Aster B-3");
        expect(button.action).toMatchObject({ source: f.core, type: "set_hosted_credit_reservation" });
        expect(view.legalActions.some(action => action.actionId === button.action.actionId && action.source === f.core)).toBe(true);
        button.onClick?.({} as never);
        expect(onAction).toHaveBeenLastCalledWith(button.action);
        expect(button.action).toEqual(originalAction);
        const result = numbered
          ? applyMatchActionOffer(f.state, {
              matchId: f.state.matchId,
              side: "runner",
              actionId: Number(button.action.actionId),
              clientKnownStateVersion: f.state.stateVersion,
              clientKnownMatchVersion: 1,
              idempotencyKey: "reservation-checkbox",
            })
          : {
              ok: true as const,
              state: apply(
                f.state,
                button.action as Parameters<typeof apply>[1],
              ),
            };
        expect(result.ok).toBe(true);
        if (!result.ok) throw new Error("Reservation submission failed");
        const reservedView = getPlayerView(result.state, "runner");
        const reserved = numbered
          ? buildMatchPlayerOffer(reservedView)
          : reservedView;
        expect(renderMenu(reserved, f.core, language)).toContain(
          'aria-checked="true"',
        );
        const release = reserved.legalActions.find(
          (a) =>
            a.source === f.core && a.type === "set_hosted_credit_reservation",
        )!;
        expect(
          boardCardActionLabel(
            reserved,
            release,
            presentations,
            language.locale,
          ),
        ).toBe(language.release);
        expect(
          runAwareActionButtonLabel(
            reserved,
            release,
            presentations,
            language.locale,
          ).toLowerCase(),
        ).toContain(language.release.toLowerCase());
        expect(visibleRunnerRunCreditPool(reservedView.own.rig!)).toBe(0);
        const display = reservedView.own.rig!.find(
          (c) => c.instanceId === f.core,
        )!.counterDisplays![0]!;
        const badge = renderToStaticMarkup(
          <IntlProvider
            locale={language.locale}
            messages={language.messages}
            timeZone="Europe/Berlin"
          >
            <CounterDisplayBadge display={display} scoreState={false} />
          </IntlProvider>,
        );
        expect(badge).toContain('data-credit-reserved="true"');
        const released = apply(
          result.state,
          offered(
            result.state,
            "runner",
            (a) => a.type === release.type && a.source === f.core,
          ),
        );
        expect(
          renderMenu(getPlayerView(released, "runner"), f.core, language),
        ).toContain('aria-checked="false"');
      }
    },
  );

  it.each(languages)(
    "shows both actual results in the $locale chronicle from both sides",
    (language) => {
      const f = bufferReservationFixture();
      const translate = createTranslator({
        locale: language.locale,
        messages: language.messages,
        namespace: "Chronicle",
        onError: (error) => {
          throw error;
        },
      }) as unknown as ChronicleTranslate;
      const cardPresentationsById = Object.fromEntries(
        publicCards.map((card) => [
          card.cardDefinitionId,
          { title: card.localizations?.[language.locale]?.title ?? card.title },
        ]),
      );
      let state = f.state;
      for (const reserve of [true, false]) {
        state = apply(
          state,
          offered(
            state,
            "runner",
            (a) =>
              a.type === "set_hosted_credit_reservation" && a.source === f.core,
          ),
        );
        const event = state.eventLog.at(-1)!;
        expect(event.publicPayload).toMatchObject({
          actionType: "set_hosted_credit_reservation",
          hostedCreditsReserved: reserve,
          hostedCreditsAfter: 3,
          cardDefinitionId: 668,
        });
        for (const side of ["runner", "corp"] as const) {
          const publicEvent = toPublicEventForSide(event, side);
          expect(withChroniclePresentationForTest(publicEvent, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
          const item = formatChronicleEvent(publicEvent, side, {
            translate,
            cardPresentationsById,
          });
          expect(item.title).toContain(cardPresentationsById[668]!.title);
          expect(item.title).toContain("3");
          expect(item.title).toContain(
            reserve ? language.reservedResult : language.releasedResult,
          );
          expect(JSON.stringify(publicEvent.publicPayload)).not.toContain(
            "grip",
          );
        }
      }
    },
  );
});
