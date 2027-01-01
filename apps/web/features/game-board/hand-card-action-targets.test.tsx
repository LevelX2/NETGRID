import { publicInstallationOf } from "../../../../packages/engine/src/game/state/public-installation";
import {
  markupAttributes,
  markupElementTexts,
  markupText,
} from "../../test-utils/markup";
import { stillWorthSomethingFixture } from "../../../../packages/engine/src/test-fixtures/still-worth-something";
import { removeEverywhere } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  applyAction,
  applyMatchActionOffer,
  getPlayerView,
  buildMatchPlayerOffer,
  createGameAfterSetup,
} from "@netgrid/engine";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { corporationOperationFixture } from "../../../../tests/card-images/corporation-operation-fixture";
import {
  fixture as repairOperationFixture,
  operations as repairOperations,
} from "../../../../tests/maintenance-window/while-were-at-it/fixture";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import {
  definitionId,
  initial,
  installCorp,
  moveCorpCardToHq,
  rezFixture,
} from "../../../../tests/maintenance-window/basic-native-batch/fixture";
import {
  actionButtonLabel,
  boardCardActionLabel,
  groupRunnerRigCards,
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
import { boardTrashActionProps } from "../../app/action-board/trash-targets";
import { bypassCodeFixture } from "../../../../tests/cards/bypass-code/fixture";
import { serverRunEventLabel } from "../../app/action-board/run-label";
import { underworldFixture } from "../../../../tests/cards/underworld-resources/fixture";

// Keep the real rendered button and capture its activation callback for the
// Node/SSR test, so the submitted action comes from the control, not its label.
type ActionButtonProps = ComponentProps<
  typeof import("../actions/ActionControls").OverflowAwareActionButton
>;
const renderedButtons = vi.hoisted(() =>
  vi.fn<(props: ActionButtonProps) => void>(),
);
vi.mock("../actions/ActionControls", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../actions/ActionControls")>();
  return {
    ...original,
    OverflowAwareActionButton: (props: ActionButtonProps) => {
      renderedButtons(props);
      return <original.OverflowAwareActionButton {...props} />;
    },
  };
});

const messages = { de, en, fr };
const rezVerbs = { de: "Rezzen", en: "Rez", fr: "Activer" };
const hqNames = { de: "HQ", en: "HQ", fr: "QG" };
const rdNames = { de: "F&E", en: "R&D", fr: "R&D" };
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

function renderHand(
  view: PlayerView,
  locale: AppLocale,
  source: string,
  onAction: (action: LegalAction) => void = noop,
) {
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
    fieldChoiceCardProps: (card: { instanceId: string }) =>
      boardTrashActionProps(view, { kind: "card", id: source, label: "Source" }, card.instanceId),
    onAction,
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
          value={{
            cardImageSourcePreference: "netgrid",
            cardLanguage: "en",
            showSetBadges: false,
          }}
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
              scoreAreaCardsBySide={() => []}
              onSelectActionContext={noop}
            />
          ) : (
            <ActiveRunnerZoneBoard
              {...shared}
              ownRigGroups={groupRunnerRigCards(view.own.rig ?? [])}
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
  return markupElementTexts(html, "button", {
    name: "role",
    value: "menuitem",
  });
}

it.each(APP_LOCALES)("keeps both ICE positions in run event menus and server actions in %s", locale => {
  const f = bypassCodeFixture({ duplicate: true });
  const native = getPlayerView(f.state, "runner");
  for (const view of [native, buildMatchPlayerOffer(native)]) {
    const labels = menuLabels(renderHand(view, locale, f.source));
    const offers = view.legalActions.filter(a => a.source === f.source);
    expect(offers).toHaveLength(2);
    for (const action of offers) {
      const label = boardCardActionLabel(view, action, presentations, locale);
      expect(label).toContain((locale === "fr" ? "glace " : "ICE ") + action.payload?.runRezLockTargetPosition);
      expect(labels.some(text => text.includes(label))).toBe(true);
      expect(serverRunEventLabel(view, action, presentations, locale)).toContain(label);
    }
  }
});

