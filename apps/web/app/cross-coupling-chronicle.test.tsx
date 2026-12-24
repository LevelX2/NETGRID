import { buildMatchPlayerOffer, getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  main,
  start,
  swap,
  choose,
  fort,
} from "../../../tests/maintenance-window/cross-coupling/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { LegalActionsPanel } from "../features/actions/LegalActionsPanel";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders native and numbered target pairs and the actual chronicle in %s from both sides",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const setup = main({ copies: 2, other: [491, 655] });
    const hidden = setup.otherIds[1]!;
    Object.assign(setup.state.cardInstances[hidden]!, {
      rezzed: false,
      faceup: false,
    });
    const f = start(setup);
    const title = presentations[709]!.title;
    const incomingName = presentations[491]!.title,
      outgoingName = presentations[622]!.title;
    const native = getPlayerView(f.state, "corp");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const choice = view.pendingChoice!;
      const swaps = choice.options.filter(
        (o) => o.metadata?.optionKind === "swap_rezzed_ice_between_forts_at_run_start",
      );
      expect(new Set(swaps.map((o) => o.metadata?.sourceCardInstanceId))).toEqual(new Set(f.sourceIds));
      for (const option of swaps) {
        expect(option.metadata).toMatchObject({
          targetCardInstanceId: f.otherIds[0],
          sourceServerId: f.originId,
          sourceIcePosition: 0,
          exchangedCardInstanceId: f.localIds[0],
          targetServerId: f.targetId,
          targetIcePosition: 0,
          creditCost: 1,
        });
        expect(option.metadata?.sourceRootPosition).toBe(fort(f.state, f.targetId).root.indexOf(option.metadata!.sourceCardInstanceId!));
      }
      const labels = swaps.map((o) =>
        choiceOptionPresentationLabel(choice, o, locale, presentations),
      );
      expect(labels).toHaveLength(2);
      expect(new Set(labels).size).toBe(2);
      for (const label of labels) {
        expect(label).toContain(title);
        expect(label).toContain(incomingName);
        expect(label).toContain(outgoingName);
        expect(label.match(/ICE 1/g)).toHaveLength(2);
        expect(label).toMatch(/\b1 (?:Credit|credit|crédit)s?\b/);
        expect(label).not.toMatch(/ice_move_|undefined/);
      }
      expect(
        choicePromptPresentationLabel(choice, locale, presentations),
      ).toMatch(/Effekt|effect|effet/);
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <CatalogCardPresentationsProvider value={presentations}>
            <CardImagePreferenceContext.Provider
              value={{
                cardLanguage: locale,
                cardImageSourcePreference: "netgrid",
                showSetBadges: true,
              }}
            >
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
                onAction={() => {}}
                onChoiceOption={() => {}}
                onChoiceOptions={() => {}}
                onDiscardChoiceToggle={() => {}}
                onFieldCardChoiceClear={() => {}}
                onPriorityWindowHoldEnabled={() => {}}
                enrichCard={(card) => card}
                connection="online"
                onClearContext={() => {}}
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(html).toContain(title);
      expect(html).toContain(incomingName);
      expect(html).toContain(outgoingName);
      expect(html).not.toContain(hidden);
      expect(html).not.toContain("ice_move_");
    }
    const paid = choose(f.state, swap(f.state, f.sourceIds[1], f.otherIds[0], f.localIds[0]).id);
    expect(paid.corp.credits).toBe(f.state.corp.credits - 1);
    expect(fort(paid, f.targetId).ice[0]).toBe(f.otherIds[0]);
    expect(fort(paid, f.originId).ice[0]).toBe(f.localIds[0]);
    expect(fort(paid, f.originId).ice).toContain(hidden);
    const declined = choose(f.state, "pass");
    expect(declined.corp.credits).toBe(f.state.corp.credits);
    expect(fort(declined, f.targetId).ice[0]).toBe(f.localIds[0]);
    expect(fort(declined, f.originId).ice[0]).toBe(f.otherIds[0]);
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    for (const [kind, state] of [
      ["offered", f.state],
      ["paid", paid],
      ["declined", declined],
    ] as const) {
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(publicChronicleCardDefinitionIds(event)).toContain(709);
        expect(publicChronicleCardDefinitionIds(event)).not.toContain(655);
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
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
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html, kind + ":" + side + ":" + item.title).toContain(title);
        expect(html).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
        );
        expect(html).not.toContain(hidden);
        if (kind === "paid") {
          expect(event.publicPayload).toMatchObject({
            targetDefinitionId: 491,
            exchangedDefinitionId: 622,
            sourceDefinitionId: 709,
            sourceIceIndex: 0,
            targetIceIndex: 0,
            creditCost: 1,
          });
          expect(item.title).toContain(incomingName);
          expect(item.title).toContain(outgoingName);
          expect(item.title).toMatch(/dauerhaft|permanently|définitivement/);
          expect(item.title).toMatch(/\b1 (?:Credit|credit|crédit)s?\b/);
          expect(html).toContain(incomingName);
          expect(html).toContain(outgoingName);
        } else if (kind === "declined") {
          expect(item.title).toMatch(/verzichtet|declined|renoncé/);
        } else {
          expect([item.title, item.description].join(" ")).toMatch(
            /Tausch|swap|échange/,
          );
        }
      }
    }
  },
);
