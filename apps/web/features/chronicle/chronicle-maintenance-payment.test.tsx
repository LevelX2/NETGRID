import { withChroniclePresentationForTest } from "../../../../tests/fixtures/chronicle-presentation";
import { testCardTitle } from "../../../../tests/fixtures/card-title";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { corpBoard } from "../../../../tests/maintenance-window/extension-fixture";
import {
  apply,
  offered,
} from "../../../../tests/maintenance-window/fort-strength-relay/fixture";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { accessibleCreditText } from "../../test-utils/markup";
import { ChroniclePanel } from "./ChroniclePanel";
import { publicChronicleCardDefinitionIds } from "./chronicle-public-card-ids";
import {
  formatChronicleEvent,
  formatChronicleEffectItems,
  type ChronicleTranslate,
} from "../../app/chronicle";

const messages = { de, en, fr };
const normalize = (s: string) =>
  s.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
it.each([
  { target: 699, reserve: true, amount: 1 },
  { target: 699, reserve: false, amount: 3 },
  { target: 658, reserve: true, amount: 0 },
] as const)(
  "retains the actual repair and price beside later offers, card $target, reserve = $reserve",
  ({ target, reserve, amount }) => {
    for (const hidden of [false, true]) {
      const state = corpBoard();
      state.cardInstances.atlas!.definitionId = target;
      state.corp.credits = amount;
      if (hidden)
        Object.assign(state.cardInstances.atlas!, {
          rezzed: false,
          faceup: false,
        });
      const action = offered(
        state,
        "corp",
        (a) =>
          a.type === "repair_card" &&
          a.source === "atlas" &&
          Boolean(a.payload?.maintenanceReserveId) === reserve,
      );
      const done = apply(state, action);
      const replay = replayEvents(
        state,
        done.eventLog.slice(state.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(done));
      expect(state.corp.credits - done.corp.credits).toBe(amount);
      expect(done.cardInstances.atlas!.maintenance).toBeUndefined();
      expect(done.cardInstances.reserve!.advancementCounters).toBe(
        reserve ? 1 : 2,
      );
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(done, side).publicEvents.at(-1)!;
        expect(getPlayerView(replay.state, side).publicEvents.at(-1)).toEqual(
          event,
        );
        const ids = publicChronicleCardDefinitionIds(event);
        for (const locale of ["de", "en", "fr"] as const) {
          const cards = Object.fromEntries(
            ids.map((id) => [id, { title: testCardTitle(id, locale) }]),
          );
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
            cardPresentationsById: cards,
          });
          if (locale === "de")
            expect(formatChronicleEvent(event, side, { cardPresentationsById: cards })).toEqual(item);
          const effects = withChroniclePresentationForTest(event, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), side, cards, translate);
          expect(effects).toHaveLength(0);
          if (reserve) {
            expect(
              event.publicPayload.normalMaintenancePayment,
            ).toBeUndefined();
            expect(
              event.publicPayload.maintenanceCompletionChanges?.[0],
            ).toMatchObject({
              status: "reserve",
              credits: amount,
              reserveEffectId: 0,
            });
          } else
            expect(event.publicPayload.normalMaintenancePayment).toEqual({
              poolCredits: amount,
              sources: [],
            });
          const paid = translate("event.maintenancePaymentPool", { amount });
          const offer = reserve
            ? translate("details.completion_draw_opened", {
                source: testCardTitle(1252, locale),
              })
            : translate("details.completion_repair_opened", {
                source: testCardTitle(1254, locale),
              });
          expect(item.title).toContain(paid);
          expect(item.title).toContain(offer);
          expect(item.title.indexOf(paid)).toBeLessThan(
            item.title.indexOf(offer),
          );
          expect(item.visibility).toBe(hidden ? "redacted" : "public");
          expect(ids.includes(target)).toBe(!hidden);
          if (hidden)
            expect(JSON.stringify(event)).not.toContain(
              testCardTitle(target, "en"),
            );
          for (const detailMode of ["simple", "medium", "full"] as const) {
            const text = normalize(
              accessibleCreditText(
                renderToStaticMarkup(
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
                ),
              ),
            );
            for (const fragment of [paid, offer])
              expect(
                text.split(normalize(fragment)),
                `${fragment} in ${text}`,
              ).toHaveLength(2);
            expect(text).toMatch(
              /Überlastungsmarker entfernt|removed the overload counter|pion Surcharge retiré/u,
            );
            expect(text.includes(testCardTitle(target, locale))).toBe(!hidden);
            if (hidden)
              expect(text).toMatch(
                /verdeckten ICE|hidden piece of ice|glace cachée/u,
              );
            expect(
              text.match(
                /Entwicklungsmarker|Advancement-Counter|advancement counter|marqueur d.avancement|pions avancement/giu,
              ) ?? [],
            ).toHaveLength(reserve ? 1 : 0);
          }
        }
      }
    }
  },
);
it("binds only the indicated debit even when a second effect has the same amount and source", () => {
  const state = corpBoard();
  const done = apply(
    state,
    offered(
      state,
      "corp",
      (a) => a.type === "repair_card" && a.source === "atlas",
    ),
  );
  const event = getPlayerView(done, "runner").publicEvents.at(-1)!;
  const payload = event.publicPayload;
  const original = payload.resolvedEffects![0]!;
  const extra = {
    ...original,
    effectId: 1,
    counterMutation: { ...original.counterMutation!, before: 1, after: 0 },
  };
  const synthetic = {
    ...event,
    publicPayload: { ...payload, resolvedEffects: [original, extra] },
  };
  const cards = {
    699: { title: "Atlas" },
    1252: { title: "Maintenance Reserve" },
  };
  const translate = createTranslator({
    locale: "en",
    messages: en,
    namespace: "Chronicle",
    onError: (e) => {
      throw e;
    },
  }) as unknown as ChronicleTranslate;
  const items = withChroniclePresentationForTest(synthetic, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", cards, translate);
  expect(items).toHaveLength(1);
  expect(items[0]!.title).toContain("0 remaining");
  const deItem = formatChronicleEvent(event, "runner", {
    cardPresentationsById: cards,
  });
  expect(deItem.title).toContain("1 Entwicklungsmarker");
  expect(deItem.title).toContain("1 Credit aus dem Creditpool");
  for (const broken of [
    { resolvedEffects: [original, { ...extra, effectId: original.effectId }] },
    { resolvedEffects: [] },
    { normalMaintenancePayment: { poolCredits: 1, sources: [] } },
    { resolvedEffects: [{ ...original, effectId: 1 }] },
  ]) {
    expect(() =>
      publicChronicleCardDefinitionIds({
        ...event,
        publicPayload: { ...payload, ...broken },
      }),
    ).toThrow("chronicle_maintenance_reserve_invalid");
  }
});

it("binds a reserve debit by identity after filtering out an earlier effect", () => {
  const state = corpBoard();
  const done = apply(
    state,
    offered(
      state,
      "corp",
      (a) => a.type === "repair_card" && a.source === "atlas",
    ),
  );
  const event = getPlayerView(done, "runner").publicEvents.at(-1)!;
  const { maintenanceCompletionChanges, resolvedEffects } = event.publicPayload;
  const filtered = {
    ...event,
    publicPayload: {
      ...event.publicPayload,
      maintenanceCompletionChanges: maintenanceCompletionChanges!.map(
        (change) =>
          change.status === "reserve"
            ? { ...change, reserveEffectId: 1 }
            : change,
      ),
      resolvedEffects: [{ ...resolvedEffects![0]!, effectId: 1 }],
    },
  };
  const cards = {
    699: { title: "Atlas" },
    1252: { title: "Maintenance Reserve" },
  };
  expect(
    formatChronicleEvent(filtered, "runner", { cardPresentationsById: cards })
      .title,
  ).toContain("1 Entwicklungsmarker");
  expect(withChroniclePresentationForTest(filtered, presentation => formatChronicleEffectItems(presentation.event, presentation.side, presentation.cards, presentation.translate, presentation.context), "runner", cards, undefined)).toHaveLength(0);
});
