import { expect, it } from "vitest";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { renderToStaticMarkup } from "react-dom/server";
import { markupText } from "../test-utils/markup";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { LegalActionsPanel } from "../features/actions/LegalActionsPanel";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import {
  fixture,
  beginTrace,
  useLink,
  select,
  finishTraceWithZeroBids,
  apply,
  action,
} from "../../../tests/maintenance-window/ventriloquist/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders real trace start, link, pass, result and maintenance from both sides in %s",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const f = fixture([1219, 1219, 644]);
    const start = beginTrace(f);
    const used = useLink(start, f.installed[1219]![0]!);
    const selectedSource = f.installed[1219]![0]!;
    const otherSource = f.installed[1219]![1]!;
    expect(start.run?.attackedServerId).toBe("hq");
    expect(start.trace?.sourceCardInstanceId).toBe(f.ice);
    expect(start.trace?.status).toBe("start_reaction");
    expect(start.cardInstances[selectedSource]!.maintenance).not.toBe(true);
    expect(used.trace?.traceId).toBe(start.trace?.traceId);
    expect(used.trace?.sourceCardInstanceId).toBe(f.ice);
    expect(used.trace?.startLinkBonuses?.map((b) => [b.sourceCardInstanceId, b.amount])).toEqual([[selectedSource, 4]]);
    expect(used.cardInstances[selectedSource]!.maintenance).toBe(true);
    expect(used.cardInstances[otherSource]!.maintenance).not.toBe(true);
    const passed = select(used, "pass");
    expect(passed.trace?.status).toBe("corp_bid");
    expect(passed.trace?.startLinkBonuses?.map((b) => [b.sourceCardInstanceId, b.amount])).toEqual([[selectedSource, 4]]);
    const ended = finishTraceWithZeroBids(passed);
    let outside = ended;
    while (outside.run)
      outside = apply(
        outside,
        action(
          outside,
          outside.activeSide,
          (a) => a.type === "jack_out" || a.type === "continue_run",
        ),
      );
    const repaired = apply(
      outside,
      action(outside, "runner", (a) => a.type === "repair_card"),
    );
    expect(repaired.cardInstances[selectedSource]!.maintenance).not.toBe(true);
    expect(ended.trace).toBeUndefined();
    for (const [kind, state] of [
      ["start", start],
      ["used", used],
      ["passed", passed],
      ["ended", ended],
      ["repair", repaired],
    ] as const) {
      for (const side of ["runner", "corp"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: cards,
        });
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={[event]}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
        );
        if (kind === "used") {
          expect(event.publicPayload.traceReactionTargetDefinitionId).toBe(461);
          expect(event.publicPayload.traceStartLinkAmount).toBe(4);
          expect(item.title).toContain(cards[1219]!.title);
          expect(item.title).toContain(cards[461]!.title);
          expect(markupText(html)).toContain("+4");
          if (locale === "de") expect(item.title).toContain("Aufspürversuch");
          expect(html).toMatch(/überlastet|overloaded|surcharge/);
        }
        if (kind === "start")
          expect(item.title).toMatch(/Reaktion|reaction|réaction/);
        if (kind === "passed")
          expect(item.title).toMatch(/fortsetzen|continue|poursuivre/);
        if (kind === "repair") expect(html).toContain(cards[1219]!.title);
        const hidden =
          side === "runner"
            ? [...state.corp.hq, ...state.corp.rd]
            : state.runner.grip;
        for (const id of hidden)
          expect(JSON.stringify(event)).not.toContain('"' + id + '"');
      }
    }
    for (const numbered of [false, true]) {
      const native = getPlayerView(start, "runner");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const choice = view.pendingChoice!;
      const option = choice.options.find(
        (o) => o.metadata?.optionKind === "link_bonus",
      )!;
      expect(
        choiceOptionPresentationLabel(choice, option, locale, cards, view),
      ).toContain(cards[1219]!.title);
      expect(
        choiceOptionPresentationLabel(choice, option, locale, cards, view),
      ).toContain("+4");
      const failure = choice.options.find(
        (o) => o.metadata?.optionKind === "final_failure",
      )!;
      expect(
        choiceOptionPresentationLabel(choice, failure, locale, cards, view),
      ).toContain(cards[644]!.title);
      const malformed = { ...option, metadata: { ...option.metadata } };
      delete malformed.metadata.amount;
      expect(() =>
        choiceOptionPresentationLabel(choice, malformed, locale, cards, view),
      ).toThrow("trace_start_reaction_presentation_missing");
      expect(choicePromptPresentationLabel(choice, locale)).toMatch(
        /Geboten|bid|mises/,
      );
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <CatalogCardPresentationsProvider value={cards}>
            <CardImagePreferenceContext.Provider
              value={{
                cardImageSourcePreference: "netgrid",
                cardLanguage: locale,
                showSetBadges: true,
              }}
            >
              <LegalActionsPanel
                cardPreview={{
                  cardDetailsById: {},
                  cardDetailRequests: { failedDetailIds: new Set(), requestCardDetail: () => {} },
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
                onAction={() => {}}
                onChoiceOption={() => {}}
                onChoiceOptions={() => {}}
                onDiscardChoiceToggle={() => {}}
                onFieldCardChoiceClear={() => {}}
                onPriorityWindowHoldEnabled={() => {}}
                enrichCard={(c) => c}
                connection="online"
                onClearContext={() => {}}
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(html).toContain(cards[1219]!.title);
      expect(markupText(html)).toContain("+4");
      expect(html).toMatch(/überlasten|overload|surcharger/);
    }
  },
);
