import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  installRunnerResourceForTest,
  MECHANIC_SMOKE_DECKS,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  actionButtonTone,
  boardCardActionLabel,
  runAwareActionButtonLabel,
  splitLegalActions,
} from "../../app/action-board-ui";
import { APP_LOCALES, type AppLocale } from "../../i18n/locale";
import type { PlayerView } from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { markupElementTexts } from "../../test-utils/markup";
import { CardActionsPopover } from "../cards/CardActionsPopover";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { LegalActionsPanel } from "./LegalActionsPanel";
import { WindowHoldControls } from "../settings/WindowHoldControls";
import { aubreyFixture } from "../../../../tests/chrysalid-matrix/aubrey-apprentice-cowboy/fixture";
import {
  metaframeFixture,
  score,
} from "../../../../tests/chrysalid-matrix/project-metaframe/fixture";

const noop = () => {};
const title = "Loan from Chiba";

function buttons(
  view: PlayerView,
  locale: AppLocale,
  mode: "off" | "normal" | "reinforced" = "off",
) {
  const { primaryActions } = splitLegalActions(view.legalActions);
  const html = renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={{ de, en, fr }[locale]}
      timeZone="UTC"
    >
      <WindowHoldControls mode={mode} setMode={noop}>
        <CatalogCardPresentationsProvider
          value={{
            380: { title },
            1001: { title: "Project Metaframe" },
            1058: { title: "Aubrey, Apprentice Cowboy" },
          }}
        >
          <LegalActionsPanel
            view={view}
            primaryActions={primaryActions}
            contextualActions={[]}
            selectedContext={null}
            cardPreview={{
              cardDetailsById: {},
              cardDetailRequests: {
                failedDetailIds: new Set(),
                requestCardDetail: noop,
              },
              displayMode: "placeholder",
              onFocusCard: noop,
            }}
            hasHiddenContextActions={false}
            actionCapacities={{ corp: 3, runner: 4 }}
            priorityWindowHoldEnabled={false}
            disabled={false}
            selectedDiscardOptionIds={[]}
            selectedFieldCardChoiceOptionIds={[]}
            onAction={noop}
            onChoiceOption={noop}
            onChoiceOptions={noop}
            onDiscardChoiceToggle={noop}
            onFieldCardChoiceClear={noop}
            enrichCard={(card) => card}
            connection="online"
            onClearContext={noop}
          />
        </CatalogCardPresentationsProvider>
      </WindowHoldControls>
    </IntlProvider>,
  );
  return markupElementTexts(
    html,
    "button",
    { name: "data-action-type", value: "end_turn" },
    true,
  );
}

it.each(APP_LOCALES)(
  "shows the actual turn-end effects for Aubrey and Project Metaframe in %s",
  (locale) => {
    const f = metaframeFixture();
    const corp = getPlayerView(score(f.s, f.agenda, "hq"), "corp");
    const runner = getPlayerView(aubreyFixture({ credits: 2 }).state, "runner");
    for (const view of [corp, buildMatchPlayerOffer(corp)]) {
      const text = buttons(view, locale, "reinforced").find((s) =>
        s.includes("Project Metaframe"),
      )!;
      expect(text).toContain(locale === "fr" ? "QG" : "HQ");
      expect(text).toContain("+1");
      expect(text).toContain(
        { de: "2 Credits", en: "2 credits", fr: "2 crédits" }[locale],
      );
      expect(text).toContain(
        {
          de: "nächsten Runnerzug",
          en: "next Runner turn",
          fr: "prochain tour du Runner",
        }[locale],
      );
      expect(buttons(view, locale, "reinforced")).toEqual(
        buttons(view, locale, "off"),
      );
    }
    for (const view of [runner, buildMatchPlayerOffer(runner)]) {
      const text = buttons(view, locale).find((s) =>
        s.includes("Aubrey, Apprentice Cowboy"),
      )!;
      expect(text).toContain(
        { de: "zwei Runs", en: "two end-of-turn runs", fr: "deux piratages" }[
          locale
        ],
      );
      expect(text).toContain(
        { de: "2 Credits", en: "2 credits", fr: "2 crédits" }[locale],
      );
    }
  },
);

