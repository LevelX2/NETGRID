import type { PublicGameEvent, Side } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";

import {
  formatChronicleEffectItems,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
import type { AppLocale } from "../../i18n/locale";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { accessibleCreditMarkup } from "../../test-utils/credit-markup";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const creditTitles = {
  de: "1 Credit erhalten.",
  en: "Gained 1 credit.",
  fr: "1 crédit gagné.",
};
const sides = ["corp", "runner"] as const;

function event(
  actionType: string,
  actor: Side | undefined,
  payload: Record<string, unknown> = {},
  eventId = 1,
): PublicGameEvent {
  return {
    eventId,
    type: actionType,
    stateVersionBefore: eventId,
    stateVersionAfter: eventId + 1,
    publicPayload: { actionType, ...(actor ? { actor } : {}), ...payload },
  };
}

function translate(locale: AppLocale): ChronicleTranslate {
  return createTranslator({
    locale,
    messages: messages[locale],
    namespace: "Chronicle",
  }) as unknown as ChronicleTranslate;
}

describe.each(["de", "en", "fr"] as const)(
  "chronicle actor prefixes in %s",
  (locale) => {
    const t = translate(locale);

    it("omits turn-side labels for human and AI actions from either perspective", () => {
      for (const actor of sides) {
        for (const viewer of sides) {
          for (const isAi of [false, true]) {
            const entry = event("gain_credit", actor, {
              gainedCredits: 1,
              ...(isAi ? { aiReasonCode: "economy" } : {}),
            });
            // Synthetic events: preserve only the factual actor, action and gain
            // bindings when shortening the visible actor prefix.
            const facts = () => ({
              eventId: entry.eventId,
              before: entry.stateVersionBefore,
              after: entry.stateVersionAfter,
              actor: entry.publicPayload.actor,
              action: entry.publicPayload.actionType,
              credits: entry.publicPayload.gainedCredits,
              aiReason: entry.publicPayload.aiReasonCode,
            });
            const original = facts();
            const context = { translate: t, turnSide: actor };
            const full = formatChronicleEvent(entry, viewer, context);
            const compact = formatChronicleEvent(entry, viewer, {
              ...context,
              omitTurnActorPrefix: true,
            });

            expect(compact.title).toBe(creditTitles[locale]);
            expect(full.cardTitle).toBeUndefined();
            expect(compact.cardTitle).toBeUndefined();
            expect(full.title).not.toBe(compact.title);
            expect(compact.actor).toBe(actor);
            expect(compact.visibility).toBe(full.visibility);
            expect(facts()).toEqual(original);
          }
        }
      }
    });

    it("retains labels for actions of the other side, including your own", () => {
      for (const actor of sides) {
        for (const viewer of sides) {
          for (const isAi of [false, true]) {
            const entry = event("gain_credit", actor, {
              gainedCredits: 1,
              ...(isAi ? { aiReasonCode: "economy" } : {}),
            });
            const turnSide: Side = actor === "corp" ? "runner" : "corp";
            const context = { translate: t, turnSide };
            const full = formatChronicleEvent(entry, viewer, context);
            const compact = formatChronicleEvent(entry, viewer, {
              ...context,
              omitTurnActorPrefix: true,
            });

            expect(compact).toEqual(full);
            expect(compact.title).not.toBe(creditTitles[locale]);
          }
        }
      }
    });

    it("keeps setup, unknown turn context and standalone presentation explicit", () => {
      const entries = [
        event("resolve_choice", "runner", {
          setupStep: "mulligan",
          setupSide: "runner",
          setupDecision: "keep",
        }),
        event("gain_credit", undefined, { gainedCredits: 1 }),
      ];
      for (const entry of entries) {
        expect(
          formatChronicleEvent(entry, "runner", {
            translate: t,
            turnSide: "runner",
            omitTurnActorPrefix: true,
          }),
        ).toEqual(
          formatChronicleEvent(entry, "runner", {
            translate: t,
            turnSide: "runner",
          }),
        );
      }

      const credit = event("gain_credit", "runner", { gainedCredits: 1 });
      const full = formatChronicleEvent(credit, "runner", { translate: t });
      expect(
        formatChronicleEvent(credit, "runner", {
          translate: t,
          omitTurnActorPrefix: true,
        }),
      ).toEqual(full);
      expect(
        formatChronicleEvent(credit, "runner", {
          translate: t,
          turnSide: "runner",
        }),
      ).toEqual(full);
    });

    it("keeps a supplied title even when it matches the wording for an unknown card", () => {
      const title = t("card.unknown");
      const entry = event("trigger_ability", "runner", { sourceTitle: title });
      expect(formatChronicleEvent(entry, "runner", { translate: t }).cardTitle).toBe(title);
    });

    it("shortens an ability title exactly once when its card name starts like the actor", () => {
      // Synthetic name. In German the first word of the shortened line is
      // part of the name itself and must survive the removal of the subject.
      const card = `${t("actor.you")}: Signal`;
      const entry = event("trigger_ability", "runner", { sourceTitle: card });
      const expected = {
        de: `${card} genutzt.`,
        en: `Used ${card}.`,
        fr: `Capacité de ${card} utilisée.`,
      }[locale];
      for (const viewer of sides) {
        const context = { translate: t, turnSide: "runner" as const };
        const full = formatChronicleEvent(entry, viewer, context);
        const compact = formatChronicleEvent(entry, viewer, {
          ...context,
          omitTurnActorPrefix: true,
        });
        expect(full.title).toBe(t("event.abilityUsed", {
          subject: t(viewer === "runner" ? "actor.you" : "actor.runner"), card,
        }));
        expect(compact.title).toBe(expected);
      }
    });

    it("shortens detail titles without changing embedded card names", () => {
      const entry = event("activated_card_ability", "runner", {
        title: "Du: Signal",
        cardDefinitionId: 421,
        cardImplementationAbility: "activated",
        resolvedEffects: [{
          effectId: 0,
          kind: "take_hosted_credits",
          visibility: "public",
          side: "runner",
          amount: 2,
          remainingCounters: 3,
          sourceDefinitionId: 421,
          sourceTitle: "Du: Signal",
          reason: "card_resolver",
        }],
      });
      const compact = formatChronicleEvent(entry, "runner", {
        translate: t,
        turnSide: "runner",
        omitTurnActorPrefix: true,
      });
      expect(compact.title).toContain("Du: Signal");
      expect(compact.title).not.toMatch(/^(?:Du|You|Vous)[\s:]/u);
      expect(compact.title).toContain("2");
    });

    it.each(sides)(
      "renders an archived Runner turn and its Corp response for viewer %s",
      (viewer) => {
        const events = [
          event("gain_credit", "runner", {
            gainedCredits: 1,
            aiReasonCode: "economy",
          }),
          event("start_run", "runner", { serverLabel: "HQ" }, 2),
          event(
            "rez_ice",
            "corp",
            { title: "Wall of Static", aiReasonCode: "defend" },
            3,
          ),
        ].map((entry) => ({
          ...entry,
          publicPayload: {
            ...entry.publicPayload,
            chronicleTurnSide: "runner",
            chronicleTurnNumber: 7,
          },
        }));
        const before = structuredClone(events);
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={events}
              side={viewer}
              cardDetailsById={{}}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const expectedCorpTitle = formatChronicleEvent(events[2]!, viewer, {
          translate: t,
        }).title;
        const titleMarkup = (title: string) =>
          renderToStaticMarkup(<strong>{title}</strong>);

        expect(accessibleCreditMarkup(html)).toContain(
          titleMarkup(creditTitles[locale]),
        );
        expect(html).toContain(titleMarkup(expectedCorpTitle));
        expect(html).toContain("chronicleGroup run");
        expect(events).toEqual(before);
      },
    );

    it("keeps the affected side explicit in automatic effects", () => {
      const entry = event("gain_credit", "corp", {
        gainedCredits: 1,
        resolvedEffects: [
          {
            effectId: 0,
            kind: "damage",
            visibility: "public",
            side: "runner",
            amount: 1,
            damageType: "net",
          },
        ],
      });
      const action = formatChronicleEvent(entry, "corp", {
        translate: t,
        turnSide: "corp",
        omitTurnActorPrefix: true,
      });
      const [effect] = formatChronicleEffectItems(entry, "corp", undefined, t);

      expect(action.title).toBe(creditTitles[locale]);
      expect(effect?.actor).toBe("runner");
      expect(effect?.title).toContain(t("actor.runner"));
    });
  },
);
