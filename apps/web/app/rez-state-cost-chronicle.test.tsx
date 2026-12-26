import {
  fixedRezSurchargeFixture,
  startFixedRezSurchargeRun,
} from "../../../packages/engine/src/test-fixtures/rip-fixed-rez-surcharge.test-support";
import { rezPayment } from "../features/chronicle/model/rez-payment";
import { accessibleCreditText, markupText } from "../test-utils/markup";
import {
  reserveFixture,
  reservePayment,
} from "../../../tests/cards/rez-reserves/fixture";
import {
  apply as applyNative,
  applyChoice,
  toRunnerTurnFromCorpMain,
  moveRunnerCardToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { listPublicCardViews } from "@netgrid/cards/server";
import { applyAction, getLegalActions, getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fortFixture,
  apply,
  offered,
  assertReplay,
} from "../../../tests/maintenance-window/fort-strength-relay/fixture";
import { putCorpRootInRemote } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr },
  cards = listPublicCardViews();
const normalize = (s: string) =>
  s.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
it.each(["agenda", "mixed", "station", "decline"] as const)(
  "names the actual ICE rez contributions after payment (%s)",
  (mode) => {
    const station = mode === "station" || mode === "decline";
    const f = reserveFixture({ iceTitle: "The Tollkeeper", cash: 1, station });
    const amount = mode === "agenda" ? 2 : 1;
    f.state.cardInstances[f.agendas[0]!]!.counters = {
      bit: mode === "agenda" ? 3 : 1,
    };
    const before = structuredClone(f.state);
    let state = applyNative(f.state, "corp", (a) => a.type === "rez_ice");
    if (station) {
      expect(state.pendingChoice).toBeDefined();
      for (const side of ["corp", "runner"] as const) {
        const opening = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(
          opening.publicPayload.corpIceRezContributionsJson,
        ).toBeUndefined();
        expect(rezPayment(opening)).toBeUndefined();
        expect(publicChronicleCardDefinitionIds(opening)).not.toContain(657);
      }
      const paid = reservePayment(
        state,
        mode === "station" ? [[f.station!, 1]] : [],
      );
      if (!paid.ok) throw Error(paid.error.message);
      state = paid.state;
    }
    const pool = mode === "mixed" || mode === "decline" ? 1 : 0;
    expect(state.corp.credits).toBe(1 - pool);
    expect(state.cardInstances[f.ice]?.rezzed).toBe(true);
    expect(state.cardInstances[f.agendas[0]!]?.counters?.bit ?? 0).toBe(
      (before.cardInstances[f.agendas[0]!]?.counters?.bit ?? 0) - amount,
    );
    if (f.station)
      expect(state.cardInstances[f.station]?.counters?.bit ?? 0).toBe(
        (before.cardInstances[f.station]?.counters?.bit ?? 0) -
          (mode === "station" ? 1 : 0),
      );
    assertReplay(before, state);
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(state, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        rezCostPaid: 2,
        corpIceRezRegularCreditsPaid: pool,
        corpIceRezHostedCreditsPaid: 2 - pool,
      });
      const ids = new Set(publicChronicleCardDefinitionIds(event));
      const payment = rezPayment(event)!;
      expect(payment).toMatchObject({
        total: 2,
        poolCredits: pool,
        hostedCredits: 2 - pool,
      });
      expect(before.corp.credits - state.corp.credits).toBe(
        payment.poolCredits,
      );
      const contributions = JSON.parse(
        String(event.publicPayload.corpIceRezContributionsJson),
      ) as { sourceDefinitionId: number; amount: number }[];
      expect(
        contributions
          .map(({ sourceDefinitionId, amount }) => ({
            sourceDefinitionId,
            amount,
          }))
          .sort((a, b) => a.sourceDefinitionId - b.sourceDefinitionId),
      ).toEqual([
        { sourceDefinitionId: 656, amount },
        ...(mode === "station" ? [{ sourceDefinitionId: 657, amount: 1 }] : []),
      ]);
      for (const locale of ["de", "en", "fr"] as const) {
        const titles = Object.fromEntries(
          cards
            .filter((c) => ids.has(c.cardDefinitionId))
            .map((c) => [
              c.cardDefinitionId,
              { title: c.localizations?.[locale]?.title ?? c.title },
            ]),
        );
        const t = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError: (error) => {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const text = accessibleCreditText(
            renderToStaticMarkup(
              <IntlProvider
                locale={locale}
                messages={messages[locale]}
                timeZone="UTC"
              >
                <ChroniclePanel
                  events={[event]}
                  turnContextEvents={[event]}
                  side={side}
                  cardDetailsById={{}}
                  cardPresentationsById={titles}
                  displayMode="text-card"
                  detailMode={detailMode}
                  cardLanguage={locale}
                  onFocusCard={() => {}}
                />
              </IntlProvider>,
            ),
          );
          expect(text).toContain(titles[704]!.title);
          const card = (id: number, credits: number) =>
            t("event.breakerPaymentSource", {
              source: titles[id]!.title,
              amount: credits,
            });
          const full = t("details.rezFromCard", {
            source: titles[656]!.title,
            amount,
          });
          const poolPart = t("event.breakerPaymentPool", { amount: 1 });
          expect(Boolean(titles[657])).toBe(mode === "station");
          const price =
            mode === "agenda"
              ? full
              : t("event.breakerPayment", {
                  amount: 2,
                  sources: [
                    card(656, 1),
                    mode === "station" ? card(657, 1) : poolPart,
                  ].join(", "),
                });
          expect(normalize(text).split(normalize(price))).toHaveLength(2);
          expect(text.includes(poolPart)).toBe(pool === 1);
          expect(normalize(text)).not.toContain(
            normalize(t("details.rezPaid", { amount: 2 })),
          );
        }
      }
    }
  },
);

