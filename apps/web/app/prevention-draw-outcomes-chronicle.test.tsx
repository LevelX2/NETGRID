import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import { cardSpec as supply } from "../../../packages/cards/src/specs/maintenance-window/mw_c27_supply-requisition.card-spec";
import {
  apply,
  chooseValue,
  encounter,
  fire,
  fixture,
  choose,
  prevent,
} from "../../../tests/maintenance-window/repair-reactive-group/fixture";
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
      const baseDraw = supply.engine.abilities[0]!.effects[0]!.amount;
      if (mode === "draw") {
        state = corpFixture(628, 10);
        start = state.eventLog.length;
        source = 628;
        drawn = state.corp.rd[0];
        const before = state.corp.rd.length;
        state = apply(state, operation(state, 628)!);
        expect(state.corp.rd).toHaveLength(before - baseDraw);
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
        if (damage) {
          source = mode === "damage_pass" ? 9 : 676;
          const before = state.runner.grip.length;
          state =
            mode === "damage_pass"
              ? choose(state, "pass")
              : prevent(state, f.installed[676]![0]!, 1, 2);
          expect(state.runner.grip).toHaveLength(
            before - (mode === "damage_pass" ? 2 : 0),
          );
        } else {
          state = chooseValue(chooseValue(state, 0), 0);
          expect(state.runner.tags).toBe(1);
          expect(state.pendingChoice?.presentationKey).toBe(
            "run_tag_receipt_removal",
          );
          const remove = mode !== "tag_pass";
          source = 678;
          drawn = state.runner.stack[0];
          const before = state.runner.stack.slice();
          state = chooseValue(state, remove ? 1 : 0);
          expect(state.runner.tags).toBe(remove ? 0 : 1);
          expect(state.runner.stack).toEqual(before);
          expect(state.runner.heap.includes(f.installed[678]![0]!)).toBe(
            remove,
          );
        }
        expect(state.pendingChoice).toBeUndefined();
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
        if (mode === "draw")
          expect(text).toMatch(
            new RegExp(`\\b${baseDraw}.*(Karte|card|carte)`, "i"),
          );
        if (mode.startsWith("tag_")) {
          const removed = mode !== "tag_pass";
          expect(events.at(-1)!.publicPayload).toMatchObject({
            runTagReceiptRemovalAccepted: removed,
            runTagReceiptRemovalSourceDefinitionId: 678,
            runnerTagsAfter: removed ? 0 : 1,
          });
          expect(text).toContain(presentations[461]!.title);
          expect(text).toMatch(/1 (Tag|tag|balise)/);
          expect(text).toMatch(
            removed
              ? /getrasht|trashed|effacée/i
              : /nicht entfernt|not removed|pas été retirée/i,
          );
        }
        if (mode === "damage_pass")
          expect(text).toMatch(/2.*(Schaden|damage|dégât)/i);
        if (mode === "damage_pay")
          expect(text).toMatch(/1.*(Credit|credit|crédit)/);
        if (mode === "damage_pay")
          expect(text).toMatch(/Wartung|maintained|maintenance/i);
        if (mode === "damage_pass")
          expect(text).toMatch(/verzichtet|declined|refusée|refusé/i);
        expect(text).not.toMatch(
          /Aktion ausgeführt|Auswahl aufgelöst|Action executed|Choice resolved|resolved a choice|résolu un choix/i,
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
