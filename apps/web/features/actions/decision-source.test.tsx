import {
  manhuntTraceChoice,
  chooseTraceAmount,
} from "../../../../tests/fixtures/trace-choice";
import { createRuntimeCardsById } from "@netgrid/catalog";
import { fixture as sheetPileFixture } from "../../../../tests/maintenance-window/sheet-pile/fixture";
import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  nextTradeTurn,
  preparedTrade,
} from "../../../../packages/engine/src/test-fixtures/reserve-trade-fixture";
import { reserveFixture } from "../../../../tests/cards/rez-reserves/fixture";
import {
  franchise,
  franchisePosition,
} from "../../../../tests/cards/employee-owned-franchise/fixture";
import { normalMaintenanceRewardFixture } from "../../../../packages/engine/src/test-fixtures/normal-maintenance-reward-fixture";
import { rebuildNetFixture } from "../../../../packages/engine/src/test-fixtures/mw-rebuild-net-fixture";
import {
  prototypeFixture,
  score,
  assertReplay,
} from "../../../../packages/engine/src/index-tests/maintenance-window/from-prototype-to-production.test-support";
import {
  apply,
  applyChoice,
  applyChoices,
  putCorpIceOnServer,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { boardOverlayVisibility } from "../match-session/match-overlay-presentation";
import {
  choiceOptionPresentationLabel,
  runWindowActions,
  splitLegalActions,
} from "../../app/action-board-ui";
import type { AppLocale } from "../../i18n/locale";
import type { PlayerView } from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../cards/card-display-settings";
import { LegalActionsPanel } from "./LegalActionsPanel";

const messages = { de, en, fr };
const presentations = Object.fromEntries(
  listPublicCardViews()
    .filter((card) =>
      [
        108,
        351,
        461,
        589,
        657,
        694,
        703,
        franchise,
        1238,
        1246,
        1257,
        1317,
        1318,
        1320,
      ].includes(card.cardDefinitionId),
    )
    .map((card) => [card.cardDefinitionId, card]),
);
const noop = () => {};
const details = createRuntimeCardsById();

function renderPanel(
  view: PlayerView,
  locale: AppLocale,
  cardLanguage: AppLocale = "en",
  cards = presentations,
) {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <CatalogCardPresentationsProvider value={cards}>
        <CardImagePreferenceContext.Provider
          value={{
            cardImageSourcePreference: "netgrid",
            cardLanguage,
            showSetBadges: false,
          }}
        >
          <LegalActionsPanel
            cardPreview={{
              cardDetailsById: details,
              cardDetailRequests: {
                failedDetailIds: new Set(),
                requestCardDetail: () => {},
              },
              displayMode: "placeholder",
              onFocusCard: () => {},
            }}
            view={view}
            primaryActions={view.legalActions}
            contextualActions={[]}
            selectedContext={null}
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
            onPriorityWindowHoldEnabled={noop}
            enrichCard={(card) => card}
            connection="online"
            onClearContext={noop}
          />
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

function maintenanceChoice() {
  const { state, targets, wear } = normalMaintenanceRewardFixture(
    1,
    false,
    false,
    1,
  );
  const ice = putCorpIceOnServer(state, "hq", 461);
  state.cardInstances[ice]!.rezzed = true;
  state.cardInstances[ice]!.faceup = true;
  const repaired = apply(
    state,
    "runner",
    (a) => a.type === "repair_card" && a.source === targets[0],
  );
  expect(repaired.pendingChoice).toMatchObject({
    sourceCardInstanceId: wear[0],
    sourceCardDefinitionId: 1257,
    presentationKey: "normal_maintenance_ice_wear",
  });
  return repaired;
}

describe("ICE rez payment during approach", () => {
  const fixture = reserveFixture({
    iceTitle: "Tribunal",
    station: true,
    cash: 4,
  });
  const state = apply(fixture.state, "corp", (a) => a.type === "rez_ice");
  const view = buildMatchPlayerOffer(getPlayerView(state, "corp"));

  it.each([
    ["classic docked", false, false, false],
    ["classic floating", false, true, false],
    ["playmat docked", true, false, false],
    ["playmat floating", true, true, false],
    ["phone", true, true, true],
  ] as const)(
    "keeps the payment form available on %s",
    (_, columns, floating, phoneBoard) => {
      const inlineRun = phoneBoard || (columns && !floating);
      const { showFloatingActionPanel, showRunWindow } = boardOverlayVisibility(
        {
          activeMatchIsGame: true,
          matchEnded: false,
          hasView: true,
          phoneBoard,
          floating,
          runActive: !!view.run,
          inlineRun,
          pendingChoice: !!view.pendingChoice,
          floatingPanelNeededDuringRun: !!view.pendingChoice,
        },
      );
      const runActions = runWindowActions(view, view.legalActions);
      const { primaryActions } = splitLegalActions(view.legalActions);
      const legalActions =
        showFloatingActionPanel || (inlineRun && showRunWindow)
          ? primaryActions.filter(
              (a) => !runActions.some((r) => r.actionId === a.actionId),
            )
          : primaryActions;
      const html = renderPanel({ ...view, legalActions }, "de", "de");
      expect(html).toContain('data-testid="ice-rez-payment-choice"');
      expect(html).toContain("mindestens 2 Credits");
      expect(html).toContain("Zahlung bestätigen");
    },
  );
});

describe("decision source card", () => {
  it("distinguishes the mandatory draw from spending a franchise counter", () => {
    const native = getPlayerView(franchisePosition().offered, "corp");
    const offer = buildMatchPlayerOffer(native);
    for (const view of [native, offer]) {
      const choice = view.pendingChoice!;
      for (const [locale, draw, skip] of [
        [
          "de",
          "Pflichtziehen ausführen",
          "1 Franchisemarker einsetzen · Pflichtziehen auslassen",
        ],
        [
          "en",
          "Take the mandatory draw",
          "Spend 1 franchise counter · skip mandatory draw",
        ],
        [
          "fr",
          "Effectuer la pioche obligatoire",
          "Dépenser un marqueur · ignorer la pioche obligatoire",
        ],
      ] as const) {
        const html = renderPanel(view, locale);
        for (const [value, label] of [
          ["draw", draw],
          ["skip", skip],
        ] as const) {
          const option = choice.options.find((o) => o.value === value)!;
          expect(choiceOptionPresentationLabel(choice, option, locale)).toBe(
            label,
          );
          expect(html).toContain(label);
        }
      }
    }
    const choice = offer.pendingChoice!;
    const unbound = { ...choice.options[0]! };
    delete unbound.presentation;
    expect(() => choiceOptionPresentationLabel(choice, unbound)).toThrow(
      "franchise_mandatory_draw_option_missing",
    );
  });

  it("names the current ICE at each placement while keeping the operation link", () => {
    const f = rebuildNetFixture();
    const played = apply(
      f.state,
      "corp",
      (a) => a.type === "play_operation" && a.source === f.source,
    );
    const select = (id: string) =>
      played.pendingChoice!.options.find((o) => o.value === id)!.id;
    const first = applyChoices(played, "corp", [
      select(f.tribunal),
      select(f.mobius),
    ]);
    const second = applyChoice(
      first,
      "corp",
      first.pendingChoice!.options.find(
        (o) =>
          o.metadata?.targetServerId === "rd" &&
          o.metadata.targetIcePosition === 0,
      )!.id,
    );
    for (const [state, name] of [
      [first, "Tribunal"],
      [second, "Möbius"],
    ] as const) {
      const native = getPlayerView(state, "corp");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        for (const [locale, prompt] of [
          ["de", `Wähle für ${name} Fort und Position.`],
          ["en", `Choose a fort and position for ${name}.`],
          ["fr", `Choisissez le fort et la position de ${name}.`],
        ] as const) {
          const html = renderPanel(view, locale, "de");
          expect(html).toContain(">Wir bauen das Netz neu</button>");
          expect(html).toContain(`class="meta genericChoicePrompt">${prompt}`);
          expect(html).not.toContain("decline-scored-ice-install");
        }
      }
    }
    const broken = getPlayerView(second, "corp");
    delete broken.pendingChoice!.options[0]!.card;
    expect(() => renderPanel(broken, "de")).toThrow(
      "corp_ice_redistribution_prompt_ice_unbound",
    );
  });

  it.each([false, true])(
    "offers an empty installation after scoring, prior research=%s",
    (research) => {
      const f = prototypeFixture(
        research ? { definitionId: 697 } : undefined,
        true,
      );
      const state = score(f);
      const native = getPlayerView(state, "corp");
      const offer = buildMatchPlayerOffer(native);
      for (const view of [native, offer]) {
        for (const [locale, label] of [
          ["de", "Kein ICE installieren"],
          ["en", "Do not install ice"],
          ["fr", "Ne pas installer de GLACE"],
        ] as const) {
          const html = renderPanel(view, locale);
          expect(html).toContain(`${label}</button>`);
          expect(html.indexOf("decline-scored-ice-install")).toBeLessThan(
            html.indexOf("generic-choice-button"),
          );
          expect(
            html.match(/data-testid="generic-choice-button"/g),
          ).toHaveLength(view.pendingChoice!.options.length);
        }
      }
      const result = applyMatchActionOffer(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: offer.legalActions.find((a) => a.type === "resolve_choice")!
          .actionId,
        clientKnownStateVersion: offer.stateVersion,
        clientKnownMatchVersion: 1,
        idempotencyKey: "decline-scored-ice-install",
        selectedChoices: {
          choiceId: offer.pendingChoice!.choiceId,
          selectedOptionIds: [],
        },
      });
      if (!result.ok) throw Error(result.error.code);
      expect(result.state.pendingChoice).toBeUndefined();
      expect(result.state.corp.hq).toEqual(state.corp.hq);
      expect(result.state.corp.servers).toEqual(state.corp.servers);
      expect(result.state.corp.credits).toBe(state.corp.credits);
      expect(result.state.corp.clicks).toBe(state.corp.clicks);
      expect(result.state.corp.scoreArea).toContain(f.agenda);
      assertReplay(f.state, result.state);
    },
  );

  it("offers Back Online as a single optional bonus run across copies without a choice panel", () => {
    const { state, targets } = normalMaintenanceRewardFixture(2);
    const repaired = apply(
      state,
      "runner",
      (a) => a.type === "repair_card" && a.source === targets[0],
    );
    const native = getPlayerView(repaired, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      expect(view.pendingChoice).toBeUndefined();
      expect(view.legalActions).toContainEqual(
        expect.objectContaining({
          type: "start_run",
          payload: expect.objectContaining({
            optionalBonusRun: true,
            bonusRunNoClick: true,
            bonusRunSource: 694,
          }),
        }),
      );
      expect(
        view.legalActions.filter(
          (a) =>
            a.payload?.optionalBonusRunDecision === "decline" &&
            a.payload.sourceDefinitionId === 694,
        ),
      ).toHaveLength(1);
      expect(renderPanel(view, "de")).not.toContain(
        'data-testid="generic-choice-panel"',
      );
    }
  });

  it.each(["de", "en", "fr"] as const)(
    "renders the reserve trade source and its installation button in %s",
    (locale) => {
      const state = nextTradeTurn(preparedTrade().state);
      const native = getPlayerView(state, "runner");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const choice = view.pendingChoice!;
        const install = choice.options.find(
          (option) => option.runnerInstallAction,
        )!;
        const html = renderPanel(view, locale, locale);
        expect(html).toContain('data-testid="choice-source-card"');
        expect(html.match(/data-testid="generic-choice-button"/g)).toHaveLength(
          choice.options.length,
        );
        const label = choiceOptionPresentationLabel(
          choice,
          install,
          locale,
          presentations,
          view,
        );
        expect(html).toContain(`aria-label="${renderToStaticMarkup(label)}"`);
      }
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "uses the selected card name above the real maintenance prompt in %s",
    (locale) => {
      const state = maintenanceChoice();
      const before = hashState(state);
      const native = getPlayerView(state, "runner");
      expect(native.pendingChoice?.sourceCardDefinitionId).toBe(1257);
      expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        for (const cardLanguage of ["de", "en", "fr"] as const) {
          const source = presentations[1257]!;
          const expectedTitle =
            source.localizations?.[cardLanguage]?.title ?? source.title;
          const html = renderPanel(view, locale, cardLanguage);
          expect(html).toContain('data-testid="generic-choice-panel"');
          expect(html).toContain(`>${expectedTitle}</button>`);
          expect(html).toContain(
            'class="chronicleCardName decisionSourceCardLink',
          );
          expect(html).not.toContain(
            `<span>${messages[locale].Actions.cardChoice.sourceLabel}</span>`,
          );
          expect(html).toContain('data-testid="choice-source-card"');
          expect(html.indexOf('data-testid="choice-source-card"')).toBeLessThan(
            html.indexOf('<p class="meta genericChoicePrompt">'),
          );
          expect(
            html.match(/data-testid="generic-choice-button"/g),
          ).toHaveLength(2);
          expect(html).not.toContain("[missing choice");
          expect(html).not.toContain(state.pendingChoice!.sourceCardInstanceId);
        }
      }
      expect(hashState(state)).toBe(before);
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "shows the bound Spundwand source and separated question in %s",
    (locale) => {
      const state = sheetPileFixture().state;
      const before = hashState(state);
      const native = getPlayerView(state, "corp");
      expect(native.pendingChoice?.sourceCardDefinitionId).toBe(703);
      expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const html = renderPanel(view, locale, "de");
        expect(html).toContain(">Spundwand</button>");
        expect(html).toContain('class="meta genericChoicePrompt"');
        expect(html).toContain(
          'aria-describedby="chronicle-card-tooltip-703-choice-source-',
        );
        expect(html).not.toContain(
          `<span>${messages[locale].Actions.cardChoice.sourceLabel}</span>`,
        );
        expect(html.match(/data-testid="generic-choice-button"/g)).toHaveLength(
          2,
        );
      }
      expect(hashState(state)).toBe(before);
    },
  );

  it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
    "shows the actual Manhunt source, profile and numeric options for %s",
    (profile) => {
      const state = manhuntTraceChoice(profile);
      const before = hashState(state);
      const native = getPlayerView(state, "corp");
      expect(native.pendingChoice?.sourceCardDefinitionId).toBe(108);
      expect(native.trace?.printedTrace).toBe(6);
      expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
      for (const locale of ["de", "en", "fr"] as const)
        for (const view of [native, buildMatchPlayerOffer(native)]) {
          const html = renderPanel(view, locale, "de");
          expect(html).toContain(">Menschenjagd</button>");
          expect(html).toContain('data-testid="trace-choice-context"');
          expect(html).toContain(
            messages[locale].Actions.traceContext.profile[profile],
          );
          const summary = messages[locale].Actions.traceContext[
            profile === "modern_open" ? "printedBase" : "limit"
          ].replace("{amount}", "6");
          expect(html).toContain(summary);
          expect(html).toContain("numericChoiceGrid");
          expect(
            html.match(/data-testid="generic-choice-button"/g),
          ).toHaveLength(profile === "modern_open" ? 18 : 7);
        }
      expect(hashState(state)).toBe(before);
    },
  );

  it.each(["modern_open", "classic_blind", "classic_blind_corp_ties"] as const)(
    "keeps private Corp bids out of the Runner's trace context for %s",
    (profile) => {
      const state = chooseTraceAmount(manhuntTraceChoice(profile), 2);
      const view = getPlayerView(state, "runner");
      expect(view.pendingChoice?.side).toBe("runner");
      expect(view.trace?.corpBid).toBe(
        profile === "modern_open" ? 2 : undefined,
      );
      expect(view.trace?.corpStrength).toBe(
        profile === "modern_open" ? 8 : undefined,
      );
      const html = renderPanel(buildMatchPlayerOffer(view), "de", "de");
      expect(html).toContain(">Menschenjagd</button>");
      if (profile === "modern_open")
        expect(html).toContain('data-testid="trace-corp-strength"');
      else expect(html).not.toContain('data-testid="trace-corp-strength"');
    },
  );

  it("fails visibly if a trace choice loses its bound source", () => {
    const view = getPlayerView(manhuntTraceChoice(), "corp");
    delete view.pendingChoice!.sourceCardDefinitionId;
    expect(() => renderPanel(view, "de")).toThrow(
      "trace_choice_context_source_missing",
    );
  });

  it("does not infer an undisclosed source from cards or technical source strings", () => {
    const native = getPlayerView(maintenanceChoice(), "runner");
    const choice = { ...native.pendingChoice! };
    delete choice.sourceCardDefinitionId;
    delete choice.sourceCardInstanceId;
    native.pendingChoice = choice;
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const html = renderPanel(view, "de");
      expect(html).toContain('data-testid="generic-choice-panel"');
      expect(html).not.toContain('data-testid="choice-source-card"');
      expect(html).not.toContain(presentations[1257]!.title);
    }
  });

  it("reports a missing presentation for a bound source instead of omitting it", () => {
    const view = getPlayerView(maintenanceChoice(), "runner");
    expect(() => renderPanel(view, "en", "en", {})).toThrow(
      "choice_source_card_presentation_missing",
    );
  });
});
