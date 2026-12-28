import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
  replayGameEvents,
  toPublicEventForSide,
} from "@netgrid/engine";
import type { LegalAction as EngineLegalAction } from "@netgrid/shared";
import { moveCorpCardToHq } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { renderToStaticMarkup } from "react-dom/server";
import type { ComponentProps } from "react";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  apply,
  archives,
  clearHq,
  offered,
  scored,
} from "../../../../tests/maintenance-window/restoration-blueprint/fixture";
import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "../../app/chronicle";
import type { AppLocale } from "../../i18n/locale";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../cards/card-display-settings";
import { ScoredAgendaActions } from "./ScoredAgendaActions";
import { ScoredAgendaArchivesInstallTargets } from "./ScoredAgendaArchivesInstallAction";
import { scoredAgendaArchivesInstallGroups } from "./scored-agenda-archives-install";

const renderedButtons = vi.hoisted(() => vi.fn());
vi.mock("../actions/ActionControls", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../actions/ActionControls")>();
  return {
    ...original,
    OverflowAwareActionButton: (
      props: ComponentProps<typeof original.OverflowAwareActionButton>,
    ) => {
      renderedButtons(props);
      return <original.OverflowAwareActionButton {...props} />;
    },
  };
});

const messages = { de, en, fr };
const presentations = Object.fromEntries(
  listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
);

