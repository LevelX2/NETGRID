import { accessibleCreditText } from "../../test-utils/markup";
import { createTranslator } from "use-intl/core";
import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  apply,
  partition,
  partitionFixture,
  quote,
} from "../../../../tests/chrysalid-matrix/isolated-partition-scheme/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const presentations = {
  1009: {
    title: "Interleaved Data Integrity",
    type: "asset",
    localizations: { de: { title: "Verzahnte Datensicherung", rulesText: "" } },
  },
  1033: {
    title: "Isolated Partition Scheme",
    type: "operation",
    localizations: { de: { title: "Isolierte Partitionen", rulesText: "" } },
  },
};
const f = partitionFixture();
const paid = apply(f.s, partition(f.s, f.ops[0]!, f.asset, 2));

it.each(
  (["de", "en", "fr"] as const).flatMap((locale) =>
    (["corp", "runner"] as const).map((side) => ({ locale, side })),
  ),
)(
  "shows target and paid C033 markers to $side in $locale",
  ({ locale, side }) => {
    expect(f.s.corp.credits - paid.corp.credits).toBe(4);
    expect(paid.cardInstances[f.asset]?.counters?.partition).toBe(2);
    expect(paid.cardInstances[f.upgrade]?.counters?.partition ?? 0).toBe(0);
    expect(quote(paid, f.asset).totalCost - quote(f.s, f.asset).totalCost).toBe(
      2,
    );
    const events = getPlayerView(paid, side).publicEvents;
    const effect = events
      .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
      .find((e) => e.reason === "partition_counter");
    expect(effect).toMatchObject({
      sourceDefinitionId: 1033,
      cardDefinitionId: 1009,
      paidCredits: 2,
      counterMutation: {
        counterType: "partition",
        operation: "add",
        amount: 2,
        before: 0,
        after: 2,
        scope: { kind: "installed_corp_card", serverId: "r1", area: "root" },
      },
    });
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
    const normalize = (text: string) =>
      text.replace(/\s+/gu, " ").replace(/\s+([:.;])/gu, "$1");
    const text = normalize(accessibleCreditText(html));
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
    });
    const target =
      locale === "de"
        ? "Verzahnte Datensicherung"
        : "Interleaved Data Integrity";
    expect(text).toContain(
      locale === "de" ? "Isolierte Partitionen" : "Isolated Partition Scheme",
    );
    const location = t("details.counterTargetRoot", {
      server: `${t("server.remote")} 1`,
      position: 1,
    });
    expect(text).toContain(
      normalize(
        t("details.counterMutationAdded", {
          changed: 2,
          counter: t("details.counter_partition", { amount: 2 }),
          target: t("details.counterTargetNamed", { card: target, location }),
          remaining: 2,
        }),
      ).replace(/\.$/u, ""),
    );
    expect(text).toContain(
      normalize(t("effect.creditsPaidChip", { amount: 2 })),
    );
  },
);
