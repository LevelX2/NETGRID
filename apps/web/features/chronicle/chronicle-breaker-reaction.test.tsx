import { fixtureInstalled } from "../../../../tests/cards/interface-upgrade/fixture";
import { apply } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { listPublicCardViews } from "@netgrid/cards/server";
import { chronicleEventDetail } from "./model/event-detail";
import { chronicleFaceupCorpHqDiscards } from "./model/faceup-corp-hq-discards";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  interceptedBreak,
  settleCrowbar,
  publicBreakerSteps,
  strengthAfterPump,
  respond,
  useWorm,
  wormEncounter,
} from "../../../../tests/maintenance-window/final-support/chronicle-worm.fixture";
import { projectEngineEventToPublicEvent } from "../../../server/src/event-projection";
import { spectatorEvent } from "../../../server/src/spectator-view";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { deriveOpponentActionCues } from "../../app/action-cues";

const messages = { de, en, fr };

function translator(locale: keyof typeof messages) {
  return createTranslator({
    locale,
    messages: messages[locale],
    namespace: "Chronicle",
    onError(e) {
      throw e;
    },
  }) as unknown as ChronicleTranslate;
}

it("keeps the responding card private before reveal, including a declined reaction after a paid action", () => {
  const { before } = wormEncounter();
  const paid = useWorm(before, "pump_breaker");
  const after = respond(paid, "decline");
  const second = respond(useWorm(after, "break_subroutine"), "decline");
  for (const side of ["runner", "corp", "observer"] as const) {
    const events =
      side === "observer"
        ? second.eventLog
            .slice(-4)
            .map((e) => spectatorEvent(projectEngineEventToPublicEvent(e)))
        : getPlayerView(second, side).publicEvents.slice(-4);
    const ids = events.flatMap(publicChronicleCardDefinitionIds);
    const german = presentedCards(ids, "de");
    for (const event of events) {
      expect(publicChronicleCardDefinitionIds(event)).not.toContain(561);
      expect(
        JSON.stringify(
          formatChronicleEvent(event, side, { cardPresentationsById: german }),
        ),
      ).not.toMatch(/aardvark/iu);
    }
    for (const locale of ["de", "en", "fr"] as const) {
      const translate = translator(locale);
      const cards = presentedCards(ids, locale);
      const hidden = /aardvark|oryctérope|erdferkel/iu;
      for (const event of events) {
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: cards,
        });
        expect(JSON.stringify(item)).not.toMatch(hidden);
        if (event.publicPayload.actionType === "resolve_choice") {
          expect(item.title).toContain(
            {
              de: "auf eine Reaktion verzichtet",
              en: "declined to react",
              fr: "aucune réaction",
            }[locale],
          );
          if (side === "runner") {
            const cues = deriveOpponentActionCues({
              viewerSide: side,
              playerView: getPlayerView(second, side),
              events: [event],
              contextByEventId: {
                [event.eventId]: { cardPresentationsById: cards },
              },
              translate,
            });
            expect(JSON.stringify(cues)).not.toMatch(hidden);
          }
        }
      }
      for (const detailMode of ["simple", "medium", "full"] as const) {
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={events}
              cardPresentationsById={cards}
              side={side}
              cardDetailsById={{}}
              displayMode="text-card"
              detailMode={detailMode}
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(accessibleCreditText(html)).not.toMatch(hidden);
        expect(html).not.toMatch(hidden);
      }
    }
  }
});

const normalize = (s: string) =>
  s
    .replace(/\s+/gu, " ")
    .replace(/\s+([:.;])/gu, "$1")
    .trim();
const catalog = listPublicCardViews();
function presentedCards(
  ids: ReturnType<typeof publicChronicleCardDefinitionIds>,
  locale: keyof typeof messages,
) {
  return Object.fromEntries(
    catalog
      .filter((c) => ids.includes(c.cardDefinitionId))
      .map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
  );
}

function lastEvent(
  state: ReturnType<typeof useWorm>,
  side: "runner" | "corp" | "observer",
) {
  return side === "observer"
    ? spectatorEvent(projectEngineEventToPublicEvent(state.eventLog.at(-1)!))
    : getPlayerView(state, side).publicEvents.at(-1)!;
}

