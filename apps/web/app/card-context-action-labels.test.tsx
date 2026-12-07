import { listPublicCardViews } from "@netgrid/cards/server";
import {
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
} from "@netgrid/engine";
import { DEMO_DECKS, type VisibleCard } from "@netgrid/shared";
import type { LegalAction, PlayerView } from "../lib/presented-player-view";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";

import {
  apply,
  installRunnerResourceForTest,
  MECHANIC_SMOKE_GAMES,
  putCorpRootInRemote,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { APP_LOCALES, type AppLocale } from "../i18n/locale";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardView } from "../features/cards/CardView";
import { useBoardCardActionLabel } from "../features/cards/use-board-card-action-label";
import {
  CardImagePreferenceContext,
  useCardDisplayPresentations,
} from "../features/cards/card-display-settings";
import {
  boardCardActionLabel,
  contextualCardActionLabel,
  runAwareActionButtonLabel,
} from "./action-board-ui";

const messages = { de, en, fr };
const rezLabels = { de: "Rezzen", en: "Rez", fr: "Activer" };
const publicCards = listPublicCardViews();
const rezzableCards = publicCards.filter(
  (card) =>
    card.side === "corp" && ["ice", "asset", "upgrade"].includes(card.cardType),
);
const baseView = getPlayerView(
  createGameAfterSetup({ seed: "card-context-labels" }),
  "corp",
);

function rezAction(card: VisibleCard): LegalAction {
  return {
    actionId: `rez-${card.instanceId}`,
    side: "corp",
    type: card.type === "ice" ? "rez_ice" : "rez_card",
    label: `Deliberately unrelated author label: ${card.title}`,
    source: card.instanceId,
    timingPoint: "corp_action.main",
    costs: [{ credits: 2 }],
    targetRequirements: [],
    visibility: "public",
    expiresAtStateVersion: baseView.stateVersion,
    payload: {
      cardId: card.instanceId,
      ...(card.title ? { cardTitle: card.title } : {}),
    },
  };
}

function viewWithCard(card: VisibleCard, action: LegalAction): PlayerView {
  return {
    ...baseView,
    servers: [
      {
        id: "r1",
        label: "Remote 1",
        ice: card.type === "ice" ? [card] : [],
        root: card.type === "ice" ? [] : [card],
      },
    ],
    legalActions: [action],
  };
}

function standaloneRezFixture() {
  let state = createGameAfterSetup({
    seed: "reserve-substation-menu",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 657, quantity: 1 }],
    },
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  state.corp.credits = 20;
  const instanceId = putCorpRootInRemote(state, 657);
  const view = buildMatchPlayerOffer(getPlayerView(state, "corp"));
  const action = view.legalActions.find(
    (entry) =>
      entry.type === "rez_card" && entry.payload?.cardId === instanceId,
  )!;
  const card = view.servers
    .flatMap((server) => server.root)
    .find((entry) => entry.instanceId === instanceId)!;
  expect(action).toBeDefined();
  expect(card).toMatchObject({ title: "Reserve Substation", rezzed: false });
  return { view, action, card };
}

function StandaloneAction({
  view,
  action,
  locale,
}: {
  view: PlayerView;
  action: LegalAction;
  locale: AppLocale;
}) {
  const presentations = useCardDisplayPresentations();
  return (
    <output>
      {runAwareActionButtonLabel(view, action, presentations, locale)}
    </output>
  );
}

function NativeCardMenu({
  view,
  card,
  actions,
}: {
  view: PlayerView;
  card: VisibleCard;
  actions: LegalAction[];
}) {
  const actionLabel = useBoardCardActionLabel(view);
  return (
    <CardView
      card={card}
      displayMode="text-card"
      selected
      actions={actions}
      actionLabelForAction={actionLabel}
      onAction={() => {}}
    />
  );
}

