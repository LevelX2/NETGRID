import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  definitionId,
  initial,
  installCorp,
  moveCorpCardToHq,
  rezFixture,
} from "../../../../tests/maintenance-window/basic-native-batch/fixture";
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
} from "../../app/action-board-ui";
import type { PublicCardPresentationsById } from "../../app/public-card-presentation";
import { APP_LOCALES, type AppLocale } from "../../i18n/locale";
import type {
  LegalAction,
  PlayerView,
  SelectionId,
} from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../cards/card-display-settings";
import { ActiveServerGrid } from "./ActiveServerGrid";
import { ActiveRunnerZoneBoard } from "./ActiveRunnerZoneBoard";

const messages = { de, en, fr };
const targetNames = { de: "Bekannte Mauer", en: "Known Wall", fr: "Mur connu" };
const presentations: PublicCardPresentationsById = {
  [definitionId("Wall of Static")]: {
    title: targetNames.en,
    localizations: {
      de: { title: targetNames.de, rulesText: "" },
      fr: { title: targetNames.fr, rulesText: "" },
    },
  },
};
const noop = () => {};

function renderHand(view: PlayerView, locale: AppLocale, source: string) {
  const shared = {
    view,
    actionDisabled: false,
    activeHighlight: null,
    selectedActionContext: {
      kind: "card" as const,
      id: source,
      label: "Source",
    },
    selectedDiscardOptionIdSet: new Set<SelectionId>(),
    handCardsStyle: {},
    zoneCardsStyle: {},
    cardDisplayMode: "text-card" as const,
    boardZoneCollapsedFor: () => false,
    toggleBoardZoneCollapsed: noop,
    cardActionsFor: (card: { instanceId: string }) =>
      view.legalActions.filter((action) => action.source === card.instanceId),
    enrichCard: (card: PlayerView["own"]["gripOrHq"][number]) => card,
    discardOptionForCard: () => null,
    toggleDiscardOption: noop,
    fieldChoiceCardProps: () => ({}),
    onAction: noop,
    onFocus: noop,
    onActionContextSelect: noop,
  };
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="Europe/Berlin"
    >
      <CatalogCardPresentationsProvider value={presentations}>
        <CardImagePreferenceContext.Provider
          value={{ cardLanguage: "en", showSetBadges: false }}
        >
          {view.side === "corp" ? (
            <ActiveServerGrid
              {...shared}
              boardLaneStyle={{}}
              activeRunTargetIds={[]}
              activeRunIceId={null}
              viewedApproachIceId={null}
              viewedInstalledExposeCardId={null}
              exposedCardHighlightIds={new Set<string>()}
              runActionForServer={() => null}
              scoreAreaCardsBySide={() => []}
              onSelectActionContext={noop}
            />
          ) : (
            <ActiveRunnerZoneBoard
              {...shared}
              ownRigGroups={[]}
              ownRigCardsStyle={{}}
              paymentSupportPreselection={null}
              onTogglePaymentSupportAbility={noop}
            />
          )}
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

function menuLabels(html: string): string[] {
  return [
    ...html.matchAll(/<button\b[^>]*role="menuitem"[^>]*>(.*?)<\/button>/gs),
  ].map((match) => match[1]!.replace(/<[^>]+>/g, "").replaceAll("&amp;", "&"));
}

describe("shared installed ICE targets in hand-card menus", () => {
  it.each(APP_LOCALES)(
    "renders real Work Order offers with target names and positions in %s",
    (locale) => {
      let state = installCorp(initial(), definitionId("Wall of Static"), "hq");
      state = installCorp(state, definitionId("Cerberus"), "hq");
      const source = moveCorpCardToHq(state, 649);
      for (const view of [
        getPlayerView(state, "corp"),
        buildMatchPlayerOffer(getPlayerView(state, "corp")),
      ]) {
        const before = structuredClone(view);
        const actions = view.legalActions.filter(
          (action) => action.source === source,
        );
        expect(actions.length).toBe(2);
        const labels = menuLabels(renderHand(view, locale, source));
        expect(labels).toHaveLength(actions.length);
        expect(labels[0]).toContain(targetNames[locale]);
        expect(labels[0]).toContain("HQ ICE 1");
        expect(labels[1]).toContain("HQ ICE 2");
        expect(new Set(labels).size).toBe(actions.length);
        expect(labels).toEqual(
          actions.map((action) =>
            boardCardActionLabel(view, action, presentations, locale),
          ),
        );
        for (const action of actions) {
          expect(
            runAwareActionButtonLabel(view, action, presentations, locale),
          ).toContain("HQ ICE");
        }
        expect(view).toEqual(before);
      }
    },
  );

  it.each(APP_LOCALES)(
    "preserves native variable rez choices in %s",
    (locale) => {
      const view = getPlayerView(rezFixture("Digiconda", 9), "corp");
      const source = view.own.gripOrHq.find(
        (card) => card.definitionId === 649,
      )!.instanceId;
      const actions = view.legalActions.filter(
        (action) => action.source === source,
      );
      expect(actions.length).toBeGreaterThan(1);
      const labels = menuLabels(renderHand(view, locale, source));
      expect(new Set(labels).size).toBe(actions.length);
      expect(labels.every((label) => label.includes("R&D ICE 1"))).toBe(true);
      expect(labels.some((label) => label.includes("X=0"))).toBe(true);
    },
  );

  it.each(APP_LOCALES)(
    "also presents arbitrary Runner hand-card ICE targets in %s without exposing unknown names",
    (locale) => {
      const corpView = getPlayerView(rezFixture("Wall of Static"), "corp");
      const offered = corpView.legalActions.find(
        (action) => action.type === "play_operation",
      )!;
      const action: LegalAction = {
        ...offered,
        side: "runner",
        type: "play_event",
        source: "arbitrary-event",
        label: "Unrelated author label",
        payload: {
          cardId: "arbitrary-event",
          targetCardId: offered.payload!.targetCardId!,
        },
      };
      const view: PlayerView = {
        ...corpView,
        side: "runner",
        own: {
          ...corpView.own,
          gripOrHq: [
            {
              instanceId: action.source,
              known: true,
              title: "Arbitrary event",
              type: "event",
            },
          ],
          heapOrArchives: [],
        },
        legalActions: [action],
      };
      expect(menuLabels(renderHand(view, locale, action.source))[0]).toContain(
        `R&D ICE 1 · ${targetNames[locale]}`,
      );
      const target = view.servers
        .flatMap((server) => server.ice)
        .find((card) => card.instanceId === action.payload!.targetCardId)!;
      target.known = false;
      target.title = "Hidden sentinel";
      const hidden = menuLabels(renderHand(view, locale, action.source))[0]!;
      expect(hidden).toContain("R&D ICE 1");
      expect(hidden).not.toContain(targetNames[locale]);
      expect(hidden).not.toContain("Hidden sentinel");
    },
  );
});
