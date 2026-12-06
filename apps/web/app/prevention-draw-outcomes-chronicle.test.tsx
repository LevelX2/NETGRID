import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { afterEach, expect, it } from "vitest";
import { chooseRunnerAction } from "../../../packages/ai/src/index";
import { resetResidentPlanPortfolioMemory } from "../../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { releaseAiMatchRuntime } from "../../../packages/ai/src/runtime/match-runtime-memory";
import {
  apply,
  chooseValue,
  encounter,
  fire,
  fixture,
  offer,
} from "../../../tests/maintenance-window/repair-reactive-group/fixture";
import { input } from "../../../tests/maintenance-window/repair-reactive-group/ai-fixture";
import {
  fixture as corpFixture,
  operation,
} from "../../../tests/maintenance-window/neutral-operations/fixture";
import { ChroniclePanel } from "../features/chronicle/ChroniclePanel";
import { accessibleCreditMarkup } from "../test-utils/credit-markup";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";

const messages = { de, en, fr };
afterEach(resetResidentPlanPortfolioMemory);
it.each(["de", "en", "fr"] as const)(
  "renders actual prevention, pass and ordinary draw outcomes in %s from both sides",
  (locale) => {
    const presentations = Object.fromEntries(
      listPublicCardViews().map((c) => [
        c.cardDefinitionId,
        { title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const mode of [
      "damage_pass",
      "damage_pay",
      "tag_pass",
      "tag_pay",
      "tag_tax_pay",
      "draw",
    ] as const) {
      let state, start, source, drawn: string | undefined;
      if (mode === "draw") {
        state = corpFixture(628, 10);
        start = state.eventLog.length;
        source = 628;
        drawn = state.corp.rd[0];
        state = apply(state, operation(state, 628)!);
      } else {
        const damage = mode.startsWith("damage"),
          f = fixture(
            damage ? [676, 660] : [678],
            damage ? 9 : 461,
            mode === "tag_pass" || mode === "tag_tax_pay",
          );
        f.state.runner.credits =
          mode === "damage_pass"
            ? 1
            : mode === "damage_pay" || mode === "tag_tax_pay"
              ? 2
              : 0;
        state = encounter(f);
        start = state.eventLog.length;
        state = fire(state);
        if (!damage) state = chooseValue(chooseValue(state, 0), 0);
        drawn = state.runner.stack[0];
        source =
          mode === "damage_pass"
            ? 9
            : mode === "damage_pay"
              ? 676
              : mode === "tag_pass"
                ? 461
                : 678;
        releaseAiMatchRuntime(state.matchId);
        const d = chooseRunnerAction(input(state));
        state = apply(
          state,
          offer(state, "runner", (a) => a.actionId === d.actionId),
          d.selectedChoices,
        );
        for (let n = 0; n < 8 && state.pendingChoice; n++) {
          const next = chooseRunnerAction(input(state));
          state = apply(
            state,
            offer(state, "runner", (a) => a.actionId === next.actionId),
            next.selectedChoices,
          );
        }
      }
      for (const side of ["corp", "runner"] as const) {
        const events = getPlayerView(state, side).publicEvents.slice(start);
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
          >
            <ChroniclePanel
              events={events}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={presentations}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = accessibleCreditMarkup(html).replace(/<[^>]*>/g, "");
        expect(text).toContain(presentations[source]!.title);
        if (mode === "draw") expect(text).toMatch(/4.*(Karte|card|carte)/i);
        if (mode === "tag_pay" || mode === "tag_tax_pay")
          expect(text).toMatch(/2.*(Karte|card|carte)/i);
        if (mode === "tag_pass") expect(text).toMatch(/1.*(Tag|tag|marquage)/);
        if (mode === "damage_pass")
          expect(text).toMatch(/2.*(Schaden|damage|dégât)/i);
        if (mode === "damage_pay")
          expect(text).toMatch(/1.*(Credit|credit|crédit)/);
        if (mode === "damage_pay")
          expect(text).toMatch(/Wartung|maintained|maintenance/i);
        if (mode === "damage_pass" || mode === "tag_pass")
          expect(text).toMatch(/verzichtet|declined|refusée|refusé/i);
        expect(text).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved/,
        );
        expect(html).not.toContain('"runnerPreventionQuote"');
        if (drawn) {
          expect(html).not.toContain(drawn);
          expect(JSON.stringify(events)).not.toContain(drawn);
        }
      }
    }
  },
);
