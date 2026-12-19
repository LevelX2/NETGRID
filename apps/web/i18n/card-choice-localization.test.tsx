import { listPublicCardViews } from "@netgrid/cards/server";
import { createRequire } from "node:module";
import ts from "typescript";
import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import {
  COUNTER_SABOTAGE_CHOICES,
  installedBreakerCounterSource,
  type ChoicePresentationKey,
} from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import {
  materialSampleFixture,
  reachSampleOffer,
} from "../../../packages/engine/src/test-fixtures/material-sample-fixture";
import { moveCorpCardToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  corpFixture,
  offer,
  toRunner,
} from "../../../tests/maintenance-window/repair-reactive-group/fixture";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "../app/action-board-ui";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import {
  AccessRevealModal,
  ExposeReviewModal,
} from "../features/actions/AccessReviewModals";
import { TracePaymentChoice } from "../features/actions/TracePaymentChoice";
import type { VisibleChoiceRequest } from "../lib/presented-player-view";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const cards = Object.fromEntries(
  listPublicCardViews().map((card) => [card.cardDefinitionId, card]),
);

const rack = cards[657]!;
const rackGermanTitle = rack.localizations!.de!.title!;

function nativeSelection(cardId: 674 | 675) {
  const f = corpFixture([cardId]);
  if (cardId === 674) {
    const runner = toRunner(f.state);
    const target = moveCorpCardToHq(runner, 635);
    const state = apply(
      runner,
      offer(
        runner,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    expect(state.pendingChoice).toMatchObject({
      sourceCardInstanceId: f.installed[674]![0],
      presentationKey: "corp_hand_archive_hq",
      selectionOrdering: "ordered",
      minSelections: 0,
      maxSelections: 2,
    });
    return { state, target };
  }
  const target = moveCorpCardToHq(f.state, 635);
  f.state.corp.hq = f.state.corp.hq.filter((id) => id !== target);
  f.state.corp.archives.push(target);
  Object.assign(f.state.cardInstances[target]!, {
    zone: { side: "corp", zone: "archives" },
    faceup: true,
  });
  const source = f.installed[cardId]![0]!;
  const state = apply(
    f.state,
    offer(
      f.state,
      "corp",
      (a) => a.source === source && a.type === "activated_card_ability",
    ),
  );
  return { state, target };
}

describe("card-choice language and compulsory selection audit", () => {
  it("localizes named sources in prompts even when the caller provides the raw catalog", () => {
    for (const presentationKey of [
      "delayed_success",
      "shuffle_grip",
    ] as const) {
      const choice: VisibleChoiceRequest = {
        choiceId: 1,
        source: "prompt-source",
        kind: "select_option",
        side: "corp",
        prompt: "",
        presentationKey,
        sourceCardDefinitionId: 657,
        options: [],
        minSelections: 1,
        maxSelections: 1,
        stateVersion: 1,
        visibility: "private_to_side",
      };
      expect(choicePromptPresentationLabel(choice, "de", cards)).toContain(
        rackGermanTitle,
      );
      expect(choicePromptPresentationLabel(choice, "en", cards)).toContain(
        rack.title,
      );
    }
  });

  it("checks every declared prompt family for inappropriate empty-selection pass hints", () => {
    const entry = createRequire(import.meta.url).resolve("@netgrid/shared");
    const program = ts.createProgram([entry], {
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      module: ts.ModuleKind.ESNext,
      types: [],
      noLib: true,
    });
    const checker = program.getTypeChecker();
    const module = checker.getSymbolAtLocation(program.getSourceFile(entry)!)!;
    const contract = checker
      .getExportsOfModule(module)
      .find((symbol) => symbol.name === "ChoicePresentationKey");
    if (!contract) throw new Error("Missing public ChoicePresentationKey");
    const union = checker.getDeclaredTypeOfSymbol(contract);
    if (!union.isUnion()) throw new Error("Expected a choice key union");
    const keys = union.types.map((member) => {
      if (!member.isStringLiteral())
        throw new Error("Expected a string choice key");
      return member.value as ChoicePresentationKey;
    });
    const hardwareSearch = getPlayerView(
      reachSampleOffer(materialSampleFixture(), "hq"),
      "runner",
    ).pendingChoice;
    if (hardwareSearch?.presentationKey !== "stack_hardware_search")
      throw Error("missing Material Sample hardware search offer");
    for (const locale of ["de", "en", "fr"] as const)
      for (const presentationKey of keys) {
        // This producer explicitly creates an optional second installation (min = 0).
        const optionalInstall = presentationKey === "corp_scored_ice_install";
        const choice: VisibleChoiceRequest = {
          choiceId: 1,
          source:
            presentationKey === "installed_breaker_strength_counter" ||
            presentationKey === "installed_breaker_rip_counter"
              ? installedBreakerCounterSource({
                  runId: 1,
                  sourceIceId: "prompt-source",
                  sourceDefinitionId: 657,
                  subroutineIndex: 0,
                  subroutineId: "counter",
                  amount: 1,
                  ...(presentationKey === "installed_breaker_rip_counter"
                    ? { counterType: "rip" as const }
                    : {}),
                })
              : "prompt-family-audit",
          sourceCardInstanceId: "prompt-source",
          kind: "select_cards",
          side: "corp",
          prompt: "",
          presentationKey,
          sourceCardDefinitionId: 657,
          hqAgendaShuffleCreditsPresentation: { creditPerAgendaPoint: 2 },
          ...(presentationKey === "run_start_exposure"
            ? {
                sourceCardDefinitionId: 679,
                sourceCardInstanceId: "exposure-source",
                runnerRunStartExposure: {
                  schemaVersion: 1 as const,
                  runId: 1,
                  stateVersion: 1,
                  sourceCardInstanceId: "exposure-source",
                  sourceDefinitionId: 679,
                  sourceAbilityId: 782,
                  serverId: "hq",
                  creditCost: 1,
                  minTargets: 1,
                  maxTargets: 1,
                },
              }
            : {}),
          options:
            presentationKey === "corp_run_start_counter_rez"
              ? [
                  {
                    id: "rez",
                    value: "rez",
                    label: "",
                    metadata: { creditCost: 1 },
                  },
                ]
              : presentationKey === "printed_subroutine_mode"
                ? [
                    {
                      id: 1,
                      label: "",
                      subroutineModePresentation: {
                        subroutineIndex: 0,
                        costs: [],
                        subroutine: {
                          id: "normal",
                          type: "runner_lose_credits",
                          amount: 1,
                        },
                      },
                    },
                  ]
                : [
                    {
                      id: [
                        "normal_maintenance_draw",
                        "first_damage_draw",
                        "runner_installation_draw",
                      ].includes(presentationKey)
                        ? "draw"
                        : presentationKey === "corp_hand_archive_recovery"
                          ? "recover"
                          : "use",
                      label: "",
                      ...(presentationKey === "corp_ice_redistribution_place"
                        ? {
                            card: {
                              instanceId: "prompt-source",
                              definitionId: 1317,
                              known: true,
                            },
                          }
                        : {}),
                      metadata: {
                        amount: 1,
                        strength: 1,
                        creditCost: 1,
                        sourceCardInstanceId: "prompt-source",
                        maintenanceSourceCardId: "prompt-source",
                      },
                    },
                  ],
          minSelections: optionalInstall ? 0 : 1,
          maxSelections: 1,
          stateVersion: 1,
          visibility: "private_to_side",
        };
        const offeredChoices =
          presentationKey === "stack_hardware_search"
            ? [hardwareSearch]
            : presentationKey === "successful_run_counter_sabotage"
              ? Object.values(COUNTER_SABOTAGE_CHOICES).map((source) => ({
                  ...choice,
                  source,
                }))
              : [choice];
        const prompts = offeredChoices.map((offered) => {
          const prompt = choicePromptPresentationLabel(offered, locale, cards);
          const auditLabel = `${locale}/${presentationKey}/${offered.source}`;
          expect(prompt, auditLabel).not.toContain("[missing");
          if (!optionalInstall)
            expect(prompt, auditLabel).not.toMatch(
              /Zum Passen|Choose none|Ne choisissez aucune|Optional:|freiwillig/i,
            );
          return prompt;
        });
        expect(new Set(prompts).size).toBe(offeredChoices.length);
      }
  });

  it.each([674, 675] as const)(
    "localizes the real %i selection and distinguishes optional HQ from mandatory archive choices",
    (cardId) => {
      const { state, target } = nativeSelection(cardId);
      const view = getPlayerView(state, "corp");
      for (const choice of [
        view.pendingChoice!,
        buildMatchPlayerOffer(view).pendingChoice!,
      ]) {
        const option = choice.options.find(
          (o) => o.card?.instanceId === target,
        )!;
        expect(option).toBeDefined();
        const prompt = choicePromptPresentationLabel(choice, "de", cards);
        if (cardId === 674) {
          expect(choice.minSelections).toBe(0);
          expect(prompt).toContain("Zum Passen");
        } else {
          expect(choice.minSelections).toBe(1);
          expect(prompt).not.toMatch(/Passen|freiwillig|Optional/);
        }
        expect(choiceOptionPresentationLabel(choice, option, "de", cards)).toBe(
          cards[635]!.localizations!.de!.title,
        );
        expect(choiceOptionPresentationLabel(choice, option, "en", cards)).toBe(
          cards[635]!.title,
        );
      }
    },
  );

  it.each(["de", "en", "fr"] as const)(
    "localizes names inside advancement placement and movement options in %s",
    (locale) => {
      const card = {
        title: "English card",
        localizations: {
          de: { title: "Deutsche Karte", rulesText: "" },
          fr: { title: "Carte française", rulesText: "" },
        },
      };
      const catalog = { 635: card, 638: card };
      const title =
        locale === "de"
          ? "Deutsche Karte"
          : locale === "fr"
            ? "Carte française"
            : "English card";
      const base: VisibleChoiceRequest = {
        choiceId: 1,
        source: "presentation-audit",
        kind: "select_option",
        side: "corp",
        prompt: "",
        options: [],
        minSelections: 1,
        maxSelections: 1,
        stateVersion: 1,
        visibility: "private_to_side",
      };
      const placements = {
        id: 2,
        label: "Raw English",
        metadata: {
          placements: [
            { definitionId: 635, title: "Raw English", amount: 1 },
            { definitionId: 638, title: "Raw English", amount: 2 },
          ],
        },
      };
      const move = {
        id: 3,
        label: "Raw English",
        metadata: {
          amount: 2,
          sourceDefinitionId: 635,
          targetDefinitionId: 638,
          sourceTitle: "Raw English",
          targetTitle: "Raw English",
        },
      };
      for (const [presentationKey, option] of [
        ["advancement_placement", placements],
        ["advancement_move", move],
      ] as const) {
        const label = choiceOptionPresentationLabel(
          { ...base, presentationKey },
          option,
          locale,
          catalog,
        );
        expect(label).toContain(title);
        expect(label).not.toContain("Raw English");
      }
    },
  );

  it.each([
    ["de", de, "en", rack.title],
    ["en", en, "de", rackGermanTitle],
  ] as const)(
    "uses the printed card language for trace payments and revealed cards with %s UI",
    (locale, messages, cardLanguage, title) => {
      const card = {
        instanceId: "visible",
        definitionId: 657,
        title: rack.title,
        known: true,
        type: "asset" as const,
      };
      const payment = {
        bid: 1,
        minimumSpecializedAmount: 0,
        requiredTraceCounters: 0,
      };
      const choice: VisibleChoiceRequest = {
        choiceId: 1,
        source: "trace:1:corp_payment",
        presentationKey: "trace_corp_payment",
        side: "corp",
        kind: "select_option",
        prompt: "",
        minSelections: 0,
        maxSelections: 1,
        stateVersion: 1,
        visibility: "private_to_side",
        traceCorpPayment: payment,
        options: [
          {
            id: 2,
            label: rack.title,
            card,
            metadata: {
              traceCorpPaymentSource: {
                kind: "corp_trace_bit_pool",
                maxAmount: 1,
                recommendedAmount: 0,
              },
            },
          },
        ],
      };
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <CatalogCardPresentationsProvider value={cards}>
            <CardImagePreferenceContext.Provider
              value={{
                cardImageSourcePreference: "netgrid",
                cardLanguage,
                showSetBadges: true,
              }}
            >
              <TracePaymentChoice
                choice={choice}
                payment={payment}
                disabled={false}
                onSubmit={() => undefined}
              />
              <AccessRevealModal
                reveal={{
                  eventId: 1,
                  kind: "archives_reveal",
                  actorSide: "runner",
                  viewerSide: "runner",
                  serverLabel: "Archives",
                  serverTitleLabel: "Archives",
                  serverLocationPhrase: "",
                  description: "",
                  revealedCards: [
                    card,
                    { ...card, instanceId: "another-visible" },
                  ],
                  actions: [],
                  trashStatus: "",
                }}
                displayMode="text-card"
                disabled={false}
                onAction={() => undefined}
                onDismiss={() => undefined}
              />
              <ExposeReviewModal
                review={{
                  eventId: 1,
                  actorSide: "runner",
                  viewerSide: "runner",
                  cards: [card],
                  serverLabels: ["HQ"],
                  title: "Review",
                  description: "",
                }}
                displayMode="text-card"
                onDismiss={() => undefined}
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      const paymentHtml = html.slice(0, html.indexOf("</form>") + 7);
      expect(paymentHtml).toContain(title);
      expect(html.split(`<strong>${title}</strong>`)).toHaveLength(4);
    },
  );

  it("only describes passing via empty selection when that choice allows it", () => {
    const { state } = nativeSelection(674);
    const original = getPlayerView(state, "corp").pendingChoice!;
    for (const maxSelections of [1, 2])
      for (const minSelections of [0, 1]) {
        const label = choicePromptPresentationLabel(
          {
            ...original,
            presentationKey: "corp_hand_archive_hq",
            minSelections,
            maxSelections,
          },
          "de",
          cards,
        );
        expect(label.includes("Zum Passen")).toBe(minSelections === 0);
      }
    const decision: VisibleChoiceRequest = {
      ...original,
      presentationKey: "corp_archives_root_rez",
      kind: "select_option",
      options: [{ id: 2, presentation: "decline", label: "Raw decline" }],
      minSelections: 1,
      maxSelections: 1,
    };
    expect(
      choiceOptionPresentationLabel(
        decision,
        decision.options[0]!,
        "de",
        cards,
      ),
    ).toBe("Nicht rezzen");
  });
});
