import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { getPublicCardView } from "@netgrid/cards/server";
import {
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import type { VisibleCard } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import { toCorpTurnFromRunnerMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  derekFixture,
  installDerekSources,
} from "../../../packages/engine/src/test-fixtures/rip-derek";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardView } from "../features/cards/CardView";
import {
  CardImagePreferenceContext,
  useCardDisplayPresentations,
} from "../features/cards/card-display-settings";
import { useBoardCardActionLabel } from "../features/cards/use-board-card-action-label";
import { APP_LOCALES, type AppLocale } from "../i18n/locale";
import type { LegalAction, PlayerView } from "../lib/presented-player-view";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { runAwareActionButtonLabel } from "./action-board-ui";

const messages = { de, en, fr };

function NativeTrashMenu({
  view,
  card,
  action,
  locale,
}: {
  view: PlayerView;
  card: VisibleCard;
  action: LegalAction;
  locale: AppLocale;
}) {
  const actionLabel = useBoardCardActionLabel(view);
  const presentations = useCardDisplayPresentations();
  return (
    <>
      <CardView
        card={card}
        displayMode="text-card"
        selected
        actions={[action]}
        actionLabelForAction={actionLabel}
        onAction={() => {}}
      />
      <output>
        {runAwareActionButtonLabel(view, action, presentations, locale)}
      </output>
    </>
  );
}

describe("RIP source-resource trash action presentation", () => {
  it.each(APP_LOCALES)(
    "names the trash action in native and numbered %s menus and action lists",
    (locale) => {
      const fixture = derekFixture({ copies: 2 });
      const state = toCorpTurnFromRunnerMain(
        installDerekSources(fixture.state, fixture.sourceIds),
      );
      const hash = hashState(state);
      expect(state.runner.tags).toBe(0);
      const native = getPlayerView(state, "corp");
      const definition = getPublicCardView(1258)!;
      const compact = { de: "Trashen", en: "Trash", fr: "Effacer" }[locale];
      const named = {
        de: "Derek, Straßenronin trashen",
        en: "Trash Derek, Street Ronin",
        fr: "Effacer Derek, rônin des rues",
      }[locale];
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const before = structuredClone(view);
        const actions = view.legalActions.filter(
          (action) =>
            action.type === "trigger_ability" &&
            action.payload?.abilityKind ===
              "corp_trash_installed_runner_resource",
        );
        const refs = fixture.sourceIds.map((id) => {
          expect(state.runner.rig.resources).toContain(id);
          return publicInstallationOf(state, id);
        });
        expect(new Set(refs).size).toBe(2);
        expect(actions.map((action) => action.source).sort()).toEqual(refs.sort());
        for (const action of actions) {
          expect(action.costs).toEqual([{ clicks: 1, credits: 1 }]);
          expect(action.abilityRef?.sourceCardInstanceId).toBe(action.source);
          const card = view.opponent.rig!.find(
            (entry) => entry.instanceId === action.source,
          )!;
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="Europe/Berlin"
              onError={(error) => {
                throw error;
              }}
            >
              <CatalogCardPresentationsProvider value={{ 1258: definition }}>
                <CardImagePreferenceContext.Provider
                  value={{
                    cardLanguage: locale,
                    cardImageSourcePreference: "netgrid",
                    showSetBadges: true,
                  }}
                >
                  <NativeTrashMenu
                    view={view}
                    card={card}
                    action={action}
                    locale={locale}
                  />
                </CardImagePreferenceContext.Provider>
              </CatalogCardPresentationsProvider>
            </IntlProvider>,
          );
          const menuLabels = [
            ...html.matchAll(
              /<button[^>]*data-testid="card-action-button"[^>]*aria-label="([^"]*)"/g,
            ),
          ].map((match) => match[1]);
          expect(menuLabels).toEqual([compact]);
          expect(html).toContain(`<output>${named}</output>`);
          expect(html).toContain('data-credit-amount="1"');
        }
        expect(view).toEqual(before);
      }
      expect(hashState(state)).toBe(hash);
    },
  );
});
