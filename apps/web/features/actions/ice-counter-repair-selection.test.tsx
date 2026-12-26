import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import type { LegalAction as EngineLegalAction } from "@netgrid/shared";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  fixture,
  apply,
  assertReplay,
} from "../../../../tests/maintenance-window/mara-voss/fixture";
import type { ComponentProps, ReactNode, SetStateAction } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { boardCardActionLabel } from "../../app/action-board-ui";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../cards/card-display-settings";
import { CardView } from "../cards/CardView";
import { CardActionsPopover } from "../cards/CardActionsPopover";
import { LegalActionsPanel } from "./LegalActionsPanel";
import {
  IceCounterRepairSelectionContext,
  iceCounterRepairSelectionController,
  type IceCounterRepairSelectionState,
} from "./IceCounterRepairSelection";
import {
  iceCounterRepairGroupKey,
  iceCounterRepairMenuActions,
} from "./ice-counter-repair-selection";

const renderedButtons = vi.hoisted(() => vi.fn());
vi.mock("./ActionControls", async (importOriginal) => {
  const original = await importOriginal<typeof import("./ActionControls")>();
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
beforeEach(() => renderedButtons.mockClear());

function picker(
  view: PlayerView,
  matchId: string,
  locale = "de",
  onAction = vi.fn((_action: LegalAction) => true),
) {
  let selection: IceCounterRepairSelectionState | null = null;
  const options = {
    view,
    offerKey: matchId,
    locale,
    disabled: false,
    onBegin: vi.fn(),
    onAction,
  };
  const setSelection = (
    next: SetStateAction<IceCounterRepairSelectionState | null>,
  ) => {
    selection = typeof next === "function" ? next(selection) : next;
  };
  return {
    options,
    get current() {
      return iceCounterRepairSelectionController({
        ...options,
        selection,
        setSelection,
      });
    },
  };
}

function render(
  locale: keyof typeof messages,
  choice: ReturnType<typeof picker>,
  children: ReactNode,
) {
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="Europe/Berlin"
    >
      <CatalogCardPresentationsProvider value={presentations}>
        <CardImagePreferenceContext.Provider
          value={{
            cardLanguage: locale,
            cardImageSourcePreference: "netgrid",
            showSetBadges: false,
          }}
        >
          <IceCounterRepairSelectionContext.Provider value={choice.current}>
            {children}
          </IceCounterRepairSelectionContext.Provider>
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

function panel(view: PlayerView, source: string, onAction = vi.fn()) {
  return (
    <LegalActionsPanel
      cardPreview={{
        cardDetailsById: {},
        cardDetailRequests: { failedDetailIds: new Set(), requestCardDetail: () => {} },
        displayMode: "placeholder",
        onFocusCard: () => {},
      }}
      view={view}
      primaryActions={[]}
      contextualActions={view.legalActions.filter(
        (action) => action.source === source,
      )}
      selectedContext={{ kind: "card", id: source, label: "Mara Voss" }}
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
  );
}

it.each(["de", "en", "fr"] as const)(
  "opens a board picker from one menu/list entry and caps selection at two in %s",
  (locale) => {
    for (const numbered of [false, true]) {
      const f = fixture();
      f.state.cardInstances[f.ice]!.maintenance = true;
      f.state.cardInstances[f.other]!.rezzed = false;
      f.state.cardInstances[f.other]!.faceup = false;
      const healthy = addRezzedCorpIceForTest(
        f.state,
        691,
        "hq",
        "mara-healthy",
      );
      const native = getPlayerView(f.state, "corp");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const actions = view.legalActions.filter(
        (action) => action.source === f.source,
      );
      const original = structuredClone(actions);
      const choice = picker(view, f.state.matchId, locale);
      const directSubmit = vi.fn();
      const before = hashState(f.state);
      renderedButtons.mockClear();
      const menuHtml = render(
        locale,
        choice,
        <CardActionsPopover
          actions={actions}
          anchorRef={{ current: null }}
          disabled={false}
          actionLabelForAction={(action) =>
            boardCardActionLabel(view, action, presentations, locale)
          }
          onAction={directSubmit}
        />,
      );
      expect(menuHtml.match(/role="menuitem"/g)).toHaveLength(1);
      expect(menuHtml).not.toContain("HQ ICE");
      expect(renderedButtons.mock.calls[0]![0].action).toBe(actions[0]);
      renderedButtons.mock.calls[0]![0].onClick();
      expect(choice.current.active).toBe(true);
      expect(choice.current.targetIds).toEqual([]);
      expect(directSubmit).not.toHaveBeenCalled();
      expect(choice.options.onAction).not.toHaveBeenCalled();

      const card = (id: string) =>
        view.servers
          .flatMap((server) => server.ice)
          .find((card) => card.instanceId === id)!;
      const board = () =>
        render(
          locale,
          choice,
          <>
            {view.servers
              .flatMap((server) => server.ice)
              .map((card) => (
                <CardView
                  key={card.instanceId}
                  card={card}
                  displayMode="text-card"
                  installedCorpCard
                  {...choice.current.cardProps(card)}
                />
              ))}
            {panel(view, f.source)}
          </>,
        );
      expect(board().match(/class="cardChoiceShortcut"/g)).toHaveLength(3);
      expect(choice.current.cardProps(card(healthy))).toEqual({});
      expect(
        choice.current.cardProps(
          view.servers
            .flatMap((server) => server.root)
            .find((card) => card.instanceId === f.source)!,
        ),
      ).toEqual({});
      expect(choice.current.selectedAction).toBeUndefined();
      const staleThirdShortcut = choice.current.cardProps(
        card(f.untouched),
      ).choiceShortcut!;
      choice.current.cardProps(card(f.other)).choiceShortcut!.onToggle();
      choice.current.cardProps(card(f.ice)).onSelect!(card(f.ice));
      expect(choice.current.targetIds).toEqual([f.other, f.ice]);
      expect(choice.current.maxTargets).toBe(2);
      expect(
        choice.current.cardProps(card(f.untouched)).choiceShortcut!.disabled,
      ).toBe(true);
      staleThirdShortcut.onToggle();
      expect(choice.current.targetIds).toHaveLength(2);
      expect(board().match(/class="cardChoiceShortcut active"/g)).toHaveLength(
        2,
      );
      expect(board()).toContain("ice-counter-repair-selection");
      expect(hashState(f.state)).toBe(before);

      choice.current.cardProps(card(f.other)).choiceShortcut!.onToggle();
      expect(
        choice.current.cardProps(card(f.untouched)).choiceShortcut!.disabled,
      ).toBe(false);
      choice.current.clear();
      expect(choice.current.targetIds).toEqual([]);
      choice.current.cancel();
      expect(choice.current.active).toBe(false);
      expect(choice.options.onAction).not.toHaveBeenCalled();
      renderedButtons.mockClear();
      const panelHtml = render(
        locale,
        choice,
        panel(view, f.source, directSubmit),
      );
      expect(renderedButtons.mock.calls).toHaveLength(1);
      expect(panelHtml).not.toContain("HQ ICE");
      renderedButtons.mock.calls[0]![0].onClick();
      expect(choice.current.active).toBe(true);
      expect(directSubmit).not.toHaveBeenCalled();
      expect(actions).toEqual(original);
    }
  },
);

it.each([1, 2])(
  "confirms %i target(s) using the exact native/numbered offer, paying once and preserving replay",
  (count) => {
    for (const numbered of [false, true]) {
      const f = fixture();
      f.state.cardInstances[f.ice]!.maintenance = true;
      f.state.cardInstances[f.other]!.rezzed = false;
      f.state.cardInstances[f.other]!.faceup = false;
      const native = getPlayerView(f.state, "corp");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      let after = f.state;
      const onAction = vi.fn((action: LegalAction) => {
        if (typeof action.actionId === "number") {
          const result = applyMatchActionOffer(f.state, {
            matchId: f.state.matchId,
            side: "corp",
            actionId: action.actionId,
            clientKnownStateVersion: f.state.stateVersion,
            clientKnownMatchVersion: 1,
            idempotencyKey: `mara-board-${count}`,
          });
          if (!result.ok) throw new Error(result.error.code);
          after = result.state;
        } else after = apply(f.state, action as EngineLegalAction);
        return true;
      });
      const choice = picker(view, f.state.matchId, "de", onAction);
      choice.current.begin(
        view.legalActions.find((action) => action.source === f.source)!,
      );
      const cards = view.servers.flatMap((server) => server.ice);
      for (const id of [f.ice, f.other].slice(0, count).reverse())
        choice.current
          .cardProps(cards.find((card) => card.instanceId === id)!)
          .choiceShortcut!.onToggle();
      const selected = choice.current.selectedAction!;
      expect(view.legalActions).toContain(selected);
      expect(after).toBe(f.state);
      renderedButtons.mockClear();
      render("de", choice, panel(view, f.source));
      const confirm = renderedButtons.mock.calls
        .map(([props]) => props)
        .find((props) => props["data-testid"] === "ice-counter-repair-submit")!;
      expect(confirm.action).toBe(selected);
      confirm.onClick();
      expect(onAction).toHaveBeenCalledExactlyOnceWith(selected);
      expect(choice.current.active).toBe(false);
      expect(after.corp.credits).toBe(f.state.corp.credits - 2);
      expect(after.corp.clicks).toBe(f.state.corp.clicks - 1);
      expect(after.cardInstances[f.ice]!.counters).toEqual({ power: 2 });
      expect(after.cardInstances[f.ice]!.maintenance).toBe(true);
      expect(after.cardInstances[f.other]!.counters?.strain ?? 0).toBe(
        count === 2 ? 0 : 1,
      );
      expect(after.cardInstances[f.other]!.rezzed).toBe(false);
      expect(after.cardInstances[f.untouched]!.counters?.strain).toBe(2);
      assertReplay(f.state, after);
    }
  },
);

it("keeps source copies separate, supports a single eligible ICE and discards stale selections", () => {
  const f = fixture();
  const secondSource = addRezzedCorpRootForTest(
    f.state,
    708,
    "r2",
    "mara-copy",
  );
  f.state.cardInstances[f.other]!.counters = {};
  f.state.cardInstances[f.untouched]!.counters = {};
  const view = buildMatchPlayerOffer(getPlayerView(f.state, "corp"));
  const actions = view.legalActions.filter(
    (action) => iceCounterRepairGroupKey(action) !== null,
  );
  expect(iceCounterRepairMenuActions(actions)).toHaveLength(2);
  const choice = picker(view, f.state.matchId);
  choice.current.begin(
    actions.find((action) => action.source === secondSource)!,
  );
  expect(choice.current.maxTargets).toBe(1);
  const ice = view.servers
    .flatMap((server) => server.ice)
    .find((card) => card.instanceId === f.ice)!;
  choice.current.cardProps(ice).choiceShortcut!.onToggle();
  expect(choice.current.selectedAction?.source).toBe(secondSource);
  choice.options.disabled = true;
  choice.current.submit();
  expect(choice.options.onAction).not.toHaveBeenCalled();
  choice.options.disabled = false;
  choice.options.offerKey = "same-state-version-after-undo";
  expect(choice.current.active).toBe(false);
  choice.current.submit();
  expect(choice.options.onAction).not.toHaveBeenCalled();
  choice.options.offerKey = "another-match";
  expect(choice.current.active).toBe(false);
  choice.options.offerKey = f.state.matchId;
  choice.options.view = { ...view, stateVersion: view.stateVersion + 1 };
  expect(choice.current.active).toBe(false);
  choice.current.submit();
  expect(choice.options.onAction).not.toHaveBeenCalled();
  expect(choice.current.cardProps(ice)).toEqual({});
});
