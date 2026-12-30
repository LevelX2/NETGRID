import { listPublicCardViews } from "@netgrid/cards/server";
import {
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  encounterIce,
  toCorpTurnFromRunnerMain,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  offer,
  fixture,
  choose,
} from "../../../../tests/maintenance-window/mule/fixture";
import { fixture as bodyguardFixture } from "../../../../tests/maintenance-window/bodyguard/fixture";
import {
  choiceOptionPresentationTooltip,
  runBreakerActionHint,
  splitLegalActions,
} from "../../app/action-board-ui";
import type { AppLocale } from "../../i18n/locale";
import type { PlayerView } from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { LegalActionsPanel } from "../actions/LegalActionsPanel";
import { CardImagePreferenceContext } from "../cards/card-display-settings";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { RunTimelineOverlay } from "./RunTimelineOverlay";

vi.mock("react-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-dom")>()),
  createPortal: (children: unknown) => children,
}));

const messages = { de, en, fr };
const presentations = Object.fromEntries(
  listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
);
const noop = () => {};

function renderChoice(
  view: PlayerView,
  locale: AppLocale,
  area: "run" | "panel",
  cardLanguage: AppLocale = "en",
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
            cardImageSourcePreference: "netgrid",
            cardLanguage,
            showSetBadges: false,
          }}
        >
          {area === "run" ? (
            <RunTimelineOverlay
              view={view}
              legalActions={view.legalActions}
              runActions={view.legalActions}
              cardDetailsById={{}}
              actionDisabled={false}
              corpRunAutoPassActive={false}
              onAction={noop}
              onChoiceOption={noop}
              onCorpRunAutoPassEnabled={noop}
            />
          ) : (
            <LegalActionsPanel
              cardPreview={{
                cardDetailsById: {},
                cardDetailRequests: {
                  failedDetailIds: new Set(),
                  requestCardDetail: () => {},
                },
                displayMode: "placeholder",
                onFocusCard: () => {},
              }}
              view={view}
              primaryActions={
                splitLegalActions(view.legalActions).primaryActions
              }
              contextualActions={[]}
              selectedContext={null}
              hasHiddenContextActions={false}
              actionCapacities={{ corp: 3, runner: 4 }}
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
          )}
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

const expected = {
  de: {
    add: "Subroutine für 1 Verschleißmarker",
    decline: "Unverändert lassen",
    prompt:
      "Für diese Begegnung eine Subroutine voranstellen, die ein Runnerprogramm trasht?",
    effect: "Trashe 1 offen installiertes Runnerprogramm deiner Wahl.",
    matching: "Passender Eisbrecher: {breaker}",
    breaker: "Leibwächter",
    unavailable: "Derzeit keine Eisbrecheraktion möglich.",
  },
  en: {
    add: "Add subroutine for 1 wear counter",
    decline: "Leave unchanged",
    prompt:
      "For this encounter, add a subroutine before the others that trashes a Runner program?",
    effect: "Trash 1 face-up installed Runner program of your choice.",
    matching: "Matching icebreaker: {breaker}",
    breaker: "Bodyguard",
    unavailable: "No icebreaker action is currently available.",
  },
  fr: {
    add: "Ajouter la routine pour 1 marqueur de tension",
    decline: "Ne rien changer",
    prompt:
      "Pour cette rencontre, ajouter avant les autres une routine qui efface un programme du Runner ?",
    effect:
      "Effacez 1 programme du Runner installé face visible de votre choix.",
    matching: "Brise-glace adapté : {breaker}",
    breaker: "Garde du corps",
    unavailable: "Aucune action de brise-glace possible pour le moment.",
  },
};