it("shows only the paid attempt until the Corp responds, even in a one-event window", () => {
  const { before, wormId } = wormEncounter();
  const paid = useWorm(before, "pump_breaker");
  expect(paid.runner.credits).toBe(before.runner.credits - 3);
  expect(paid.cardInstances[wormId]!.strengthModifier ?? 0).toBe(0);
  const next = useWorm(respond(paid, "decline"), "break_subroutine");
  expect(next.runner.credits).toBe(paid.runner.credits);
  for (const [state, pump] of [
    [paid, true],
    [next, false],
  ] as const) {
    expect(state.pendingChoice?.side).toBe("corp");
    for (const side of ["runner", "corp", "observer"] as const) {
      const event = lastEvent(state, side);
      const ids = publicChronicleCardDefinitionIds(event);
      expect(ids).toContain(286);
      if (!pump) expect(ids).toContain(491);
      for (const locale of ["de", "en", "fr"] as const) {
        const translate = translator(locale);
        const cards = presentedCards(ids, locale);
        const context = { translate, cardPresentationsById: cards };
        const faceupHqDiscards = chronicleFaceupCorpHqDiscards(
          event.publicPayload,
          context,
        );
        const item = formatChronicleEvent(event, side, context);
        const wait = {
          de: "Reaktion der Korp ausstehend",
          en: "Awaiting the Corp’s response",
          fr: "En attente de la réponse de la Corpo",
        }[locale];
        const price = normalize(
          pump
            ? translate("event.breakerPaymentPoolOnly", { amount: 3 })
            : translate("event.breakerPaymentFree"),
        );
        const premature =
          /\+1|gebrochen|broken|brisé|Stärke danach|strength after|force après|aardvark/iu;
        expect(item.title).toContain(wait);
        expect(item.title).toContain(cards[286]!.title);
        if (!pump) {
          expect(item.title).toContain(cards[491]!.title);
          expect(item.title).toContain("1");
        }
        expect(JSON.stringify(item)).not.toMatch(premature);
        expect(
          chronicleEventDetail(
            event,
            side,
            context,
            "Runner",
            "R1",
            faceupHqDiscards,
          ),
        ).toBeUndefined();
        if (locale === "de")
          expect(
            formatChronicleEvent(event, side, { cardPresentationsById: cards }),
          ).toEqual(item);
        if (side === "corp") {
          const cue = deriveOpponentActionCues({
            viewerSide: side,
            playerView: getPlayerView(state, side),
            events: [event],
            translate,
            contextByEventId: { [event.eventId]: context },
          })[0]!;
          expect(cue.title).toBe(item.title);
          expect(cue.sound).toBeUndefined();
        }
        for (const detailMode of ["simple", "medium", "full"] as const) {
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
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const shown = normalize(accessibleCreditText(html));
          expect(shown.split(wait), shown).toHaveLength(2);
          expect(shown.split(price), shown).toHaveLength(2);
          expect(shown).not.toMatch(premature);
        }
      }
    }
  }
});

it("keeps the reserve debit and Crowbar overload visible during the reaction", () => {
  const { before } = wormEncounter();
  const id = fixtureInstalled(before, "crowbar", 710, "program");
  const bank = fixtureInstalled(before, "bank", 668);
  before.cardInstances[bank]!.counters = { bit: 1 };
  const paid = apply(
    before,
    "runner",
    (a) => a.type === "pump_breaker" && a.source === id,
  );
  expect(paid.runner.credits).toBe(before.runner.credits - 1);
  expect(paid.cardInstances[bank]!.counters?.bit ?? 0).toBe(0);
  const overloaded = apply(
    respond(paid, "decline"),
    "runner",
    (a) =>
      a.type === "break_subroutine" &&
      a.source === id &&
      a.costs.some((c) => c.maintenanceSourceCardId === id),
  );
  expect(overloaded.cardInstances[id]!.maintenance).toBe(true);
  expect(overloaded.runner.credits).toBe(paid.runner.credits - 1);
  for (const state of [paid, overloaded]) {
    expect(state.pendingChoice?.side).toBe("corp");
    for (const side of ["runner", "corp", "observer"] as const) {
      const event = lastEvent(state, side);
      const ids = publicChronicleCardDefinitionIds(event);
      for (const locale of ["de", "en", "fr"] as const) {
        const t = translator(locale);
        const cards = presentedCards(ids, locale);
        const item = formatChronicleEvent(event, side, {
          translate: t,
          cardPresentationsById: cards,
        });
        const breaker = cards[710]!.title;
        const expected =
          state === paid
            ? t("event.breakerPayment", {
                amount: 2,
                sources:
                  t("event.breakerPaymentSource", {
                    amount: 1,
                    source: cards[668]!.title,
                  }) +
                  " (" +
                  t("event.breakerReserveLeft", { remaining: 0 }) +
                  "), " +
                  t("event.breakerPaymentPool", { amount: 1 }),
              })
            : t("event.breakerOverloadConsequence", { breaker });
        expect(item.title).toContain(breaker);
        expect(item.title.split(expected), item.title).toHaveLength(2);
        if (state === overloaded)
          expect(item.title).toContain(
            t("event.breakerPaymentPoolOnly", { amount: 1 }),
          );
        expect(item.title).not.toMatch(/gebrochen|broken|brisé|aardvark|\+2/iu);
      }
    }
  }
});

