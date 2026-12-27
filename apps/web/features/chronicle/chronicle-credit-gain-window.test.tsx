import { getPlayerView } from "@netgrid/engine";
import type { PublicGameEvent } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import {
  fixture,
  run,
  choose,
} from "../../../../tests/maintenance-window/anika-pell/fixture";
import { accessibleCreditText } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de, en, fr };
const cards = {
  1233: { title: "Anika Pell" },
  541: { title: "Investment Firm" },
};
const words = {
  de: {
    open: /wählt/giu,
    redirect: /dafür/giu,
    kept: /keine Credits auf Investment Firm umgeleitet/giu,
    end: /abgebrochen/giu,
  },
  en: {
    open: /choosing/giu,
    redirect: /to place/giu,
    kept: /no credits redirected/giu,
    end: /jacked out/giu,
  },
  fr: {
    open: /choisit/giu,
    redirect: /pour placer/giu,
    kept: /aucun crédit redirigé/giu,
    end: /déconnexion du piratage/giu,
  },
};

it.each(["de", "en", "fr"] as const)(
  "projects the current allocation, paid receipts and window diagnostics in %s",
  (locale) => {
    const f = fixture(2, true, true);
    const a = run(f.state);
    const b = choose(a, "redirect_1");
    const done = choose(b, "redirect_0");
    const keys = words[locale];
    const t = createTranslator({
      locale,
      messages: messages[locale],
      namespace: "Chronicle",
      onError: (error) => {
        throw error;
      },
    });
    const expected = {
      subject: "",
      sourceKnown: "yes",
      source: "Anika Pell · " + t("server.hq"),
      target: "Investment Firm",
    };
    const paidA = t("details.creditGainRedirected", {
      ...expected,
      pool: 1,
      redirected: 1,
      hosted: 2,
    }).trim();
    const paidB = t("details.creditGainKept", { ...expected, pool: 2 }).trim();
    const generic = t("event.choiceResolved", { subject: "" }).replace(
      /^\s*:\s*/u,
      "",
    );
    for (const side of ["corp", "runner"] as const) {
      const visible = getPlayerView(done, side).publicEvents.slice(-3);
      const [first, dual, end] = visible as [
        PublicGameEvent,
        PublicGameEvent,
        PublicGameEvent,
      ];
      const original = structuredClone(visible);
      function show(events: PublicGameEvent[], context = events) {
        const html = renderToStaticMarkup(
          <IntlProvider
            locale={locale}
            messages={messages[locale]}
            timeZone="UTC"
            onError={(error) => {
              throw error;
            }}
          >
            <ChroniclePanel
              events={events}
              turnContextEvents={context}
              side={side}
              cardDetailsById={{}}
              cardPresentationsById={cards}
              displayMode="text-card"
              detailMode="simple"
              cardLanguage="en"
              onFocusCard={() => {}}
            />
          </IntlProvider>,
        );
        const text = accessibleCreditText(html);
        const count = (pattern: RegExp) => text.match(pattern)?.length ?? 0;
        return {
          text,
          counts: [count(keys.open), count(keys.redirect), count(keys.kept)],
          diagnostics: Array.from(
            html.matchAll(/data-chronicle-diagnostic="([^"]+)"/g),
            (m) => m[1],
          ),
        };
      }
      const opening = show([first]);
      expect(opening.counts, opening.text).toEqual([1, 0, 0]);
      const middle = show([first, dual, structuredClone(dual)]);
      expect(middle.counts, middle.text).toEqual([1, 1, 0]);
      const result = show(visible);
      expect(result.counts, result.text).toEqual([0, 1, 1]);
      expect(result.text).toMatch(keys.end);
      expect(middle.text).toContain(paidA);
      expect(middle.text).not.toContain(paidB);
      expect(result.text).toContain(paidA);
      expect(result.text).toContain(paidB);
      expect(show([end]).text).toContain(paidB);
      expect(show([end]).text).not.toContain(paidA);
      expect(result.diagnostics).toEqual([]);
      const cut = show([dual, end], visible);
      expect(cut.counts, cut.text).toEqual([0, 1, 1]);
      expect(cut.diagnostics).toEqual(["missing_start"]);
      const single = show([dual]);
      expect(single.counts, single.text).toEqual([1, 1, 0]);
      expect(single.diagnostics).toEqual(["missing_start"]);
      expect(show([end]).diagnostics).toEqual(["missing_start"]);
      const gap = show([first, end]);
      expect(gap.diagnostics).toEqual(["step_gap"]);
      expect(gap.counts, gap.text).toEqual([1, 0, 1]);
      const revised = show([
        first,
        { ...dual, historyRevision: 2 },
        { ...end, historyRevision: 2 },
      ]);
      expect(revised).toEqual(result);
      const broken = structuredClone(dual);
      broken.publicPayload.creditGainReplacement!.resolved!.choiceId = "SECRET";
      const conflict = show([first, broken, end]);
      expect(conflict.diagnostics).toEqual(["binding_mismatch"]);
      expect(conflict.counts, conflict.text).toEqual([1, 1, 1]);
      expect(conflict.text).not.toContain("SECRET");
      const wrongAmount = structuredClone(dual);
      wrongAmount.publicPayload.creditGainReplacement!.resolved!.hostedCredits = 99;
      const inconsistent = show([first, wrongAmount]);
      expect(inconsistent.text).not.toContain("99");
      expect(inconsistent.diagnostics).toEqual(["invalid_receipt"]);
      const invalid = structuredClone(dual);
      invalid.publicPayload.creditGainReplacement!.resolved!.poolCredits = -99;
      const isolated = show([first, invalid]);
      expect(isolated.diagnostics).toEqual(["invalid_receipt"]);
      expect(isolated.counts, isolated.text).toEqual([2, 0, 0]);
      expect(isolated.text).not.toContain("99");
      const closed = show([first, invalid, end]);
      expect(closed.counts, closed.text).toEqual([1, 0, 1]);
      expect(closed.text).not.toContain(generic);
      expect(closed.text).not.toContain("99");
      const lost = structuredClone(end);
      delete lost.publicPayload.creditGainReplacement!.resolved;
      const unbound = show([dual, lost]);
      expect(unbound.diagnostics).toContain("invalid_receipt");
      expect(unbound.text).not.toContain(generic);
      const absent = structuredClone(dual);
      delete absent.publicPayload.creditGainReplacement!.resolved;
      const mixed = show([first, absent, end]);
      expect(mixed.diagnostics).toContain("invalid_receipt");
      expect(mixed.counts, mixed.text).toEqual([1, 0, 1]);
      expect(mixed.text).toContain(
        messages[locale].Chronicle.panel.receiptInvalid,
      );
      const basic = structuredClone(first);
      basic.type = "gain_credit";
      basic.publicPayload.actionType = "gain_credit";
      basic.publicPayload.actor = "corp";
      const settled = show([basic, dual, end]);
      expect(settled.counts).toEqual([0, 1, 1]);
      expect(settled.text).toContain(
        t("details.creditAllocationAction", { subject: "" }).replace(/^\s*:\s*/u, ""),
      );
      delete basic.publicPayload.creditGainReplacement;
      const incomplete = show([basic]);
      expect(incomplete.diagnostics).toContain("invalid_receipt");
      expect(incomplete.text).toContain(
        messages[locale].Chronicle.panel.receiptInvalid,
      );
      expect(incomplete.text).not.toMatch(/1 (Credit|credit|crédit)/u);
      expect(opening.text).toMatch(keys.end);
      expect(visible).toEqual(original);
    }
  },
);
