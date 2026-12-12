import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { listPublicCardViews } from "@netgrid/cards/server";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import {
  apply,
  archives,
  scored,
} from "../../../../tests/maintenance-window/restoration-blueprint/fixture";
import {
  boardCardActionLabel,
  runAwareActionButtonLabel,
} from "../../app/action-board-ui";
import { localizedCardCapabilityActionHelp } from "../../i18n/card-capability-action-translations";
import type { AppLocale } from "../../i18n/locale";
import type { PlayerView } from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../cards/card-display-settings";
import { CardActionsPopover } from "../cards/CardActionsPopover";

const captured = vi.hoisted(() => ({
  buttons: [] as ComponentProps<
    typeof import("../actions/ActionControls").OverflowAwareActionButton
  >[],
}));
vi.mock("../actions/ActionControls", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../actions/ActionControls")>();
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

const messages = { de, en, fr };
const labels = {
  de: "Aus dem Archiv installieren",
  en: "Install from Archives",
  fr: "Installer depuis les Archives",
};
const presentations = Object.fromEntries(
  listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
);

function fixture() {
  const { state, agendaId } = scored();
  archives(state, 28);
  archives(state, 28);
  const region = archives(state, 24);
  return { state, agendaId, region };
}
function render(view: PlayerView, locale: AppLocale, onAction = vi.fn()) {
  const actions = view.legalActions.filter((a) =>
    view.own.scoreArea.some((card) => card.instanceId === a.source),
  );
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="Europe/Berlin"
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
            actionLabelForAction={(action) =>
              boardCardActionLabel(view, action, presentations, locale)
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

describe("shared scored agenda Archives target menus", () => {
  it.each(["de", "en", "fr"] as const)(
    "shows short labels, help and distinct targets in %s",
    (locale) => {
      const { state } = fixture();
      for (const numbered of [false, true]) {
        const native = getPlayerView(state, "corp");
        const view = numbered ? buildMatchPlayerOffer(native) : native;
        const actions = view.legalActions.filter(
          (a) =>
            a.payload?.cardImplementationEffectKind ===
            "install_corp_root_from_faceup_archives",
        );
        const original = structuredClone(actions);
        const html = render(view, locale);
        expect(html).toContain(labels[locale]);
        expect(html).toContain("data-tooltip=");
        expect(html.match(/role="menuitem"/g) ?? []).toHaveLength(
          actions.length,
        );
        const targetLabels = actions.map((action) =>
          boardCardActionLabel(view, action, presentations, locale),
        );
        expect(new Set(targetLabels).size).toBe(actions.length);
        for (const [index, action] of actions.entries()) {
          expect(
            runAwareActionButtonLabel(view, action, presentations, locale),
          ).toBe(targetLabels[index]);
          expect(
            localizedCardCapabilityActionHelp(action, locale),
          ).not.toBeNull();
          expect(targetLabels[index]).toContain("→");
        }
        expect(actions).toEqual(original);
      }
    },
  );

  it("submits the exact selected Region target and destination", () => {
    const { state, region } = fixture();
    const view = getPlayerView(state, "corp");
    const onAction = vi.fn();
    render(view, "de", onAction);
    const selected = captured.buttons.find(
      (button) =>
        button.action.payload?.targetCardId === region &&
        button.action.payload.serverId === "hq",
    )!;
    expect(selected).toBeDefined();
    selected.onClick?.({} as never);
    expect(onAction).toHaveBeenCalledWith(selected.action);
    const submitted = view.legalActions.find(
      (action) => action.actionId === selected.action.actionId,
    )!;
    expect(submitted).toBe(selected.action);
    const after = apply(state, submitted);
    expect(after.cardInstances[region]!.rezzed).toBe(true);
    expect(after.cardInstances[region]!.zone).toEqual({
      side: "corp",
      zone: "serverRoot",
      serverId: "hq",
    });
  });

  it("rejects unknown or facedown Archives targets", () => {
    const { state, agendaId } = fixture();
    const view = getPlayerView(state, "corp");
    const action = view.legalActions.find((a) => a.source === agendaId)!;
    for (const override of [{ known: false }, { faceup: false }]) {
      const hidden = {
        ...view,
        own: {
          ...view.own,
          heapOrArchives: view.own.heapOrArchives.map((card) => ({
            ...card,
            ...override,
          })),
        },
      };
      expect(() =>
        boardCardActionLabel(hidden, action, presentations, "de"),
      ).toThrow("archives_install_target_missing");
    }
  });
});
