import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
  hashGameState,
  replayEvents,
} from "@netgrid/engine";
import type { LegalAction as EngineLegalAction } from "@netgrid/shared";
import { putCorpRootInRemote } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { renderToStaticMarkup } from "react-dom/server";
import type { ComponentProps } from "react";
import { IntlProvider } from "use-intl/react";
import { beforeEach, expect, it, vi } from "vitest";
import {
  fixture,
  apply,
  ON_CALL,
  CARD,
} from "../../../../tests/maintenance-window/prefabrication-line/fixture";
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
  splitLegalActions,
} from "../../app/action-board-ui";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import type { AppLocale } from "../../i18n/locale";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../cards/card-display-settings";
import { CardActionsPopover } from "../cards/CardActionsPopover";
import { LegalActionsPanel } from "../actions/LegalActionsPanel";
import { ChroniclePanel } from "../chronicle/ChroniclePanel";
import { accessibleCreditMarkup } from "../../test-utils/credit-markup";

const buttons = vi.hoisted(() => vi.fn());
vi.mock("../actions/ActionControls", async (original) => {
  const module = await original<typeof import("../actions/ActionControls")>();
  return {
    ...module,
    OverflowAwareActionButton: (
      props: ComponentProps<typeof module.OverflowAwareActionButton>,
    ) => {
      buttons(props);
      return <module.OverflowAwareActionButton {...props} />;
    },
  };
});
beforeEach(() => buttons.mockClear());
const messages = { de, en, fr };
const verbs = { de: "Entwickeln", en: "Advance", fr: "Développer" };
function cards(locale: AppLocale) {
  return Object.fromEntries(
    listPublicCardViews().map((card) => [
      card.cardDefinitionId,
      {
        ...card,
        title: card.localizations?.[locale]?.title ?? card.title,
        displayTitle: card.localizations?.[locale]?.title ?? card.title,
      },
    ]),
  );
}
function render(
  view: PlayerView,
  locale: AppLocale,
  target: string,
  surface: "menu" | "list",
  onAction = vi.fn(),
) {
  const catalog = cards("en");
  const actions = view.legalActions.filter((a) => a.source === target);
  const split = splitLegalActions(actions);
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="Europe/Berlin"
      onError={(e) => {
        throw e;
      }}
    >
      <CatalogCardPresentationsProvider value={catalog}>
        <CardImagePreferenceContext.Provider
          value={{
            cardLanguage: "en",
            cardImageSourcePreference: "netgrid",
            showSetBadges: false,
          }}
        >
          {surface === "menu" ? (
            <CardActionsPopover
              actions={actions}
              anchorRef={{ current: null }}
              disabled={false}
              actionLabelForAction={(action) =>
                boardCardActionLabel(view, action, catalog, locale)
              }
              onAction={onAction}
            />
          ) : (
            <LegalActionsPanel
              cardPreview={{
                cardDetailsById: {},
                cardDetailRequests: {
                  failedDetailIds: new Set(),
                  requestCardDetail: () => {},
                },
                displayMode: "placeholder",
                onFocusCard: () => {},
              }}
              view={view}
              {...split}
              selectedContext={{
                kind: "card",
                id: target,
                label: catalog[ON_CALL]!.title,
              }}
              hasHiddenContextActions={false}
              actionCapacities={{ corp: 3, runner: 4 }}
              priorityWindowHoldEnabled={false}
              disabled={false}
              selectedDiscardOptionIds={[]}
              selectedFieldCardChoiceOptionIds={[]}
              onAction={onAction}
              onChoiceOption={() => {}}
              onChoiceOptions={() => {}}
              onDiscardChoiceToggle={() => {}}
              onFieldCardChoiceClear={() => {}}
              onPriorityWindowHoldEnabled={() => {}}
              enrichCard={(card) => card}
              connection="online"
              onClearContext={() => {}}
            />
          )}
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

it.each(["de", "en", "fr"] as const)(
  "shows both development choices and their actual costs in the native and numbered %s menu and list",
  (locale) => {
    const f = fixture(1, ON_CALL);
    const native = getPlayerView(f.state, "corp");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      for (const surface of ["menu", "list"] as const) {
        buttons.mockClear();
        const html = render(view, locale, f.target, surface);
        const rendered = buttons.mock.calls
          .map(([props]) => props)
          .filter((props) => props.action.type === "advance_card");
        expect(rendered).toHaveLength(2);
        expect(rendered.map((props) => props.action.costs)).toEqual([
          [{ clicks: 1, credits: 1 }],
          [{ clicks: 1, credits: 2 }],
        ]);
        const label = (props: { displayLabel?: string; label: string }) =>
          props.displayLabel ?? props.label;
        expect(new Set(rendered.map(label)).size).toBe(2);
        expect(rendered.map(label)).toEqual([
          `${verbs[locale]} +1`,
          `${verbs[locale]} +2\n${cards("en")[CARD]!.title}`,
        ]);
        expect(rendered[0]!.tooltipLabel).toMatch(
          /1 (Entwicklungsmarker|advancement counter|marqueur de développement)/,
        );
        expect(rendered[1]!.tooltipLabel).toMatch(
          /2 (Entwicklungsmarker|advancement counters|marqueurs de développement)/,
        );
        expect(rendered[1]!.tooltipLabel).toContain(cards("en")[CARD]!.title);
        for (const props of rendered) {
          expect(props.label).toBe(props.tooltipLabel);
          expect(label(props)).toContain(verbs[locale]);
          expect(label(props)).not.toContain(cards(locale)[ON_CALL]!.title);
          expect(label(props)).toBe(
            runAwareActionButtonLabel(view, props.action, cards("en"), locale),
          );
        }
        expect(html).not.toMatch(
          /normal_root_advance|advance_rewards|Zusatzmarker bezahlen/,
        );
      }
    }
  },
);