it("offers the operation only for the bound resource, never the heap", () => {
  const f = underworldFixture();
  const native = getPlayerView(f.state, "corp");
  const context = { kind: "card" as const, id: f.op, label: "Source" };
  expect(f.state.runner.rig.resources).toContain(f.unique);
  const targetRef = publicInstallationOf(f.state, f.unique!);
  const heapIndex = f.state.runner.heap.indexOf(f.heap!);
  expect(heapIndex).toBeGreaterThanOrEqual(0);
  const heapRef = `heap-${heapIndex + 1}`;
  for (const view of [native, buildMatchPlayerOffer(native)]) {
    const action = boardTrashActionProps(view, context, targetRef).trashAction;
    expect(action?.payload).toMatchObject({ runnerPublicZoneMode: "trash_resource", targetCardId: targetRef });
    expect(view.legalActions).toContain(action);
    expect(boardTrashActionProps(view, context, heapRef)).toEqual({});
  }
});

describe("installed hardware play costs in hand-card menus", () => {
  it.each(APP_LOCALES)(
    "renders each native and numbered target consistently in %s",
    (locale) => {
      const f = stillWorthSomethingFixture();
      const second = Object.values(f.state.cardInstances).find(
        (c) => c.definitionId === 668 && c.instanceId !== f.target,
      )!;
      removeEverywhere(f.state, second.instanceId);
      f.state.runner.rig.hardware.push(second.instanceId);
      second.zone = { side: "runner", zone: "rig" };
      second.faceup = second.rezzed = true;
      const native = getPlayerView(f.state, "runner");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const actions = view.legalActions.filter(
          (a) => a.type === "play_event" && a.source === f.source,
        );
        expect(actions).toHaveLength(2);
        const html = renderHand(view, locale, f.source);
        const shortcuts =
          html.match(/<button[^>]*data-testid="play-cost-trash-shortcut"[^>]*>/g) ?? [];
        expect(shortcuts).toHaveLength(2);
        expect(renderHand(view, locale, f.target)).not.toContain(
          "play-cost-trash-shortcut",
        );
        const labels = actions.map((a) =>
          boardCardActionLabel(view, a, presentations, locale),
        );
        expect(new Set(labels).size).toBe(2);
        actions.forEach((action, index) => {
          expect(labels[index]).toContain("Aster B-3");
          expect(shortcuts[index]).toContain('data-card-action-surface="true"');
          expect(shortcuts[index]).toContain(`aria-label="${labels[index]}"`);
          expect(labels[index]).toContain(String(index + 1));
          expect(labels[index]).not.toContain("Still Worth Something");
          expect(labels[index]).not.toContain("Hat noch Restwert");
          expect(labels[index]).toContain(
            { de: "Spielen:", en: "Play:", fr: "Jouer :" }[locale],
          );
          expect(
            runAwareActionButtonLabel(view, action, presentations, locale),
          ).toBe(labels[index]);
          expect(html).toContain(labels[index]);
        });
        // Independent cost and run-target parameters retain both targets.
        const runNative = {
          ...native,
          legalActions: native.legalActions
            .filter(
              (action) =>
                action.type === "play_event" && action.source === f.source,
            )
            .flatMap((action) =>
              ["hq", "rd"].map((serverId) => ({
                ...action,
                actionId: `${action.actionId}:${serverId}`,
                payload: { ...action.payload, runnerEventRun: true, serverId },
              })),
            ),
        };
        const runView =
          typeof actions[0]!.actionId === "number"
            ? buildMatchPlayerOffer(runNative)
            : runNative;
        const runActions = runView.legalActions;
        const runHtml = renderHand(runView, locale, f.source);
        expect(runHtml).not.toContain("play-cost-trash-shortcut");
        const runLabels = runActions.map((action) =>
          boardCardActionLabel(runView, action, presentations, locale),
        );
        expect(new Set(runLabels).size).toBe(4);
        runActions.forEach((action, index) => {
          const expected = `${labels[Math.floor(index / 2)]} (${index % 2 ? rdNames[locale] : hqNames[locale]})`;
          expect(runLabels[index]).toBe(expected);
          expect(
            runAwareActionButtonLabel(runView, action, presentations, locale),
          ).toBe(expected);
          expect(markupText(runHtml)).toContain(expected);
        });
        expect(() =>
          boardCardActionLabel(
            view,
            {
              ...actions[0]!,
              payload: { ...actions[0]!.payload, onPlayTrashCardId: "missing" },
            },
            presentations,
            locale,
          ),
        ).toThrow("card_action_installed_play_cost_binding_invalid");
      }
    },
  );
});

