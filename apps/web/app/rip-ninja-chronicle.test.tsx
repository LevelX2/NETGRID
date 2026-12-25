import { accessibleCreditText } from "../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { getPlayerView } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { publicInstallationOf } from "../../../packages/engine/src/game/state/public-installation";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  ninja,
  ninjaEncounter,
  ninjaTrash,
} from "../../../tests/cards/ninja/fixture";
import { actionButtonLabel } from "./action-board/action-label";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

it.each([
  ["de", de],
  ["en", en],
  ["fr", fr],
] as const)(
  "renders the numbered actual costs and exact trash in %s",
  (locale, messages) => {
    const f = ninjaEncounter({ alternative: 276 });
    let s = f.encounter;
    for (let i = 0; i < 2; i++)
      s = apply(
        s,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    expect(s.runner.credits).toBe(f.encounter.runner.credits);
    expect(s.run?.badPublicityCredits).toBe(
      f.encounter.run?.badPublicityCredits,
    );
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
    const offers = getPlayerView(s, "runner").legalActions.filter(
      (a) => a.payload?.runnerAbility === ninjaTrash,
    );
    const labels = f.stealthSources.map((id) => {
      const offer = offers.find((a) =>
        a.costs.some((cost) => cost.trashInstalledCardId === id),
      )!;
      const label = actionButtonLabel(offer, cards, locale);
      expect(label).toContain(cards[s.cardInstances[id]!.definitionId]!.title);
      return label;
    });
    expect(offers).toHaveLength(f.stealthSources.length);
    expect(new Set(labels).size).toBe(labels.length);
    const sacrifice = f.stealthSources[1]!;
    const selected = offers.find((a) =>
      a.costs.some((cost) => cost.trashInstalledCardId === sacrifice),
    )!;
    expect(s.run?.encounteredIceId).toBe(f.ice);
    expect(selected.payload?.iceId).toBe(publicInstallationOf(s, f.ice));
    const strength = Number(
      selected.payload?.currentStrengthBoundTrashStrength,
    );
    expect(strength).toBeGreaterThanOrEqual(
      Number(selected.payload?.currentStrengthBoundTrashRequired),
    );
    const label = actionButtonLabel(selected, cards, locale);
    expect(label).toContain(cards[247]!.title);
    expect(label).toContain(cards[491]!.title);
    const englishCards = {
      247: { title: "Invisibility", displayTitle: "Invisibility" },
      491: { title: "Wall of Static", displayTitle: "Wall of Static" },
    };
    const mixed = actionButtonLabel(selected, englishCards, locale);
    expect(mixed).toContain("Invisibility");
    expect(mixed).toContain("Wall of Static");
    expect(selected.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0)).toBe(
      0,
    );
    const before = s;
    s = apply(s, "runner", (a) => a.actionId === selected.actionId);
    expect(s.runner.credits).toBe(before.runner.credits);
    expect(s.runner.heap).toContain(sacrifice);
    expect(s.runner.rig.programs).toContain(f.stealthSources[0]);
    expect(s.runner.rig.programs).not.toContain(sacrifice);
    expect(s.corp.archives).toContain(f.ice);
    expect(s.corp.hq).toContain(f.secondCopy);
    for (const side of ["corp", "runner"] as const) {
      const events = getPlayerView(s, side).publicEvents.slice(-1);
      const receipt = events[0]?.publicPayload.resolvedEffects?.find(
        (e) => e.kind === "runner_strength_bound_ice_trash",
      );
      expect(receipt).toMatchObject({
        sourceDefinitionId: ninja,
        cardDefinitionId: 491,
        paidCardDefinitionId: 247,
        paidCredits: 0,
        amount: strength,
      });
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
      const displayed = accessibleCreditText(html);
      expect(displayed).toContain(
        t("runnerStrengthBoundIceTrash", {
          source: cards[ninja]!.title,
          cost: cards[247]!.title,
          target: cards[491]!.title,
          strength,
          paid: 0,
        }).replace(/\.$/u, ""),
      );
    }
  },
);
