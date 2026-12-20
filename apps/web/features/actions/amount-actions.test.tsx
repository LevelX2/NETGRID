import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it, vi } from "vitest";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
  createGameAfterSetup,
} from "@netgrid/engine";
import {
  apply,
  MECHANIC_SMOKE_DECKS,
  MECHANIC_SMOKE_GAMES,
  installRunnerHardwareForTest,
  toRunnerTurn,
  putCorpIceOnServer,
  installRunnerProgramForTest,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  initial,
  installCorp,
  definitionId,
} from "../../../../tests/maintenance-window/basic-native-batch/fixture";
import { workersFundFixture } from "../../../../packages/engine/src/test-fixtures/workers-fund-fixture";
import { sellOffFixture } from "../../../../tests/cards/technology-sell-off/fixture";
import { partitionFixture } from "../../../../tests/chrysalid-matrix/isolated-partition-scheme/fixture";
import {
  deusExMachina,
  approach,
} from "../../../../tests/chrysalid-matrix/deus-ex-machina/fixture";
import { ready as vidRights } from "../../../../tests/chrysalid-matrix/vid-rights/fixture";
import {
  groupAmountActions,
  isAmountChoice,
} from "../../app/action-board/amount-actions";
import { boardCardActionLabel } from "../../app/action-board-ui";
import type { LegalAction, PlayerView } from "../../lib/presented-player-view";
import { APP_LOCALES, type AppLocale } from "../../i18n/locale";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CardActionsPopover } from "../cards/CardActionsPopover";
import { LegalActionsPanel } from "./LegalActionsPanel";