it.each([false, true])(
  "shows native rez state costs in both views and every locale (reserve payment: %s)",
  (reserve) => {
    const f = fortFixture([], 670),
      source = putCorpRootInRemote(f.state, 671);
    Object.assign(f.state.cardInstances[source]!, {
      rezzed: true,
      faceup: true,
    });
    const donor = addRezzedCorpIceForTest(
      f.state,
      491,
      "rd",
      "chronicle-donor",
    );
    const pool = reserve
      ? addRezzedCorpRootForTest(f.state, 657, "r2", "chronicle-pool")
      : undefined;
    if (pool) f.state.cardInstances[pool]!.counters = { bit: 5 };
    f.state.corp.credits = 3;
    const before = structuredClone(f.state);
    let state = apply(
      f.state,
      offered(
        f.state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    const rez = getLegalActions(state, "corp").find(
      (a) => a.type === "rez_ice" && a.payload?.iceRezDerezDonorIceId === donor,
    )!;
    state = apply(state, rez);
    if (pool) {
      expect(state.cardInstances[source]!.maintenance).toBeUndefined();
      expect(
        getPlayerView(state, "runner").publicEvents.at(-1)?.publicPayload
          .iceRezDerezCostPaid,
      ).not.toBe(true);
      const choice = state.pendingChoice!,
        action = getLegalActions(state, "corp").find(
          (a) => a.type === "resolve_choice",
        )!;
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: action.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: {
          choiceId: choice.choiceId,
          selectedOptionIds: [`ice_rez_credit:${pool}`],
          selectedOptionAmounts: [2],
        },
      });
      if (!result.ok) throw Error(result.error.message);
      state = result.state;
    }
    expect(state.cardInstances[donor]?.rezzed).toBe(false);
    expect(state.cardInstances[source]?.maintenance).toBe(true);
    expect(state.corp.credits).toBe(before.corp.credits - (pool ? 1 : 3));
    if (pool) expect(state.cardInstances[pool]?.counters?.bit).toBe(3);
    assertReplay(before, state);
    for (const locale of ["de", "en", "fr"] as const)
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(state, side)
          .publicEvents.filter(
            (e) => e.publicPayload.iceRezDerezCostPaid === true,
          )
          .at(-1)!;
        expect(event).toBeDefined();
        const ids = new Set(publicChronicleCardDefinitionIds(event));
        const saved = structuredClone(event);
        expect(event.publicPayload).toMatchObject({
          iceRezDerezSourceDefinitionId: 671,
          iceRezDerezDonorDefinitionId: 491,
          iceRezDerezTargetDefinitionId: 670,
          iceRezDerezDonorServerId: "rd",
          iceRezDerezDonorPosition: 1,
          iceRezDerezDiscountApplied: 3,
          rezCostPaid: 3,
        });
        const titles = Object.fromEntries(
          cards
            .filter((c) => ids.has(c.cardDefinitionId))
            .map((c) => [
              c.cardDefinitionId,
              { title: c.localizations?.[locale]?.title ?? c.title },
            ]),
        );
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError: (error) => {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: titles,
        });
        for (const id of [671, 491, 670])
          expect(item.title).toContain(titles[id]!.title);
        expect(item.title).toContain("3");
        expect(rezPayment(event)?.poolCredits).toBe(pool ? 1 : 3);
        if (pool) {
          expect(item.title).toContain(
            translate("event.breakerPaymentSource", {
              source: titles[657]!.title,
              amount: 2,
            }),
          );
          expect(item.title).toContain(
            translate("event.breakerPaymentPool", { amount: 1 }),
          );
        }
        // Controlled combination: a surcharge on the same completed receipt.
        const combined = formatChronicleEvent(
          {
            ...event,
            publicPayload: {
              ...event.publicPayload,
              corpRezCostSurchargeAmount: 1,
              corpRezCostSurchargeSourceDefinitionId: 671,
            },
          },
          side,
          { translate, cardPresentationsById: titles },
        );
        expect(combined.title).toContain(
          translate("details.rezSurchargeModifier", {
            source: titles[671]!.title,
            amount: 1,
          }),
        );
        expect(combined.title).not.toContain(
          translate("details.runRezSurchargePaid", {
            source: titles[671]!.title,
            amount: 1,
            total: 3,
          }),
        );
        const repeated = translate("details.rezPaid", { amount: 3 });
        expect(item.description ?? "").not.toContain(repeated);
        expect(item.title).not.toContain(repeated);
        expect(item.title).toMatch(/abgeschaltet|inactive/);
        for (const detailMode of ["simple", "medium", "full"] as const) {
          const html = renderToStaticMarkup(
            <IntlProvider
              locale={locale}
              messages={messages[locale]}
              timeZone="UTC"
            >
              <ChroniclePanel
                events={[event]}
                turnContextEvents={[event]}
                side={side}
                cardDetailsById={{}}
                cardPresentationsById={titles}
                displayMode="text-card"
                detailMode={detailMode}
                cardLanguage={locale}
                onFocusCard={() => {}}
              />
            </IntlProvider>,
          );
          const text = markupText(html);
          for (const id of [671, 491, 670])
            expect(text).toContain(titles[id]!.title);
          expect(text).toMatch(/abgeschaltet|inactive/);
          expect(text).toContain("3");
          expect(text).not.toMatch(
            /undefined|Aktion ausgeführt|Auswahl aufgelöst/,
          );
        }
        expect(event).toEqual(saved);
      }
  },
);