describe("encounter decision presentation", () => {
  beforeEach(() => vi.stubGlobal("document", { body: {} }));
  afterEach(() => vi.unstubAllGlobals());

  it.each(["de", "en", "fr"] as const)(
    "renders compact Mule options and complete tooltips in %s, in native and numbered views",
    (locale) => {
      const { state } = fixture();
      const beforeHash = hashState(state);
      const native = getPlayerView(state, "corp");
      expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
      const text = expected[locale];
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const before = structuredClone(view);
        for (const area of ["run", "panel"] as const) {
          const markup = renderChoice(view, locale, area);
          const testId =
            area === "run" ? "run-choice-button" : "generic-choice-button";
          const buttons = [
            ...markup.matchAll(
              new RegExp(
                `<button\\b([^>]*data-testid="${testId}"[^>]*)>(.*?)<\\/button>`,
                "gs",
              ),
            ),
          ];
          expect(buttons).toHaveLength(2);
          expect(buttons[0]![2]).toContain(
            `class="actionButtonLabel">${text.add}</span>`,
          );
          expect(buttons[1]![2]).toContain(
            `class="actionButtonLabel">${text.decline}</span>`,
          );
          for (const [index, option] of view.pendingChoice!.options.entries()) {
            expect(option.selectable).not.toBe(false);
            expect(buttons[index]![1]).not.toMatch(/\sdisabled(?:=|\s|$)/u);
            const tooltip = choiceOptionPresentationTooltip(
              view.pendingChoice!,
              option,
              locale,
            )!;
            expect(buttons[index]![1]).toContain(`data-tooltip="${tooltip}"`);
            expect(buttons[index]![1]).toContain(
              `aria-label="${index === 0 ? text.add : text.decline}. ${tooltip}"`,
            );
          }
          expect(buttons[0]![1]).toContain(text.effect);
          expect(buttons[0]![1]).toContain("−1");
          if (area === "run") {
            expect(markup).toContain(
              `<p class="runChoiceHint">${text.prompt}</p>`,
            );
            expect(markup).not.toContain('class="runHint runChoiceHint"');
            expect(markup).not.toContain("?.");
          }
        }
        expect(view).toEqual(before);
      }
      expect(hashState(state)).toBe(beforeHash);
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "keeps the breaker name in the selected card language in the %s Run window",
    (locale) => {
      const setup = bodyguardFixture([712]);
      const state = encounterIce(setup.state, "rd", 691);
      const native = getPlayerView(state, "corp");
      expect(
        native.opponent.rig!.find((card) => card.definitionId === 712)!.title,
      ).toBe("Bodyguard");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        for (const cardLanguage of ["de", "en", "fr"] as const) {
          const matching = expected[locale].matching.replace(
            "{breaker}",
            expected[cardLanguage].breaker,
          );
          expect(renderChoice(view, locale, "run", cardLanguage)).toContain(
            `<p class="runHint runBreakerHint">${matching}</p>`,
          );
        }
      }
      const hidden = structuredClone(native);
      for (const card of hidden.opponent.rig!) card.known = false;
      expect(
        runBreakerActionHint(hidden, [], presentations, locale),
      ).toBeNull();
    },
  );

  it.each(["runner", "corp"] as const)(
    "puts early turn end first and the repeatable basic credit last for %s",
    (side) => {
      const start = bodyguardFixture([]).state;
      const state = side === "runner" ? start : toCorpTurnFromRunnerMain(start);
      const native = getPlayerView(state, side);
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const before = structuredClone(view);
        const markup = renderChoice(view, "de", "panel");
        const buttons = [
          ...markup.matchAll(/<button[^>]*data-action-type="([^"]+)"[^>]*>/g),
        ];
        expect(buttons[0]?.[1]).toBe("end_turn");
        expect(buttons[0]?.[0]).toContain('data-action-tone="danger"');
        expect(buttons.slice(-2).map((button) => button[1])).toEqual([
          "draw_card",
          "gain_credit",
        ]);
        expect(buttons.at(-1)?.[0]).toContain('data-preferred-action="true"');
        expect(view).toEqual(before);
      }
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "keeps the next break at the bottom, then offers passage in %s",
    (locale) => {
      const setup = bodyguardFixture([712]);
      let state = choose(encounterIce(setup.state, "rd", 691), "decline");
      for (const type of [
        "pump_breaker",
        "break_subroutine",
        "break_subroutine",
        "continue_run",
      ] as const) {
        const action = offer(state, "runner", type);
        const runner = getPlayerView(state, "runner");
        for (const view of [runner, buildMatchPlayerOffer(runner)]) {
          const markup = renderChoice(view, locale, "run");
          const buttons = [
            ...markup.matchAll(/<button[^>]*data-action-type="([^"]+)"[^>]*>/g),
          ];
          expect(buttons.at(-1)?.[1]).toBe(type);
          expect(buttons.at(-1)?.[0]).toContain('data-preferred-action="true"');
          expect(markup.indexOf('class="encounterFocus"')).toBeLessThan(
            markup.indexOf('class="runActionBar"'),
          );
          if (type === "break_subroutine") {
            expect(buttons[0]?.[1]).toBe("continue_run");
            expect(buttons[1]?.[0]).toContain('data-action-tone="warning"');
            if (buttons.length === 4) {
              expect(buttons[2]?.[0]).toMatch(/aria-label="[^"]*2/);
              expect(buttons[3]?.[0]).toMatch(/aria-label="[^"]*1/);
            }
          }
          expect(markup).not.toContain("runBreakerHint");
        }
        if (type === "continue_run") {
          expect(action.payload?.unbrokenSubroutineCount).toBe(0);
        } else {
          state = apply(state, action);
        }
      }
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "warns about unavailable actions with an installed but unaffordable breaker in %s",
    (locale) => {
      const setup = bodyguardFixture([712]);
      setup.state.runner.credits = 0;
      const state = choose(encounterIce(setup.state, "rd", 691), "decline");
      const runner = getPlayerView(state, "runner");
      for (const view of [runner, buildMatchPlayerOffer(runner)]) {
        const markup = renderChoice(view, locale, "run");
        expect(markup).toContain('data-reserve-action="true"');
        expect(markup).not.toContain("data-preferred-action");
        expect(markup).toContain(
          `<p class="runHint runBreakerHint">${expected[locale].unavailable}</p>`,
        );
      }
    },
  );

  it("localizes multiple visible matching breakers and keeps the summary bounded", () => {
    const setup = bodyguardFixture([712, 712, 712]);
    const view = getPlayerView(encounterIce(setup.state, "rd", 691), "corp");
    expect(runBreakerActionHint(view, [], presentations, "de")).toBe(
      "Passende Eisbrecher: Leibwächter, Leibwächter …",
    );
  });

  it("requires the actual counter amount for the complete tooltip", () => {
    const choice = getPlayerView(fixture().state, "corp").pendingChoice!;
    delete choice.options[0]!.metadata!.amount;
    expect(() =>
      choiceOptionPresentationTooltip(choice, choice.options[0]!, "de"),
    ).toThrow("choice_encounter_augmentation_counter_amount_missing");
  });
});