const buttons = vi.hoisted(() => vi.fn());
vi.mock("./ActionControls", async (original) => {
  const module = await original<typeof import("./ActionControls")>();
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
function render(
  view: PlayerView,
  source: string,
  locale: AppLocale,
  menu: boolean,
  disabled = false,
) {
  const actions = view.legalActions.filter((a) => a.source === source);
  const card = view.own.gripOrHq.find((c) => c.instanceId === source);
  const selected: LegalAction[] = [];
  const onAction = (a: LegalAction) => selected.push(a);
  buttons.mockClear();
  const html = renderToStaticMarkup(
    <IntlProvider
      messages={{ de, en, fr }[locale]}
      locale={locale}
      timeZone="UTC"
      onError={(e) => {
        throw e;
      }}
    >
      {menu ? (
        <CardActionsPopover
          {...(card ? { card } : {})}
          actions={actions}
          disabled={disabled}
          onAction={onAction}
          anchorRef={{ current: null }}
          actionLabelForAction={(a, part) =>
            boardCardActionLabel(view, a, {}, locale, part)
          }
        />
      ) : (
        <LegalActionsPanel
          view={view}
          primaryActions={actions}
          contextualActions={[]}
          selectedContext={null}
          cardPreview={{
            cardDetailsById: {},
            cardDetailRequests: {
              failedDetailIds: new Set(),
              requestCardDetail: () => {},
            },
            displayMode: "placeholder",
            onFocusCard: () => {},
          }}
          hasHiddenContextActions={false}
          actionCapacities={{ corp: 3, runner: 4 }}
          priorityWindowHoldEnabled={false}
          disabled={disabled}
          selectedDiscardOptionIds={[]}
          selectedFieldCardChoiceOptionIds={[]}
          onAction={onAction}
          onChoiceOption={() => {}}
          onChoiceOptions={() => {}}
          onDiscardChoiceToggle={() => {}}
          onFieldCardChoiceClear={() => {}}
          enrichCard={(card) => card}
          connection="online"
          onClearContext={() => {}}
        />
      )}
    </IntlProvider>,
  );
  return { html, selected, actions };
}

it.each(APP_LOCALES)(
  "binds the sell-off menu and list to the exact native and live offers in %s",
  (locale) => {
    const { state, sellOff } = sellOffFixture(5);
    const native = getPlayerView(state, "corp");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      for (const menu of [true, false]) {
        const { html, selected, actions } = render(view, sellOff, locale, menu);
        expect(html.match(/data-testid="cost-chips"/g)).toHaveLength(1);
        expect(html).toContain(
          {
            de: "1 Karte verdeckt",
            en: "1 card face down",
            fr: "1 carte de R&amp;D",
          }[locale],
        );
        expect(html).toContain(
          { de: "pro Karte", en: "per card", fr: "par carte" }[locale],
        );
        expect(html).toMatch(/<strong>[^<]+<\/strong>/);
        expect(buttons.mock.calls.map(([p]) => p.displayLabel)).toEqual([
          "0",
          "1",
          "2",
          "3",
          "4",
          "5",
        ]);
        for (const [button] of buttons.mock.calls) {
          button.onClick();
          const value = Number(button.displayLabel);
          const actual = selected.at(-1)!;
          expect(actual).toBe(
            actions.find((a) => a.payload?.operationRdTrashAmount === value),
          );
          if (locale !== "de" || !menu) continue;
          const result =
            typeof actual.actionId === "number"
              ? applyMatchActionOffer(state, {
                  side: "corp",
                  matchId: state.matchId,
                  actionId: actual.actionId,
                  clientKnownStateVersion: state.stateVersion,
                  clientKnownMatchVersion: 1,
                  idempotencyKey: "sell-" + value,
                })
              : {
                  ok: true,
                  state: apply(
                    state,
                    "corp",
                    (a) => a.actionId === actual.actionId,
                  ),
                };
          if (!result.ok) throw Error("sell-off failed");
          expect(result.state!.corp.rd).toEqual(state.corp.rd.slice(value));
          expect(result.state!.corp.credits).toBe(
            state.corp.credits - 1 + 2 * value,
          );
        }
      }
    }
  },
);

it("respects a short R&D, gaps, disabled state, distinct costs and repeated values", () => {
  const { state, sellOff } = sellOffFixture(2);
  const view = buildMatchPlayerOffer(getPlayerView(state, "corp"));
  const { actions } = render(view, sellOff, "de", true, true);
  expect(buttons.mock.calls.map(([p]) => [p.displayLabel, p.disabled])).toEqual(
    [
      ["0", true],
      ["1", true],
      ["2", true],
    ],
  );
  const [zero, , two] = actions;
  expect(groupAmountActions([two!, zero!])).toMatchObject([
    { options: [{ value: 0 }, { value: 2 }] },
  ]);
  for (const changed of [
    { source: "other" },
    { costs: [{ clicks: 2 }] },
    { expiresAtStateVersion: 999 },
    { payload: { ...two!.payload, targetCardId: "other" } },
    { payload: zero!.payload! },
  ]) {
    expect(groupAmountActions([zero!, { ...two!, ...changed }])).toHaveLength(
      2,
    );
  }
});

it("keeps copies and partition targets separate and presents all quoted prices", () => {
  const { s, ops } = partitionFixture();
  const native = getPlayerView(s, "corp");
  for (const view of [native, buildMatchPlayerOffer(native)]) {
    const groups = groupAmountActions(
      view.legalActions.filter(
        (a) => ops.includes(a.source) && a.type === "play_operation",
      ),
    );
    expect(groups).toHaveLength(ops.length * 2);
    for (const group of groups) {
      if (group.kind !== "amount") throw Error("partition group missing");
      expect(group.options.map((o) => o.value)).toEqual([0, 1, 2]);
      expect(
        new Set(
          group.options.map((o) => o.action.payload?.partitionTargetCardId),
        ).size,
      ).toBe(1);
      expect(new Set(group.options.map((o) => o.action.source)).size).toBe(1);
      for (const o of group.options)
        expect(o.price).toBe(o.action.costs[0]!.credits);
    }
    expect(render(view, ops[0]!, "fr", true).html).toContain("pions Partition");
    expect(
      render(view, ops[0]!, "de", true).html.match(
        /data-testid="amount-actions"/g,
      ),
    ).toHaveLength(2);
  }
});
it("handles an ICE with a nonzero minimum and exact rez prices", () => {
  const f = deusExMachina({ credits: 5 });
  const native = getPlayerView(approach(f.state, f.ice), "corp");
  for (const view of [native, buildMatchPlayerOffer(native)]) {
    const { html } = render(view, f.ice, "de", false);
    expect(html).toContain("HQ ICE 1");
    expect(html).toContain("Deus-Marker");
    expect(
      buttons.mock.calls.map(([p]) => [
        p.displayLabel,
        p.displayCostChips[0].amount,
      ]),
    ).toEqual([
      ["2", 2],
      ["3", 3],
      ["4", 4],
      ["5", 5],
    ]);
    expect(render(view, f.ice, "fr", false).html).toContain(
      "pions Deus voulez-vous rezzer",
    );
  }
});
it("groups hosted withdrawals and recognizes a numeric follow-up with opaque IDs", () => {
  const { state, source } = workersFundFixture();
  const view = buildMatchPlayerOffer(getPlayerView(state, "runner"));
  const withdrawals = view.legalActions.filter(
    (a) => a.type === "activated_card_ability" && a.source === source,
  );
  expect(groupAmountActions(withdrawals)).toMatchObject([
    { options: [{ value: 0 }, { value: 1 }, { value: 2 }, { value: 3 }] },
  ]);
  const choice = buildMatchPlayerOffer(
    getPlayerView(vidRights().opened, "runner"),
  ).pendingChoice!;
  expect(isAmountChoice(choice)).toBe(true);
  expect(
    isAmountChoice({
      ...choice,
      options: [choice.options[0]!, choice.options[0]!],
    }),
  ).toBe(false);
});

it("keeps the ICE and the future action cost of a variable strength boost", () => {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "amount-pump",
      corpDeck: corp,
      runnerDeck: {
        ...runner,
        cards: [{ id: 249, quantity: 1 }, ...runner.cards],
      },
    }),
  );
  state.runner.credits = 4;
  state.corp.credits = 20;
  const breaker = installRunnerProgramForTest(state, 249);
  const ice = putCorpIceOnServer(state, "archives", 444);
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "archives",
  );
  state = apply(state, "corp", (a) => a.type === "rez_ice" && a.source === ice);
  const native = getPlayerView(state, "runner");
  for (const view of [native, buildMatchPlayerOffer(native)]) {
    const { html } = render(view, breaker, "de", false);
    expect(html).toContain("nächsten Aktionen");
    expect(html).toContain("ICE 1");
    expect(buttons.mock.calls.map(([p]) => p.displayLabel)).toEqual([
      "1",
      "2",
      "3",
      "4",
    ]);
  }
});