it("includes the hardware surcharge once in the paid attempt without attributing it to the ICE", () => {
  const { before } = wormEncounter();
  fixtureInstalled(before, "trode", 344);
  const after = respond(useWorm(before, "pump_breaker"), "decline");
  const pending = useWorm(after, "break_subroutine");
  expect(pending.runner.credits).toBe(after.runner.credits - 1);
  expect(pending.pendingChoice?.side).toBe("corp");
  for (const side of ["runner", "corp", "observer"] as const) {
    const event = lastEvent(pending, side);
    expect(event.publicPayload).toMatchObject({
      breakSubroutineBaseCost: 0,
      breakSubroutineAdditionalCost: 1,
      breakerCreditsPaid: 1,
      runnerHardwareAbility: "runner_hardware_break_cost_modifier",
    });
    for (const locale of ["de", "en", "fr"] as const) {
      const t = translator(locale);
      const cards = presentedCards(
        publicChronicleCardDefinitionIds(event),
        locale,
      );
      const item = formatChronicleEvent(event, side, {
        translate: t,
        cardPresentationsById: cards,
      });
      expect(
        item.title.split(t("details.breakCost", { amount: 1 })),
      ).toHaveLength(2);
      expect(item.resultLines?.map((line) => line.text).join(" ")).not.toMatch(
        /ICE-Effekt|ICE-effect|effets des glaces/iu,
      );
      expect(item.resultLines?.[0]?.text).toContain(
        {
          de: "Runner-Hardware",
          en: "Runner hardware",
          fr: "matériel du Runner",
        }[locale],
      );
      expect(item.resultLines?.[0]?.text).toContain("1");
      expect(item.resultLines?.[1]).toMatchObject({ cardDefinitionIds: [344] });
      expect(item.resultLines?.[1]?.text).toContain(cards[344]!.title);
      expect(item.resultLines?.[1]?.text).toContain("1");
      if (locale === "de")
        expect(
          formatChronicleEvent(event, side, { cardPresentationsById: cards }),
        ).toEqual(item);
    }
  }
});

it("shows the real Runner result when only the Corp response remains in the chronicle", () => {
  const { pumped: grubb } = publicBreakerSteps(242);
  const { continued: broken } = publicBreakerSteps(710);
  const { continued: pending } = publicBreakerSteps(710, true);
  const { after: deep } = strengthAfterPump(664, true);
  const { after: worm } = strengthAfterPump(286, true);
  for (const [state, id, sound, amount, strength] of [
    [grubb, 242, "pump", 1, 1],
    [deep, 664, "pump", 3, 6],
    [worm, 286, "pump", 1, 4],
    [broken!, 710, "break_subroutine"],
    [pending!, 710, undefined],
  ] as const) {
    for (const side of ["runner", "corp", "observer"] as const) {
      const event = lastEvent(state, side);
      const ids = publicChronicleCardDefinitionIds(event);
      expect(ids).toContain(id);
      expect(ids).not.toContain(561);
      expect(ids).not.toContain(1037);
      if (id === 710) expect(ids).toContain(491);
      for (const locale of ["de", "en", "fr"] as const) {
        const translate = translator(locale);
        const cards = presentedCards(ids, locale);
        const context = { cardPresentationsById: cards };
        const item = formatChronicleEvent(event, side, {
          ...context,
          translate,
        });
        expect(item.actor).toBe("corp");
        expect(item.title).toContain(cards[id]!.title);
        expect(item.title).not.toMatch(
          /credit|crédit|aardvark|power spike|Kostenfrei|Sans frais|Free of charge/iu,
        );
        if (locale === "de")
          expect(formatChronicleEvent(event, side, context)).toEqual(item);
        if (id === 710) {
          expect(item.title).toContain(cards[491]!.title);
          expect(item.title).toContain("1");
          if (sound) {
            expect(item.title).toMatch(/bricht|breaks|neutralise/iu);
          } else {
            expect(item.title).not.toMatch(/bricht|breaks|neutralise/iu);
            expect(item.title).toMatch(
              /erneut reagieren|respond again|réagir à nouveau/iu,
            );
          }
        } else {
          expect(item.title).toContain("+" + amount);
          expect(item.title).toContain(
            { de: "Stärke ", en: "strength ", fr: "force de " }[locale] +
              strength,
          );
          expect(item.title).toMatch(
            id === 242
              ? /Runende|end of the run|fin du piratage/iu
              : /Begegnung|encounter|rencontre/iu,
          );
        }
        if (side === "runner") {
          const cue = deriveOpponentActionCues({
            viewerSide: side,
            playerView: getPlayerView(state, side),
            events: [event],
            translate,
            contextByEventId: { [event.eventId]: context },
          })[0]!;
          expect(cue.title).toBe(item.title);
          expect(cue.sound).toBe(sound);
        }
        for (const detailMode of ["simple", "medium", "full"] as const) {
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
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const shown = normalize(accessibleCreditText(html));
          const result = normalize(
            item.title.slice(item.title.indexOf(". ") + 2),
          );
          expect(shown.split(result), shown).toHaveLength(2);
          expect(shown).not.toMatch(/aardvark|power spike|credit|crédit/iu);
        }
      }
    }
  }
});

