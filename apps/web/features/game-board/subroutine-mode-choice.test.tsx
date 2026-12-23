import { listPublicCardViews } from "@netgrid/cards/server";
import {
  applyAction,
  applyMatchActionOffer,
  buildMatchPlayerOffer,
  getPlayerView,
  hashState,
} from "@netgrid/engine";
import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  encounter,
  openModes,
  apply,
  offer,
} from "../../../../tests/maintenance-window/modal-ice/fixture";
import { fixture as hourglassFixture } from "../../../../tests/maintenance-window/hourglass/fixture";
import { choicePromptPresentationLabel } from "../../app/action-board-ui";
import type { AppLocale } from "../../i18n/locale";
import type {
  LegalAction,
  PlayerView,
  SelectionId,
} from "../../lib/presented-player-view";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import {
  CardImagePreferenceContext,
  CardTooltipSettingsContext,
} from "../cards/card-display-settings";
import { LegalActionsPanel } from "../actions/LegalActionsPanel";
import { printedSubroutineModeOptionPresentation } from "../actions/printed-subroutine-mode-presentation";
import { RunTimelineOverlay } from "./RunTimelineOverlay";

vi.mock("react-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-dom")>()),
  createPortal: (children: unknown) => children,
}));

type ChoiceButtonProps = ComponentProps<
  typeof import("../actions/ActionControls").OverflowAwareActionButton
>;
type ChoiceCallback = (
  action: LegalAction,
  choiceId: SelectionId,
  optionId: SelectionId,
) => void;

const renderedButtons = vi.hoisted(() =>
  vi.fn<(props: ChoiceButtonProps) => void>(),
);
vi.mock("../actions/ActionControls", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../actions/ActionControls")>();
  return {
    ...original,
    OverflowAwareActionButton: (props: ChoiceButtonProps) => {
      renderedButtons(props);
      return <original.OverflowAwareActionButton {...props} />;
    },
  };
});

const messages = { de, en, fr };
const presentations = Object.fromEntries(
  listPublicCardViews()
    .filter((card) => [658, 659, 705].includes(card.cardDefinitionId))
    .map((card) => [card.cardDefinitionId, card]),
);
const noop = () => {};

function renderChoice(
  view: PlayerView,
  locale: AppLocale,
  area: "run" | "panel",
  onChoiceOption: ChoiceCallback = noop,
  tooltipLanguage: AppLocale = "en",
) {
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="Europe/Berlin"
    >
      <CardTooltipSettingsContext.Provider
        value={{
          hoverOpenDelayMs: 500,
          mode: "simple",
          language: tooltipLanguage,
        }}
      >
        <CatalogCardPresentationsProvider value={presentations}>
          <CardImagePreferenceContext.Provider
            value={{
              cardImageSourcePreference: "netgrid",
              cardLanguage: "en",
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
                onChoiceOption={onChoiceOption}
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
                onChoiceOption={onChoiceOption}
                onChoiceOptions={noop}
                onDiscardChoiceToggle={noop}
                onFieldCardChoiceClear={noop}
                onPriorityWindowHoldEnabled={noop}
                enrichCard={(card) => card}
                connection="online"
                onClearContext={noop}
              />
            )}
          </CardImagePreferenceContext.Provider>
        </CatalogCardPresentationsProvider>
      </CardTooltipSettingsContext.Provider>
    </IntlProvider>,
  );
}