it.each(APP_LOCALES)(
  "names Crash Space in the list and keeps its one-action trash separate in %s",
  (locale) => {
    const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
    const state = toRunnerTurn(
      createGameAfterSetup({
        seed: "regular-trash",
        runnerDeck: { ...runner, cards: [{ id: 48, quantity: 45 }] },
        corpDeck: corp,
      }),
    );
    const id = installRunnerResourceForTest(state, 48);
    const native = getPlayerView(state, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const action = view.legalActions.find(
        (a) =>
          a.source === id &&
          a.payload?.cardImplementationAbilityKey === "trash_source_action",
      )!;
      expect(action.type).toBe("activated_card_ability");
      expect(action.costs).toContainEqual({ clicks: 1 });
      const cards = {
        48: { title: "Crash Space", displayTitle: "Crash Space" },
      };
      expect(runAwareActionButtonLabel(view, action, cards, locale)).toBe(
        {
          de: "Crash Space trashen",
          en: "Trash Crash Space",
          fr: "Effacer Crash Space",
        }[locale],
      );
      expect(boardCardActionLabel(view, action, cards, locale)).toBe(
        {
          de: "Trashen",
          en: "Trash",
          fr: "Effacer",
        }[locale],
      );
    }
  },
);

it.each(["off", "normal", "reinforced"] as const)(
  "gates the Runner's early and empty closing steps in %s",
  (mode) => {
    const held = mode === "reinforced";
    const { state } = aubreyFixture({ credits: 2, clicks: 4 });
    const policy = { runner: held };
    state.reinforcedWindowHold = policy;
    const view = buildMatchPlayerOffer(getPlayerView(state, "runner"));
    expect(buttons(view, "de", mode)).toEqual(["Zum Zugende gehen"]);
    const open = view.legalActions.find((a) => a.type === "end_turn")!;
    const next = applyMatchActionOffer(
      state,
      {
        matchId: state.matchId,
        side: "runner",
        actionId: open.actionId,
        clientKnownStateVersion: state.stateVersion,
        clientKnownMatchVersion: 1,
        idempotencyKey: "early-end",
      },
      { reinforcedWindowHold: policy },
    );
    if (!next.ok) throw Error(next.error.message);
    const closing = buildMatchPlayerOffer(getPlayerView(next.state, "runner"));
    expect(closing.own.clicks).toBe(0);
    expect(closing.legalActions.every((a) => a.type === "end_turn")).toBe(true);
    expect(buttons(closing, "de", mode)).toContain("Zug beenden");
    expect(
      buttons(closing, "de", mode).some((s) => s.includes("zwei Runs")),
    ).toBe(true);
    const empty = aubreyFixture({ credits: 1, clicks: 0 }).state;
    empty.reinforcedWindowHold = policy;
    expect(buttons(getPlayerView(empty, "runner"), "de", mode)).toEqual([
      held ? "Zum Zugende gehen" : "Zug beenden",
    ]);
  },
);

function twoInstalledLoans() {
  const { runner, corp } = MECHANIC_SMOKE_DECKS.globalModifiers;
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "end-turn-loans",
      runnerDeck: { ...runner, cards: [{ id: 380, quantity: 45 }] },
      corpDeck: corp,
    }),
  );
  state.runner.clicks = 2;
  for (let i = 0; i < 2; i++) {
    const id = moveRunnerCardCopyToGrip(state, 380);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
  }
  return state;
}