it("keeps both real payments from two scored copies and rejects incomplete splits", () => {
  const f = reserveFixture({ iceTitle: "The Tollkeeper", agendas: 2, cash: 0 });
  for (const id of f.agendas) f.state.cardInstances[id]!.counters = { bit: 1 };
  const done = applyNative(f.state, "corp", (a) => a.type === "rez_ice");
  assertReplay(f.state, done);
  expect(done.cardInstances[f.ice]?.rezzed).toBe(true);
  for (const id of f.agendas)
    expect(done.cardInstances[id]?.counters?.bit ?? 0).toBe(0);
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(done, side).publicEvents.at(-1)!;
    const contribution = { sourceDefinitionId: 656, amount: 1 };
    expect(rezPayment(event)).toMatchObject({
      total: 2,
      poolCredits: 0,
      contributions: [contribution, contribution],
    });
    expect(
      publicChronicleCardDefinitionIds(event).filter((id) => id === 656),
    ).toHaveLength(1);
    const translate = createTranslator({
      locale: "en",
      messages: en,
      namespace: "Chronicle",
    }) as unknown as ChronicleTranslate;
    const item = formatChronicleEvent(event, side, {
      translate,
      cardPresentationsById: {
        656: { title: "Reserve" },
        704: { title: "The Tollkeeper" },
      },
    });
    expect(item.title.split("1 from Reserve")).toHaveLength(3);
    expect(item.title).not.toContain("#");
    for (const bad of [
      { corpIceRezContributionsJson: "{" },
      { corpIceRezContributionsJson: "[]" },
      {
        corpIceRezContributionsJson: JSON.stringify([
          { sourceDefinitionId: 656, amount: -1 },
        ]),
      },
      { corpIceRezRegularCreditsPaid: 1 },
    ]) {
      const corrupt = {
        ...event,
        publicPayload: { ...event.publicPayload, ...bad },
      };
      expect(() => publicChronicleCardDefinitionIds(corrupt)).toThrow(
        /chronicle_ice_rez_/,
      );
      expect(() => formatChronicleEvent(corrupt, side, { translate })).toThrow(
        /chronicle_ice_rez_/,
      );
    }
  }
});

