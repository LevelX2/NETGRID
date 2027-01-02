import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildMatchPlayerOffer, createGameAfterSetup, getPlayerView, hashState } from "@netgrid/engine";
import type { ApiSidePayload, CardDefinitionId, PublicGameEvent } from "@netgrid/shared";
import { IntlProvider } from "use-intl/react";
import { createTranslator } from "use-intl";
import { describe, expect, it, vi } from "vitest";
import { markupElementTexts } from "../../test-utils/markup";
import type { AppLocale } from "../../i18n/locale";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import {
  deriveDamageImpactCues,
  deriveOpponentActionCues,
  type OpponentActionCue,
} from "../../app/action-cues";
import { successfulRunOutcomePresentationFromEvent } from "../../app/successful-run-outcome-presentation";
import type { ChronicleTranslate } from "../../app/chronicle";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import {
  CardImagePreferenceContext,
  CardTooltipSettingsContext,
} from "../cards/card-display-settings";
import { chronicleContextByEventId } from "../chronicle/ChroniclePanel";
import {
  AccessRevealModal,
  ExposeReviewModal,
  type AccessReveal,
} from "./AccessReviewModals";
import {
  accessRevealFromLatestEvent,
  exposeReviewFromLatestEvent,
  gypsyScheduleAnalyzerRevealFromPendingChoice,
  hqAgendaRevealFromLatestEvent,
  nextOpponentReveal,
  securityPurgeRevealFromLatestEvent,
} from "./access-review-derivation";
import { useMatchPresentation } from "../match-session/useMatchPresentation";
import { coreRunEnd, mixedRepaymentDamage } from "../../../../tests/fixtures/chronicle-run-damage";
import { DamageImpactOverlay } from "./DamageImpactOverlay";
import { OpponentActionOverlay } from "./OpponentActionOverlay";
import { SuccessfulRunOutcomeModal } from "./SuccessfulRunOutcomeModal";

const messages = { de, en, fr };
const view = getPlayerView(
  createGameAfterSetup({ seed: "window-language" }),
  "runner",
);
const noop = () => undefined;
// Distinct FR source titles exercise the binding even for cards without a FR printing.
const titles = {
  1003: { de: "Tresor für Notfallpläne", en: "Contingency Plans Storage Vault", fr: "Coffre des plans d’urgence" },
  500: { de: "Tagschicht", en: "Day Shift", fr: "Équipe de jour" },
  507: { de: "Nachtschicht", en: "Night Shift", fr: "Équipe de nuit" },
  406: { de: "Personalabbau", en: "Corporate Downsizing", fr: "Dégraissage de la Corpo" },
  426: { de: "Projekt Babylon", en: "Project Babylon", fr: "Projet Babylone" },
  66: { de: "Projekt Zürich", en: "Project Zurich", fr: "Projet Zurich" },
  310: { de: "Lucidrin", en: "Lucidrine", fr: "Lucidrine stimulante" },
  1101: { de: "Geständnis", en: "Confession", fr: "Aveu" },
  1197: { de: "Aufputschmittel", en: "Booster", fr: "Stimulant" },
  1277: { de: "Injektor", en: "Injector", fr: "Injecteur" },
  637: { de: "Börse am Südring", en: "South Ring Exchange", fr: "Bourse réseau" },
  330: {
    de: "Wetterleitung",
    en: "Weather-to-Finance Pipe",
    fr: "Canal météo",
  },
  428: {
    de: "Sicherheitsbereinigung",
    en: "Security Purge",
    fr: "Purge de sécurité",
  },
  526: {
    de: "Verhandlungszentrum",
    en: "Corporate Negotiating Center",
    fr: "Centre de négociation",
  },
  304: {
    de: "Netzführer",
    en: "Ice and Data’s Guide to the Net",
    fr: "Guide du réseau",
  },
  42: {
    de: "Zeitplananalysator",
    en: "Gypsy™ Schedule Analyzer",
    fr: "Analyseur de planning",
  },
};
const presentations = Object.fromEntries(
  Object.entries(titles).map(([id, title]) => [
    id,
    {
      title: title.en,
      localizations: {
        de: { title: title.de, rulesText: "" },
        fr: { title: title.fr, rulesText: "" },
      },
    },
  ]),
);
const details = Object.fromEntries(
  Object.entries(titles).map(([id, title]) => [
    id,
    {
      catalogCardId: Number(id),
      title: title.en,
      side: "corp" as const,
      type: "asset",
      subtypes: [],
      text: "",
      setId: "test",
      setName: "Test",
      collectorNumber: id,
      numeric: {},
    },
  ]),
);

