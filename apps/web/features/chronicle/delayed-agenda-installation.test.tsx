import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { expect, it } from "vitest";
import { presentation } from "../../test-utils/chronicle-run-start";
import {
  delayedAgendaInstallation,
  returnAndReinstall,
} from "../../../../packages/engine/src/test-fixtures/delayed-agenda-installation";
import {
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

it("shows the delayed score only while the original agenda remains installed", () => {
  const { offered, declined, delayed, id } = delayedAgendaInstallation();
  const { returned, next } = returnAndReinstall(delayed, id);
  const scored = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(delayed));
  const proof = delayedAgendaInstallation(8).delayed;
  const cards = listPublicCardViews();
  for (const locale of ["de", "en", "fr"] as const) {
    for (const side of ["corp", "runner"] as const) {
      const { render, cardPresentationsById: titles } = presentation(
        cards,
        locale,
        side,
      );
      const text = (state: typeof next) =>
        render(getPlayerView(state, side).publicEvents.slice(-1), "full");
      const agenda = titles[415]!.title;
      const encryption = titles[563]!.title;
      const exit = titles[700]!.title;
      const home = locale === "fr" ? "QG" : "HQ";
      for (const stage of [offered, declined, returned]) {
        const outcome = text(stage);
        expect(outcome).toContain(exit);
        expect(outcome).toContain(home);
        expect(outcome).not.toContain(agenda);
      }
      expect(text(declined)).toMatch(/verzichtet|declined|refusée/);
      expect(text(returned)).toMatch(/1 Credit|1 credit|1 crédit/);
      expect(text(delayed)).toContain(agenda);
      expect(text(delayed)).toContain(encryption);
      expect(text(proof)).toContain(titles[8]!.title);
      expect(text(proof)).toMatch(
        /nicht als Programm|declined to install|ne pas installer/,
      );
      for (const stage of [delayed, proof])
        expect(text(stage)).toContain(
          {
            de: "wenn sie bis dahin im Fort bleibt",
            en: "if it stays in the fort until then",
            fr: "si le projet reste dans le fort jusque-là",
          }[locale],
        );
      expect(text(scored)).toContain(encryption);
      expect(text(scored)).toContain(agenda);
      expect(text(scored)).toMatch(
        /1 Agendapunkt|1 agenda point|1 point de projet/,
      );
      expect(text(next)).not.toContain(titles[415]!.title);
    }
  }
});