it("accepts a completed all-pool payment after declining the only reserve", () => {
  const f = reserveFixture({
    iceTitle: "The Tollkeeper",
    agendas: 0,
    station: true,
    cash: 2,
  });
  const offered = applyNative(f.state, "corp", (a) => a.type === "rez_ice");
  expect(offered.pendingChoice).toBeDefined();
  const paid = reservePayment(offered, []);
  if (!paid.ok) throw Error(paid.error.message);
  assertReplay(f.state, paid.state);
  expect(paid.state.corp.credits).toBe(0);
  expect(paid.state.cardInstances[f.ice]?.rezzed).toBe(true);
  expect(paid.state.cardInstances[f.station!]?.counters).toEqual(
    f.state.cardInstances[f.station!]?.counters,
  );
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(paid.state, side).publicEvents.at(-1)!;
    expect(event.publicPayload).toMatchObject({
      actionType: "rez_ice",
      corpIceRezHostedCreditsPaid: 0,
      corpIceRezRegularCreditsPaid: 2,
      rezCostPaid: 2,
    });
    expect(event.publicPayload.corpIceRezContributionsJson).toBeUndefined();
    expect(publicChronicleCardDefinitionIds(event)).not.toContain(657);
    expect(rezPayment(event)).toMatchObject({
      total: 2,
      poolCredits: 2,
      hostedCredits: 0,
      contributions: [],
    });
    for (const locale of ["de", "en", "fr"] as const) {
      const translate = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
        onError: (error) => {
          throw error;
        },
      }) as unknown as ChronicleTranslate;
      const item = formatChronicleEvent(event, side, {
        translate,
        cardPresentationsById: { 704: { title: "The Tollkeeper" } },
      });
      const price = translate("details.rezPaid", { amount: 2 });
      expect(item.title.split(price)).toHaveLength(2);
      expect(item.description ?? "").not.toContain(price);
    }
    for (const invalid of [
      { corpIceRezHostedCreditsPaid: 1 },
      { corpIceRezRegularCreditsPaid: 1 },
      { corpIceRezHostedCreditsPaid: undefined },
      { corpIceRezRegularCreditsPaid: undefined },
    ]) {
      expect(() =>
        rezPayment({
          ...event,
          publicPayload: { ...event.publicPayload, ...invalid },
        }),
      ).toThrow(/chronicle_ice_rez_/);
    }
  }
});

