import { getPlayerView } from "@netgrid/engine";
import type { PublicGameEvent } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  apply,
  fixture,
  installSecondReserve,
  mixedWithdrawals,
  load,
  offered,
  startNextCorpTurn,
  withdraw,
} from "../../../../tests/chrysalid-matrix/lady-butterfield/fixture";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import { chronicleSequencePresentation } from "./model/sequence-presentation";
const messages = { de, en, fr };
function twoReserves(amount: number) {
  const f = fixture(12);
  const { state, second } = installSecondReserve(f.state);
  const firstLoad = apply(state, load(state, f.source));
  const both = apply(firstLoad, load(firstLoad, second));
  const initial = startNextCorpTurn(both);
  const choice = initial.pendingChoice!;
  const open = apply(
    initial,
    offered(initial, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: choice.choiceId,
      selectedOptionIds: [choice.options.find((o) => o.value === second)!.id],
    },
  );
  return withdraw(withdraw(open, amount), amount);
}
const source = "lady@butterfield.bm";
const locales = ["de", "en", "fr"] as const;
const leasingTitle = {
  de: "Nordkai Leasing",
  en: "North Quay Leasing",
  fr: "Location du quai nord",
};
function display(
  locale: keyof typeof messages,
  side: "corp" | "runner",
  cardLanguage: keyof typeof messages = "en",
) {
  const t = createTranslator({
    locale,
    messages: messages[locale],
    namespace: "Chronicle",
    onError: (e) => {
      throw e;
    },
  });
  function render(
    events: PublicGameEvent[],
    detailMode: "simple" | "medium" | "full" = "simple",
    context = events,
  ) {
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={events}
          turnContextEvents={context}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={Object.fromEntries(
            events.flatMap(publicChronicleCardDefinitionIds).map((id) => [
              id,
              {
                title:
                  id === 1016
                    ? source
                    : id === 541
                      ? "Investment Firm"
                      : id === 1227
                        ? leasingTitle.en
                        : "Other reserve",
              },
            ]),
          )}
          displayMode="text-card"
          detailMode={detailMode}
          cardLanguage={cardLanguage}
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
    return {
      text: accessibleCreditText(html),
      codes: Array.from(
        html.matchAll(/data-chronicle-diagnostic="([^"]+)"/g),
        (m) => m[1],
      ),
      issues: html.match(/data-chronicle-diagnostic=/g)?.length ?? 0,
    };
  }
  return { render, t };
}
it.each([0, 1, 2])(
  "keeps the active withdrawal separate at each cut with two identical payouts of %i",
  (amount) => {
    const done = twoReserves(amount);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(done, side).publicEvents.slice(-3);
      const original = structuredClone(events);
      for (const locale of locales) {
        const { render, t } = display(locale, side);
        const opening = t("details.hostedWithdrawalOpened", {
          source,
          maximum: 2,
          stored: 2,
        });
        const result = (index: number) =>
          t("details.hostedWithdrawalResolved", {
            source,
            amount,
            stored: 2 - amount,
            pool: 10 + index * amount,
          });
        for (const mode of ["simple", "medium", "full"] as const) {
          const first = render(events.slice(0, 1), mode, events);
          const middle = render(events.slice(0, 2), mode, events);
          const final = render(events, mode);
          const tail = render(events.slice(1), mode, events);
          expect(first.text).toContain(opening);
          expect(middle.text.split(opening)).toHaveLength(2);
          expect(middle.text.split(result(1))).toHaveLength(2);
          for (const end of [final, tail]) {
            expect(end.text).not.toContain(opening);
            expect(end.text.split(result(1))).toHaveLength(
              amount === 0 ? 3 : 2,
            );
            expect(end.text).toContain(result(2));
          }
          expect(final.issues).toBe(0);
          expect(tail.issues).toBe(1);
        }
      }
      expect(events).toEqual(original);
    }
  },
);

it("retains an identical, independent withdrawal and a different empty-card trash (controlled effects)", () => {
  const event = getPlayerView(twoReserves(1), "runner").publicEvents.at(-1)!;
  const effects = event.publicPayload.resolvedEffects!;
  effects.push(
    { ...effects[0]!, effectId: 2 },
    {
      effectId: 3,
      kind: "trash_source_when_empty",
      reason: "empty_credit_reserve",
      visibility: "public",
      sourceDefinitionId: 542,
    },
  );
  for (const locale of locales) {
    const { render, t } = display(locale, "runner");
    const { text } = render([event]);
    expect(text.split("Other reserve")).toHaveLength(2);
    expect(text).toContain(
      t("details.hostedWithdrawalEmpty", { source: "Other reserve" }),
    );
    expect(text.split(source)).toHaveLength(3);
  }
});
it("keeps both individual receipts for broken links and rejects an impossible amount (controlled corruptions)", () => {
  const [a, b] = getPlayerView(twoReserves(1), "corp").publicEvents.slice(
    -3,
  ) as [PublicGameEvent, PublicGameEvent];
  const { render, t } = display("de", "corp");
  const broken = structuredClone(b);
  broken.publicPayload.chronicleParts![0]!.originStateVersion++;
  expect(
    render([a, broken]).text.split(
      t("details.hostedWithdrawalOpened", { source, maximum: 2, stored: 2 }),
    ),
  ).toHaveLength(3);
  const invalid = structuredClone(b);
  invalid.publicPayload.hostedCreditWithdrawal!.resolved!.amount = 99;
  const shown = render([a, invalid]);
  expect(shown.issues).toBeGreaterThan(0);
  expect(shown.text).not.toContain("99");
  const brokenEffect = structuredClone(b);
  const effects = brokenEffect.publicPayload.resolvedEffects!;
  effects.push({
    ...effects[0]!,
    effectId: 2,
    amount: 7,
    removedCounterAmount: 7,
  });
  effects[0]!.amount = 99;
  const corrupted = render([a, brokenEffect]);
  expect(corrupted.text).not.toContain("99");
  expect(corrupted.text).toContain("7 Credits");
  expect(corrupted.issues).toBeGreaterThan(0);
  expect(effects).toHaveLength(2);
  expect(
    chronicleSequencePresentation([a, invalid]).present(invalid).publicPayload
      .hostedCreditWithdrawal?.opened,
  ).toEqual(b.publicPayload.hostedCreditWithdrawal?.opened);
});

