import { expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  scoreCorpAgendaForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, assertReplay, offer } from "../lobe-yank/fixture";
import {
  corpDeck,
  play as playRecall,
  pick as payRecall,
} from "../voluntary-recall/fixture";
import {
  runnerDeck as vidDeck,
  play as playVid,
  pick as pickVid,
} from "../vid-rights/fixture";
import {
  paid as insiderPaid,
  offers as insiderOffers,
} from "../insider-trading/fixture";
import { advance, installed, ready } from "../friend-of-a-friend/fixture";
import { buy, pugInstall } from "../pug-underwood/fixture";

it("uses the live remaining bad publicity after C034, and keeps physical score receipts despite point payment", () => {
  let s = createGameAfterSetup({
    seed: "cm-g6-publicity",
    corpDeck,
    runnerDeck: vidDeck,
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const recall = moveCorpCardToHq(s, 1034);
  const vid = moveRunnerCardToGrip(s, 1069);
  const corpScored = scoreCorpAgendaForTest(s, 1001);
  s.corp.badPublicity = 3;
  s.corp.credits = 10;
  const before = s;
  s = payRecall(playRecall(s, recall), 1);
  expect(s.cardInstances[corpScored]?.agendaPointsSpent).toBe(1);
  expect(s.corp.badPublicity).toBe(2);
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "forgo_action"),
  );
  s = toRunnerTurnFromCorpMain(s);
  const credits = s.runner.credits;
  s = playVid(s, vid);
  expect(s.pendingChoice?.options.map((o) => o.value).sort()).toEqual([
    0, 1, 2,
  ]);
  s = pickVid(s, 2);
  expect(s.corp.badPublicity).toBe(0);
  expect(s.runner.credits).toBe(credits + 6);
  assertReplay(before, s);

  const score = insiderPaid();
  const late = apply(score.after, insiderOffers(score.after, score.cards)[0]!);
  expect(late.runner.credits).toBe(24);
  expect(insiderOffers(late, score.cards)).toEqual([]);
  assertReplay(score.before, late);
});

it("combines temporary R036 Pug, the exact one-use R023 hardware action, and the R018 departure trigger", () => {
  const f = installed(ready({ choosePug: true, kelp: true }));
  expect(f.after.runner.rig.resources).toContain(f.pug);
  expect(f.after.runner.rig.resources).toContain(f.kelpId);
  const credits = f.after.runner.credits;
  const bought = buy(f.after, f.pug);
  expect(bought.runner.credits).toBe(credits - 1);
  const hardware = pugInstall(bought, f.hardware, true);
  expect(
    hardware.costs.reduce((sum, cost) => sum + (cost.clicks ?? 0), 0),
  ).toBe(0);
  const spent = apply(bought, hardware);
  expect(spent.runner.rig.hardware).toContain(f.hardware);
  expect(spent.runner.clicks).toBe(bought.runner.clicks);
  expect(
    getLegalActions(spent, "runner").some(
      (a) => a.payload?.runnerHardwareInstallGrant === true,
    ),
  ).toBe(false);
  const end = advance(spent, "runner");
  expect(end.runner.grip).toContain(f.pug);
  expect(end.runner.rig.resources).toContain(f.old);
  expect(end.runner.heap).toContain(f.kelpId);
  assertReplay(f.s, end);
});
