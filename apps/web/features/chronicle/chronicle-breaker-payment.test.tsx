import { expectDirectDecision } from "../../test-utils/chronicle-direct";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  fixture,
  pump,
  isOverload,
} from "../../../../tests/maintenance-window/crowbar/fixture";
import { gladiatorEncounter } from "../../../../tests/cards/gladiator-2-0/fixture";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import { breakerPayment } from "./model/breaker-payment";
import { getPlayerView } from "@netgrid/engine";
import { expect, it } from "vitest";
import { zz37Encounter } from "../../../../tests/cards/zz37-speed-chip-prototype/fixture";
import {
  fixtureInstalled,
  normalHardware,
  umbrellaPolicy,
} from "../../../../tests/cards/interface-upgrade/fixture";
import { assertReplay } from "../../../../tests/maintenance-window/repair-reactive-group/fixture";
import { apply } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
const messages = { de, en, fr };
// Controlled counter setup on installed cards. The break, allocation,
// public projection and replay all use the engine's native transition.
function spend(kind: "recurring" | "hidden" | "run" | "copies") {
  const { encounter: before, chip, breaker } = zz37Encounter();
  const reserve = before.cardInstances[chip]!;
  if (kind === "run") {
    before.run!.badPublicityCredits = 1;
    before.run!.runnerRunTemporaryCredits = {
      remaining: 1,
      returnUnusedAtRunEnd: true,
      sourceDefinitionId: 932235382,
    };
  } else {
    if (kind !== "recurring") reserve.counters = {};
    for (let i = 0; i < (kind === "copies" ? 2 : 1); i++) {
      const hidden = kind === "hidden";
      const id = fixtureInstalled(
        before,
        "reserve-" + i,
        hidden ? umbrellaPolicy : normalHardware,
        hidden ? "resource" : "hardware",
      );
      const source = before.cardInstances[id]!;
      source.faceup = !hidden;
      source.rezzed = !hidden;
      source.counters = {
        recurring_credit: kind === "copies" ? 1 : kind === "recurring" ? 3 : 1,
      };
    }
  }
  const after = apply(
    before,
    "runner",
    (a) =>
      a.source === breaker &&
      a.type === "break_subroutine" &&
      a.payload?.subroutineIndex === 1,
  );
  assertReplay(before, after);
  return { before, after };
}
const normalize = (s: string) =>
  s
    .replace(/\s+/gu, " ")
    .replace(/\s+([:.;])/gu, "$1")
    .trim();
it.each(["de", "en", "fr"] as const)(
  "shows each payment once with only the allowed reserves in %s",
  (locale) => {
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle.event",
    });
    const cards = Object.fromEntries(
      listPublicCardViews().map((card) => [
        card.cardDefinitionId,
        { title: card.localizations?.[locale]?.title ?? card.title },
      ]),
    );
    for (const kind of ["recurring", "copies", "hidden", "run"] as const) {
      const { before, after } = spend(kind);
      expect(before.runner.credits - after.runner.credits).toBe(
        kind === "hidden" ? 1 : 0,
      );
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(after, side).publicEvents.at(-1)!;
        const p = event.publicPayload;
        if (locale === "de") expectDirectDecision(event, side, cards);
        expect(p.breakerCreditsPaid).toBe(2);
        const debits =
          p.resolvedEffects?.filter((e) => e.reason === "icebreaker_payment") ??
          [];
        expect(debits).toHaveLength(
          kind === "recurring" ? 1 : kind === "copies" ? 2 : 0,
        );
        for (const debit of debits) {
          expect(p.counterMutations).toContainEqual(
            expect.objectContaining({
              operation: "remove",
              counterType: "recurring_credit",
              scope: {
                kind: "public_card",
                side: "runner",
                cardInstanceId: debit.sourceCardInstanceId,
              },
              amount: debit.removedCounterAmount,
              after: debit.remainingCounters,
            }),
          );
        }
        for (const detailMode of ["simple", "medium", "full"] as const) {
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
          const text = normalize(accessibleCreditText(html));
          const source = cards[normalHardware]!.title;
          const contributions: string[] = [];
          if (kind === "hidden") {
            expect(p.breakerCreditSourceDefinitionIds).toBe("");
            expect(p.breakerHiddenHostedCreditsPaid).toBe(1);
            expect(text).not.toContain(cards[umbrellaPolicy]!.title);
            expect(html).not.toContain("reserve-0");
            contributions.push(
              t("breakerPaymentHidden", { amount: 1 }),
              t("breakerPaymentPool", { amount: 1 }),
            );
          } else if (kind === "run") {
            const one = {
              de: "1 Runcredit",
              en: "1 run credit",
              fr: "1 crédit de piratage",
            }[locale];
            expect(text).toContain(one);
            contributions.push(
              one,
              t("breakerPaymentBadPublicity", { amount: 1 }),
            );
          } else {
            const remaining = kind === "recurring" ? 1 : 0;
            const count = kind === "recurring" ? 1 : 2;
            const amount = 2 / count;
            const counter = t("breakerRecurringLeft", { remaining });
            const label = t("breakerPaymentSource", { amount, source });
            for (let i = 0; i < count; i++) {
              expect(
                after.cardInstances["reserve-" + i]!.counters
                  ?.recurring_credit ?? 0,
              ).toBe(remaining);
              contributions.push(label + " (" + counter + ")");
            }
            expect(text.split(source)).toHaveLength(count + 1);
            expect(text.split(normalize(counter))).toHaveLength(count + 1);
          }
          const payment = t("breakerPayment", {
            amount: 2,
            sources: contributions.join(", "),
          });
          expect(text.split(normalize(payment))).toHaveLength(2);
        }
      }
    }
  },
);