it.each(["withdrawal", "gain"] as const)(
  "keeps a completed %s before the next credit decision (controlled handoff)",
  (first) => {
    for (const side of ["corp", "runner"] as const) {
      const [a, b] = getPlayerView(twoReserves(1), side).publicEvents.slice(
        -3,
      ) as [PublicGameEvent, PublicGameEvent];
      const gain = {
        choiceId: "public-allocation",
        requestedCredits: 3,
        sourceDefinitionId: 1233,
      };
      const end = b.publicPayload.chronicleParts![0]!;
      const start = b.publicPayload.chronicleParts![1]!;
      if (first === "withdrawal") {
        delete b.publicPayload.hostedCreditWithdrawal!.opened;
        b.publicPayload.creditGainReplacement = { opened: gain };
        start.receipt = { kind: "creditGainOpened" };
        start.sourceDefinitionId = 1233;
      } else {
        const begin = a.publicPayload.chronicleParts![0]!;
        a.publicPayload = {
          actor: "corp",
          actionType: "resolve_choice",
          chronicleParts: [
            {
              ...begin,
              sourceDefinitionId: 1233,
              receipt: { kind: "creditGainOpened" },
            },
          ],
          creditGainReplacement: { opened: gain },
        };
        b.publicPayload = {
          actor: "corp",
          actionType: "resolve_choice",
          hostedCreditWithdrawal: {
            opened: b.publicPayload.hostedCreditWithdrawal!.opened!,
          },
          chronicleParts: [
            {
              ...end,
              sourceDefinitionId: 1233,
              receipt: { kind: "creditGainResolved" },
            },
            start,
          ],
          creditGainReplacement: {
            resolved: {
              ...gain,
              poolCredits: 3,
              hostedCredits: 0,
              interceptedCredits: 0,
              redirectedCredits: 0,
            },
          },
        };
      }
      for (const locale of locales) {
        const { render, t } = display(locale, side);
        const { text, issues } = render([a, b]);
        expect(issues).toBe(0);
        const reserve =
          first === "withdrawal"
            ? t("details.hostedWithdrawalResolved", {
                source,
                amount: 1,
                stored: 1,
                pool: 11,
              })
            : t("details.hostedWithdrawalOpened", {
                source,
                maximum: 2,
                stored: 2,
              });
        expect(text.split(reserve)).toHaveLength(2);
        expect(text.split("Investment Firm")).toHaveLength(2);
        expect(text.indexOf(reserve) < text.indexOf("Investment Firm")).toBe(
          first === "withdrawal",
        );
      }
    }
  },
);

it("reports a missing opening binding independently of a truncated earlier withdrawal", () => {
  const b = getPlayerView(twoReserves(1), "corp").publicEvents.at(-2)!;
  b.publicPayload.chronicleParts!.pop();
  const { render } = display("de", "corp");
  expect(render([b]).codes).toEqual(["missing_start", "invalid_part"]);
  b.publicPayload.hostedCreditWithdrawal!.opened!.maximum = 99;
  const broken = render([b]);
  expect(broken.codes).toEqual([
    "missing_start",
    "invalid_part",
    "invalid_receipt",
  ]);
  expect(broken.text).not.toContain("99");
});

it.each([
  { amount: 0, stored: 2, automatic: 2 },
  { amount: 1, stored: 4, automatic: 3 },
  { amount: 2, stored: 2, automatic: 2 },
])(
  "pairs the withdrawal of $amount with the resumed automatic income",
  ({ amount, stored, automatic }) => {
    const { final } = mixedWithdrawals(amount, stored);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(final, side).publicEvents.slice(-2);
      for (const locale of locales) {
        const { render, t } = display(locale, side, locale);
        const leasing = leasingTitle[locale];
        const outcome = t("details.hostedWithdrawalResolved", {
          source,
          amount,
          stored: 2 - amount,
          pool: 10 + amount + automatic,
        });
        const income = t("effect.hostedCreditsTaken", {
          subject: t(side === "corp" ? "actor.you" : "actor.corp"),
          amount: automatic,
          source: leasing,
        });
        const trash = t("details.hostedWithdrawalEmpty", { source: leasing });
        for (const mode of ["simple", "medium", "full"] as const) {
          const opening = render(events.slice(0, 1), mode, events);
          expect(opening.text).not.toContain(leasing);
          const shown = render(events, mode);
          expect(shown.issues).toBe(0);
          expect(shown.text.split(outcome)).toHaveLength(2);
          expect(shown.text.split(income)).toHaveLength(2);
          expect(shown.text.split(trash)).toHaveLength(
            stored === automatic ? 2 : 1,
          );
          // The panel displays the newest entry first.
          expect(shown.text.indexOf(income)).toBeLessThan(
            shown.text.indexOf(outcome),
          );
          if (stored === automatic)
            expect(shown.text.indexOf(trash)).toBeLessThan(
              shown.text.indexOf(income),
            );
          if (mode === "full")
            expect(shown.text).toContain(
              t("details.hostedRemaining", { amount: stored - automatic }),
            );
        }
      }
    }
  },
);