it("reports both actual Bastion targets once and requires the public result and names", () => {
  const { before, wallId } = wormEncounter({
    matchId: "chronicle-two-breaks",
    extraBreaker: 710,
  });
  before.cardInstances[wallId]!.definitionId = 635;
  const paid = apply(
    before,
    "runner",
    (a) =>
      a.type === "pump_breaker" &&
      before.cardInstances[String(a.source)]?.definitionId === 710,
  );
  const attempt = apply(
    respond(paid, "decline"),
    "runner",
    (a) =>
      a.type === "break_subroutine" &&
      a.costs.some((c) => !!c.maintenanceSourceCardId),
  );
  const after = respond(attempt, "decline");
  expect(after.run!.brokenSubroutineIndexes).toEqual([0, 1]);
  for (const side of ["corp", "runner", "observer"] as const) {
    const event = lastEvent(after, side);
    const ids = publicChronicleCardDefinitionIds(event);
    for (const locale of ["de", "en", "fr"] as const) {
      const cards = presentedCards(ids, locale);
      const context = {
        cardPresentationsById: cards,
        translate: translator(locale),
      };
      const item = formatChronicleEvent(event, side, context);
      expect(item.title.split("1, 2")).toHaveLength(2);
      expect(item.title).toContain(cards[635]!.title);
      expect(item.title).toContain(cards[710]!.title);
      expect(item.title).toMatch(/Subroutinen|subroutines|routines/iu);
      const missing = structuredClone(event);
      delete missing.publicPayload.resumedBreaker;
      expect(() => formatChronicleEvent(missing, side, context)).toThrow(
        "chronicle_breaker_continuation_missing",
      );
      delete cards[635];
      expect(() => formatChronicleEvent(event, side, context)).toThrow(
        "chronicle_breaker_continuation_target_missing",
      );
      delete cards[710];
      expect(() => formatChronicleEvent(event, side, context)).toThrow(
        "chronicle_breaker_continuation_source_missing",
      );
    }
  }
});

