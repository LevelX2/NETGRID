import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { expect, it } from "vitest";
import { presentation } from "../../test-utils/chronicle-run-start";
import {
  answerBoardMember,
  boardMemberStart,
  finishLook,
  startRunnerWithLooks,
  virusLookStart,
} from "../../../../packages/engine/src/test-fixtures/turn-start-continuations";

it("shows each start offer and private look without disclosing cards to the other side", () => {
  const { start, drawn } = boardMemberStart();
  const accepted = answerBoardMember(drawn, true);
  const declined = answerBoardMember(accepted, false);
  const install = answerBoardMember(
    boardMemberStart(2, "different-rolls").drawn,
    false,
  );
  const hq = startRunnerWithLooks(virusLookStart());
  const rd = finishLook(hq);
  const end = finishLook(rd);
  const cards = listPublicCardViews();
  for (const locale of ["de", "en", "fr"] as const) {
    for (const side of ["corp", "runner"] as const) {
      const { render, cardPresentationsById: titles } = presentation(
        cards,
        locale,
        side,
      );
      const text = (state: typeof start) =>
        render(getPlayerView(state, side).publicEvents.slice(-1), "full");
      const agenda = titles[59]!.title;
      const draw = ["eine Karte ziehen", "draw a card", "piocher une carte"];
      const credit = [
        "einen Credit nehmen",
        "take one credit",
        "prendre un crédit",
      ];
      const lang = ["de", "en", "fr"].indexOf(locale);
      const offer = text(start);
      expect(offer).toContain(agenda);
      expect(offer).toContain("4");
      expect(offer).toContain(draw[lang]);
      const next = text(accepted);
      expect(next).toContain(agenda);
      expect(next).toContain(draw[lang]);
      expect(next).toContain(credit[lang]);
      expect(next).toContain("3");
      expect(next).toMatch(
        /nimmt die Zusatzaktion|accepts the extra action|accepte l’action supplémentaire/,
      );
      const refusal = text(declined);
      expect(refusal).toContain(agenda);
      expect(refusal).toContain(credit[lang]);
      expect(refusal).toMatch(/verzichtet|declines|refuse/);
      expect(text(install)).toMatch(
        /eine Karte installieren|install a card|installer une carte/,
      );
      for (const stage of [hq, rd]) {
        expect(text(stage)).toContain(titles[220]!.title);
        expect(text(stage)).toContain("HQ");
      }
      for (const stage of [rd, end]) {
        expect(text(stage)).toContain(titles[229]!.title);
        expect(text(stage)).toContain(locale === "de" ? "F&E" : "R&D");
      }
      if (side === "corp") {
        for (const pending of [hq, rd]) {
          const id = String(pending.pendingChoice!.options[0]!.value);
          const secret = titles[pending.cardInstances[id]!.definitionId]!.title;
          for (const stage of [hq, rd, end])
            expect(text(stage)).not.toContain(secret);
        }
      }
    }
  }
});