describe("compact run targets in hand-card menus", () => {
  it.each(APP_LOCALES)(
    "names the actual run target and retains the effect tooltip in %s",
    (locale) => {
      const state = toRunnerTurn(
        createGameAfterSetup({
          seed: "just-one-more-file-run-menu",
          runnerDeck: {
            ...DEMO_DECKS.demo_runner_001,
            cards: [
              ...DEMO_DECKS.demo_runner_001.cards,
              { id: 682, quantity: 1 },
            ],
          },
        }),
      );
      state.runner.credits = 10;
      const source = moveRunnerCardToGrip(state, 682);
      const native = getPlayerView(state, "runner");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const before = structuredClone(view);
        const actions = view.legalActions.filter(
          (action) => action.type === "play_event" && action.source === source,
        );
        expect(actions.map((action) => action.payload?.serverId)).toEqual([
          "hq",
          "rd",
        ]);
        const prefix = { de: "Run auf", en: "Run on", fr: "Pirater" }[locale];
        const expected = [
          `${prefix} ${hqNames[locale]}`,
          `${prefix} ${rdNames[locale]}`,
        ];
        const html = renderHand(view, locale, source);
        const buttons = [
          ...html.matchAll(
            /<button\b[^>]*data-testid="card-action-button"[^>]*>.*?<\/button>/gs,
          ),
        ].map((match) => match[0]);
        const labels = buttons.map(
          (button) =>
            markupElementTexts(button, "span", {
              name: "class",
              value: "actionButtonLabel",
            })[0],
        );
        expect(labels).toEqual(expected);
        actions.forEach((action, index) => {
          expect(
            boardCardActionLabel(view, action, presentations, locale),
          ).toBe(expected[index]);
          const fullLabel = actionButtonLabel(action, presentations, locale);
          expect(fullLabel).not.toBe(expected[index]);
          expect(
            markupAttributes(buttons[index]!, "button", "data-tooltip")[0],
          ).toBe(fullLabel);
        });
        expect(() =>
          boardCardActionLabel(
            view,
            {
              ...actions[0]!,
              payload: { runnerEventRun: true },
            },
            presentations,
            locale,
          ),
        ).toThrow("card_action_run_target_missing");
        expect(view).toEqual(before);
      }
    },
  );
});