const expected = {
  de: {
    normal: "Grundmodus",
    overload: "Überlastungsmodus",
    prompt: "Subroutine 1 · Modus wählen",
    loss: "Der Runner verliert 1 Credit.",
    trace:
      "Trace 4. Bei Erfolg erhält der Runner 1 Tag und verliert 2 Credits.",
    cost: "Kosten: 1 Überlastungsmarker auf dieses ICE (danach keine aktiven Subroutinen).",
    fees: [
      "Beende den Run, es sei denn, der Runner zahlt 1 Credit.",
      "Beende den Run, es sei denn, der Runner zahlt 4 Credits.",
    ],
  },
  en: {
    normal: "Normal mode",
    overload: "Overload mode",
    prompt: "Subroutine 1 · Choose a mode",
    loss: "The Runner loses 1 credit.",
    trace:
      "Trace 4. If successful, the Runner takes 1 tag and loses 2 credits.",
    cost: "Cost: put 1 overload counter on this ICE (no active subroutines afterward).",
    fees: [
      "End the run unless the Runner pays 1 credit.",
      "End the run unless the Runner pays 4 credits.",
    ],
  },
  fr: {
    normal: "Mode normal",
    overload: "Mode Surcharge",
    prompt: "Sous-routine 1 · Choisir un mode",
    loss: "Le Runner perd 1 crédit.",
    trace:
      "Traque 4. En cas de réussite, le Runner reçoit 1 tag et perd 2 crédits.",
    cost: "Coût : placez 1 pion Surcharge sur cet ICE (plus aucune routine active).",
    fees: [
      "Terminez le piratage à moins que le Runner ne paie 1 crédit.",
      "Terminez le piratage à moins que le Runner ne paie 4 crédits.",
    ],
  },
};

