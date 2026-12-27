import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  choose,
  offer,
  surgeState,
} from "../../../../tests/chrysalid-matrix/surge-suppressor/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { spacedMarkupText } from "../../test-utils/markup";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  724: {
    title: "Emergency Mandate",
    type: "agenda",
    localizations: { de: { title: "Notfallvollmacht", rulesText: "" } },
  },
  505: {
    title: "Netwatch Credit Voucher",
    type: "operation",
    localizations: { de: { title: "Netwatch-Creditgutschein", rulesText: "" } },
  },
  273: {
    title: "Shield",
    type: "program",
    localizations: { de: { title: "Schutzschild", rulesText: "" } },
  },
  1049: {
    title: "Surge Suppressor",
    type: "hardware",
    localizations: { de: { title: "Überspannungsschutz", rulesText: "" } },
  },
};

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows source, amount, and actually prevented repayment to $side in $locale",
  ({ locale, side }) => {
    const f = surgeState({ corp: true, shield: true });
    const tagged = apply(
      f.state,
      offer(
        f.state,
        "corp",
        (a) => a.type === "play_operation" && a.source === f.operation,
      ),
    );
    const deferred = choose(tagged, "pass");
    const due = apply(
      deferred,
      offer(deferred, "corp", (a) => a.type === "end_turn"),
    );
    const prevention =
      due.pendingChoice!.options.find(
        (o) => o.id !== "pass" && o.value === 2,
      ) ??
      due.pendingChoice!.options.find((o) =>
        o.id.endsWith("__prevent_amount_2"),
      )!;
    const after = choose(due, prevention.id);
    expect(due.imminentEvent).toMatchObject({
      source: { definitionId: 1049 },
      deferredDamageRepayment: true,
      payload: { amount: 2 },
    });
    expect(after.deferredRunnerDamage).toBeUndefined();
    expect(after.runner.grip).toEqual(deferred.runner.grip);
    const events = getPlayerView(after, side).publicEvents;
    const effects = events.flatMap(
      (e) => e.publicPayload.resolvedEffects ?? [],
    );
    expect(effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          reason: "deferred_damage_settled",
          amount: 0,
          sourceDefinitionId: 1049,
          damageType: "net",
        }),
      ]),
    );
    const html = renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel
          events={events}
          side={side}
          cardDetailsById={{}}
          cardPresentationsById={presentations}
          cardLanguage={locale === "de" ? "de" : "en"}
          displayMode="text-card"
          detailMode="simple"
          onFocusCard={() => {}}
        />
      </IntlProvider>,
    );
    const visible = spacedMarkupText(html).replace(/\s+([.,;:])/gu, "$1");
    const source = locale === "de" ? "Überspannungsschutz" : "Surge Suppressor";
    for (const part of [
      { de: "stundet ihn bis zum Zugende", en: "defers it until the end of the turn",
        fr: "les reporte à la fin du tour" },
      { de: "aus der Stundung 2 Netzwerkschaden", en: "2 deferred Net damage is due",
        fr: "2 dégât(s) Réseau sont dus" },
      { de: "Runner erleidet tatsächlich 0", en: "Runner suffers 0 Net damage",
        fr: "Runner subit 0 dégât(s) Réseau" },
    ]) expect(visible.split(part[locale]), visible).toHaveLength(2);
    expect(visible).toContain(source);
    expect(visible).not.toContain(messages[locale].Chronicle.card.unknown);
    expect(visible).not.toContain(messages[locale].Chronicle.effect.resolved.replace("{source}", source));
  },
);
