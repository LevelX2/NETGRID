import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import type { PublicGameEvent } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  fundedAdvanceSource,
  advance,
  choose,
  apply,
  offered,
  CARD,
  BANK,
  ON_CALL,
} from "../../../tests/maintenance-window/prefabrication-line/fixture";
import { putCorpRootInRemote } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";
import {
  chronicleEventProjectionPlan,
  formatChronicleEvent,
  type ChronicleTranslate,
} from "./chronicle";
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

function nativeResult(
  paidCopies: number,
  publicTarget = false,
  deferredCopies = 0,
) {
  const f = fixture(deferredCopies || 2, BANK);
  if (deferredCopies === 3) f.state.corp.credits = 15;
  if (deferredCopies !== 1) {
    putCorpRootInRemote(f.state, 720);
    putCorpRootInRemote(f.state, ON_CALL);
  }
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
  if (deferredCopies) {
    let state = advance(f.state, f.target);
    for (let i = 0; i < deferredCopies; i++)
      state = choose(state, i < paidCopies ? "pay" : "decline");
    return { state, start, target: f.target, creditsBefore };
  }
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

it.each([
  [0, 0],
  [1, 0],
  [2, 0],
  [0, 1],
  [1, 1],
  [0, 2],
  [1, 2],
  [2, 2],
  [1, 3],
  [3, 3],
] as const)(
  "summarizes %i payments with %i deferred choices, actual totals and a single target",
  (paidCopies, deferredCopies) => {
    for (const publicTarget of [false, true]) {
      const { state, start, target, creditsBefore } = nativeResult(
        paidCopies,
        publicTarget,
        deferredCopies,
      );
      const journal = structuredClone(state.eventLog);
      expect(state.cardInstances[target]!.advancementCounters).toBe(
        1 + paidCopies,
      );
      const total = 1 + paidCopies * (deferredCopies || 2);
      expect(state.corp.credits).toBe(creditsBefore - total);
      for (const locale of ["de", "en", "fr"] as const) {
        const { cards } = presentation(locale);
        const amount = 1 + paidCopies;
        for (const side of ["corp", "runner"] as const) {
          const events = getPlayerView(state, side).publicEvents.slice(start);
          const original = structuredClone(events);
          expect(events).toHaveLength(1 + deferredCopies);
          if (deferredCopies) {
            expect(
              events[0]!.publicPayload.normalAdvanceOpenedSourceDefinitionId,
            ).toBe(CARD);
            for (const step of events.slice(1))
              expect(step.publicPayload.normalAdvanceOutcomes).toHaveLength(1);
          } else
            expect(events[0]!.publicPayload.normalAdvanceOutcomes).toHaveLength(
              2,
            );
          expect(
            events
              .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
              .filter(
                (effect) =>
                  effect.counterMutation?.counterType === "advancement",
              ),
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
              new RegExp(`${total} (Credits?|credits?|crédits?)`),
            );
            expect(
              headline.match(
                new RegExp(
                  "position " +
                    (deferredCopies === 1 ? 2 : 3 + (deferredCopies || 2)),
                  "gi",
                ),
              ),
            ).toHaveLength(1);
            expect(headline).not.toMatch(/wählt|chooses|choisit/);
            expect(headline.includes(cards[BANK]!.title)).toBe(publicTarget);
            expect(headline).not.toContain(target);
            expect(headline).not.toMatch(
              /undefined|Aktion ausgeführt|Auswahl aufgelöst/,
            );
            if (paidCopies === (deferredCopies || 2)) {
              expect(
                headline.match(new RegExp(cards[CARD]!.title, "g")),
              ).toHaveLength(1);
              expect(headline).not.toMatch(/Korp bezahlt|Corp pays|Corpo paie/);
              if (locale === "de")
                expect(headline).toContain(
                  `+${amount} Entwicklungsmarker für 1 Aktion und ${total} Credits (davon ${paidCopies} durch Linie Neun).`,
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

it("counts the hosted credit once and charges only the extra marker to the Corp", () => {
  const f = fixture(1);
  const bank = fundedAdvanceSource(f.state);
  const done = choose(advance(f.state, f.target), "pay");
  expect(bank.balance(done)).toBe(bank.before - 1);
  expect(done.corp.credits).toBe(f.state.corp.credits - 1);
  const events = getPlayerView(done, "runner").publicEvents.slice(-2);
  const plan = chronicleEventProjectionPlan(events);
  const payment = events[0]!.publicPayload.resolvedEffects![0]!;
  expect(payment).toMatchObject({
    kind: "counter_change",
    counterType: "bit",
    removedCounterAmount: 1,
    sourceDefinitionId: 721,
  });
  for (const other of [
    { removedCounterAmount: 2 },
    { sourceDefinitionId: 722 },
    { counterType: "advancement" as const },
  ]) {
    const mismatch = {
      ...events[0]!,
      publicPayload: {
        ...events[0]!.publicPayload,
        resolvedEffects: [{ ...payment, ...other }],
      },
    };
    expect(
      chronicleEventProjectionPlan([
        mismatch,
        events[1]!,
      ]).suppressedEventIds.has(mismatch.eventId),
    ).toBe(false);
  }
  const { cards, translate } = presentation("de");
  const result = formatChronicleEvent(
    plan.eventOverridesById[events[1]!.eventId]!,
    "runner",
    {
      cardPresentationsById: cards,
      translate,
    },
  );
  expect(result.title).toContain(
    "+2 Entwicklungsmarker für 1 Aktion und 1 Credit",
  );
  expect(result.title).toContain(cards[721]!.title);
  expect(result.title).toContain("1 Credit Rabatt");
});

it("keeps mismatched or interrupted advance decisions separate", () => {
  const { state, start } = nativeResult(1, false, 1);
  const events = getPlayerView(state, "runner").publicEvents.slice(start);
  const first = events[0]!,
    last = events[1]!;
  for (const changes of [
    { normalAdvanceServerId: "r2" },
    { normalAdvanceRootPosition: 1 },
    { normalAdvanceTargetDefinitionId: BANK },
    { normalAdvanceOpenedSourceDefinitionId: 721 },
    { normalAdvanceOfferedAmount: 2 },
    { normalAdvanceCreditCost: 2 },
    { actor: "runner" as const },
    { resolvedEffects: last.publicPayload.resolvedEffects! },
  ]) {
    const changed = {
      ...first,
      publicPayload: { ...first.publicPayload, ...changes },
    };
    expect(
      chronicleEventProjectionPlan([changed, last]).suppressedEventIds.size,
    ).toBe(0);
  }
  expect(
    chronicleEventProjectionPlan([
      first,
      { ...last, stateVersionBefore: first.stateVersionBefore },
    ]).suppressedEventIds.size,
  ).toBe(0);
});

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
    "+4 Entwicklungsmarker für 1 Aktion und 6 Credits (davon 3 durch Linie Neun).",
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