it("groups repairs and free rez per ICE even with native projection details", () => {
  const state = installCorp(initial(), definitionId("Wall of Static"));
  const ice = state.corp.servers.flatMap((s) => s.ice)[0]!;
  state.cardInstances[ice]!.counters = { strain: 2 };
  state.corp.credits = 6;
  const repair = addCorpCardToHqForTest(
    state,
    definitionId("Overhaul"),
    "repair",
  );
  const rez = addCorpCardToHqForTest(
    state,
    definitionId("Emergency Rig"),
    "rez",
  );
  const income = addRezzedCorpRootForTest(state, 57, "hq", "reserve");
  state.cardInstances[income]!.counters = { bit: 3 };
  const native = getPlayerView(state, "corp");
  for (const view of [native, buildMatchPlayerOffer(native)]) {
    for (const [source, term, count] of [
      [repair, "Verschleißmarker", 2],
      [rez, "Kludge-Marker", 6],
    ] as const) {
      const { html } = render(view, source, "de", true);
      expect(html).toContain(term);
      expect(html).toContain("ICE 1");
      expect(buttons.mock.calls).toHaveLength(count);
    }
    const { html } = render(view, income, "de", false);
    expect(html).toContain("einlagern");
    expect(html).toContain("entnehmen");
    expect(html.match(/data-testid="amount-actions"/g)).toHaveLength(2);
  }
});

it("keeps the legal zero price for Power Grid Overload", () => {
  let state = toRunnerTurn(MECHANIC_SMOKE_GAMES.traceTags("amount-hardware"));
  installRunnerHardwareForTest(state, 332);
  const op = addCorpCardToHqForTest(state, 511, "power-grid");
  state.runner.tags = 1;
  state = apply(state, "runner", (a) => a.type === "end_turn");
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 6;
  const native = getPlayerView(state, "corp");
  for (const view of [native, buildMatchPlayerOffer(native)]) {
    expect(render(view, op, "de", true).html).toContain("Cybernetik");
    expect(
      buttons.mock.calls.map(([p]) => p.displayCostChips[0].amount),
    ).toEqual([0, 1]);
  }
});
