import { fixtureInstalled } from "../../../../tests/cards/interface-upgrade/fixture";
import { apply } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { listPublicCardViews } from "@netgrid/cards/server";
import { chronicleEventDetail } from "./model/event-detail";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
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
    for (const event of events) {
      expect(publicChronicleCardDefinitionIds(event)).not.toContain(561);
      expect(JSON.stringify(formatChronicleEvent(event, side))).not.toMatch(
        /aardvark/iu,
      );
    }
    for (const locale of ["de", "en", "fr"] as const) {
      const translate = translator(locale);
      const hidden = /aardvark|oryctérope|erdferkel/iu;
      for (const event of events) {
        const item = formatChronicleEvent(event, side, { translate });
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
          chronicleEventDetail(event, side, context, "Runner", "R1"),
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
      const item = formatChronicleEvent(event, side, { translate: t });
      expect(
        item.title.split(t("details.breakCost", { amount: 1 })),
      ).toHaveLength(2);
      expect(item.description).not.toMatch(
        /ICE-Effekt|ICE-effect|effets des glaces/iu,
      );
      expect(item.description).toContain(
        {
          de: "Runner-Hardware",
          en: "Runner hardware",
          fr: "matériel du Runner",
        }[locale],
      );
      expect(item.description).toContain("1");
      if (locale === "de")
        expect(formatChronicleEvent(event, side)).toEqual(item);
    }
  }
});