describe("shared installed ICE targets in hand-card menus", () => {
  it.each(APP_LOCALES)(
    "renders both bound maintenance targets in the actual hand menu and numbered offer in %s",
    (locale) => {
      const f = repairOperationFixture();
      const view = getPlayerView(f.state, "corp");
      const pair = repairOperations(f).find(
        (a) => a.payload?.maintenanceRepairSecondTargetId,
      )!;
      const label = boardCardActionLabel(view, pair, presentations, locale);
      expect(label).toContain("ICE 1");
      expect(label).toContain("Iris");
      expect(label).toContain("Helix R-4");
      expect(runAwareActionButtonLabel(view, pair, presentations, locale)).toBe(
        label,
      );
      expect(label).not.toMatch(/In einem Aufwasch|While We're at It/);
      expect(
        menuLabels(renderHand(view, locale, f.source)).some((entry) =>
          entry.includes(label),
        ),
      ).toBe(true);
      const numbered = buildMatchPlayerOffer(view);
      const offered = numbered.legalActions.find(
        (a) =>
          a.source === f.source &&
          a.payload?.maintenanceRepairSecondTargetId === f.second,
      )!;
      expect(offered).toBeDefined();
      expect(offered.payload?.maintenanceRepairSecondTargetId).toBe(f.second);
      expect(
        runAwareActionButtonLabel(numbered, offered, presentations, locale),
      ).toBe(label);
      expect(
        boardCardActionLabel(numbered, offered, presentations, locale),
      ).toBe(label);
      expect(
        menuLabels(renderHand(numbered, locale, f.source)).some((entry) =>
          entry.includes(label),
        ),
      ).toBe(true);
    },
  );
  it.each(APP_LOCALES)(
    "renders real Switch It On, Please offers with target names and positions in %s",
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
        expect(labels[0]).toBe(
          `${rezVerbs[locale]}: ${hqNames[locale]} ICE 1 · ${targetNames.en}`,
        );
        expect(labels[1]).toContain(`${hqNames[locale]} ICE 2`);
        expect(new Set(labels).size).toBe(actions.length);
        const wallId = definitionId("Wall of Static");
        const englishCards = {
          ...presentations,
          [wallId]: { ...presentations[wallId]!, displayTitle: targetNames.en },
        };
        expect(labels).toEqual(
          actions.map((action) =>
            boardCardActionLabel(view, action, englishCards, locale),
          ),
        );
        for (const action of actions) {
          expect(
            runAwareActionButtonLabel(view, action, englishCards, locale),
          ).toBe(boardCardActionLabel(view, action, englishCards, locale));
        }
        expect(view).toEqual(before);
      }
    },
  );

  it.each(APP_LOCALES)(
    "preserves native variable rez choices in %s",
    (locale) => {
      const native = getPlayerView(rezFixture("Digiconda", 9), "corp");
      const source = native.own.gripOrHq.find(
        (c) => c.definitionId === 649,
      )!.instanceId;
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const actions = view.legalActions.filter((a) => a.source === source);
        const html = renderHand(view, locale, source);
        const target = rdNames[locale] + " ICE 1 · Digiconda";
        expect(markupElementTexts(html, "strong")).toContain(target);
        expect(actions.length).toBeGreaterThan(1);
        const buttons = [
          ...html.matchAll(
            /<button\b[^>]*data-amount="(\d+)"[^>]*>.*?<\/button>/gs,
          ),
        ];
        expect(buttons).toHaveLength(actions.length);
        for (const [button, amount] of buttons) {
          const action = actions.find(
            (a) => a.payload?.variableRezValue === Number(amount),
          )!;
          expect(markupAttributes(button, "button", "aria-label")[0]).toContain(target);
          expect(button).toContain("X=" + amount);
          expect(button).toContain(
            'data-credit-amount="' +
              action.payload?.operationRezCreditCost +
              '"',
          );
        }
      }
    },
  );

  it.each(["native", "numbered"] as const)(
    "applies the paid ICE variant selected in the %s hand menu",
    (mode) => {
      const state = installCorp(
        rezFixture("Digiconda", 9),
        definitionId("Wall of Static"),
        "hq",
      );
      const native = getPlayerView(state, "corp");
      const source = native.own.gripOrHq.find(
        (card) => card.definitionId === definitionId("Switch It On, Please"),
      )!.instanceId;
      const digiconda = native.servers.find((server) => server.id === "rd")!
        .ice[0]!.instanceId;
      const wall = native.servers.find((server) => server.id === "hq")!.ice[0]!
        .instanceId;
      const view = mode === "numbered" ? buildMatchPlayerOffer(native) : native;

      // Choose two rendered buttons from the same starting position. Both target
      // R&D, but selecting the other X must change cost and ICE strength.
      for (const x of [2, 4]) {
        renderedButtons.mockClear();
        const submit = vi.fn<(action: LegalAction) => void>();
        renderHand(view, "en", source, submit);
        const buttons = renderedButtons.mock.calls
          .map(([props]) => props)
          .filter(
            (props) =>
              props.role === "menuitem" &&
              props.displayLabel === String(x) &&
              props.action.source === source,
          );
        expect(buttons).toHaveLength(1);
        const button = buttons[0]!;
        expect(button.disabled).toBe(false);
        expect(button.label).toContain("R&D ICE 1 · Digiconda");

        // Printed costs: Digiconda 6 + X; the 0-credit operation reduces
        // the rez by 3. No production quote is used as the expected price.
        const cost = 6 + x - 3;
        expect(button.displayCostChips).toContainEqual(
          expect.objectContaining({ kind: "credit", amount: cost }),
        );
        const click = button.onClick!;
        click({} as Parameters<typeof click>[0]);
        expect(submit).toHaveBeenCalledTimes(1);
        const action = submit.mock.calls[0]![0];
        expect(view.legalActions).toContain(action);
        expect(action).toMatchObject({
          type: "play_operation",
          source,
          payload: { targetCardId: digiconda, variableRezValue: x },
        });
        expect(typeof action.actionId).toBe(
          mode === "numbered" ? "number" : "string",
        );
        const input = {
          matchId: state.matchId,
          side: "corp" as const,
          clientKnownStateVersion: state.stateVersion,
          idempotencyKey: `switch-it-on-${mode}-${x}`,
        };
        const before = structuredClone(state);
        const result =
          typeof action.actionId === "number"
            ? applyMatchActionOffer(state, {
                ...input,
                actionId: action.actionId,
                clientKnownMatchVersion: 1,
              })
            : applyAction(state, { ...input, actionId: action.actionId });
        expect(result.ok).toBe(true);
        if (!result.ok) throw new Error(result.error.message);
        expect(result.state.corp.credits).toBe(before.corp.credits - cost);
        expect(result.state.corp.clicks).toBe(before.corp.clicks - 1);
        expect(result.state.corp.archives).toContain(source);
        expect(result.state.cardInstances[digiconda]).toMatchObject({
          rezzed: true,
          variableIceState: { value: x, strength: x },
        });
        expect(result.state.cardInstances[wall]).toEqual(
          before.cardInstances[wall],
        );
        expect(
          getPlayerView(result.state, "runner").servers.find(
            (server) => server.id === "rd",
          )!.ice[0],
        ).toMatchObject({ instanceId: publicInstallationOf(result.state, digiconda), known: true });
        expect(state).toEqual(before);
      }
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
        `${rdNames[locale]} ICE 1 · ${targetNames.en}`,
      );
      const target = view.servers
        .flatMap((server) => server.ice)
        .find((card) => card.instanceId === action.payload!.targetCardId)!;
      target.known = false;
      target.title = "Hidden sentinel";
      const hidden = menuLabels(renderHand(view, locale, action.source))[0]!;
      expect(hidden).toContain(`${rdNames[locale]} ICE 1`);
      expect(hidden).not.toContain(targetNames.en);
      expect(hidden).not.toContain("Hidden sentinel");
    },
  );

  it.each(APP_LOCALES)(
    "shares ETR and subtype rez presentation with ordinary rez actions in %s",
    (locale) => {
      const view = getPlayerView(rezFixture("Wall of Static"), "corp");
      const operation = view.legalActions.find(
        (action) => action.type === "play_operation",
      )!;
      for (const variants of [
        [
          {
            variableRezKind: "paid_end_the_run_subroutines",
            variableRezValue: 1,
          },
          {
            variableRezKind: "paid_end_the_run_subroutines",
            variableRezValue: 2,
          },
        ],
        [
          {
            variableRezKind: "alternate_subtype",
            selectedSubtypesAfterRez: "Wall",
          },
          {
            variableRezKind: "alternate_subtype",
            selectedSubtypesAfterRez: "Sentry",
          },
        ],
      ]) {
        const labels = variants.map((variant) =>
          boardCardActionLabel(
            view,
            {
              ...operation,
              payload: { ...operation.payload, ...variant },
            },
            presentations,
            locale,
          ),
        );
        expect(new Set(labels).size).toBe(variants.length);
        expect(
          labels.every((label) =>
            label.includes(`: ${rdNames[locale]} ICE 1 · `),
          ),
        ).toBe(true);
        expect(
          labels.every((label) => label.includes(targetNames[locale])),
        ).toBe(true);
      }
    },
  );

  it.each(APP_LOCALES)(
    "renders distinct trace resource targets in native and numbered hand menus in %s",
    (locale) => {
      for (const hidden of [false, true]) {
        const fixture = corporationOperationFixture(111, hidden);
        const native = getPlayerView(fixture.state, "corp");
        for (const view of [native, buildMatchPlayerOffer(native)]) {
          const actions = view.legalActions.filter(
            (action) => action.source === fixture.source,
          );
          expect(actions).toHaveLength(2);
          const labels = menuLabels(renderHand(view, locale, fixture.source));
          expect(labels).toHaveLength(2);
          actions.forEach((action, index) => {
            expect(labels[index]).toContain(
              boardCardActionLabel(view, action, presentations, locale),
            );
          });
          expect(new Set(labels).size).toBe(2);
          const list = actions.map((action) =>
            runAwareActionButtonLabel(view, action, presentations, locale),
          );
          expect(new Set(list).size).toBe(2);
          if (hidden)
            for (const label of [...labels, ...list]) {
              expect(label).toMatch(/#1|#2|n°1|n°2/u);
              for (const id of fixture.resources)
                expect(label).not.toContain(id);
            }
        }
      }
    },
  );

  it("rejects an unbound trace resource target", () => {
    const fixture = corporationOperationFixture(111);
    const view = getPlayerView(fixture.state, "corp");
    view.opponent.rig = [];
    expect(() => boardCardActionLabel(view, fixture.plays[0]!)).toThrow(
      "card_action_trace_target_missing",
    );
    expect(() => runAwareActionButtonLabel(view, fixture.plays[0]!)).toThrow(
      "card_action_trace_target_missing",
    );
  });

  it("rejects a known ICE target without a visible name", () => {
    const view = getPlayerView(rezFixture("Wall of Static"), "corp");
    const action = view.legalActions.find(
      (entry) => entry.type === "play_operation",
    )!;
    const target = view.servers
      .flatMap((server) => server.ice)
      .find((card) => card.instanceId === action.payload!.targetCardId)!;
    delete target.definitionId;
    delete target.title;
    const before = structuredClone(view);
    expect(() => boardCardActionLabel(view, action)).toThrow(
      "card_action_ice_target_title_missing",
    );
    expect(() => runAwareActionButtonLabel(view, action)).toThrow(
      "card_action_ice_target_title_missing",
    );
    expect(view).toEqual(before);
  });
});
