import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  camouflage,
  camouflageEncounter,
  camoBoost,
  camoPass,
} from "../../../tests/cards/camouflage/fixture";
import { actionButtonLabel } from "./action-board/action-label";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de, "Tarncredits"],
  ["en", en, "stealth credits"],
  ["fr", fr, "crédits furtifs"],
] as const)(
  "shows both real strength boosts and the paid pass in %s to both players",
  (locale, messages, credits) => {
    const f = camouflageEncounter();
    const offer = (s: typeof f.encounter, kind: string) =>
      getPlayerView(s, "runner").legalActions.find(
        (a) => a.payload?.runnerAbility === kind && a.source === f.breaker,
      )!;
    let state = f.encounter;
    for (let i = 0; i < 2; i++) {
      const boost = offer(state, camoBoost);
      expect(
        actionButtonLabel(boost, undefined, locale).toLowerCase(),
      ).toContain(credits.toLowerCase());
      expect(boost.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(2);
      state = apply(state, "runner", (a) => a.actionId === boost.actionId);
      expect(state.cardInstances[f.breaker]?.strengthModifier).toBe(i + 1);
      expect(state.cardInstances[f.stealthSources[0]!]?.counters?.bit).toBe(
        5 - 2 * (i + 1),
      );
      expect(state.runner.credits).toBe(f.encounter.runner.credits);
      expect(state.run?.badPublicityCredits).toBe(
        f.encounter.run?.badPublicityCredits,
      );
    }
    const pass = offer(state, camoPass);
    expect(actionButtonLabel(pass, undefined, locale).toLowerCase()).toContain(
      credits.toLowerCase(),
    );
    expect(pass.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(1);
    state = apply(state, "runner", (a) => a.actionId === pass.actionId);
    expect(state.cardInstances[f.stealthSources[0]!]?.counters?.bit ?? 0).toBe(
      0,
    );
    expect(state.cardInstances[f.breaker]?.strengthModifier).toBe(0);
    expect(state.runner.credits).toBe(f.encounter.runner.credits);
    expect(state.run?.lastIcePassage?.kind).toBe("bypassed");
    expect(state.run?.fullyBrokenIceIds ?? []).not.toContain(f.ice);
    const t = createTranslator({
      locale,
      messages,
      namespace: "Chronicle.details",
    });
    const cards = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(state, side).publicEvents.slice(-3);
      const receipts = events.map((event) =>
        event.publicPayload.resolvedEffects?.find(
          (effect) => effect.kind === "runner_strength_bound_bypass",
        ),
      );
      expect(
        receipts.map((e) => ({
          reason: e?.reason,
          source: e?.sourceDefinitionId,
          target: e?.cardDefinitionId,
          amount: e?.amount,
          paid: e?.paidCredits,
        })),
      ).toEqual([
        {
          reason: "stealth_strength_boost",
          source: camouflage,
          target: 491,
          amount: 1,
          paid: 2,
        },
        {
          reason: "stealth_strength_boost",
          source: camouflage,
          target: 491,
          amount: 2,
          paid: 2,
        },
        {
          reason: "stealth_ice_pass",
          source: camouflage,
          target: 491,
          amount: 2,
          paid: 1,
        },
      ]);
      const html = renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ChroniclePanel
            events={events}
            side={side}
            cardDetailsById={{}}
            cardPresentationsById={cards}
            displayMode="text-card"
            detailMode="full"
            cardLanguage={locale}
            onFocusCard={() => {}}
          />
        </IntlProvider>,
      );
      const visible = accessibleCreditText(html);
      const source = cards[camouflage]!.title,
        target = cards[491]!.title;
      for (const amount of [1, 2])
        expect(visible).toContain(
          t("runnerStealthBoostedForPass", { source, target, amount, paid: 2 }),
        );
      expect(visible).toContain(
        t("runnerStealthPassedIce", { source, target, amount: 2, paid: 1 }),
      );
    }
  },
);