function event(
  eventId: number,
  publicPayload: Record<string, unknown>,
): PublicGameEvent {
  return {
    eventId,
    type: "action",
    stateVersionBefore: eventId - 1,
    stateVersionAfter: eventId,
    publicPayload,
  };
}

function renderWindow(
  node: ReactNode,
  locale: AppLocale,
  cardLanguage: AppLocale,
) {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <CatalogCardPresentationsProvider value={presentations}>
        <CardImagePreferenceContext.Provider
          value={{
            cardImageSourcePreference: "netgrid",
            cardLanguage,
            showSetBadges: true,
          }}
        >
          <CardTooltipSettingsContext.Provider
            value={{ language: "en", mode: "enhanced", hoverOpenDelayMs: 1000 }}
          >
            {node}
          </CardTooltipSettingsContext.Provider>
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

function accessNode(reveal: AccessReveal) {
  return (
    <AccessRevealModal
      reveal={reveal}
      displayMode="placeholder"
      disabled={false}
      onAction={noop}
      onDismiss={noop}
    />
  );
}

function cueNode(cue: OpponentActionCue) {
  return (
    <OpponentActionOverlay
      cue={cue}
      queued={0}
      position={{ kind: "preset", preset: "center" }}
      cardDetailsById={details}
      displayMode="placeholder"
      cueDisplayMode="window"
      autoDismissMs={0}
      renderTitle={(item) => item.title}
      onPosition={noop}
      onDismiss={noop}
    />
  );
}

it.each(["accessFlatline", "repaymentFlatline"] as const)(
  "keeps the terminal agenda after the last damage stage (%s)", kind => {
    const { initial, result } = coreRunEnd(kind);
    expect(result.winner).toBe("corp");
    // Native engine history with a synthetic match envelope and no persisted dismissals.
    vi.stubGlobal("window", { localStorage: { getItem: () => null } });
    try {
      for (const side of ["corp", "runner"] as const) {
        const view = getPlayerView(result, side);
        const end = view.publicEvents.at(-1)!;
        const hits = deriveDamageImpactCues({
          viewerSide: side, playerView: view, events: [end],
          contextByEventId: chronicleContextByEventId([end], details, {
            cardLanguage: "en", cardPresentationsById: presentations,
          }),
        });
        expect(hits.map(hit => hit.sourceDefinitionId)).toEqual(kind === "accessFlatline" ? [310] : [310, 1277]);
        expect(hits.at(-1)?.flatline).toBe(true);
        for (const publicEvents of [view.publicEvents, [end]]) {
          const payload: ApiSidePayload = {
            matchStatus: "finished", matchId: "terminal-steal", matchVersion: result.stateVersion,
            side, isPublic: false, winner: "corp",
            opponentStatus: { side: side === "runner" ? "corp" : "runner", connected: true },
            playerView: buildMatchPlayerOffer({ ...view, publicEvents }),
            resultSummary: {
              winner: "corp", viewerOutcome: side === "runner" ? "lost" : "won",
              reason: "flatline", matchFormat: "single_game", agendaPointsToWin: 7,
              runnerAgendaPoints: (side === "runner" ? view.own : view.opponent).agendaPoints,
              corpAgendaPoints: (side === "corp" ? view.own : view.opponent).agendaPoints,
              actionCount: result.eventLog.length - initial.eventLog.length, runCount: 2,
              successfulRunCount: 2, stolenAgendaCount: 1, scoredAgendaCount: 0,
              startedAt: "2026-01-01T10:00:00Z", finishedAt: "2026-01-01T10:02:00Z",
              finalStateHash: hashState(result),
            },
          };
          function Probe({ stage }: { stage: number }) {
            const model = useMatchPresentation({
              payload, locale: "en", activeMatchIsGame: true, catalogDetailsById: {},
              pendingAccessContinuationRef: { current: null },
            });
            if (stage < hits.length && !model.currentDamageImpact) {
              model.setDamageImpactQueue(hits.slice(stage));
              return null;
            }
            expect(model.showAccessReveal).toBe(true);
            expect(model.overlayPresentation.concludingAgendaAccessAwaitingConfirmation).toBe(true);
            expect(model.showResultModal).toBe(false);
            expect(model.accessReveal).toMatchObject({
              eventId: end.eventId, outcome: { kind: "stolen" }, card: { definitionId: 1101 },
              status: { kind: "damage", damageType: kind === "accessFlatline" ? "core" : "meat" },
            });
            expect(model.accessDamageImpact).toEqual(hits[stage] ?? null);
            expect(model.standaloneDamageImpact).toBeNull();
            return <AccessRevealModal reveal={model.accessReveal!} damageImpact={model.accessDamageImpact}
              displayMode="placeholder" disabled onAction={noop} onDamageDismiss={noop} onDismiss={noop} />;
          }
          for (const language of ["de", "en", "fr"] as const) {
            for (const [stage, hit] of hits.entries()) {
              const markup = renderWindow(<Probe stage={stage} />, language, language);
              expect(markup).toContain(titles[hit.sourceDefinitionId === 310 ? 310 : 1277][language]);
              expect(markup).not.toContain(messages[language].Actions.access.confirmAgenda);
            }
            const agenda = renderWindow(<Probe stage={hits.length} />, language, language);
            expect(agenda).toContain(titles[1101][language]);
            expect(agenda).toContain(messages[language].Actions.access.confirmAgenda);
            expect(agenda).not.toContain("access-damage-stage");
          }
        }
      }
    } finally {
      vi.unstubAllGlobals();
    }
  },
);

it("keeps every agenda shown by Corporate Downsizing visible to the Runner until confirmation", () => {
  const scored = event(53, {
    actor: "corp", actionType: "score_agenda", cardDefinitionId: 406,
    hiddenZoneAction: "scored_agenda_hq_agenda_shuffle_credits_choice",
  });
  const result = {
    actor: "corp", actionType: "resolve_choice",
    hiddenZoneAction: "scored_agenda_hq_agenda_shuffle_credits",
    sourceDefinitionId: 406, sourceTitle: titles[406].en,
  };
  const shown = event(54, {
    ...result, publicRevealKind: "reveal", publicRevealDefinitionIds: "426,426,66",
    publicRevealTitles: "Project Babylon||Project Babylon||Project Zurich",
    shownCount: 3, combinedAgendaPoints: 4, gainedCredits: 8, shuffledIntoRndCount: 3,
  });
  const empty = event(54, { ...result, shownCount: 0, shuffledIntoRndCount: 0 });
  const later = event(55, { actor: "corp", actionType: "gain_credit" });
  function Probe({ events, locale }: { events: PublicGameEvent[]; locale: AppLocale }) {
    const model = useMatchPresentation({
      payload: {
        matchStatus: "active", matchId: "downsizing", matchVersion: events.at(-1)!.eventId,
        side: "runner", isPublic: false, opponentStatus: { side: "corp", connected: true },
        playerView: buildMatchPlayerOffer({ ...view, publicEvents: events }),
      },
      locale, activeMatchIsGame: true, catalogDetailsById: {},
      pendingAccessContinuationRef: { current: null },
    });
    expect(model.interactionPresentationBlocked).toBe(model.showAccessReveal);
    return model.showAccessReveal ? accessNode(model.accessReveal!) : null;
  }
  vi.stubGlobal("window", { localStorage: { getItem: () => null } });
  try {
    for (const locale of ["de", "en", "fr"] as const) {
      const render = (...events: PublicGameEvent[]) =>
        renderWindow(<Probe events={events} locale={locale} />, locale, locale);
      expect(render(scored)).toBe("");
      expect(render(scored, empty)).toBe("");
      const markup = render(scored, shown, later);
      expect(markup).toContain(titles[406][locale]);
      expect(markup).toContain(messages[locale].Actions.access.review.finishViewing);
      const captions = markupElementTexts(markup, "div", {
        name: "class", value: "exposeReviewCardText",
      });
      expect(captions).toEqual([
        titles[426][locale], titles[426][locale], titles[66][locale],
      ]);
    }
  } finally {
    vi.unstubAllGlobals();
  }
});

describe("event-window card names follow the card language", () => {
  for (const locale of ["de", "en", "fr"] as const) {
    describe.each(["de", "en", "fr"] as const)(
      `${locale} UI with %s cards`,
      (cardLanguage) => {
        it("localizes decline, trash and steal outcomes for both viewing sides", () => {
          const access = event(1, {
            actionType: "access_card",
            actor: "runner",
            cardDefinitionId: 637,
            title: titles[637].en,
            serverLabel: "Remote 4",
          });
          const title = titles[637][cardLanguage];
          const before = structuredClone(access);
          for (const viewerSide of ["runner", "corp"] as const) {
            for (const actionType of [
              "decline_trash",
              "trash_accessed_card",
              "steal_agenda",
            ] as const) {
              const outcome = event(2, {
                actionType,
                actor: "runner",
                cardDefinitionId: 637,
              });
              const reveal = accessRevealFromLatestEvent(
                access,
                details,
                [],
                viewerSide,
                [access, outcome],
              )!;
              const markup = renderWindow(
                accessNode(reveal),
                locale,
                cardLanguage,
              );
              const own = viewerSide === "runner";
              const expected =
                actionType === "decline_trash"
                  ? {
                      de: `${title} wurde nicht getrasht.`,
                      en: `${title} was not trashed.`,
                      fr: `${title} n’a pas été effacée.`,
                    }[locale]
                  : actionType === "trash_accessed_card"
                    ? {
                        de: `${own ? "Du hast" : "Der Runner hat"} ${title} getrasht.`,
                        en: `${own ? "You" : "The Runner"} trashed ${title}.`,
                        fr: `${own ? "Vous avez" : "Le Runner a"} effacé ${title}.`,
                      }[locale]
                    : {
                        de: `${own ? "Du hast" : "Der Runner hat"} die Agenda ${title} erbeutet.`,
                        en: `${own ? "You" : "The Runner"} stole the agenda ${title}.`,
                        fr: `${own ? "Vous avez" : "Le Runner a"} volé le projet ${title}.`,
                      }[locale];
              expect(markup).toContain(
                `<p class="accessRevealStatus">${expected}</p>`,
              );
              if (actionType === "steal_agenda")
                expect(markup).toContain(messages[locale].Actions.access.confirmAgenda);
              expect(reveal.card?.title).toBe(titles[637].en);
            }
          }
          expect(access).toEqual(before);
        });

        it("labels each repayment hit in the selected card language in both damage windows", () => {
          const { ended } = mixedRepaymentDamage();
          for (const viewerSide of ["corp", "runner"] as const) {
            const playerView = getPlayerView(ended, viewerSide);
            const events = playerView.publicEvents.slice(-1);
            const impacts = deriveDamageImpactCues({
              viewerSide, playerView, events,
              contextByEventId: chronicleContextByEventId(events, details, {
                cardLanguage, cardPresentationsById: presentations,
              }),
            });
            const reveal = accessRevealFromLatestEvent(
              event(4, { actionType: "access_card", cardDefinitionId: 428, title: titles[428].en }),
              details, [], "runner",
            )!;
            expect(impacts).toHaveLength(2);
            const losses = ended.runner.heap.slice(-2).map(id => ended.cardInstances[id]!.definitionId);
            expect(impacts.map(hit => hit.lostCards)).toEqual(
              viewerSide === "runner" ? losses.map(id => [id]) : [undefined, undefined],
            );
            for (const [i, id] of ([1197, 1277] as const).entries()) {
              const cue = impacts[i]!;
              expect(cue.sourceDefinitionId).toBe(id);
              const overlay = renderWindow(
                <DamageImpactOverlay cue={cue} queued={1 - i} onDismiss={noop} />, locale, cardLanguage,
              );
              const access = renderWindow(
                <AccessRevealModal reveal={reveal} damageImpact={cue} onDamageDismiss={noop}
                  displayMode="placeholder" disabled={false} onAction={noop} onDismiss={noop} />,
                locale, cardLanguage,
              );
              for (const markup of [overlay, access]) {
                expect(markup).toContain(titles[id][cardLanguage]);
                expect(markup).not.toContain(titles[id === 1197 ? 1277 : 1197][cardLanguage]);
              }
            }
          }
        });

        it("uses the actual damage source in standalone and access damage stages", () => {
          const damageEvent = event(3, {
            actionType: "access_card",
            cardDefinitionId: 637,
            title: titles[637].en,
            runnerDamageLosses: [304, 304],
            damageResolved: true,
            damageType: "net",
            damageAmount: 2,
          });
          const cue = deriveDamageImpactCues({
            viewerSide: "runner",
            playerView: view,
            events: [damageEvent],
          })[0]!;
          expect(cue.sourceDefinitionId).toBe(637);
          const standalone = renderWindow(
            <DamageImpactOverlay cue={cue} queued={0} onDismiss={noop} />,
            locale,
            cardLanguage,
          );
          expect(standalone).toContain(titles[637][cardLanguage]);
          const reveal = accessRevealFromLatestEvent(
            event(4, {
              actionType: "access_card",
              cardDefinitionId: 428,
              title: titles[428].en,
            }),
            details,
            [],
            "runner",
          )!;
          const markup = renderWindow(
            <AccessRevealModal
              reveal={reveal}
              damageImpact={cue}
              onDamageDismiss={noop}
              displayMode="placeholder"
              disabled={false}
              onAction={noop}
              onDismiss={noop}
            />,
            locale,
            cardLanguage,
          );
          const stage = markup.split('data-testid="access-damage-stage"')[1]!;
          for (const window of [standalone, stage]) {
            expect(window).toContain(messages[locale].Actions.damage.lostCards);
            expect(window.match(/class="damageLostCard"/g)).toHaveLength(2);
            expect(window).toContain(titles[304][cardLanguage]);
            expect(window).toContain(messages[locale].Catalog.sheet.expand);
            expect(window).toContain("variant=thumb");
            expect(window).not.toContain("variant=full");
          }
          expect(stage).toContain(titles[637][cardLanguage]);
          expect(stage).not.toContain(titles[428][cardLanguage]);
        });

        it("localizes a successful run source and the actual credit loss", () => {
          for (const loss of [0, 1, 4]) {
            const outcome = successfulRunOutcomePresentationFromEvent(
              event(5, {
                sourceDefinitionId: 330,
                sourceTitle: titles[330].en,
                accessReplacement: "corp_lose_credits",
                runSuccessful: true,
                accessSkipped: true,
                serverId: "hq",
                creditLoss: loss,
              }),
            )!;
            const markup = renderWindow(
              <SuccessfulRunOutcomeModal
                outcome={outcome}
                displayMode="placeholder"
                onDismiss={noop}
              />,
              locale,
              cardLanguage,
            );
            expect(markup).toContain(
              `<h2 id="successful-run-outcome-title">${titles[330][cardLanguage]}</h2>`,
            );
            expect(markup).toContain(
              {
                de: `Die Korp verliert ${loss} ${loss === 1 ? "Credit" : "Credits"}.`,
                en: `The Corp loses ${loss} ${loss === 1 ? "credit" : "credits"}.`,
                fr: `La Corpo perd ${loss} ${loss <= 1 ? "crédit" : "crédits"}.`,
              }[locale],
            );
            expect(markup).toContain(
              'data-testid="successful-run-outcome-dismiss"',
            );
          }
        });

        it("shows all stored operations in one localized confirmation", () => {
          const stored = event(6, {
            scoredAgendaHostedOperationStage: "stored",
            scoredAgendaHostedOperationHostDefinitionId: 1003,
            scoredAgendaHostedOperationCount: 2,
            scoredAgendaHostedOperationDefinitionIds: "500,507",
          });
          const shown = nextOpponentReveal([stored], [], {}, "runner")!;
          const markup = renderWindow(accessNode(shown), locale, cardLanguage);
          expect(markup).toContain(titles[1003][cardLanguage]);
          expect(markup.split(messages[locale].Actions.access.review.finishViewing)).toHaveLength(2);
          expect(markupElementTexts(markup, "div", {
            name: "class", value: "exposeReviewCardText",
          })).toEqual([titles[500][cardLanguage], titles[507][cardLanguage]]);
        });

        it("localizes source names in HQ, Security Purge and stepwise R&D reveals", () => {
          const common = {
            actor: "corp",
            publicRevealKind: "reveal",
            publicRevealDefinitionIds: "637",
            publicRevealTitles: titles[637].en,
          };
          const hq = hqAgendaRevealFromLatestEvent(
            event(6, {
              ...common,
              actionType: "resolve_choice",
              hiddenZoneAction: "corp_hq_agenda_reveal",
              sourceDefinitionId: 526,
              sourceTitle: titles[526].en,
            }),
            details,
            "runner",
          )!;
          const security = securityPurgeRevealFromLatestEvent(
            event(7, {
              ...common,
              actionType: "score_agenda",
              agendaAbility: "agenda_purge",
              sourceDefinitionId: 428,
              title: titles[428].en,
            }),
            details,
            "runner",
          )!;
          const gypsyEvent = event(8, {
            actionType: "continue_run",
            hiddenZoneAction: "gypsy_schedule_analyzer_reveal_choice_opened",
            sourceDefinitionId: 42,
            sourceTitle: titles[42].en,
          });
          const action = {
            actionId: "gypsy",
            side: "runner" as const,
            type: "resolve_choice" as const,
            label: "Choice",
            source: "runner",
            timingPoint: "access.resolve_card" as const,
            costs: [],
            targetRequirements: [],
            visibility: "private_to_actor" as const,
            expiresAtStateVersion: 8,
            payload: { choiceId: "gypsy" },
          };
          const gypsy = gypsyScheduleAnalyzerRevealFromPendingChoice(
            {
              ...view,
              stateVersion: 8,
              pendingChoice: {
                choiceId: "gypsy",
                side: "runner",
                source: "successful_run.gypsy_rd_reveal:run::8",
                kind: "select_option",
                prompt: "Reveal",
                options: [{ id: "finish", label: "Finish", value: "finish" }],
                minSelections: 1,
                maxSelections: 1,
                stateVersion: 8,
                visibility: "hidden_info_barrier",
              },
            },
            details,
            [action],
            "runner",
            [gypsyEvent],
          )!;
          for (const [reveal, id] of [
            [hq, 526],
            [security, 428],
            [gypsy, 42],
          ] as const) {
            const markup = renderWindow(
              accessNode(reveal),
              locale,
              cardLanguage,
            );
            const heading = markup
              .split('class="accessRevealHeadingText"')[1]!
              .split('class="accessRevealHeaderActions"')[0]!;
            expect(heading).toContain(titles[id][cardLanguage]);
            if (cardLanguage !== "en")
              expect(heading).not.toContain(titles[id].en);
          }
          const securityMarkup = renderWindow(
            accessNode(security),
            locale,
            cardLanguage,
          );
          expect(securityMarkup).toContain(
            {
              de: `Durch ${titles[428][cardLanguage]} getrasht`,
              en: `Trashed by ${titles[428][cardLanguage]}`,
              fr: `Effacée par ${titles[428][cardLanguage]}`,
            }[locale],
          );
        });

        it("localizes the source of exposed outer ICE", () => {
          const review = exposeReviewFromLatestEvent(
            event(9, {
              actionType: "play_event",
              actor: "runner",
              hiddenZoneAction: "v1911_expose_outermost_ice_each_data_fort",
              publicRevealKind: "expose",
              publicRevealDefinitionIds: "637",
              sourceDefinitionId: 304,
              sourceTitle: titles[304].en,
              exposedServerIds: "hq",
              exposedPositionKeys: "ice:0",
              exposedServerLabels: "HQ",
            }),
            details,
            "runner",
          )!;
          const markup = renderWindow(
            <ExposeReviewModal
              review={review}
              displayMode="placeholder"
              onDismiss={noop}
            />,
            locale,
            cardLanguage,
          );
          expect(markup).toContain(
            `<p class="eyebrow">${titles[304][cardLanguage]}</p>`,
          );
        });

        it("uses card names in ordinary action cues and trace prevention results", () => {
          const events = [
            event(10, {
              actionType: "rez_card",
              actor: "corp",
              cardDefinitionId: 637,
              title: titles[637].en,
            }),
          ];
          const translate = createTranslator({
            locale,
            messages: messages[locale],
            namespace: "Chronicle",
          }) as unknown as ChronicleTranslate;
          const contextByEventId = chronicleContextByEventId(events, details, {
            cardLanguage,
            cardPresentationsById: presentations,
          });
          const cue = deriveOpponentActionCues({
            viewerSide: "runner",
            playerView: view,
            events,
            contextByEventId,
            translate,
          })[0]!;
          expect(renderWindow(cueNode(cue), locale, cardLanguage)).toContain(
            titles[637][cardLanguage],
          );
          const trace = {
            ...cue,
            actionType: "resolve_trace",
            title: "Trace",
            traceTagOutcome: {
              pending: false as const,
              preventedTags: 1,
              tagsAdded: 0,
              preventionCardIds: [637] as CardDefinitionId[],
            },
          };
          const markup = renderWindow(cueNode(trace), locale, cardLanguage);
          expect(markup).toContain(titles[637][cardLanguage]);
        });
      },
    );
  }

  it("keeps an unexposed damage source anonymous even when the catalog has it", () => {
    const cue = deriveDamageImpactCues({
      viewerSide: "runner",
      playerView: view,
      events: [
        event(11, {
          actionType: "resolve_choice",
          sourceDefinitionId: 637,
          sourceTitle: titles[637].en,
          damageResolved: true,
          damageType: "net",
          damageAmount: 2,
        }),
      ],
    })[0]!;
    expect(cue).not.toHaveProperty("sourceDefinitionId");
    for (const locale of ["de", "en", "fr"] as const) {
      const markup = renderWindow(
        <DamageImpactOverlay cue={cue} queued={0} onDismiss={noop} />,
        locale,
        "de",
      );
      for (const title of Object.values(titles[637]))
        expect(markup).not.toContain(title);
    }
  });

  it("does not infer an unbound reveal source from its printed name", () => {
    expect(() =>
      securityPurgeRevealFromLatestEvent(
        event(12, {
          actionType: "score_agenda",
          agendaAbility: "agenda_purge",
          title: titles[428].en,
          publicRevealDefinitionIds: "637",
        }),
        details,
        "runner",
      ),
    ).toThrow("event_window_source_definition_missing");
  });
});