it("binds by receipt and effect identity, preserving equal but unrelated debits", () => {
  const { after } = spend("copies");
  const event = getPlayerView(after, "corp").publicEvents.at(-1)!;
  const p = event.publicPayload;
  const [a, b] = p.resolvedEffects!;
  const changed = (resolvedEffects: NonNullable<typeof p.resolvedEffects>) => ({
    ...event,
    publicPayload: { ...p, resolvedEffects },
  });
  const receipt = breakerPayment(
    changed([a!, { ...a!, effectId: 7, reason: "run_end" }, b!]),
  );
  expect(receipt?.reserves.map((r) => r.effectId)).toEqual([
    a!.effectId,
    b!.effectId,
  ]);
  for (const effects of [
    [a!],
    [a!, a!],
    [a!, { ...b!, sourceCardInstanceId: a!.sourceCardInstanceId! }],
    [a!, { ...b!, removedCounterAmount: 2 }],
    [a!, { ...b!, cardDefinitionId: normalHardware }],
  ])
    expect(() => breakerPayment(changed(effects))).toThrow(
      /chronicle_breaker_payment_/,
    );
  expect(
    breakerPayment({
      ...event,
      publicPayload: { ...p, actionType: "pump_breaker" },
    }),
  ).toBeUndefined();
});

it.each([0, 2])(
  "reports only the actual payment when Dropp ends the run (%i)",
  (cost) => {
    const f = gladiatorEncounter({
      definitionId: 451,
      breakerDefinitionId: 231,
      credits: 20,
      rezCost: 20,
      caseId: "dropp-" + cost,
      configure(state, server) {
        if (cost) addRezzedCorpRootForTest(state, 567, server, "crystal");
      },
    });
    const pumped = apply(
      f.encounter,
      "runner",
      (a) => a.type === "pump_breaker" && a.source === f.breaker,
    );
    const done = apply(
      pumped,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    );
    assertReplay(f.before, done);
    expect(done.run).toBeUndefined();
    expect(pumped.runner.credits - done.runner.credits).toBe(cost);
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(done, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        breakerEndsRunAfterBreak: true,
        breakSubroutineBaseCost: 0,
        breakerCreditsPaid: cost,
        subroutineIndexes: [0, 1],
      });
      for (const locale of ["de", "en", "fr"] as const) {
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError: (e) => {
            throw e;
          },
        }) as unknown as ChronicleTranslate;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: {
            231: { title: "Dropp" },
            451: { title: "Endless Corridor" },
            567: { title: "Crystal Palace Station Grid" },
          },
        });
        expect(item.title).toContain("Dropp");
        expect(item.title).toContain("Endless Corridor");
        expect(item.title).toContain(
          { de: "Run beendet", en: "ended the run", fr: "piratage terminé" }[
            locale
          ],
        );
        expect(item.title).not.toMatch(/\(0\s/);
        const price = cost
          ? translate("details.breakCost", { amount: cost })
          : translate("event.breakerPaymentFree");
        expect(item.title.split(price)).toHaveLength(2);
        expect(item.description ?? "").not.toContain(price);
      }
    }
  },
);

it.each(["trash", "maintenance"] as const)(
  "retains %s while the Corp can still respond",
  (kind) => {
    const trash = kind === "trash";
    const f = trash ? fixture("Cortical Scanner", [1220]) : fixture();
    const ready = trash ? f.state : pump(pump(f.state, f.breaker), f.breaker);
    ready.traceRulesProfile = "modern_open";
    addCorpCardToHqForTest(ready, 1037, "spike");
    const pending = apply(ready, "runner", (a) =>
      trash
        ? a.type === "break_subroutine" &&
          a.source === f.breaker &&
          a.payload?.subroutineIndex === 1
        : isOverload(a),
    );
    assertReplay(ready, pending);
    expect(pending.pendingChoice?.presentationKey).toBe(
      "paid_break_countertrace",
    );
    if (trash) expect(pending.runner.heap).toContain(f.breaker);
    else expect(pending.cardInstances[f.breaker]?.maintenance).toBe(true);
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(pending, side).publicEvents.at(-1)!;
      const cost = ready.runner.credits - pending.runner.credits;
      expect(event.publicPayload).toMatchObject({
        paidBreakerReactionWindow: true,
        breakerCreditsPaid: cost,
        ...(trash
          ? { breakerTrashedAsCost: true }
          : { breakerEnteredMaintenance: true }),
      });
      for (const locale of ["de", "en", "fr"] as const) {
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError: (e) => {
            throw e;
          },
        }) as unknown as ChronicleTranslate;
        const title = trash ? "Dummy Plug" : "Crowbar";
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: { [trash ? 1220 : 710]: { title } },
        });
        expect(item.title).toContain(
          translate("details.paidBreakCountertraceWindow"),
        );
        expect(item.title).toContain(
          translate("event.breakerPaymentPoolOnly", { amount: cost }),
        );
        expect(item.title).toContain(
          trash
            ? translate("details.sourceTrashed", { source: title })
            : translate("event.breakerOverloadConsequence", { breaker: title }),
        );
        expect(item.title).not.toContain(translate("event.breakerPaymentFree"));
        expect(item.title).not.toMatch(/gebrochen|broke subroutine|a brisé/);
      }
    }
  },
);
