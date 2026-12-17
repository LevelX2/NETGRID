import { getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../index";
import { expect, it } from "vitest";
import { apply, toCorpTurnFromRunnerMain, toRunnerTurnFromCorpMain } from "../test-fixtures/mechanic-smoke-fixtures";
import { addRunnerHandCard } from "../../../../tests/cards/electronic-interference/fixture";
import { hqAccessShunt, rdAccessShunt, shuntFixture, reachCentralBreach, passAllAccess, installShuntAfterRd } from "../../../../tests/cards/central-access-shunt/fixture";

it("requires a real successful R&D run in this turn, not HQ, and pays five", () => {
  const f = shuntFixture("rd-prerequisite", rdAccessShunt);
  const offer = (state: typeof f.state) => getLegalActions(state, "runner").find((a) => a.type === "install_card" && a.source === f.source);
  expect(offer(f.state)).toBeUndefined();
  expect(offer(passAllAccess(reachCentralBreach(f.state, "hq")))).toBeUndefined();
  const { returned, installed } = installShuntAfterRd(f);
  expect(returned.runnerTurnFlags?.successfulRdRunThisTurn).toBe(true);
  expect(returned.runnerTurnFlags?.successfulHqRunThisTurn).toBeFalsy();
  expect(offer(returned)?.costs).toEqual(expect.arrayContaining([expect.objectContaining({ credits: 5 })]));
  expect(installed.runner.credits).toBe(returned.runner.credits - 5);
  expect(offer(toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(returned)))).toBeUndefined();
});

it("uses the ordered R&D cards without a random HQ sample and keeps only the HQ root", () => {
  const f = shuntFixture("rd-ordered", rdAccessShunt);
  const { installed } = installShuntAfterRd(f);
  installed.purgeableRunnerVirusCounters = { corp: { vienna: 1 } };
  const reached = reachCentralBreach(installed, "hq");
  expect(reached.run).toMatchObject({ attackedServerId: "hq", successful: true });
  const breach = reached.run!.breach!;
  expect(breach.serverId).toBe("hq");
  expect(breach.pileServerId).toBe("rd");
  expect(breach.queue[0]).toMatchObject({ zone: "remote_root", serverId: "hq", cardInstanceId: f.hqRoot });
  expect(breach.queue.some((e) => e.cardInstanceId === f.rdRoot)).toBe(false);
  expect(breach.queue.slice(1).map((e) => [e.zone, e.serverId, e.cardInstanceId])).toEqual(
    installed.corp.rd.slice(0, 2).map((id) => ["rd", "rd", id]),
  );
  expect(reached.randomCounter).toBe(installed.randomCounter);
  expect(JSON.stringify(getPlayerView(reached, "runner"))).not.toContain(installed.corp.rd[0]);
  const ended = passAllAccess(reached);
  expect(validateGameState(ended).ok).toBe(true);
  expect(replayEvents(installed, ended.eventLog.slice(installed.eventLog.length)).actualFinalStateHash).toBe(hashState(ended));
});

it("with both shunts actually installed swaps either pile once without relabeling run success", () => {
  const f = shuntFixture("both-installed", rdAccessShunt);
  const second = "native-second-hq-access-shunt";
  addRunnerHandCard(f.state, second, hqAccessShunt);
  const rd = installShuntAfterRd(f).installed;
  const hqBreach = reachCentralBreach(rd, "hq");
  expect(hqBreach.run!.breach!.pileServerId).toBe("rd");
  const afterHq = passAllAccess(hqBreach);
  expect(afterHq.runnerTurnFlags?.successfulHqRunThisTurn).toBe(true);
  const both = apply(afterHq, "runner", (a) => a.type === "install_card" && a.source === second);
  const fresh = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(both));
  const rdAgain = reachCentralBreach(fresh, "rd");
  expect(rdAgain.run!.breach).toMatchObject({ serverId: "rd", pileServerId: "hq" });
  expect(rdAgain.runnerTurnFlags?.successfulHqRunThisTurn).toBeFalsy();
  const hqAgain = reachCentralBreach(passAllAccess(rdAgain), "hq");
  expect(hqAgain.run!.breach).toMatchObject({ serverId: "hq", pileServerId: "rd" });
  const shunts = hqAgain.eventLog.slice(fresh.eventLog.length)
    .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
    .filter((e) => e.reason === "runner_central_pile_shunt");
  expect(shunts.map((e) => [e.sourceDefinitionId, e.serverId, e.accessServerId])).toEqual(
    [[hqAccessShunt, "rd", "hq"], [rdAccessShunt, "hq", "rd"]],
  );
  expect(replayEvents(fresh, hqAgain.eventLog.slice(fresh.eventLog.length)).actualFinalStateHash).toBe(hashState(hqAgain));
});
