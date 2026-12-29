import { gladiatorEncounter } from "../../../../tests/cards/gladiator-2-0/fixture";
import { addRezzedCorpRootForTest } from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  getPlayerView,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  toRunnerTurn,
  createMechanicFixtureGameAfterSetup,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { fixtureInstalled } from "../../../../tests/cards/interface-upgrade/fixture";
import { CURRENT_RULES_BASELINE, type CardInstanceId } from "@netgrid/shared";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { chronicleEventSupplement } from "./model/event-supplements";
import { chronicleEventDetail } from "./model/event-detail";
import { chronicleFaceupCorpHqDiscards } from "./model/faceup-corp-hq-discards";
import { deriveOpponentActionCues } from "../../app/action-cues";

const messages = { de, en, fr };
const normalize = (s: string) =>
  s
    .replace(/\s+/gu, " ")
    .replace(/\s+([:.;])/gu, "$1")
    .trim();
const catalog = listPublicCardViews();

function funding(credits: number) {
  let state = toRunnerTurn(
    createMechanicFixtureGameAfterSetup({
      seed: "chronicle-breaker-funding",
      baseline: CURRENT_RULES_BASELINE,
      agendaPointsToWin: 7,
    }),
  );
  const bank = fixtureInstalled(state, "private-funding", 191, "resource");
  Object.assign(state.cardInstances[bank]!, { faceup: false, rezzed: false });
  const breaker = fixtureInstalled(state, "funding-krash", 251, "program");
  const wall = "funding-wall" as CardInstanceId;
  state.corp.servers.find((s) => s.id === "hq")!.ice.push(wall);
  state.cardInstances[wall] = {
    instanceId: wall,
    definitionId: 450,
    owner: "corp",
    controller: "corp",
    zone: { side: "corp", zone: "serverIce", serverId: "hq" },
    faceup: true,
    rezzed: true,
    advancementCounters: 0,
    strengthModifier: 0,
  };
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "hq",
  );
  for (let n = 0; state.run?.phase !== "encounter_ice" && n < 8; n++) {
    const next = (["corp", "runner"] as const)
      .flatMap((side) => getLegalActions(state, side))
      .find((a) => a.type === "continue_run")!;
    state = apply(state, next.side, (a) => a.actionId === next.actionId);
  }
  state.runner.credits = credits;
  const before = state;
  const pump = apply(
    state,
    "runner",
    (a) => a.type === "pump_breaker" && a.source === breaker,
  );
  const continueAction = (s: typeof state) =>
    apply(
      s,
      "runner",
      (a) => a.payload?.runnerCostPenaltySupportContinuation === true,
    );
  const open =
    credits === 1
      ? pump
      : apply(
          continueAction(pump),
          "runner",
          (a) => a.type === "break_subroutine" && a.source === breaker,
        );
  const funded = apply(
    open,
    "runner",
    (a) => a.type === "activated_card_ability" && a.payload?.cardId === bank,
  );
  return { before, open, funded, final: continueAction(funded) };
}

it.each([1, 3])(
  "distinguishes the funding window from the actual breaker result starting at %i credits",
  (credits) => {
    const { before, open, final } = funding(credits);
    const pump = credits === 1;
    expect(open.runner.credits).toBe(1);
    expect(final.runner.credits).toBe(2);
    const replay = replayEvents(
      before,
      final.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(final));
    for (const side of ["runner", "corp"] as const) {
      const first = getPlayerView(open, side);
      const last = getPlayerView(final, side);
      const start = first.publicEvents.at(-1)!;
      const end = last.publicEvents.at(-1)!;
      expect(start.publicPayload.runnerCostPenaltySupportWindowOpened).toBe(
        true,
      );
      expect(start.publicPayload.breakerCreditsPaid).toBeUndefined();
      expect(end.publicPayload.breakerCreditsPaid).toBe(2);
      expect(getPlayerView(replay.state, side).publicEvents.slice(-3)).toEqual(
        last.publicEvents.slice(-3),
      );
      const ids = publicChronicleCardDefinitionIds(start);
      expect(ids).not.toContain(191);
      const fullIds = last.publicEvents
        .slice(-3)
        .flatMap((e) => publicChronicleCardDefinitionIds(e));
      for (const locale of ["de", "en", "fr"] as const) {
        const cards = Object.fromEntries(
          catalog
            .filter((c) => fullIds.includes(c.cardDefinitionId))
            .map((c) => [
              c.cardDefinitionId,
              { title: c.localizations?.[locale]?.title ?? c.title },
            ]),
        );
        const t = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError(e) {
            throw e;
          },
        }) as unknown as ChronicleTranslate;
        const context = { cardPresentationsById: cards };
        const entry = formatChronicleEvent(start, side, {
          ...context,
          translate: t,
        });
        const opening = {
          de: "Zahlungsfenster geöffnet",
          en: "Opened the payment window",
          fr: "Ouverture de la fenêtre de paiement",
        }[locale];
        expect(entry.title).toContain(opening);
        expect(entry.title).toContain(cards[251]!.title);
        if (!pump) {
          expect(entry.title).toContain(cards[450]!.title);
          expect(entry.title).toContain("1");
        }
        if (locale === "de")
          expect(formatChronicleEvent(start, side, context).title).toBe(
            entry.title,
          );
        const result = formatChronicleEvent(end, side, {
          ...context,
          translate: t,
        }).title;
        expect(result).not.toContain(opening);
        const outcome = pump
          ? t("event.breakerPumpedByAmount", {
              subject: "R",
              card: cards[251]!.title,
              strength: 1,
            })
          : t("event.numberedSubroutineBrokenWithBreaker", {
              subject: "R",
              number: 1,
              ice: cards[450]!.title,
              breaker: cards[251]!.title,
            });
        expect(result).toContain(outcome.slice(1));
        if (side === "corp") {
          for (const [view, event, sound] of [
            [first, start, undefined],
            [last, end, pump ? "pump" : "break_subroutine"],
          ] as const) {
            const cue = deriveOpponentActionCues({
              viewerSide: side,
              playerView: view,
              events: [event],
              translate: t,
              contextByEventId: { [event.eventId]: context },
            })[0]!;
            expect(cue.sound).toBe(sound);
            if (event === start) expect(cue.title).toBe(entry.title);
          }
        }
        const payment = normalize(
          t("event.breakerPaymentPoolOnly", { amount: 2 }),
        );
        for (const detailMode of ["simple", "medium", "full"] as const) {
          for (const events of [[start], last.publicEvents.slice(-3)]) {
            const html = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
              >
                <ChroniclePanel
                  events={events}
                  side={side}
                  cardDetailsById={{}}
                  cardPresentationsById={cards}
                  displayMode="text-card"
                  detailMode={detailMode}
                  cardLanguage={locale}
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            );
            const shown = normalize(accessibleCreditText(html));
            expect(shown.split(opening), shown).toHaveLength(2);
            const expected = normalize(outcome.slice(1)).replace(/^:\s*/u, "");
            expect(shown.split(expected), shown).toHaveLength(
              events.length === 1 ? 1 : 2,
            );
            expect(shown.split(payment), shown).toHaveLength(
              events.length === 1 ? 1 : 2,
            );
            if (events.length === 1)
              expect(shown).not.toMatch(
                /\+1|gebrochen|broken|brisée|Chiba|2 (crédits|credits)/iu,
              );
          }
        }
      }
    }
  },
);

