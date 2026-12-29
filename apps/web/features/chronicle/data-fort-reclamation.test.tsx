import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { expect, it } from "vitest";
import { presentation } from "../../test-utils/chronicle-run-start";
import {
  applyChoices,
  keepOnlyCorpHqCards,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  reclamationPosition,
  scoreReclamation,
} from "../../../../packages/engine/src/test-fixtures/data-fort-reclamation";

it("keeps scoring visible, hides HQ and distinguishes the lock, decline, installation and rez", () => {
  const blocked = scoreReclamation(reclamationPosition(true).before);
  const empty = reclamationPosition(false).before;
  keepOnlyCorpHqCards(empty, []);
  const unavailable = scoreReclamation(empty);
  const { before, wall } = reclamationPosition(false);
  const offered = scoreReclamation(before);
  const declined = applyChoices(offered, "corp", []);
  const installed = applyChoices(offered, "corp", ["card_" + wall]);
  const rezzed = applyChoices(installed, "corp", [
    installed.pendingChoice!.options[0]!.id,
  ]);
  const skipped = applyChoices(installed, "corp", []);
  const cards = listPublicCardViews();
  for (const locale of ["de", "en", "fr"] as const) {
    for (const side of ["corp", "runner"] as const) {
      const { render, cardPresentationsById: titles } = presentation(
        cards,
        locale,
        side,
      );
      const text = (state: typeof offered) =>
        render(getPlayerView(state, side).publicEvents.slice(-1), "full");
      const agenda = titles[409]!.title;
      const ice = titles[449]!.title;
      const lock = titles[204]!.title;
      for (const stage of [
        blocked,
        unavailable,
        offered,
        declined,
        installed,
        skipped,
      ]) {
        const outcome = text(stage);
        expect(outcome).toContain(agenda);
        expect(outcome).not.toContain(ice);
      }
      expect(text(blocked)).toContain(lock);
      expect(text(blocked)).toContain("10");
      expect(text(unavailable)).toContain("10");
      expect(text(unavailable)).not.toContain(lock);
      for (const stage of [blocked, unavailable, offered])
        expect(text(stage)).toMatch(
          /2 Agendapunkte|2 agenda points|2 points de projet/,
        );
      expect(text(offered)).not.toContain(lock);
      expect(text(offered)).toContain(locale === "fr" ? "QG" : "HQ");
      expect(text(declined)).toContain("10");
      expect(text(installed)).toContain(
        locale === "fr" ? "Serveur distant 2" : "Remote 2",
      );
      expect(text(installed)).toMatch(
        /Karte rezzen|rez the current card|activer la carte/,
      );
      expect(text(rezzed)).toContain(agenda);
      expect(text(rezzed)).toContain(ice);
      expect(text(rezzed)).toContain("9");
      expect(text(skipped)).toContain("10");
    }
  }
});