describe("shared card-context action labels", () => {
  it.each([
    { id: 382, side: "runner" as const, labels: ["Einen Tag entfernen"] },
    {
      id: 530,
      side: "corp" as const,
      labels: ["3 Credits auf die Karte legen", "Alle Credits nehmen"],
    },
  ])(
    "renders native and numbered German ability menus for card $id",
    ({ id, side, labels }) => {
      let state = createGameAfterSetup({
        seed: `german-ability-menu-${id}`,
        runnerDeck: {
          ...DEMO_DECKS.demo_runner_001,
          cards: [
            ...DEMO_DECKS.demo_runner_001.cards,
            { id: 382, quantity: 1 },
          ],
        },
        corpDeck: {
          ...DEMO_DECKS.demo_corp_001,
          cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 530, quantity: 1 }],
        },
      });
      state =
        side === "runner"
          ? toRunnerTurn(state)
          : apply(state, "corp", (action) => action.type === "mandatory_draw");
      state.runner.tags = 1;
      state.corp.credits = 20;
      const source =
        side === "runner"
          ? installRunnerResourceForTest(state, id)
          : putCorpRootInRemote(state, id);
      if (side === "corp") {
        state = apply(
          state,
          "corp",
          (action) =>
            action.type === "rez_card" && action.payload?.cardId === source,
        );
        state.cardInstances[source]!.counters = { bit: 3 };
      }
      const nativeView = getPlayerView(state, side);
      const definition = publicCards.find(
        (entry) => entry.cardDefinitionId === id,
      )!;
      for (const view of [nativeView, buildMatchPlayerOffer(nativeView)]) {
        const before = structuredClone(view);
        const actions = view.legalActions.filter(
          (action) =>
            action.type === "activated_card_ability" &&
            action.source === source,
        );
        expect(actions).toHaveLength(labels.length);
        const card = (
          side === "runner"
            ? view.own.rig!
            : view.servers.flatMap((server) => server.root)
        ).find((entry) => entry.instanceId === source)!;
        const html = renderToStaticMarkup(
          <IntlProvider locale="de" messages={de} timeZone="UTC">
            <CatalogCardPresentationsProvider
              value={{
                [id]: {
                  title: definition.title,
                  ...(definition.localizations
                    ? { localizations: definition.localizations }
                    : {}),
                },
              }}
            >
              <CardImagePreferenceContext.Provider
                value={{
                  cardImageSourcePreference: "netgrid",
                  cardLanguage: "en",
                  showSetBadges: true,
                }}
              >
                <NativeCardMenu view={view} card={card} actions={actions} />
                {actions.map((action) => (
                  <StandaloneAction
                    key={action.actionId}
                    view={view}
                    action={action}
                    locale="de"
                  />
                ))}
              </CardImagePreferenceContext.Provider>
            </CatalogCardPresentationsProvider>
          </IntlProvider>,
        );
        const menuLabels = [
          ...html.matchAll(
            /<button[^>]*data-testid="card-action-button"[^>]*aria-label="([^"]*)"/g,
          ),
        ].map((match) => match[1]);
        expect(menuLabels).toEqual(labels);
        for (const label of labels)
          expect(html).toContain(`<output>${label}</output>`);
        expect(view).toEqual(before);
      }
    },
  );

  it.each(APP_LOCALES)(
    "localizes native and numbered Broker menus in %s with English cards",
    (locale) => {
      const state = toRunnerTurn(
        MECHANIC_SMOKE_GAMES.traceTags("broker-localized-menu"),
      );
      const source = installRunnerResourceForTest(state, 366);
      state.cardInstances[source]!.counters = { bit: 3 };
      const nativeView = getPlayerView(state, "runner");
      const definition = publicCards.find(
        (entry) => entry.cardDefinitionId === 366,
      )!;
      const expected = {
        de: ["3 Credits hinterlegen", "Alle hinterlegten Credits nehmen"],
        en: ["place 3 credits on Broker", "take all credits from Broker"],
        fr: ["placer 3 crédits sur Broker", "prendre tous les crédits de Broker"],
      }[locale];
      for (const view of [nativeView, buildMatchPlayerOffer(nativeView)]) {
        const before = structuredClone(view);
        const actions = view.legalActions.filter(
          (action) =>
            action.type === "activated_card_ability" && action.source === source,
        );
        expect(actions).toHaveLength(2);
        const card = view.own.rig!.find((entry) => entry.instanceId === source)!;
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <CatalogCardPresentationsProvider
              value={{
                366: {
                  title: definition.title,
                  ...(definition.localizations
                    ? { localizations: definition.localizations }
                    : {}),
                },
              }}
            >
              <CardImagePreferenceContext.Provider
                value={{
                  cardImageSourcePreference: "netgrid",
                  cardLanguage: "en",
                  showSetBadges: true,
                }}
              >
                <NativeCardMenu view={view} card={card} actions={actions} />
                {actions.map((action) => (
                  <StandaloneAction
                    key={action.actionId}
                    view={view}
                    action={action}
                    locale={locale}
                  />
                ))}
              </CardImagePreferenceContext.Provider>
            </CatalogCardPresentationsProvider>
          </IntlProvider>,
        );
        const menuLabels = [
          ...html.matchAll(
            /<button[^>]*data-testid="card-action-button"[^>]*aria-label="([^"]*)"/g,
          ),
        ].map((match) => match[1]);
        expect(menuLabels).toEqual(expected);
        for (const label of expected) expect(html).toContain(label);
        if (locale === "de") {
          for (const label of expected)
            expect(html).toContain(`<output>${label}</output>`);
          expect(html).not.toContain('aria-label="Store');
          expect(html).not.toContain('aria-label="Withdraw');
        }
        expect(view).toEqual(before);
      }
    },
  );

  it.each(APP_LOCALES)(
    "omits the source title for every public ICE, asset and upgrade in %s",
    (locale) => {
      expect(rezzableCards.some((card) => card.cardDefinitionId === 657)).toBe(
        true,
      );
      for (const definition of rezzableCards) {
        const card: VisibleCard = {
          instanceId: `card-${definition.cardDefinitionId}`,
          definitionId: definition.cardDefinitionId,
          title: definition.title,
          type: definition.cardType,
          known: true,
          rezzed: false,
        };
        const action = rezAction(card);
        const before = structuredClone(action);
        expect(
          contextualCardActionLabel(action, undefined, locale, card),
          definition.title,
        ).toBe(rezLabels[locale]);
        expect(
          boardCardActionLabel(
            viewWithCard(card, action),
            action,
            undefined,
            locale,
          ),
          definition.title,
        ).toBe(rezLabels[locale]);
        expect(action).toEqual(before);
      }
    },
  );

  for (const locale of APP_LOCALES) {
    it.each(APP_LOCALES)(
      `renders the real Reservestation menu in ${locale} with %s cards`,
      (cardLanguage) => {
        const { view, action, card } = standaloneRezFixture();
        const before = structuredClone(view);
        const definition = publicCards.find(
          (entry) => entry.cardDefinitionId === 657,
        )!;
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <CatalogCardPresentationsProvider
              value={{
                657: {
                  title: definition.title,
                  ...(definition.localizations
                    ? { localizations: definition.localizations }
                    : {}),
                },
              }}
            >
              <CardImagePreferenceContext.Provider
                value={{
                  cardImageSourcePreference: "netgrid",
                  cardLanguage,
                  showSetBadges: true,
                }}
              >
                <CardView
                  card={card}
                  displayMode="text-card"
                  selected
                  actions={[action]}
                  onAction={() => {}}
                />
                <StandaloneAction view={view} action={action} locale={locale} />
              </CardImagePreferenceContext.Provider>
            </CatalogCardPresentationsProvider>
          </IntlProvider>,
        );
        const menuButton = html.match(
          /<button[^>]*data-testid="card-action-button"[^>]*>[\s\S]*?<\/button>/,
        )?.[0];
        expect(menuButton).toContain(`aria-label="${rezLabels[locale]}"`);
        expect(menuButton).not.toContain("Reserve Substation");
        expect(menuButton).not.toContain("Reservestation");
        expect(menuButton).toContain('data-action-type="rez_card"');
        const printedTitle =
          cardLanguage === "de" ? "Reservestation" : "Reserve Substation";
        expect(html).toContain(`class="cardTitle">${printedTitle}</span>`);
        const title = locale === "de" ? "Reservestation" : "Reserve Substation";
        const fullLabel =
          locale === "de" ? `${title} rezzen` : `${rezLabels[locale]} ${title}`;
        expect(html).toContain(`<output>${fullLabel}</output>`);
        expect(view).toEqual(before);
      },
    );
  }

  it.each([
    [
      "x_strength",
      { variableRezValue: 3 },
      { de: "Mit X=3 rezzen", en: "Rez with X=3", fr: "Activer avec X=3" },
    ],
    [
      "paid_end_the_run_subroutines",
      { variableRezValue: 2 },
      {
        de: "Mit 2 ETR-Subroutinen rezzen",
        en: "Rez with 2 ETR subroutines",
        fr: "Activer avec 2 sous-routines de fin de piratage",
      },
    ],
    [
      "alternate_subtype",
      { selectedSubtypesAfterRez: "sentry,wall" },
      {
        de: "Als sentry/wall rezzen",
        en: "Rez as sentry/wall",
        fr: "Activer en tant que sentry/wall",
      },
    ],
  ] as const)(
    "keeps %s choices distinct without naming the card",
    (variant, payload, expected) => {
      const card: VisibleCard = {
        instanceId: "new-ice",
        title: "A future card",
        type: "ice",
        known: true,
      };
      const action = rezAction(card);
      action.payload = {
        ...action.payload,
        variableRezKind: variant,
        ...payload,
      };
      for (const locale of APP_LOCALES) {
        expect(contextualCardActionLabel(action, undefined, locale, card)).toBe(
          expected[locale],
        );
        expect(
          boardCardActionLabel(
            viewWithCard(card, action),
            action,
            undefined,
            locale,
          ),
        ).toBe(expected[locale]);
      }
    },
  );

  it.each([
    { variableRezKind: "x_strength" },
    { variableRezKind: "paid_end_the_run_subroutines", variableRezValue: -1 },
    { variableRezKind: "alternate_subtype" },
    { variableRezKind: "unknown" },
  ])("rejects malformed rez variants: %j", (payload) => {
    const action = rezAction({ instanceId: "ice", known: true, type: "ice" });
    action.payload = { ...action.payload, ...payload };
    expect(() => contextualCardActionLabel(action)).toThrow(
      "rez_action_presentation_invalid",
    );
  });

  it("keeps other source and donor cards visible in a rez choice", () => {
    const card: VisibleCard = {
      instanceId: "new-ice",
      title: "Own title",
      type: "ice",
      known: true,
    };
    const donor: VisibleCard = {
      instanceId: "donor",
      title: "Donor ICE",
      type: "ice",
      known: true,
    };
    const source: VisibleCard = {
      instanceId: "regulator",
      title: "Lastregler",
      type: "asset",
      known: true,
    };
    const action = rezAction(card);
    action.payload = {
      ...action.payload,
      iceRezDerezSourceCardId: source.instanceId,
      iceRezDerezDonorIceId: donor.instanceId,
    };
    const view = viewWithCard(card, action);
    view.servers.push({ id: "hq", label: "HQ", ice: [donor], root: [source] });
    expect(boardCardActionLabel(view, action)).toBe(
      "Lastregler: Donor ICE (HQ) derezzen, Rezzen",
    );
  });

  it.each(["en", "fr"] as const)(
    "omits source titles from other standard %s card actions",
    (locale) => {
      for (const [type, expected] of [
        ["install_card", { en: "Install", fr: "Installer" }],
        ["play_event", { en: "Play", fr: "Jouer" }],
        ["play_operation", { en: "Play", fr: "Jouer" }],
        ["advance_card", { en: "Advance", fr: "Avancer" }],
        ["score_agenda", { en: "Score", fr: "Valider" }],
        ["trash_resource", { en: "Trash", fr: "Effacer" }],
        ["steal_agenda", { en: "Steal agenda", fr: "Voler le projet" }],
      ] as const) {
        const action = {
          ...rezAction({ instanceId: "card", title: "Own title", known: true }),
          type,
        };
        expect(contextualCardActionLabel(action, undefined, locale)).toBe(
          expected[locale],
        );
      }
    },
  );
});