it("binds a controlled multi-target quote and rejects a conflicting paid opening", () => {
  const { open, final } = funding(3);
  const event = getPlayerView(open, "corp").publicEvents.at(-1)!;
  const paid = getPlayerView(final, "corp").publicEvents.at(-1)!;
  const multi = {
    ...event,
    publicPayload: { ...event.publicPayload, subroutineIndexes: [0, 2] },
  };
  expect(formatChronicleEvent(multi, "corp").title).toContain(
    "Subroutinen 1, 3",
  );
  expect(() =>
    formatChronicleEvent(
      {
        ...paid,
        publicPayload: {
          ...paid.publicPayload,
          runnerCostPenaltySupportWindowOpened: true,
        },
      },
      "corp",
    ),
  ).toThrow("chronicle_breaker_funding_conflict");
});

function droppOffer() {
  const f = gladiatorEncounter({
    definitionId: 451,
    breakerDefinitionId: 231,
    credits: 20,
    rezCost: 20,
    caseId: "dropp-financing",
    configure(state, server) {
      addRezzedCorpRootForTest(state, 567, server, "crystal");
    },
  });
  const pumped = apply(
    f.encounter,
    "runner",
    (a) => a.type === "pump_breaker" && a.source === f.breaker,
  );
  const bank = fixtureInstalled(pumped, "dropp-funding", 191, "resource");
  Object.assign(pumped.cardInstances[bank]!, { faceup: false, rezzed: false });
  pumped.runner.credits = 1;
  const open = apply(
    pumped,
    "runner",
    (a) => a.type === "break_subroutine" && a.source === f.breaker,
  );
  expect(open.run?.phase).toBe("encounter_ice");
  return open;
}
it.each(["Krash", "Dropp"])(
  "does not turn a quote into a result in the standalone detail readers (%s)",
  (breaker) => {
    const open = breaker === "Krash" ? funding(1).open : droppOffer();
    const offer = getPlayerView(open, "corp").publicEvents.at(-1)!;
    expect(offer.publicPayload.runnerCostPenaltySupportWindowOpened).toBe(true);
    if (breaker === "Dropp")
      expect(offer.publicPayload).toMatchObject({
        breakerEndsRunAfterBreak: true,
        subroutineIndexes: [0, 1],
      });
    const translate = createTranslator({
      locale: "de",
      messages: de,
      namespace: "Chronicle",
      onError(e) {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const context = { translate };
    const faceupHqDiscards = chronicleFaceupCorpHqDiscards(
      offer.publicPayload,
      context,
    );
    const item = formatChronicleEvent(offer, "corp", context);
    expect(item.title).toContain("Zahlungsfenster geöffnet");
    if (breaker === "Dropp") expect(item.title).toContain("Subroutinen 1, 2");
    expect(
      chronicleEventDetail(
        offer,
        "corp",
        context,
        "Runner",
        "HQ",
        faceupHqDiscards,
      ),
    ).toBeUndefined();
    expect(
      chronicleEventSupplement(offer, structuredClone(item), context, [], {
        viewerSide: "corp",
        actorSubject: "Runner",
        faceupHqDiscards,
        replaceGenericTitle: false,
      }),
    ).toEqual(item);
  },
);
