import { expect, it } from "vitest";
import { applyAction, getPlayerView } from "../../../packages/engine/src/index";
import {
  apply,
  choose,
  offer,
  assertReplay,
  deptBoard,
  impending,
} from "./fixture";

it("charges the printed ordinary rez price instead of the reaction price", () => {
  const short = deptBoard(2);
  expect(() =>
    offer(
      short.corpMain,
      "corp",
      (a) => a.type === "rez_card" && a.source === short.source,
    ),
  ).toThrow();
  const exact = deptBoard(3);
  const normal = offer(
    exact.corpMain,
    "corp",
    (a) => a.type === "rez_card" && a.source === exact.source,
  );
  expect(normal.costs).toEqual([{ credits: 3 }]);
  const after = apply(exact.corpMain, normal);
  expect(after.corp.credits).toBe(0);
  expect(after.cardInstances[exact.source]?.rezzed).toBe(true);
});

it("reacts to a seventh point with a one-credit rez and a separate paid rezzed Sysop sacrifice", () => {
  const f = impending(2);
  expect(f.after.corp.badPublicity).toBe(6);
  expect(f.after.winner).toBeFalsy();
  expect(f.after.pendingChoice?.options.map((o) => o.id).sort()).toEqual([
    "decline",
    "rez:" + f.source,
  ]);
  expect(getPlayerView(f.after, "runner").pendingChoice).toBeUndefined();
  const rez = choose(f.after, "rez:" + f.source);
  expect(rez.cardInstances[f.source]?.rezzed).toBe(true);
  expect(rez.corp.credits).toBe(1);
  expect(rez.corp.badPublicity).toBe(6);
  const after = choose(rez, "prevent:" + f.source + ":" + f.sysop);
  expect(after.corp.credits).toBe(0);
  expect(after.corp.archives).toContain(f.sysop);
  expect(after.corp.badPublicity).toBe(6);
  expect(after.winner).toBeFalsy();
  expect(after.pendingChoice).toBeFalsy();
  expect(after.activeSide).toBe("runner");
  assertReplay(f.before, after);

  const decline = choose(f.after, "decline");
  expect(decline.corp.badPublicity).toBe(7);
  expect(decline.winner).toBe("runner");
  assertReplay(f.before, decline);
});

it("cannot prevent with an un-rezzed Sysop or with the credits already spent on rez", () => {
  const noSysop = impending(1, true, false);
  expect(noSysop.after.winner).toBe("runner");
  const short = impending(1);
  const wrong = applyAction(short.after, {
    matchId: short.after.matchId,
    clientKnownStateVersion: short.after.stateVersion,
    side: "corp",
    actionId: offer(short.after, "corp", (a) => a.type === "resolve_choice")
      .actionId,
    selectedChoices: {
      choiceId: short.after.pendingChoice!.choiceId,
      selectedOptionIds: ["prevent:" + short.source + ":" + short.sysop],
    },
  });
  expect(wrong.ok).toBe(false);
  expect(short.after.corp.credits).toBe(1);
  expect(short.after.corp.archives).not.toContain(short.sysop);
  const rez = choose(short.after, "rez:" + short.source);
  expect(rez.corp.credits).toBe(0);
  expect(rez.winner).toBe("runner");
  expect(rez.corp.badPublicity).toBe(7);
  assertReplay(short.before, rez);
});

it("recovers exactly one upgrade, reveals only that card, and pays one action and credit", async () => {
  const { moveCorpCardToArchivesFaceup } =
    await import("../../../packages/engine/src/game/state/zone-mutation");
  const { CARD_DEFINITIONS_BY_ID } =
    await import("../../../packages/engine/src/index");
  const f = deptBoard(1, true, true, true);
  const other = f.corpMain.corp.hq.find(
    (id) =>
      CARD_DEFINITIONS_BY_ID[f.corpMain.cardInstances[id]!.definitionId]!
        .type !== "upgrade",
  )!;
  moveCorpCardToArchivesFaceup(f.corpMain, other);
  const action = offer(
    f.corpMain,
    "corp",
    (a) =>
      a.payload?.installedArchivesRecovery === true && a.source === f.source,
  );
  expect(action.costs).toEqual([{ clicks: 1, credits: 1 }]);
  const opened = apply(f.corpMain, action);
  expect(opened.corp.credits).toBe(0);
  expect(opened.corp.clicks).toBe(f.corpMain.corp.clicks - 1);
  expect(opened.pendingChoice?.options.map((option) => option.value)).toEqual([
    f.sysop,
  ]);
  expect(getPlayerView(opened, "runner").pendingChoice).toBeUndefined();
  const recovered = choose(opened, "card_" + f.sysop);
  expect(recovered.corp.hq).toContain(f.sysop);
  expect(recovered.corp.archives).toContain(other);
  expect(
    getPlayerView(recovered, "runner").publicEvents.some(
      (event) => event.publicPayload.archivesRevealDefinitionIds === "564",
    ),
  ).toBe(true);
  assertReplay(f.corpMain, recovered);
});