it.each(["native", "numbered"] as const)(
  "submits each exact %s menu action and renders paid/declined outcomes without duplicates in both views",
  (mode) => {
    for (const count of [1, 2]) {
      const f = fixture(1, ON_CALL);
      const native = getPlayerView(f.state, "corp");
      const view = mode === "native" ? native : buildMatchPlayerOffer(native);
      const selected = view.legalActions.find(
        (a) =>
          a.source === f.target &&
          a.payload?.normalAdvanceCounterAmount === count,
      )!;
      const onAction = vi.fn();
      buttons.mockClear();
      render(view, "de", f.target, "menu", onAction);
      const props = buttons.mock.calls
        .map(([props]) => props)
        .find((props) => props.action === selected)!;
      props.onClick();
      expect(onAction).toHaveBeenCalledExactlyOnceWith(selected);
      let after;
      if (typeof selected.actionId === "number") {
        const result = applyMatchActionOffer(f.state, {
          matchId: f.state.matchId,
          side: "corp",
          actionId: selected.actionId,
          clientKnownStateVersion: f.state.stateVersion,
          clientKnownMatchVersion: 1,
          idempotencyKey: `advance-${count}`,
        });
        if (!result.ok) throw Error(result.error.code);
        after = result.state;
      } else after = apply(f.state, selected as EngineLegalAction);
      expect(after.cardInstances[f.target]!.advancementCounters).toBe(count);
      expect(after.corp.credits).toBe(10 - count);
      expect(after.pendingChoice).toBeUndefined();
      const replay = replayEvents(
        f.state,
        after.eventLog.slice(f.state.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashGameState(replay.state)).toBe(hashGameState(after));
      for (const locale of ["de", "en", "fr"] as const)
        for (const side of ["corp", "runner"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="Europe/Berlin"
              onError={(e) => {
                throw e;
              }}
            >
              <ChroniclePanel
                events={getPlayerView(after, side).publicEvents.slice(
                  f.state.eventLog.length,
                )}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={cards(locale)}
                displayMode="text-card"
                detailMode="simple"
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          expect(html).toContain(cards(locale)[CARD]!.title);
          expect(html).not.toContain(cards(locale)[ON_CALL]!.title);
          expect(html).not.toMatch(
            /Aktion ausgeführt|Auswahl aufgelöst|undefined|Chronicle\./,
          );
          const text = accessibleCreditMarkup(html).replace(/<[^>]+>/g, "");
          if (count === 2) {
            expect(text).toMatch(
              /\+2 (Entwicklungsmarker|advancement counters|marqueurs de développement)/,
            );
            expect(text).toMatch(/2 Credits|2 credits|2 crédits/);
          } else expect(text).toMatch(/verzichtet|Declined|refusés/);
        }
    }
  },
);

it("keeps independent copies distinguishable by position", () => {
  const f = fixture(2, ON_CALL);
  render(getPlayerView(f.state, "corp"), "de", f.target, "menu");
  const rendered = buttons.mock.calls
    .map(([props]) => props)
    .filter((props) => props.action.type === "advance_card");
  expect(rendered).toHaveLength(4);
  expect(new Set(rendered.map((props) => props.displayLabel)).size).toBe(4);
  const both = rendered.find(
    ({ action }) => action.payload.normalAdvanceCounterAmount === 3,
  )!;
  expect(both.displayLabel).toMatch(/^Entwickeln \+3\nLine Nine #\d+, #\d+$/);
  expect(both.tooltipLabel.match(/Position \d+/g)).toHaveLength(2);
});

it.each([1, 2])(
  "summarizes %i paid copies with actual discounted costs while retaining separate native marker effects",
  (copies) => {
    const f = fixture(copies, ON_CALL);
    const discount = putCorpRootInRemote(f.state, 721);
    f.state.cardInstances[discount]!.rezzed = true;
    f.state.cardInstances[discount]!.faceup = true;
    const view = getPlayerView(f.state, "corp");
    render(view, "de", f.target, "menu");
    const selected = view.legalActions.find(
      (action) =>
        action.source === f.target &&
        action.payload?.normalAdvanceCounterAmount === copies + 1,
    )!;
    expect(selected.costs).toEqual([{ clicks: 1, credits: copies }]);
    const after = apply(f.state, selected);
    expect(
      after.eventLog
        .at(-1)!
        .publicPayload.resolvedEffects?.filter(
          (effect) => effect.counterMutation?.counterType === "advancement",
        ),
    ).toHaveLength(copies);
    for (const locale of ["de", "en", "fr"] as const)
      for (const side of ["corp", "runner"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="Europe/Berlin"
            onError={(e) => {
              throw e;
            }}
          >
            <ChroniclePanel
              events={getPlayerView(after, side).publicEvents.slice(
                f.state.eventLog.length,
              )}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards(locale)}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = accessibleCreditMarkup(html).replace(/<[^>]+>/g, "");
        expect(text).toMatch(
          new RegExp(`${copies} (Credits?|credits?|crédits?)`),
        );
        expect(text).toMatch(/Rabatt|discount|réduction/);
        expect(
          text.match(new RegExp(cards(locale)[CARD]!.title, "g")),
        ).toHaveLength(1);
      }
  },
);

it("diagnoses a missing source quote instead of rendering an indistinguishable option", () => {
  const f = fixture(1, ON_CALL);
  const view = getPlayerView(f.state, "corp");
  const selected = view.legalActions.find(
    (action) => action.payload?.normalAdvanceCounterAmount === 2,
  )!;
  delete selected.payload!.normalAdvanceSelectedSourceDefinitionIds;
  expect(() => render(view, "de", f.target, "menu")).toThrow(
    "normal_advance_menu_presentation_invalid",
  );
});
