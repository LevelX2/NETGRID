import { accessibleCreditText } from "../test-utils/markup";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { expect, it } from "vitest";
import { getPlayerView, buildMatchPlayerOffer } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { renderToStaticMarkup } from "react-dom/server";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { CardActionsPopover } from "../features/cards/CardActionsPopover";
import { CatalogCardPresentationsProvider } from "../features/catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../features/cards/card-display-settings";
import {
  boardCardActionLabel,
  counterDisplayBadgeView,
  runAwareActionButtonLabel,
} from "./action-board-ui";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import {
  apply,
  fixture,
  install,
  repair,
  replay,
  start,
} from "../../../tests/maintenance-window/for-the-next-breakdown/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders real loading, payment, completion and empty-source trash for both sides in %s",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    const beforeInstall = start();
    const loaded = install(beforeInstall, 715);
    const installed = loaded.state;
    expect(installed.runner.credits).toBe(beforeInstall.runner.credits);
    expect(installed.cardInstances[loaded.id]!.counters?.bit).toBe(2);
    const f = fixture();
    f.state.runner.credits = 2;
    const paid = apply(f.state, repair(f.state, f.target, [1]));
    const empty = apply(paid, repair(paid, f.second, [1]));
    replay(f.state, empty);
    expect(paid.runner.credits).toBe(1);
    expect(paid.cardInstances[f.sources[0]!]!.counters?.bit).toBe(1);
    expect(paid.cardInstances[f.target]!.maintenance).not.toBe(true);
    expect(paid.cardInstances[f.second]!.maintenance).toBe(true);
    expect(empty.runner.credits).toBe(0);
    expect(empty.runner.clicks).toBe(f.state.runner.clicks - 2);
    expect(empty.runner.heap).toContain(f.sources[0]!);
    expect(empty.cardInstances[f.second]!.maintenance).not.toBe(true);
    for (const [result, remaining, trashed] of [[paid, 1, false], [empty, 0, true]] as const) {
      const source = f.sources[0]!;
      const heapIndex = result.runner.heap.indexOf(source);
      expect(heapIndex >= 0).toBe(trashed);
      const ref = trashed ? `heap-${heapIndex + 1}` : publicInstallationOf(result, source);
      const payment = {poolCredits: 1, sources: [{ sourceCardId: ref, definitionId: 715, amount: 1, remaining, trashed }]};
      expect(result.eventLog.at(-1)!.publicPayload.normalMaintenancePayment).toMatchObject(payment);
      expect(getPlayerView(result, "corp").publicEvents.at(-1)!.publicPayload.normalMaintenancePayment).toMatchObject(payment);
      expect(getPlayerView(result, "runner").publicEvents.at(-1)!.publicPayload.normalMaintenancePayment).toMatchObject({
        ...payment, sources: [{ ...payment.sources[0]!, sourceCardId: source }],
      });
    }
    for (const [kind, state] of [
      ["install", installed],
      ["paid", paid],
      ["empty", empty],
    ] as const) {
      for (const side of ["runner", "corp"] as const) {
        const view = getPlayerView(state, side);
        const event = view.publicEvents.at(-1)!;
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: cards,
        });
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
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html).toContain(cards[715]!.title);
        expect(html).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|missing|undefined/,
        );
        if (kind === "install") {
          expect(html).toContain("2");
          const visibleSource = (
            side === "runner" ? view.own.rig! : view.opponent.rig!
          ).find((c) => c.definitionId === 715)!;
          const display = visibleSource.counterDisplays!.find((d) =>
            d.creditPool?.uses?.includes("normal_maintenance"),
          )!;
          const badge = counterDisplayBadgeView(
            display,
            "maintenance-credits",
            locale,
          );
          expect(badge.label).toContain("2");
          expect(badge.tooltip).toMatch(
            /normale Wartungsaktionen|normal maintenance actions|actions normales de maintenance/,
          );
          expect(badge.tooltip).toMatch(/getrasht|Trash|Effacez/);
        } else {
          expect(item.title).toContain(
            cards[kind === "paid" ? 701 : 689]!.title,
          );
          expect(item.title).toMatch(/Credits|credits|crédits/);
          expect(item.description ?? "").not.toContain(cards[715]!.title);
          expect(publicChronicleCardDefinitionIds(event)).toContain(715);
          expect(html).toContain("1");
          if (kind === "empty") {
            expect(item.title).toMatch(/getrasht|trashed|effacé/);
            expect(html).toMatch(/getrasht|trashed|effacé/);
          }
        }
        const hidden =
          side === "runner"
            ? [...state.corp.hq, ...state.corp.rd]
            : state.runner.grip;
        for (const id of hidden)
          expect(JSON.stringify(event)).not.toContain('"' + id + '"');
      }
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "keeps all voluntary source splits distinguishable in native and numbered card menus in %s",
  (locale) => {
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    const f = fixture(2);
    for (const numbered of [false, true]) {
      const native = getPlayerView(f.state, "runner");
      const view = numbered ? buildMatchPlayerOffer(native) : native;
      const actions = view.legalActions.filter(
        (a) => a.type === "repair_card" && a.source === f.target,
      );
      const original = structuredClone(actions);
      const labels = actions.map((a) =>
        boardCardActionLabel(view, a, cards, locale),
      );
      expect(new Set(labels).size).toBe(actions.length);
      expect(labels.every((label) => !label.includes(cards[701]!.title))).toBe(
        true,
      );
      expect(labels.join(" ")).toContain("#1");
      expect(labels.join(" ")).toContain("#2");
      expect(labels.join(" ")).toContain(cards[715]!.title);
      actions.forEach((a, i) =>
        expect(
          runAwareActionButtonLabel(view, a, cards, locale).split("(")[1],
        ).toBe(labels[i]!.split("(")[1]),
      );
      const html = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages[locale]}
          timeZone="UTC"
        >
          <CatalogCardPresentationsProvider value={cards}>
            <CardImagePreferenceContext.Provider
              value={{
                cardImageSourcePreference: "netgrid",
                cardLanguage: locale,
                showSetBadges: false,
              }}
            >
              <CardActionsPopover
                actions={actions}
                anchorRef={{ current: null }}
                disabled={false}
                onAction={() => {}}
                actionLabelForAction={(a) =>
                  boardCardActionLabel(view, a, cards, locale)
                }
              />
            </CardImagePreferenceContext.Provider>
          </CatalogCardPresentationsProvider>
        </IntlProvider>,
      );
      expect(html.match(/role="menuitem"/g)).toHaveLength(actions.length);
      expect(actions).toEqual(original);
    }
  },
);

