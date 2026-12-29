import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { expect, it } from "vitest";
import { presentation } from "../../test-utils/chronicle-run-start";
import {
  apply,
  applyChoice,
  applyChoices,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  scoredHeadhunters,
  priorityWithScrapEater,
  fundedReclamation,
} from "../../../../packages/engine/src/test-fixtures/scored-agenda-continuations";

it("shows only settled agenda consequences in both views", () => {
  const { start, agenda, pdca } = scoredHeadhunters(true);
  const opened = apply(
    start,
    "corp",
    (a) => a.source === agenda && a.type === "activated_card_ability",
  );
  const hit = applyChoice(opened, "corp", "replace_" + pdca + "_0");
  const replaced = applyChoice(opened, "corp", "replace_" + pdca + "_1");
  const direct = scoredHeadhunters(false);
  const immediate = apply(
    direct.start,
    "corp",
    (a) => a.source === direct.agenda && a.type === "activated_card_ability",
  );
  const pr = priorityWithScrapEater();
  const scored = apply(pr.start, "corp", (a) => a.type === "score_agenda");
  const rez = applyChoice(
    scored,
    "corp",
    scored.pendingChoice!.options.find((o) =>
      o.id.startsWith("rez_" + pr.ice + "_"),
    )!.id,
  );
  const hosted = applyChoices(rez, "corp", ["card_" + pr.target]);
  const skipped = applyChoices(rez, "corp", []);
  const declined = applyChoice(scored, "corp", "skip");
  const { funded, firstIce } = fundedReclamation(439);
  const df = apply(funded, "corp", (a) => a.type === "score_agenda");
  const installed = applyChoices(df, "corp", ["card_" + firstIce]);
  const paid = applyChoice(installed, "corp", "card_" + firstIce);
  const cards = listPublicCardViews();
  for (const locale of ["en", "de", "fr"] as const) {
    for (const side of ["corp", "runner"] as const) {
      const { render, cardPresentationsById: titles } = presentation(
        cards,
        locale,
        side,
      );
      const text = (state: typeof start) =>
        render(getPlayerView(state, side).publicEvents.slice(-1), "full");
      const words = {
        de: {
          limit: "Handlimit des Runners beträgt jetzt ",
          offer: "ohne Grundkosten",
          archive: "Archiv",
          position: "F&E, ICE 1",
          spent: "1 weiteren Credit",
          declined: "verzichtet",
          damage: "Fleischschaden",
          none: "kein ICE",
        },
        en: {
          limit: "hand limit is now ",
          offer: "without paying its base cost",
          archive: "Archives",
          position: "R&D, ICE 1",
          spent: "1 additional credit",
          declined: "declines",
          damage: "meat damage",
          none: "no ICE",
        },
        fr: {
          limit: "limite de main du Runner est désormais de ",
          offer: "sans payer son coût de base",
          archive: "Archives",
          position: "R&D, glace 1",
          spent: "1 crédit supplémentaire",
          declined: "renonce",
          damage: "dégâts physiques",
          none: "zéro glace",
        },
      }[locale];
      expect(text(opened)).toContain(titles[61]!.title);
      expect(text(opened)).toContain(titles[64]!.title);
      expect(text(opened)).not.toContain(words.limit);
      for (const settled of [hit, immediate, replaced]) {
        const outcome = text(settled);
        expect(outcome).toContain(titles[61]!.title);
        expect(outcome).toContain(words.damage);
        expect(outcome).toContain(words.limit + (settled === replaced ? 5 : 4));
      }
      expect(text(replaced)).toContain("PDCA");
      expect(text(scored)).toContain(titles[424]!.title);
      expect(text(scored)).toContain(words.offer);
      expect(text(scored)).not.toContain(titles[1319]!.title);
      expect(text(declined)).toContain(words.declined);
      expect(text(declined)).not.toContain(titles[1319]!.title);
      expect(text(rez)).toContain(titles[424]!.title);
      expect(text(rez)).toContain(words.offer);
      expect(text(rez)).toContain(words.position);
      expect(text(rez)).toContain(words.archive);
      for (const state of [rez, hosted, skipped])
        expect(text(state)).toContain(titles[1319]!.title);
      expect(text(skipped)).toContain(words.none);
      expect(text(hosted)).not.toContain(words.none);
      expect(text(installed)).not.toContain(titles[439]!.title);
      const payment = text(paid);
      expect(payment).toContain(titles[409]!.title);
      expect(payment).toContain(titles[439]!.title);
      expect(payment).toContain("10 ");
      expect(payment).toContain(words.spent);
    }
  }
});
