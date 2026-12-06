import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import type { PublicGameEvent } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  apply,
  offered,
  CARD,
  BANK,
  ON_CALL,
} from "../../../tests/maintenance-window/prefabrication-line/fixture";
import { putCorpRootInRemote } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
function presentation(locale: keyof typeof messages) {
  return {
    cards: Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    ),
    translate: createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    }) as unknown as ChronicleTranslate,
  };
}

function nativeResult(paidCopies: number, publicTarget = false) {
  const f = fixture(2, BANK);
  putCorpRootInRemote(f.state, 720);
  putCorpRootInRemote(f.state, ON_CALL);
  const server = f.state.corp.servers.find((s) => s.id === "r1")!;
  server.root = [...server.root.filter((id) => id !== f.target), f.target];
  if (publicTarget)
    f.state = apply(
      f.state,
      offered(
        f.state,
        "corp",
        (a) => a.type === "rez_card" && a.source === f.target,
      ),
    );
  const start = f.state.eventLog.length;
  const creditsBefore = f.state.corp.credits;
  const action = offered(
    f.state,
    "corp",
    (a) =>
      a.source === f.target &&
      a.payload?.normalAdvanceCounterAmount === paidCopies + 1,
  );
  return {
    state: apply(f.state, action),
    start,
    target: f.target,
    creditsBefore,
  };
}

it.each([0, 1, 2])(
  "summarizes %i paid copies with one target, actual totals and no duplicate entry",
  (paidCopies) => {
    for (const publicTarget of [false, true]) {
      const { state, start, target, creditsBefore } = nativeResult(
        paidCopies,
        publicTarget,
      );
      const journal = structuredClone(state.eventLog);
      expect(state.cardInstances[target]!.advancementCounters).toBe(
        1 + paidCopies,
      );
      expect(state.corp.credits).toBe(creditsBefore - 1 - paidCopies);
      for (const locale of ["de", "en", "fr"] as const) {
        const { cards } = presentation(locale);
        const amount = 1 + paidCopies;
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(state, side).publicEvents.slice(start);
          const original = structuredClone(events);
          expect(events).toHaveLength(1);
          expect(events[0]!.publicPayload.normalAdvanceOutcomes).toHaveLength(
            2,
          );
          expect(
            events[0]!.publicPayload.resolvedEffects?.filter(
              (effect) => effect.counterMutation?.counterType === "advancement",
            ) ?? [],
          ).toHaveLength(paidCopies);
          for (const detailMode of ["simple", "full"] as const) {
            const html = renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
                onError={(error) => {
                  throw error;
                }}
              >
                <ChroniclePanel
                  events={events}
                  turnContextEvents={getPlayerView(state, side).publicEvents}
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
            expect(html.match(/class="chronicleEntry /g)).toHaveLength(1);
            expect(html.match(/class="turnActionBadge /g)).toHaveLength(1);
            const headline = accessibleCreditMarkup(html)
              .match(/<strong>([\s\S]*?)<\/strong>/)![1]!
              .replace(/<[^>]+>/g, "");
            expect(headline).toContain(`+${amount}`);
            expect(headline).toMatch(
              new RegExp(`${amount} (Credits?|credits?|crédits?)`),
            );
            expect(headline.match(/Position 5|position 5/g)).toHaveLength(1);
            expect(headline.includes(cards[BANK]!.title)).toBe(publicTarget);
            expect(headline).not.toContain(target);
            expect(headline).not.toMatch(
              /undefined|Aktion ausgeführt|Auswahl aufgelöst/,
            );
            if (paidCopies === 2) {
              expect(
                headline.match(new RegExp(cards[CARD]!.title, "g")),
              ).toHaveLength(1);
              expect(headline).not.toMatch(/Korp bezahlt|Corp pays|Corpo paie/);
              if (locale === "de")
                expect(headline).toContain(
                  "+3 Entwicklungsmarker für 1 Aktion und 3 Credits (davon 2 durch Linie Neun).",
                );
            } else expect(headline).toMatch(/verzichtet|Declined|refusés/);
          }
          expect(events).toEqual(original);
        }
      }
      expect(state.eventLog).toEqual(journal);
    }
  },
);

it("uses actual placement amounts and payments and rejects a different or repeated target binding", () => {
  const { state, start } = nativeResult(2);
  const event = getPlayerView(state, "corp").publicEvents[start]!;
  const { cards, translate } = presentation("de");
  const format = (candidate: PublicGameEvent) =>
    formatChronicleEvent(candidate, "corp", {
      cardPresentationsById: cards,
      translate,
    });
  const modified = structuredClone(event);
  const outcomes = modified.publicPayload.normalAdvanceOutcomes as Array<{
    paidCredits: number;
    placementEffectId: number;
  }>;
  const mutation = modified.publicPayload.resolvedEffects!.find(
    (e) => e.effectId === outcomes[0]!.placementEffectId,
  )!.counterMutation!;
  mutation.amount = 2;
  mutation.after = mutation.before + 2;
  outcomes[0]!.paidCredits = 3;
  expect(format(modified).title).toContain(
    "+4 Entwicklungsmarker für 1 Aktion und 5 Credits (davon 3 durch Linie Neun).",
  );
  const wrongTarget = structuredClone(event);
  wrongTarget.publicPayload.normalAdvanceRootPosition = 1;
  expect(() => format(wrongTarget)).toThrow(
    "chronicle_normal_advance_placement_target_invalid",
  );
  const duplicate = structuredClone(event);
  const duplicateOutcomes = duplicate.publicPayload
    .normalAdvanceOutcomes as typeof outcomes;
  duplicateOutcomes[1]!.placementEffectId =
    duplicateOutcomes[0]!.placementEffectId;
  expect(() => format(duplicate)).toThrow(
    "chronicle_normal_advance_placement_target_invalid",
  );
});
