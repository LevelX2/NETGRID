import { withChroniclePresentationForTest } from "../../../tests/fixtures/chronicle-presentation";
import { listPublicCardViews } from "@netgrid/cards/server";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { scoreCorpAgendaForTest } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl/core";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  fixture,
  start,
  advance,
  choose,
  assertReplay,
} from "../../../tests/maintenance-window/an-open-tab/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { deriveEventPresentation } from "./action-cues";
import { CardChoicePanel } from "../features/actions/CardChoicePanel";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import {
  formatChronicleEvent,
  shouldSuppressChronicleEventItem,
  type ChronicleTranslate,
} from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

vi.mock("react-dom", async (original) => ({
  ...(await original<typeof import("react-dom")>()),
  createPortal: (children: unknown) => children,
}));
beforeEach(() => vi.stubGlobal("document", { body: {} }));
afterEach(() => vi.unstubAllGlobals());
const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders native and numbered choices and every outcome in %s from both sides",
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
    const before = fixture(2, true);
    const opened = advance(start(before));
    const native = getPlayerView(opened, "runner");
    for (const view of [native, buildMatchPlayerOffer(native)]) {
      const choice = view.pendingChoice!;
      const take = choice.options.find((o) => o.metadata?.tagAmount === 1 && o.metadata?.creditAmount === 4)!;
      const decline = choice.options.find((o) => o.id !== take.id)!;
      const takeLabel = choiceOptionPresentationLabel(choice, take, locale, cards, view);
      const declineLabel = choiceOptionPresentationLabel(choice, decline, locale, cards, view);
      expect(takeLabel).toMatch(/1.*(Tag|tag|marque)/i);
      expect(takeLabel).toMatch(/4.*(Credit|credit|crédit)/i);
      expect(declineLabel).not.toBe(takeLabel);
      expect(declineLabel).not.toMatch(/4.*(Credit|credit|crédit)/i);
      expect(choicePromptPresentationLabel(choice, locale)).not.toMatch(
        /missing/,
      );
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
          onError={(e) => {
            throw e;
          }}
        >
          <CatalogCardPresentationsProvider value={cards}>
            <CardImagePreferenceContext.Provider
              value={{
                cardImageSourcePreference: "netgrid",
                cardLanguage: locale,
                showSetBadges: false,
              }}
            >
              <CardChoicePanel
                choice={choice}
                action={
                  view.legalActions.find((a) => a.type === "resolve_choice")!
                }
                view={view}
                disabled={false}
                highlighted={false}
                enrichCard={(card) => card}
                onChoiceOptions={() => {}}
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(html).toContain(cards[734]!.title);
      expect(html).toContain("4");
      expect(html).not.toMatch(/missing choice/);
    }
    const declined = choose(opened, "decline");
    const pending = choose(opened, "take_tags");
    const prevention = pending.pendingChoice!.options.find(
      (o) => o.metadata?.optionKind === "prevent_tag",
    )!;
    const avoided = choose(pending, prevention.id);
    const received = choose(avoided, "take_tags");
    for (const unresolved of [opened, declined, pending, avoided]) {
      expect(unresolved.runner.tags).toBe(before.runner.tags);
      expect(unresolved.runner.credits).toBe(before.runner.credits);
    }
    expect(received.runner.tags).toBe(before.runner.tags + 1);
    expect(received.runner.credits).toBe(before.runner.credits + 4);
    expect(opened.pendingChoice?.sourceCardInstanceId).toBeDefined();
    expect(avoided.pendingChoice?.sourceCardInstanceId).not.toBe(opened.pendingChoice?.sourceCardInstanceId);
    expect(avoided.pendingChoice?.sourceCardDefinitionId).toBe(734);
    const cases = [opened, declined, pending, avoided, received].map(
      (state) => ({
        before,
        state,
        reaction: false,
      }),
    );
    for (const mode of ["resolved", "replacement", "lethal"] as const) {
      const reactionBefore = fixture();
      addRezzedCorpRootForTest(reactionBefore, 724, "r1", "tag_reaction");
      scoreCorpAgendaForTest(reactionBefore, 724);
      if (mode === "replacement")
        reactionBefore.eventModificationHarness = {
          damageReplacement: {
            side: "runner",
            tagAmount: 1,
            sourceLabel: "tag_replacement",
          },
        };
      if (mode === "lethal")
        for (const id of reactionBefore.runner.grip.splice(1)) {
          reactionBefore.runner.stack.push(id);
          reactionBefore.cardInstances[id]!.zone = {
            side: "runner",
            zone: "stack",
          };
        }
      const state = choose(advance(start(reactionBefore)), "take_tags");
      expect(state.runner.credits).toBe(
        reactionBefore.runner.credits + (mode === "resolved" ? 4 : 0),
      );
      if (mode === "lethal") expect(state.winner).toBe("corp");
      if (mode === "replacement") expect(state.replacementWindow).toBeDefined();
      cases.push({ before: reactionBefore, state, reaction: true });
    }
    for (const { before, state, reaction } of cases) {
      if (locale === "de") assertReplay(before, state);
      const p = state.eventLog.at(-1)!.publicPayload;
      for (const side of ["runner", "corp"] as const) {
        const view = getPlayerView(state, side);
        const events = view.publicEvents.slice(before.eventLog.length);
        const event = events.at(-1)!;
        const payload = event.publicPayload;
        expect(payload.tagCreditSourceDefinitionId ?? payload.tagCreditOpenedSourceDefinitionId).toBe(734);
        if (state === received) {
          expect(payload.tagCreditStatus).toBe("received");
          expect(payload.tagCreditReceivedTags).toBe(1);
          expect(payload.tagCreditGainedCredits).toBe(4);
        }
        if (state === avoided) {
          expect(payload.tagCreditStatus).toBe("avoided");
          expect(payload.tagCreditGainedCredits).toBe(0);
        }
        expect(withChroniclePresentationForTest(event, presentation => shouldSuppressChronicleEventItem(presentation.event, undefined, presentation.item.hasProjectedOutcome))).toBe(false);
        const title = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: cards,
          turnSide: "runner",
          omitTurnActorPrefix: true,
        }).title;
        const status = String(p.tagCreditStatus ?? "opened");
        const expected = translate(`details.tagCredit_${status}`, {
          source: cards[734]!.title,
          tags: Number(p.tagCreditReceivedTags ?? p.tagCreditOfferedTags ?? 0),
          credits: Number(
            p.tagCreditGainedCredits ?? p.tagCreditOfferedCredits ?? 0,
          ),
        });
        expect(title).toContain(expected);
        const input = {
          viewerSide: side, playerView: view, events: view.publicEvents, translate,
          lastPresentedEventId: view.publicEvents.at(-2)!.eventId,
          contextByEventId: { [event.eventId]: { cardPresentationsById: cards } },
        };
        const options = { matchEnded: !!state.winner, actionCuesEnabled: true };
        for (const includeOwnCreditChanges of [true, false]) {
          const { cues, damageImpacts, actionSound } = deriveEventPresentation(
            { ...input, includeOwnCreditChanges }, options,
          );
          const tags = cues.filter(cue => cue.presentationKind === "tag_gain");
          expect(cues.some(cue => cue.sound === "gain_tag")).toBe(false);
          expect(actionSound(event)?.sound === "gain_tag").toBe(!!payload.tagsAdded);
          expect(tags).toHaveLength(payload.tagsAdded && !state.winner ? 1 : 0);
          if (tags.length) {
            expect(tags[0]).toMatchObject({
              presentationKind: "tag_gain", iconBadge: "+1", visibility: "public",
            });
            if (status === "received") {
              expect(cues).toHaveLength(1);
              expect(tags[0]!.title).toContain(expected);
              expect(tags[0]!.cardDefinitionId).toBe(734);
            }
          }
          if (state === received && locale === "de") {
            const result = deriveEventPresentation({
              viewerSide: side, playerView: view, events: [event], includeOwnCreditChanges,
              contextByEventId: input.contextByEventId,
            }, options);
            expect(result.cues).toMatchObject([{
              presentationKind: "tag_gain", iconBadge: "+1", cardDefinitionId: 734,
            }]);
            expect(result.actionSound(event)).toEqual({ sound: "gain_tag", soundCount: 1 });
            expect(result.cues[0]?.title).toContain(expected);
          }
          if (reaction && !state.replacementWindow)
            expect(damageImpacts).toMatchObject([{ sourceDefinitionId: 724, amount: 2 }]);
          if (state.replacementWindow) expect(damageImpacts).toEqual([]);
        }
        const repeated = deriveEventPresentation(
          { ...input, lastPresentedEventId: event.eventId }, options,
        );
        expect(repeated.cues).toEqual([]);
        expect(repeated.damageImpacts).toEqual([]);
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
            onError={(e) => {
              throw e;
            }}
          >
            <ChroniclePanel
              events={events}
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
        expect(html).toContain(cards[734]!.title);
        if (reaction) expect(html).toContain(cards[724]!.title);
        expect(html).not.toMatch(/Aktion ausgeführt|Action resolved|missing/);
        const privateTitles = state.corp.hq.map(
          (id) => cards[state.cardInstances[id]!.definitionId]!.title,
        );
        for (const hidden of privateTitles) expect(html).not.toContain(hidden);
      }
    }
  },
);