it("separates a canceled attempt from a pending or actual trash in every view", () => {
  const ordinary = interceptedBreak(286);
  const multiple = interceptedBreak(710);
  const fixture = () =>
    wormEncounter({
      matchId: "chronicle-rez",
      extraBreaker: 710,
      protection: true,
    }).before;
  const protectedRun = settleCrowbar(fixture(), true);
  const passed = settleCrowbar(fixture(), false);
  for (const [state, stage] of [
    [ordinary.end, "single"],
    [multiple.end, "multiple"],
    [protectedRun.revealed, "pending"],
    [protectedRun.decision, "target"],
    [protectedRun.end, "protected"],
    [passed.end, "passed"],
  ] as const) {
    const rez =
      stage === "pending" || stage === "single" || stage === "multiple";
    for (const side of ["corp", "runner", "observer"] as const) {
      const event = lastEvent(state, side);
      for (const locale of ["de", "en", "fr"] as const) {
        const cards = presentedCards(
          publicChronicleCardDefinitionIds(event),
          locale,
        );
        const context = { cardPresentationsById: cards };
        const translate = translator(locale);
        const item = formatChronicleEvent(event, side, {
          ...context,
          translate,
        });
        const title = normalize(item.title);
        expect(item.actor).toBe(rez ? "corp" : "runner");
        expect(title).toContain(cards[561]!.title);
        expect(title).toContain(cards[stage === "single" ? 286 : 710]!.title);
        if (locale === "de")
          expect(formatChronicleEvent(event, side, context)).toEqual(item);
        if (rez) {
          expect(title).toMatch(/0 (?:credit|crédit)s/iu);
          expect(title).toMatch(/abgebrochen|canceled|annul/iu);
          expect(item.cardDefinitionId).toBe(561);
          if (stage === "pending") {
            expect(title).toMatch(/Verstärkung|boost|renforcement/iu);
            expect(title).toMatch(/kann|may|peut/iu);
            expect(title).not.toMatch(/getrasht|was trashed|a été effacé/iu);
          } else {
            expect(title).toContain(
              cards[stage === "single" ? 491 : 635]!.title,
            );
            expect(title).toContain(stage === "single" ? "1" : "1, 2");
            expect(title).toMatch(/getrasht|was trashed|a été effacé/iu);
          }
        } else if (stage === "passed") {
          expect(title).toMatch(/verzicht|declined|renonc/iu);
          expect(title).toMatch(/getrasht|was trashed|a été effacé/iu);
        } else {
          expect(title).toContain(cards[398]!.title);
          if (stage === "protected" && locale === "fr")
            expect(title).toContain(
              "La carte Assurance parapluie a été effacée.",
            );
          if (stage === "target") {
            expect(title).toMatch(/wähl|select|chois/iu);
            expect(title).not.toMatch(/getrasht|was trashed|a été effacé/iu);
          } else {
            expect(title).toMatch(/geschützt|protected|protégé/iu);
            expect(title).toMatch(/getrasht|was trashed|a été effacé/iu);
          }
        }
        if (side !== "observer") {
          const cue = deriveOpponentActionCues({
            viewerSide: side,
            includeOwnActions: side === item.actor,
            playerView: getPlayerView(state, side),
            events: [event],
            translate,
            contextByEventId: { [event.eventId]: context },
          })[0]!;
          expect(cue.title).toBe(item.title);
          if (rez) expect(cue.sound).toBe("rez_card");
        }
        for (const detailMode of ["simple", "medium", "full"] as const) {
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
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const shown = normalize(accessibleCreditText(html));
          expect(shown.split(title), shown).toHaveLength(2);
          expect(
            shown.match(/\b0\s*(?:credit|crédit)s?/giu) ?? [],
          ).toHaveLength(rez ? 1 : 0);
          if (stage === "protected")
            expect(
              shown.match(/getrasht|was trashed|a été effacé/giu),
            ).toHaveLength(1);
        }
      }
    }
  }
});

it("keeps the original payment, rez, protection choice and consumed source distinct together", () => {
  const { before } = wormEncounter({
    matchId: "chronicle-protected",
    extraBreaker: 710,
    protection: true,
  });
  const { end } = settleCrowbar(before, true);
  const events = getPlayerView(end, "runner").publicEvents.slice(-4);
  const cards = presentedCards(
    events.flatMap(publicChronicleCardDefinitionIds),
    "de",
  );
  const translate = translator("de");
  const context = { cardPresentationsById: cards, translate };
  const rez = events[1]!;
  const title = formatChronicleEvent(rez, "runner", context).title;
  expect(title).toContain("Erdferkel in Remote 1 für 0 Credits gerezzt");
  const html = renderToStaticMarkup(
    <IntlProvider locale="de" messages={de} timeZone="UTC">
      <ChroniclePanel
        events={events}
        side="runner"
        cardDetailsById={{}}
        cardPresentationsById={cards}
        displayMode="text-card"
        detailMode="simple"
        cardLanguage="de"
        onFocusCard={() => {}}
      />
    </IntlProvider>,
  );
  const text = normalize(accessibleCreditText(html));
  expect(text.split(normalize(title)), text).toHaveLength(2);
  expect(text.match(/\b\d+\s*Credits?/gu), text).toHaveLength(2);
  expect(text.split(cards[398]!.title + " wurde getrasht."), text).toHaveLength(
    2,
  );
  expect(text).not.toContain("Brechstange wurde getrasht");
  expect(text).toContain("geschützt");
  expect(text).toContain("wählen");
  for (const key of [
    "rezCostPaid",
    "canceledBreaker",
    "trashPreventionCauseDefinitionId",
    "trashPreventionTargetDefinitionIds",
  ]) {
    const incomplete = structuredClone(rez);
    delete incomplete.publicPayload[key];
    expect(() => formatChronicleEvent(incomplete, "runner", context)).toThrow(
      /chronicle_breaker_(rez_missing|trash_unbound)/u,
    );
  }
  for (const id of [561, 710]) {
    const incomplete = { ...cards };
    delete incomplete[id];
    expect(() =>
      formatChronicleEvent(rez, "runner", {
        ...context,
        cardPresentationsById: incomplete,
      }),
    ).toThrow();
  }
});
