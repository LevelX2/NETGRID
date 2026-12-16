import { getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../index";
import { expect, it } from "vitest";
import { toCorpTurnFromRunnerMain, toRunnerTurnFromCorpMain } from "../test-fixtures/mechanic-smoke-fixtures";
import { shuntFixture, reachCentralBreach, passAllAccess, installShuntAfterHq } from "../../../../tests/cards/central-access-shunt/fixture";

it("requires a real successful HQ run in the current turn and pays the full hardware cost", () => {
  const f = shuntFixture();
  const offer = (state: typeof f.state) => getLegalActions(state, "runner").find((a) => a.type === "install_card" && a.source === f.source);
  expect(offer(f.state)).toBeUndefined();
  const rdOnly = passAllAccess(reachCentralBreach(f.state, "rd"));
  expect(offer(rdOnly)).toBeUndefined();
  const { returned, installed } = installShuntAfterHq(f);
  expect(returned.runnerTurnFlags?.successfulHqRunThisTurn).toBe(true);
  expect(returned.runnerTurnFlags?.successfulRdRunThisTurn).toBeFalsy();
  expect(offer(returned)?.costs).toEqual(expect.arrayContaining([expect.objectContaining({ credits: 5 })]));
  expect(installed.runner.credits).toBe(returned.runner.credits - 5);
  expect(installed.runner.rig.hardware).toContain(f.source);
  const nextRunnerTurn = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(returned));
  expect(nextRunnerTurn.runnerTurnFlags?.successfulHqRunThisTurn).toBeFalsy();
  expect(offer(nextRunnerTurn)).toBeUndefined();
});
it("keeps F&E as the successful run and root, but replaces only its cards with random HQ cards", () => {
  const f = shuntFixture();
  const { installed } = installShuntAfterHq(f);
  // An HQ-specific extra access is not a successful R&D-run bonus.
  installed.purgeableRunnerVirusCounters = { corp: { vienna: 2 } };
  const branch = reachCentralBreach(installed, "rd");
  expect(branch.run!.attackedServerId).toBe("rd");
  expect(branch.run!.successful).toBe(true);
  expect(branch.runnerTurnFlags?.successfulRdRunThisTurn).toBe(true);
  const breach = branch.run!.breach!;
  expect(breach.serverId).toBe("rd");
  expect(breach.pileServerId).toBe("hq");
  expect(breach.queue).toHaveLength(2);
  expect(breach.queue[0]).toMatchObject({ zone: "remote_root", serverId: "rd", cardInstanceId: f.rdRoot });
  expect(breach.queue.some((e) => e.cardInstanceId === f.hqRoot)).toBe(false);
  const concealed = breach.queue[1]!;
  expect(concealed).toMatchObject({ zone: "hq", serverId: "hq", hiddenInfo: true });
  expect(installed.corp.hq).toContain(concealed.cardInstanceId);
  expect(branch.randomCounter - installed.randomCounter).toBe(1);
  expect(branch.randomDrawRecords.at(-1)?.purpose[0]).toBe(10);
  expect(JSON.stringify(getPlayerView(branch, "runner"))).not.toContain(concealed.cardInstanceId);
  const finished = passAllAccess(branch);
  expect(validateGameState(finished).ok).toBe(true);
  expect(replayEvents(installed, finished.eventLog.slice(installed.eventLog.length)).actualFinalStateHash).toBe(hashState(finished));
  const events = finished.eventLog.slice(installed.eventLog.length).flatMap((e) => e.publicPayload.resolvedEffects ?? []);
  expect(events.filter((e) => e.reason === "runner_central_pile_shunt")).toMatchObject([{ attackedServerId: "rd", serverId: "rd", accessServerId: "hq" }]);
});
