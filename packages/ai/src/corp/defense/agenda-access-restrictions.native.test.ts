import { expect, it } from "vitest";
import { getLegalActions, validateGameState } from "@netgrid/engine";
import {
  installRunnerProgramCopyForTest,
  moveCorpCardToArchives,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";
import {
  finishRun,
  accessSource,
} from "../../../../../tests/chrysalid-matrix/remote-retinal-scan/fixture";
import {
  play,
  read,
  verifyReplay,
} from "../../simulation/corp-fort.test-support";
import { agendaRiskFixture } from "../score/agenda-risk.native.test-support";
import { assessCorpAgendaWindowRisk } from "./corp-agenda-window-risk";

function restricted(entry: "hq" | "archives" | "r1") {
  const trap = entry === "r1" ? 1011 : 1017;
  let before!: GameState;
  let redirect!: string;
  const game = agendaRiskFixture({
    name: "restricted-" + entry,
    credits: 20,
    handIceCount: 0,
    agendaCount: 3,
    agendasInHq: 3,
    additionalCorpCards: [{ definitionId: trap, zone: "hq" }],
    runnerDeckCards: [
      { id: 274, quantity: 20 },
      { id: 701, quantity: 20 },
    ],
    initializeRunner(s) {
      redirect = installRunnerProgramCopyForTest(s, 274);
      installRunnerProgramCopyForTest(s, 701);
      s.runner.memoryUsed = 3;
      if (entry === "archives") moveCorpCardToArchives(s, trap, false);
      before = structuredClone(s);
    },
  });
  game.installIce(entry === "hq" ? "rd" : "hq");
  const source = (
    entry === "archives" ? game.state.corp.archives : game.state.corp.hq
  ).find((id) => game.state.cardInstances[id]!.definitionId === trap)!;
  if (entry !== "archives")
    game.perform(
      "install_card",
      (a) =>
        a.source === source &&
        a.payload?.serverId === (entry === "r1" ? "new_remote" : entry),
    );
  game.perform("end_turn");
  const state = finishRun(
    accessSource({ state: game.state, serverId: entry, source }),
    entry === "archives" ? undefined : source,
  );
  expect(validateGameState(state).ok).toBe(true);
  verifyReplay(before, state);
  const gain = (s: GameState) => play(s, read(s, "runner", "gain_credit"));
  const last = gain(gain(state));
  expect(last.runner.clicks).toBe(1);
  verifyReplay(before, last);
  const legal = getLegalActions(last, "runner");
  const viaArchives = legal.find(
    (a) => a.source === redirect && a.type === "activated_card_ability",
  );
  return { before, last, state, viaArchives, legal, input: game.input };
}

it.each(["hq", "archives"] as const)(
  "checks the prohibited entry %s independently of the HQ pile",
  (entry) => {
    const { before, last, viaArchives, legal, input } = restricted(entry);
    expect(
      legal.some(
        (a) => a.type === "start_run" && a.payload?.serverId === entry,
      ),
    ).toBe(false);
    expect(!!viaArchives).toBe(entry === "hq");
    const risk = assessCorpAgendaWindowRisk(input(last));
    expect(risk).toMatchObject({
      knowledge: "known",
      runnerClicks: 1,
      maximumAccessiblePoints: entry === "hq" ? 2 : 0,
    });
    if (entry === "hq") {
      const next = play(last, viaArchives!);
      expect(next.run?.accessServerOverride).toBe("hq");
      const end = finishRun(next);
      expect(end.runner.scoreArea.length - last.runner.scoreArea.length).toBe(
        1,
      );
      verifyReplay(before, end);
    }
  },
);

it("distinguishes a possible release after another run from a locked last click", () => {
  const { before, state, last, viaArchives, input } = restricted("r1");
  expect(state.runnerRunDestinationLock?.serverId).toBe("r1");
  expect(assessCorpAgendaWindowRisk(input(state))).toMatchObject({
    knowledge: "unknown",
    reason: "run_entry_release_uncertain",
  });
  expect(viaArchives).toBeUndefined();
  expect(assessCorpAgendaWindowRisk(input(last))).toMatchObject({
    knowledge: "known",
    runnerClicks: 1,
    maximumAccessiblePoints: 0,
  });
  const freed = finishRun(
    play(state, read(state, "runner", "start_run", undefined, "r1")),
  );
  expect(freed.runnerRunDestinationLock).toBeUndefined();
  expect(assessCorpAgendaWindowRisk(input(freed))).toMatchObject({
    knowledge: "known",
    maximumAccessiblePoints: 4,
  });
  verifyReplay(before, freed);
});