function render(
  view: PlayerView,
  locale: AppLocale,
  picker?: {
    selectedCardId: string | null;
    onAction(action: LegalAction): void;
  },
) {
  const group = scoredAgendaArchivesInstallGroups(view, view.legalActions)[0]!;
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="Europe/Berlin"
    >
      <CatalogCardPresentationsProvider value={presentations}>
        <CardImagePreferenceContext.Provider
          value={{
            cardLanguage: "en",
            cardImageSourcePreference: "netgrid",
            showSetBadges: false,
          }}
        >
          {picker ? (
            <ScoredAgendaArchivesInstallTargets
              group={group}
              selectedCardId={picker.selectedCardId}
              onAction={picker.onAction}
              onSelectCard={() => undefined}
              onCancel={() => undefined}
            />
          ) : (
            <ScoredAgendaActions
              view={view}
              actions={view.legalActions}
              disabled={false}
              onAction={() => undefined}
            />
          )}
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

describe("From the Wreckage as a normal main-phase action", () => {
  beforeEach(() => renderedButtons.mockClear());

  it.each(["de", "en", "fr"] as const)(
    "shows one action for all Archives cards and forts in native and numbered %s views",
    (locale) => {
      const { state } = scored();
      archives(state, 28);
      archives(state, 24);
      const before = hashState(state);
      const native = getPlayerView(state, "corp");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const groups = scoredAgendaArchivesInstallGroups(
          view,
          view.legalActions,
        );
        expect(groups).toHaveLength(1);
        expect(groups[0]!.targets).toHaveLength(2);
        expect(
          groups[0]!.targets.flatMap((target) => target.options).length,
        ).toBeGreaterThan(2);
        const markup = render(view, locale);
        expect(
          markup.match(/data-testid="scored-agenda-action"/g),
        ).toHaveLength(1);
        expect(markup).toContain('aria-expanded="false"');
        expect(markup).not.toContain('disabled=""');
        expect(markup).not.toContain('data-testid="archives-install-targets"');
        expect(markup).not.toContain("continue_run");
        const picker = render(view, locale, {
          selectedCardId: null,
          onAction: vi.fn(),
        });
        expect(
          picker.match(/data-testid="archives-install-card"/g),
        ).toHaveLength(2);
        expect(picker).not.toContain('data-testid="archives-install-target"');
      }
      expect(hashState(state)).toBe(before);
      const opponent = getPlayerView(state, "runner");
      expect(opponent.opponent.scoreArea[0]).not.toHaveProperty(
        "corpArchivesRootInstallAbilities",
      );
      expect(
        scoredAgendaArchivesInstallGroups(opponent, opponent.legalActions),
      ).toEqual([]);
    },
  );

  it.each([
    "empty_archives",
    "hidden_target",
    "no_counter",
    "no_action",
    "runner_turn",
    "run",
  ] as const)(
    "keeps the single entry disabled without opening a choice for %s",
    (reason) => {
      const fixture = scored();
      let state = fixture.state;
      if (reason !== "empty_archives")
        archives(state, 28, reason !== "hidden_target");
      if (reason === "no_counter")
        state.cardInstances[fixture.agendaId]!.counters = { rebuild: 0 };
      if (reason === "no_action") state.corp.clicks = 0;
      if (reason === "runner_turn" || reason === "run") {
        if (reason === "run") {
          const ice = moveCorpCardToHq(state, 589);
          state = apply(
            state,
            offered(
              state,
              "corp",
              (action) =>
                action.type === "install_card" &&
                action.source === ice &&
                action.payload?.serverId === "hq",
            ),
          );
        }
        clearHq(state);
        state = apply(
          state,
          offered(state, "corp", (action) => action.type === "end_turn"),
        );
        if (reason === "run") {
          state = apply(
            state,
            offered(
              state,
              "runner",
              (action) =>
                action.type === "start_run" &&
                action.payload?.serverId === "hq",
            ),
          );
          expect(state.run).toBeDefined();
        }
      }
      const native = getPlayerView(state, "corp");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const groups = scoredAgendaArchivesInstallGroups(
          view,
          view.legalActions,
        );
        expect(groups).toHaveLength(1);
        expect(groups[0]!.targets).toEqual([]);
        const markup = render(view, "de");
        expect(
          markup.match(/data-testid="scored-agenda-action"/g),
        ).toHaveLength(1);
        expect(markup).toContain('disabled=""');
        expect(markup).not.toContain('data-testid="archives-install-targets"');
        expect(state.pendingChoice).toBeUndefined();
      }
    },
  );

  it.each(["native", "numbered"] as const)(
    "submits the exact selected %s action and spends one action and one counter",
    (mode) => {
      const { state, agendaId } = scored();
      const target = archives(state);
      const native = getPlayerView(state, "corp");
      const view = mode === "native" ? native : buildMatchPlayerOffer(native);
      const group = scoredAgendaArchivesInstallGroups(
        view,
        view.legalActions,
      )[0]!;
      const selected = group.targets[0]!.options.find(
        (option) => option.serverId === "hq",
      )!.action;
      const onAction = vi.fn();
      const before = hashState(state);
      render(view, "de", { selectedCardId: target, onAction });
      expect(onAction).not.toHaveBeenCalled();
      expect(hashState(state)).toBe(before);
      const props = renderedButtons.mock.calls
        .map(([props]) => props)
        .find((props) => props.action === selected)!;
      expect(props).toBeDefined();
      props.onClick();
      expect(onAction).toHaveBeenCalledExactlyOnceWith(selected);
      let after;
      if (typeof selected.actionId === "number") {
        const result = applyMatchActionOffer(state, {
          matchId: state.matchId,
          side: "corp",
          actionId: selected.actionId,
          clientKnownStateVersion: state.stateVersion,
          clientKnownMatchVersion: 1,
          idempotencyKey: "blueprint-selected-install",
        });
        if (!result.ok) throw new Error(result.error.code);
        after = result.state;
      } else after = apply(state, selected as EngineLegalAction);
      expect(after.corp.clicks).toBe(state.corp.clicks - 1);
      expect(after.cardInstances[agendaId]!.counters?.rebuild).toBe(2);
      expect(after.cardInstances[target]!.zone).toEqual({
        side: "corp",
        zone: "serverRoot",
        serverId: "hq",
      });
      const replay = replayGameEvents(
        state,
        after.eventLog.slice(state.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(after));
      for (const locale of ["de", "en", "fr"] as const) {
        const localizedPresentations = Object.fromEntries(
          Object.entries(presentations).map(([id, card]) => [
            id,
            {
              ...card,
              title: card.localizations?.[locale]?.title ?? card.title,
            },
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
        for (const side of ["corp", "runner"] as const) {
          const event = toPublicEventForSide(after.eventLog.at(-1)!, side);
          const context = {
            translate,
            cardPresentationsById: localizedPresentations,
          };
          const items = [
            ...(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))
              ? []
              : [formatChronicleEvent(event, side, context)]),
            ...withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, localizedPresentations, translate, context),
          ];
          const text = items.map((item) => item.title).join("\n");
          expect(text).toContain(
            {
              de: "Aus den Resten",
              en: "From the Wreckage",
              fr: "Tiré des décombres",
            }[locale],
          );
          expect(text).toContain("Sterdroid");
          expect(text).not.toMatch(
            /Chronicle\.|undefined|Aktion ausgeführt|Fähigkeit aufgelöst/,
          );
        }
      }
    },
  );

  it("fails explicitly when an offered activation has no display binding or known target", () => {
    const { state } = scored();
    const target = archives(state);
    const view = getPlayerView(state, "corp");
    const missingBinding = structuredClone(view);
    delete missingBinding.own.scoreArea[0]!.corpArchivesRootInstallAbilities;
    expect(() =>
      scoredAgendaArchivesInstallGroups(
        missingBinding,
        missingBinding.legalActions,
      ),
    ).toThrow("scored_agenda_archives_install_ability_missing");
    const missingTarget = structuredClone(view);
    missingTarget.own.heapOrArchives = missingTarget.own.heapOrArchives.filter(
      (card) => card.instanceId !== target,
    );
    expect(() =>
      scoredAgendaArchivesInstallGroups(
        missingTarget,
        missingTarget.legalActions,
      ),
    ).toThrow("scored_agenda_archives_install_target_missing");
  });
});
