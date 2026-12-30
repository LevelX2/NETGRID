import { expect, it } from "vitest";
import {
  getPlayerView,
  validateGameState,
} from "../../../packages/engine/src/index";
import { assertReplay, choose } from "./fixture";
import { fakedHit } from "./faked-hit";

it("settles the seventh point before lethal damage, even with a cheap rez and no Sysop", () => {
  const direct = fakedHit({ credits: 0 });
  expect(direct.after.gameEndReason).toBe("bad_publicity_7");
  const { before, after, source } = fakedHit();
  expect(after.winner).toBeFalsy();
  expect(after.runner.coreDamage).toBe(0);
  for (const side of ["runner", "corp"] as const) {
    const opening = getPlayerView(after, side).publicEvents.at(
      -1,
    )!.publicPayload;
    expect(opening.runnerBadPublicityResponseOffered).toBe(1);
    expect(opening.badPublicityAdded).toBeUndefined();
    expect(opening.damageAmount).toBeUndefined();
    expect(opening.damageResolved).toBeUndefined();
  }
  expect(after.corp.badPublicity).toBe(6);
  expect(after.pendingChoice?.options.map((o) => o.id).sort()).toEqual([
    "decline",
    "rez:" + source,
  ]);
  for (const id of ["decline", "rez:" + source]) {
    const end = choose(after, id);
    expect(end.corp.credits).toBe(id === "decline" ? 1 : 0);
    expect(end.corp.badPublicity).toBe(7);
    expect(end.winner).toBe("runner");
    expect(end.gameEndReason).toBe("bad_publicity_7");
    expect(end.runner.coreDamage).toBe(direct.after.runner.coreDamage);
    expect(end.runner.credits).toBe(0);
    expect(end.pendingRunnerOnPlay).toBeUndefined();
    expect(end.eventLog.at(-1)?.publicPayload).toMatchObject({
      damageResolved: true,
      damageAmount: 2,
      damageType: "core",
      flatline: true,
      runnerBadPublicityApplied: 1,
    });
    assertReplay(before, end);
  }
});
it("only paid prevention keeps the seventh point off the board before flatline", () => {
  const { before, after, source, sysop } = fakedHit({
    credits: 2,
    sysopReady: true,
  });
  const rez = choose(after, "rez:" + source);
  expect(rez.runner.coreDamage).toBe(0);
  const end = choose(rez, "prevent:" + source + ":" + sysop);
  expect(end.corp.archives).toContain(sysop);
  expect(end.corp.credits).toBe(0);
  expect(end.corp.badPublicity).toBe(6);
  expect(end.winner).toBe("corp");
  expect(end.gameEndReason).toBe("flatline");
  expect(choose(rez, "decline").winner).toBe("runner");
  assertReplay(before, end);
});
it.each([true, false])(
  "keeps the Runner views identical through a reinforced pass (lethal=%s)",
  (lethal) => {
    const a = fakedHit({ hold: true, defense: true, lethal, points: 5 });
    const b = fakedHit({ hold: true, defense: false, lethal, points: 5 });
    expect(b.after.pendingChoice?.options.map((o) => o.id)).toEqual([
      "decline",
    ]);
    expect(a.after.pendingChoice?.options).toHaveLength(2);
    for (const step of ["before", "after"] as const)
      expect(getPlayerView(a[step], "runner")).toEqual(
        getPlayerView(b[step], "runner"),
      );
    const left = choose(a.after, "decline");
    const right = choose(b.after, "decline");
    expect(getPlayerView(left, "runner")).toEqual(
      getPlayerView(right, "runner"),
    );
    expect(left.corp.badPublicity).toBe(6);
    expect(left.winner).toBe(lethal ? "corp" : null);
    expect(left.eventLog.at(-1)?.publicPayload).toMatchObject({
      damageAmount: 2,
      damageType: "core",
      flatline: lethal,
      damageResolved: true,
    });
    if (!lethal) expect(left.runner.coreDamage).toBe(2);
    assertReplay(a.before, left);
    assertReplay(b.before, right);
  },
);
it("keeps the renewed window after rez and never repeats a passed attempt", () => {
  const { before, after, source } = fakedHit({ hold: true, lethal: false });
  const rez = choose(after, "rez:" + source);
  expect(rez.pendingChoice?.options.map((o) => o.id)).toEqual(["decline"]);
  const end = choose(rez, "decline");
  expect(end.runner.coreDamage).toBe(2);
  expect(end.winner).toBe("runner");
  expect(end.corp.credits).toBe(0);
  expect(end.pendingChoice).toBeFalsy();
  assertReplay(before, end);
});
it("rejects a missing paid continuation before answering", () => {
  const { after } = fakedHit({ lethal: false });
  delete after.pendingRunnerOnPlay;
  expect(validateGameState(after).errors).toContain(
    "runner_bad_publicity_progress_invalid",
  );
  expect(() => choose(after, "decline")).toThrow(
    "runner_bad_publicity_progress_invalid",
  );
});

it("only opens a first-damage draw when the game continues", () => {
  for (const points of [5, 6]) {
    const { before, after } = fakedHit({
      lethal: false,
      pharmacy: true,
      points,
    });
    const result = choose(after, "decline");
    expect(result.runner.coreDamage).toBe(2);
    if (points === 6) {
      expect(result.winner).toBe("runner");
      expect(result.pendingFirstDamageRewards).toBeUndefined();
      expect(result.pendingChoice).toBeFalsy();
      assertReplay(before, result);
    } else {
      expect(result.pendingChoice?.source).toBe("damage.first_suffered_draw");
      const drawn = choose(result, "draw");
      expect(drawn.runner.grip.length).toBeGreaterThan(
        result.runner.grip.length,
      );
      expect(drawn.runner.coreDamage).toBe(2);
      assertReplay(before, drawn);
    }
  }
});