describe("printed ICE mode choices", () => {
  beforeEach(() => vi.stubGlobal("document", { body: {} }));
  afterEach(() => vi.unstubAllGlobals());

  for (const id of [658, 659, 705] as const) {
    it.each(["de", "en", "fr"] as const)(
      `renders multiline break-action tooltips for ${id} in %s with native and numbered offers`,
      (locale) => {
        const fixture =
          id === 705
            ? hourglassFixture(2, { breaker: true })
            : encounter(id, 10, { breaker: id === 658 ? 660 : 629 });
        let state = fixture.state;
        for (let pump = 0; pump < (id === 658 ? 2 : 1); pump++) {
          state = apply(
            state,
            offer(
              state,
              "runner",
              "pump_breaker",
              (action) =>
                state.cardInstances[String(action.payload?.breakerId)]
                  ?.definitionId === (id === 658 ? 660 : 629),
            ),
          );
        }
        const native = getPlayerView(state, "runner");
        const beforeHash = hashState(state);
        const effects = {
          de: {
            658: [
              "Korp wählt eins: • Der Runner verliert 1 Credit. • Überlastung: Aufspüren 4. Bei Erfolg erhält der Runner 1 Tag und verliert 2 Credits.",
            ],
            659: [
              "Korp wählt eins: • Beende den Run, es sei denn, der Runner zahlt 1 Credit. • Überlastung: Beende den Run, es sei denn, der Runner zahlt 4 Credits.",
            ],
            705: [
              "Der Runner verliert 1 verbleibende Aktion, falls möglich.",
              "Die Korp wählt eines: • Der Runner verliert bis zu 2 Credits. • Überlastung: Beende den Run.",
            ],
          },
          en: {
            658: [
              "The Corp chooses one: • The Runner loses 1 credit. • Overload: Trace 4. If successful, the Runner takes 1 tag and loses 2 credits.",
            ],
            659: [
              "The Corp chooses one: • End the run unless the Runner pays 1 credit. • Overload: End the run unless the Runner pays 4 credits.",
            ],
            705: [
              "The Runner loses 1 remaining action, if able.",
              "The Corp chooses one: • The Runner loses up to 2 credits. • Overload: End the run.",
            ],
          },
          fr: {
            658: [
              "La Corpo choisit une option : • Le Runner perd 1 crédit. • Surcharge : Trace 4. En cas de réussite, le Runner reçoit 1 tag et perd 2 crédits.",
            ],
            659: [
              "La Corpo choisit : • Mettez fin au piratage, sauf si le Runner paie 1 crédit. • Surcharge : Mettez fin au piratage, sauf si le Runner paie 4 crédits.",
            ],
            705: [
              "Le Runner perd 1 action restante s’il le peut.",
              "La Corpo choisit une option : • Le Runner perd jusqu’à 2 crédits. • Surcharge : mettez fin au piratage.",
            ],
          },
        }[locale][id];
        for (const view of [native, buildMatchPlayerOffer(native)]) {
          renderedButtons.mockClear();
          const beforeView = structuredClone(view);
          const markup = renderChoice(view, locale, "run", noop, locale);
          const breaks = renderedButtons.mock.calls
            .map(([props]) => props)
            .filter((props) => props.action.type === "break_subroutine");
          for (const [index, effect] of effects.entries()) {
            const button = breaks.find(
              (props) => props.action.payload?.subroutineIndex === index,
            );
            expect(button).toBeDefined();
            expect(button!.tooltipLabel).toBe(effect);
            expect(markup).toContain(`data-tooltip="${effect}"`);
          }
          expect(view).toEqual(beforeView);
        }
        expect(hashState(state)).toBe(beforeHash);
      },
    );
  }

  for (const id of [658, 659] as const) {
    it.each(["de", "en", "fr"] as const)(
      `renders ${id} with compact modes and exact tooltips in %s, in native and numbered views`,
      (locale) => {
        const state = openModes(encounter(id).state);
        const beforeHash = hashState(state);
        const native = getPlayerView(state, "corp");
        const offered = buildMatchPlayerOffer(native);
        expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();
        for (const option of offered.pendingChoice!.options) {
          expect(option).not.toHaveProperty("subroutineModeQuote");
          expect(Object.keys(option.subroutineModePresentation!)).toEqual([
            "subroutineIndex",
            "costs",
            "subroutine",
          ]);
        }
        const text = expected[locale];
        const effects = id === 658 ? [text.loss, text.trace] : text.fees;
        for (const view of [native, offered]) {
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
            expect(markup).toContain("subroutineModeChoice");
            expect(markup).toContain(text.prompt);
            for (const [index, label] of [
              text.normal,
              text.overload,
            ].entries()) {
              const tooltip =
                index === 0 ? effects[index] : `${text.cost} ${effects[index]}`;
              expect(buttons[index]![1]).toContain(`data-tooltip="${tooltip}"`);
              expect(buttons[index]![1]).toContain(
                `aria-label="${label}. ${tooltip}"`,
              );
              expect(buttons[index]![2]).toContain(
                `class="actionButtonLabel">${label}</span>`,
              );
              expect(buttons[index]![1]!.includes("overloadModeButton")).toBe(
                index === 1,
              );
            }
          }
          expect(view).toEqual(before);
        }
        expect(hashState(state)).toBe(beforeHash);
      },
    );
  }

  it.each(["de", "en", "fr"] as const)(
    "renders Hourglass's action loss and unconditional stop in %s",
    (locale) => {
      const native = getPlayerView(openModes(hourglassFixture().state), "corp");
      for (const view of [native, buildMatchPlayerOffer(native)]) {
        const choice = view.pendingChoice!;
        for (const area of ["run", "panel"] as const) {
          const markup = renderChoice(view, locale, area);
          expect(markup).toContain(expected[locale].normal);
          expect(markup).toContain(expected[locale].overload);
          for (const option of choice.options) {
            const presentation = printedSubroutineModeOptionPresentation(
              choice,
              option,
              locale,
            )!;
            expect(markup).toContain(`data-tooltip="${presentation.tooltip}"`);
          }
        }
      }
    },
  );

  it.each([
    ["run", "native"],
    ["run", "numbered"],
    ["panel", "native"],
    ["panel", "numbered"],
  ] as const)(
    "applies the selected modal subroutine from the %s surface with a %s offer",
    (area, offer) => {
      const fixture = encounter(658, 5, { traceRulesProfile: "modern_open" });
      const state = openModes(fixture.state);
      const native = getPlayerView(state, "corp");
      const view =
        offer === "numbered" ? buildMatchPlayerOffer(native) : native;
      const choice = view.pendingChoice!;
      expect(choice.presentationKey).toBe("printed_subroutine_mode");

      // Both labels are already tested against the localization contract above.
      // Use the rendered controls here to test what their clicks actually submit.
      for (const [mode, label] of [
        ["normal", expected.en.normal],
        ["maintenance", expected.en.overload],
      ] as const) {
        renderedButtons.mockClear();
        const submit = vi.fn<ChoiceCallback>();
        renderChoice(view, "en", area, submit);
        const buttons = renderedButtons.mock.calls
          .map(([props]) => props)
          .filter((props) => props.displayLabel === label);
        expect(buttons).toHaveLength(1);
        expect(buttons[0]!.disabled).toBe(false);
        const click = buttons[0]!.onClick!;
        click({} as Parameters<typeof click>[0]);
        expect(submit).toHaveBeenCalledTimes(1);

        const [action, choiceId, optionId] = submit.mock.calls[0]!;
        expect(view.legalActions).toContain(action);
        expect(action.type).toBe("resolve_choice");
        expect(choiceId).toBe(choice.choiceId);
        expect(choice.options.find((item) => item.id === optionId)?.value).toBe(
          mode,
        );
        const input = {
          matchId: state.matchId,
          side: "corp" as const,
          clientKnownStateVersion: state.stateVersion,
          idempotencyKey: `argus-${area}-${offer}-${mode}`,
        };
        const before = hashState(state);
        let result;
        if (
          offer === "numbered" &&
          typeof action.actionId === "number" &&
          typeof choiceId === "number" &&
          typeof optionId === "number"
        ) {
          result = applyMatchActionOffer(state, {
            ...input,
            actionId: action.actionId,
            clientKnownMatchVersion: 1,
            selectedChoices: { choiceId, selectedOptionIds: [optionId] },
          });
        } else if (
          offer === "native" &&
          typeof action.actionId === "string" &&
          typeof choiceId === "string" &&
          typeof optionId === "string"
        ) {
          result = applyAction(state, {
            ...input,
            actionId: action.actionId,
            selectedChoices: { choiceId, selectedOptionIds: [optionId] },
          });
        } else {
          throw new Error(
            "Choice callback did not preserve the offer ID types",
          );
        }
        expect(result.ok).toBe(true);
        if (!result.ok) throw new Error(result.error.message);
        const next = result.state;
        if (mode === "normal") {
          expect(next.runner.credits).toBe(state.runner.credits - 1);
          expect(next.trace).toBeUndefined();
          expect(
            next.cardInstances[fixture.source]!.maintenance,
          ).toBeUndefined();
        } else {
          expect(next.runner.credits).toBe(state.runner.credits);
          expect(next.cardInstances[fixture.source]!.maintenance).toBe(true);
          expect(next.trace).toMatchObject({
            sourceCardInstanceId: fixture.source,
            subroutineIndex: 0,
            traceLimit: 4,
          });
        }
        expect(hashState(state)).toBe(before);
      }
    },
  );

  it("uses the bound subroutine position instead of renumbering a single modal choice", () => {
    const view = getPlayerView(openModes(encounter(658).state), "corp");
    for (const option of view.pendingChoice!.options)
      option.subroutineModePresentation!.subroutineIndex = 2;
    expect(renderChoice(view, "de", "run")).toContain(
      "Subroutine 3 · Modus wählen",
    );
  });

  it("reports missing or inconsistent presentation facts instead of guessing effects", () => {
    const choice = getPlayerView(
      openModes(encounter(658).state),
      "corp",
    ).pendingChoice!;
    const option = choice.options[0]!;
    const presentation = option.subroutineModePresentation!;
    delete option.subroutineModePresentation;
    expect(() =>
      printedSubroutineModeOptionPresentation(choice, option, "de"),
    ).toThrow("printed_subroutine_mode_presentation_missing");
    option.subroutineModePresentation = presentation;
    delete presentation.subroutine.amount;
    expect(() =>
      printedSubroutineModeOptionPresentation(choice, option, "de"),
    ).toThrow("printed_subroutine_mode_presentation_invalid_credit_amount");
    presentation.subroutine.type = "reorder_corp_rd_top2";
    expect(() =>
      printedSubroutineModeOptionPresentation(choice, option, "de"),
    ).toThrow("printed_subroutine_mode_presentation_effect_unsupported");
    presentation.subroutineIndex = 2;
    expect(() => choicePromptPresentationLabel(choice, "de")).toThrow(
      "printed_subroutine_mode_presentation_index_mismatch",
    );
  });
});