it.each([1, 2])(
  "keeps the single price on a forced rez with %i hosted credits",
  (amount) => {
    const f = reserveFixture({
      iceTitle: "The Tollkeeper",
      main: true,
      cash: 10,
      extraRunnerIds: [298],
    });
    const start = toRunnerTurnFromCorpMain(f.state);
    start.cardInstances[f.agendas[0]!]!.counters = { bit: amount };
    const orders = moveRunnerCardToGrip(start, 298);
    const play = applyNative(
      start,
      "runner",
      (a) => a.type === "play_event" && a.source === orders,
    );
    const target = applyChoice(play, "runner", "ice_1");
    const done = applyChoice(target, "corp", "rez_ice");
    expect(done.cardInstances[f.ice]?.rezzed).toBe(true);
    expect(target.corp.credits - done.corp.credits).toBe(2 - amount);
    assertReplay(start, done);
    for (const side of ["corp", "runner"] as const) {
      const event = getPlayerView(done, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        corpDecision: "rez_ice",
        rezCostPaid: 2,
        corpIceRezHostedCreditsPaid: amount,
      });
      const ids = publicChronicleCardDefinitionIds(event);
      expect(ids).toContain(656);
      for (const locale of ["de", "en", "fr"] as const) {
        const translate = createTranslator({
          locale,
          messages: messages[locale],
          namespace: "Chronicle",
          onError: (error) => {
            throw error;
          },
        }) as unknown as ChronicleTranslate;
        const titles = Object.fromEntries(
          cards
            .filter((c) => ids.includes(c.cardDefinitionId))
            .map((c) => [
              c.cardDefinitionId,
              { title: c.localizations?.[locale]?.title ?? c.title },
            ]),
        );
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: titles,
        });
        const source = titles[656]!.title;
        const parts = [
          translate("event.breakerPaymentSource", { source, amount }),
        ];
        if (amount === 1)
          parts.push(translate("event.breakerPaymentPool", { amount: 1 }));
        expect(item.title).toContain(titles[298]!.title);
        expect(item.title).toContain(titles[704]!.title);
        const decision = translate("details.forcedRez", {
          subject: "",
          source: titles[298]!.title,
          target: titles[704]!.title,
          location: "ICE 1 in HQ",
          amount: 2,
        });
        expect(
          item.title.split(
            decision.slice(decision.indexOf(titles[298]!.title)),
          ),
        ).toHaveLength(2);
        expect(item.title).toContain(
          translate("details.rezFunding", { sources: parts.join(", ") }),
        );
        expect(item.title).not.toContain(
          translate("event.breakerPayment", {
            amount: 2,
            sources: parts.join(", "),
          }),
        );
        expect(item.title).not.toContain(
          translate("details.rezFromCard", { amount, source }),
        );
      }
    }
  },
);
it("reports the surcharge separately when the discount covers the entire rez", () => {
  const f = fixedRezSurchargeFixture({ offTargetIceDefinitionId: 491 });
  const start = startFixedRezSurchargeRun(f.state, f.sourceId);
  addRezzedCorpRootForTest(start, 671, "r1", "discount");
  Object.assign(start.cardInstances[f.offTargetIceId]!, {
    faceup: true,
    rezzed: true,
  });
  const done = applyNative(
    start,
    "corp",
    (a) =>
      a.type === "rez_ice" &&
      a.source === f.iceId &&
      a.payload?.iceRezDerezDonorIceId === f.offTargetIceId,
  );
  assertReplay(start, done);
  expect(start.corp.credits).toBe(done.corp.credits);
  expect(done.cardInstances[f.iceId]?.rezzed).toBe(true);
  for (const side of ["corp", "runner"] as const) {
    const event = getPlayerView(done, side).publicEvents.at(-1)!;
    expect(event.publicPayload).toMatchObject({
      rezCostPaid: 0,
      corpRezCostSurchargeAmount: 1,
      iceRezDerezDiscountApplied: 2,
    });
    for (const locale of ["de", "en", "fr"] as const) {
      const translate = createTranslator({
        locale,
        messages: messages[locale],
        namespace: "Chronicle",
        onError: (error) => {
          throw error;
        },
      }) as unknown as ChronicleTranslate;
      const ids = publicChronicleCardDefinitionIds(event);
      const titles = Object.fromEntries(
        cards
          .filter((c) => ids.includes(c.cardDefinitionId))
          .map((c) => [
            c.cardDefinitionId,
            { title: c.localizations?.[locale]?.title ?? c.title },
          ]),
      );
      const item = formatChronicleEvent(event, side, {
        translate,
        cardPresentationsById: titles,
      });
      expect(item.title).toContain(titles[1199]!.title);
      expect(item.title).toContain("0");
      expect(item.title).toContain(
        translate("details.rezSurchargeModifier", {
          source: titles[1199]!.title,
          amount: 1,
        }),
      );
      expect(item.title).not.toMatch(
        /Davon|Includes a surcharge|Dont un surcoût/,
      );
    }
  }
});
