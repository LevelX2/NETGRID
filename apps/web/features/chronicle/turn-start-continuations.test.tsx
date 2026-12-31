import { listPublicCardViews } from "@netgrid/cards/server";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { apply } from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { expect, it } from "vitest";
import { automaticCorpMandatoryDrawAction } from "../../app/action-board/automatic-actions";
import { presentation } from "../../test-utils/chronicle-run-start";
import {
  answerBoardMember,
  boardMemberStart,
  finishLook,
  startRunnerWithLooks,
  virusLookStart,
} from "../../../../packages/engine/src/test-fixtures/turn-start-continuations";

it("shows each start offer and private look without disclosing cards to the other side", () => {
  const { before, start } = boardMemberStart(2, "board-sequence-5");
  expect(
    getLegalActions(start, "corp").some((a) => a.type === "mandatory_draw"),
  ).toBe(false);
  expect(
    automaticCorpMandatoryDrawAction(
      getPlayerView(start, "corp"),
      getLegalActions(start, "corp"),
      "corp",
    ),
  ).toBeUndefined();
  expect(start.actionEconomy?.pendingOffer?.restriction).toBe("draw_card");
  const accepted = answerBoardMember(start, true);
  expect(accepted.actionEconomy?.pendingOffer?.restriction).toBe("gain_credit");
  expect(
    getLegalActions(accepted, "corp").some((a) => a.type === "mandatory_draw"),
  ).toBe(false);
  expect(
    automaticCorpMandatoryDrawAction(
      getPlayerView(accepted, "corp"),
      getLegalActions(accepted, "corp"),
      "corp",
    ),
  ).toBeUndefined();
  const declined = answerBoardMember(accepted, false);
  expect(declined.corp.hq).toEqual(start.corp.hq);
  expect(
    getLegalActions(declined, "corp").some((a) => a.type === "mandatory_draw"),
  ).toBe(true);
  expect(
    automaticCorpMandatoryDrawAction(
      getPlayerView(declined, "corp"),
      getLegalActions(declined, "corp"),
      "corp",
    )?.type,
  ).toBe("mandatory_draw");
  const drawn = apply(declined, "corp", (a) => a.type === "mandatory_draw");
  expect(drawn.corp.hq).toHaveLength(start.corp.hq.length + 1);
  const replay = replayEvents(
    before,
    drawn.eventLog.slice(before.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(drawn));
  const install = answerBoardMember(
    boardMemberStart(2, "board-sequence-11").start,
    false,
  );
  expect(install.actionEconomy?.pendingOffer?.restriction).toBe("corp_install");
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
      expect(offer).toContain(
        String(start.actionEconomy!.pendingOffer!.dieRoll),
      );
      expect(offer).toContain(draw[lang]);
      const next = text(accepted);
      expect(next).toContain(agenda);
      expect(next).toContain(draw[lang]);
      expect(next).toContain(credit[lang]);
      expect(next).toContain(
        String(accepted.actionEconomy!.pendingOffer!.dieRoll),
      );
      expect(next).toMatch(
        /nimmt die Zusatzaktion|accepts the extra action|accepte l’action supplémentaire/,
      );
      const refusal = text(declined);
      expect(refusal).toContain(agenda);
      expect(refusal).toContain(credit[lang]);
      expect(refusal).toMatch(/verzichtet|declines|refuse/);
      // A printed restricted *draw a card* option is not a mandatory draw.
      // Actual rendered turn-start events must show both decisions first.
      const history = (state: typeof start) =>
        getPlayerView(state, side).publicEvents.filter(
          (e) => e.stateVersionAfter > before.stateVersion,
        );
      const events = history(drawn);
      expect(events.map((e) => e.type)).toEqual([
        "end_turn",
        "trigger_ability",
        "trigger_ability",
        "mandatory_draw",
      ]);
      expect(history(replay.state)).toEqual(events);
      expect(text(drawn)).toMatch(
        /Pflichtkarte gezogen|Pflichtziehen|mandatory card|mandatory draw|carte obligatoire piochée|pioche obligatoire/i,
      );
      if (side === "runner") {
        const drawnId = drawn.corp.hq.find(
          (id) => !declined.corp.hq.includes(id),
        );
        expect(drawnId).toBeDefined();
        expect(JSON.stringify(events)).not.toContain(drawnId!);
      }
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