it.each(["off", "normal", "reinforced"] as const)(
  "offers both loans only at the Runner's turn end in %s",
  (mode) => {
    let state = twoInstalledLoans();
    state.runner.clicks = 4;
    state.runner.credits = 26;
    const policy = { runner: mode === "reinforced" };
    state.reinforcedWindowHold = policy;
    const view = () => buildMatchPlayerOffer(getPlayerView(state, "runner"));
    const step = (type: "gain_credit" | "end_turn") => {
      const action = view().legalActions.find(
        (a) =>
          a.type === type && (type !== "end_turn" || a.source === "game_rule"),
      )!;
      const next = applyMatchActionOffer(
        state,
        {
          matchId: state.matchId,
          side: "runner",
          actionId: action.actionId,
          clientKnownStateVersion: state.stateVersion,
          clientKnownMatchVersion: 1,
          idempotencyKey: `window-${state.stateVersion}`,
        },
        { reinforcedWindowHold: policy },
      );
      if (!next.ok) throw Error(next.error.message);
      state = next.state;
    };
    expect(state.runner.clicks).toBe(4);
    for (let i = 0; i < 4; i++) {
      expect(buttons(view(), "de", mode)).toEqual(["Zum Zugende gehen"]);
      step("gain_credit");
    }
    if (policy.runner) {
      expect(buttons(view(), "de", mode)).toEqual(["Zum Zugende gehen"]);
      step("end_turn");
    }
    expect(buttons(view(), "de", mode)).toEqual([
      "Loan from Chiba #1 trashen · 10 Credits zahlen",
      "Loan from Chiba #2 trashen · 10 Credits zahlen",
      "Zug beenden",
    ]);
    step("end_turn");
    expect(state.activeSide).toBe("corp");
    expect(state.runner.credits).toBe(30);
    expect(state.runner.rig.resources).toHaveLength(2);
  },
);

it.each(APP_LOCALES)(
  "identifies the exact loan and its payment at turn end in %s",
  (locale) => {
    const state = twoInstalledLoans();
    state.runner.credits = 19;
    const [first, second] = state.runner.rig.resources;
    const native = getPlayerView(state, "runner");
    const live = buildMatchPlayerOffer(native);
    const end = { de: "Zug beenden", en: "End turn", fr: "Terminer le tour" }[
      locale
    ];
    const pay = {
      de: "10 Credits zahlen",
      en: "Pay 10 credits",
      fr: "Payer 10 crédits",
    }[locale];
    const trash = (card: string) =>
      ({ de: `${card} trashen`, en: `Trash ${card}`, fr: `Effacer ${card}` })[
        locale
      ];
    for (const view of [native, live]) {
      const labels = buttons(view, locale);
      expect(labels).toContain(end);
      for (const [index, id] of [first, second].entries()) {
        const action = view.legalActions.find((a) => a.source === id)!;
        const expected = `${trash(`${title} #${index + 1}`)} · ${pay}`;
        expect(labels).toContain(expected);
        expect(
          runAwareActionButtonLabel(
            view,
            action,
            { 380: { title, displayTitle: title } },
            locale,
          ),
        ).toBe(expected);
        const menu = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={{ de, en, fr }[locale]}
            timeZone="UTC"
          >
            <CardActionsPopover
              actions={[action]}
              disabled={false}
              onAction={noop}
              anchorRef={{ current: null }}
              actionLabelForAction={(a, part) =>
                boardCardActionLabel(view, a, {}, locale, part)
              }
            />
          </IntlProvider>,
        );
        expect(markupElementTexts(menu, "button", undefined, true)).toContain(
          `${{ de: "Trashen", en: "Trash", fr: "Effacer" }[locale]} · ${pay}`,
        );
      }
    }
    const result = applyMatchActionOffer(state, {
      matchId: state.matchId,
      side: "runner",
      actionId: live.legalActions.find((a) => a.source === second)!.actionId,
      clientKnownStateVersion: state.stateVersion,
      clientKnownMatchVersion: 1,
      idempotencyKey: "repay-second",
    });
    if (!result.ok) throw Error(result.error.message);
    expect(result.state.runner.rig.resources).toEqual([first]);
    expect(result.state.runner.credits).toBe(9);
    const remaining = buildMatchPlayerOffer(
      getPlayerView(result.state, "runner"),
    );
    const loss = {
      de: "Du verlierst das Spiel (10 Credits nötig)",
      en: "You lose the game (10 credits required)",
      fr: "Vous perdez la partie (10 crédits requis)",
    }[locale];
    expect(buttons(remaining, locale)).toContain(`${trash(title)} · ${loss}`);
    expect(
      actionButtonTone(
        remaining,
        remaining.legalActions.find((a) => a.source === first)!,
      ),
    ).toBe("danger");
  },
);