it.each(["de", "en", "fr"] as const)(
  "keeps actual maintenance splits, copies and trash once per event in %s",
  (locale) => {
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    for (const amounts of [
      [0, 0],
      [1, 1],
      [0, 2],
      [0, 1],
    ]) {
      const f = fixture(2);
      const done = apply(f.state, repair(f.state, f.target, amounts));
      replay(f.state, done);
      const pool = 2 - amounts[0]! - amounts[1]!;
      expect(f.state.runner.credits - done.runner.credits).toBe(pool);
      expect(done.cardInstances[f.target]!.maintenance).not.toBe(true);
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(done, side).publicEvents.at(-1)!;
        const ids = new Set(publicChronicleCardDefinitionIds(event));
        expect(ids.has(715)).toBe(pool !== 2);
        const cards = Object.fromEntries(
          listPublicCardViews()
            .filter((c) => ids.has(c.cardDefinitionId))
            .map((c) => [
              c.cardDefinitionId,
              { title: c.localizations?.[locale]?.title ?? c.title },
            ]),
        );
        const payment = event.publicPayload.normalMaintenancePayment!;
        expect(payment.poolCredits).toBe(pool);
        expect(payment.sources.map((s) => s.amount)).toEqual(amounts);
        const parts: string[] = [];
        const trash: string[] = [];
        for (const [i, amount] of amounts.entries()) {
          const id = f.sources[i]!;
          const remaining = 2 - amount;
          expect(done.cardInstances[id]!.counters?.bit ?? 0).toBe(remaining);
          expect(done.runner.heap.includes(id)).toBe(remaining === 0);
          if (!amount) continue;
          const card = cards[715]!.title,
            copy = i + 1;
          parts.push(
            translate("event.maintenancePaymentSource", {
              card,
              amount,
              copy,
              remaining,
            }),
          );
          if (!remaining)
            trash.push(
              translate("event.maintenancePaymentEmpty", { card, copy }),
            );
        }
        if (pool === 1)
          parts.push(translate("event.breakerPaymentPool", { amount: pool }));
        const label =
          pool === 2
            ? translate("event.maintenancePaymentPool", { amount: pool })
            : translate("event.breakerPayment", {
                amount: 2,
                sources: parts.join(", "),
              });
        const normalize = (s: string) =>
          s.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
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
          for (const fragment of [label, ...trash])
            expect(text.split(normalize(fragment))).toHaveLength(2);
          if (!amounts[0]) expect(text).not.toContain("#1");
          if (!amounts[1]) expect(text).not.toContain("#2");
        }
      }
    }
  },
);

it("rejects ambiguous maintenance contributions before assigning a copy", () => {
  const f = fixture(2);
  const done = apply(f.state, repair(f.state, f.target, [1, 1]));
  const event = getPlayerView(done, "corp").publicEvents.at(-1)!;
  const payment = event.publicPayload.normalMaintenancePayment!;
  const source = payment.sources[0]!;
  for (const invalid of [source, { ...payment.sources[1]!, amount: -1 }]) {
    const changed = {
      ...event,
      publicPayload: {
        ...event.publicPayload,
        normalMaintenancePayment: { ...payment, sources: [source, invalid] },
      },
    };
    expect(() => publicChronicleCardDefinitionIds(changed)).toThrow(
      "chronicle_maintenance_payment_source_invalid",
    );
  }
});
