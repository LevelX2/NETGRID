import { testCardTitle } from "../../../tests/fixtures/card-title";
import { buildMatchPlayerOffer, getPlayerView, traceCorpBaseStrength } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  main,
  startAgenda,
  action,
  apply,
  select,
  income,
  finishTraceWithZeroBids,
} from "../../../tests/maintenance-window/direction-finding-hub/fixture";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { formatChronicleEvent, type ChronicleTranslate } from "./chronicle";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "./action-board-ui";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { publicChronicleCardDefinitionIds } from "../features/chronicle/chronicle-public-card-ids";

const messages = { de, en, fr };
it.each(["de", "en", "fr"] as const)(
  "renders native trace choices, income, overload and maintenance in %s for both sides",
  (locale) => {
    const sourceName = testCardTitle(726, locale);
    const traceSourceName =
      testCardTitle(419, locale);
    const presentations = {
      726: { title: sourceName },
      419: { title: traceSourceName },
    };
    const f = startAgenda(main(2));
    const paid = select(f.state, "boost"),
      declined = select(f.state, "pass");
    const completed = finishTraceWithZeroBids(select(paid, "pass"));
    const repaired = apply(
      completed,
      action(
        completed,
        "corp",
        (a) => a.type === "repair_card" && a.source === f.sources[0],
      ),
    );
    const gained = apply(repaired, income(repaired, f.sources[0]!));
    const first = f.sources[0]!, second = f.sources[1]!;
    expect(traceCorpBaseStrength(paid.trace!)).toBe(traceCorpBaseStrength(f.state.trace!) + 3);
    expect(traceCorpBaseStrength(declined.trace!)).toBe(traceCorpBaseStrength(f.state.trace!));
    expect(paid.cardInstances[first]!.maintenance).toBe(true);
    expect(paid.cardInstances[second]!.maintenance).not.toBe(true);
    expect(declined.cardInstances[first]!.maintenance).not.toBe(true);
    expect(repaired.cardInstances[first]!.maintenance).not.toBe(true);
    expect(repaired.corp.credits).toBe(completed.corp.credits - 1);
    expect(repaired.corp.clicks).toBe(completed.corp.clicks - 1);
    expect(gained.corp.credits).toBe(repaired.corp.credits + 2);
    expect(gained.corp.clicks).toBe(repaired.corp.clicks - 1);
    for (const view of [
      getPlayerView(f.state, "corp"),
      buildMatchPlayerOffer(getPlayerView(f.state, "corp")),
    ]) {
      const choice = view.pendingChoice!;
      const boost = choice.options.find(
        (o) => o.id === "boost" || o.value === f.sources[0],
      )!;
      expect(
        choiceOptionPresentationLabel(choice, boost, locale, presentations),
      ).toContain("+3");
      expect(
        choiceOptionPresentationLabel(choice, boost, locale, presentations),
      ).toContain(sourceName);
      const pass = choice.options.find((o) => o.value === "pass")!;
      expect(
        choiceOptionPresentationLabel(choice, pass, locale, presentations),
      ).toMatch(/Aktiv|active/);
      expect(choicePromptPresentationLabel(choice, locale)).not.toContain(
        "trace_start_boost",
      );
    }
    const translate = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (e) => {
        throw e;
      },
    }) as unknown as ChronicleTranslate;
    for (const [kind, state] of [
      ["offered", f.state],
      ["paid", paid],
      ["declined", declined],
      ["repaired", repaired],
      ["income", gained],
    ] as const) {
      for (const side of ["corp", "runner"] as const) {
        const event = getPlayerView(state, side).publicEvents.at(-1)!;
        expect(publicChronicleCardDefinitionIds(event)).toContain(726);
        const item = formatChronicleEvent(event, side, {
          translate,
          cardPresentationsById: presentations,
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
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage={locale}
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        expect(html, kind + ":" + side).toContain(sourceName);
        expect(html.match(/class="chronicleEntry /g)).toHaveLength(1);
        expect(html).not.toContain(f.sources[0]!);
        if (kind === "offered" || kind === "paid" || kind === "declined")
          expect(item.title).toContain(traceSourceName);
        if (kind === "paid") {
          expect(item.title).toContain("+3");
          if (locale === "de") expect(item.title).toContain("Aufspürversuch");
          expect(item.title).toContain("2 → 5");
          expect(item.title).toMatch(
            /keine aktiven Fähigkeiten|no active abilities|plus de capacités actives/,
          );
        }
        if (kind === "declined")
          expect(item.title).toMatch(
            /bleibt aktiv|kept .* active|reste active/,
          );
        if (kind === "repaired")
          expect(item.title).toMatch(/Wartung|Maintenance|maintenance/);
        if (kind === "income") expect(item.title).toContain("2");
      }
    }
  },
);
