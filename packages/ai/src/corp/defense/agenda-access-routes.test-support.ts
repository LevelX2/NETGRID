import { expect } from "vitest";
import { getPlayerView, hashState, validateGameState } from "@netgrid/engine";
import { installRunnerProgramForTest } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "@netgrid/shared";
import { agendaRiskFixture } from "../score/agenda-risk.native.test-support";
import { compareCorpAgendaInstallWindow } from "../score/score-agenda-window-comparison";
import {
  play,
  read,
  verifyReplay,
} from "../../simulation/corp-fort.test-support";
import { assessCorpAgendaWindowRisk } from "./corp-agenda-window-risk";
import {
  readCorpCentralAgendaExposure,
  readCorpPublicOffServerAccessThreat,
} from "./corp-central-defense-facts-adapter";

type Program = 274 | 701;

export function visibleRoute(
  program: Program,
  installed: boolean,
  winnable = false,
) {
  const redirect = program === 274;
  // The moderator positions leave the Corp only two or four points.
  // In the controls only the Corp score area gains extra agenda copies.
  const corpScoreAgendas = winnable ? (redirect ? 3 : 2) : 0;
  let before!: GameState;
  let source: string | undefined;
  const game = agendaRiskFixture({
    name: "route" + program,
    credits: 20,
    agendaCount: 4 + corpScoreAgendas,
    corpScoreAgendas,
    agendasInHq: redirect ? 1 : 2,
    handIceCount: 0,
    runnerScoreAgendas: redirect ? 3 : 2,
    iceDefinitionId: redirect ? 473 : 457,
    ...(redirect
      ? { runnerProgramId: 274 }
      : {
          runnerDeckCards: [
            { id: 233, quantity: 20 },
            { id: 701, quantity: 20 },
          ],
        }),
    initializeRunner(s) {
      if (!redirect) {
        installRunnerProgramForTest(s, 233);
        s.runner.credits = 0;
      }
      if (installed) {
        source = installRunnerProgramForTest(s, program);
        if (redirect) s.runner.memoryUsed = 2;
      }
      before = structuredClone(s);
    },
  });
  game.installIce("hq");
  expect(validateGameState(before).ok).toBe(true);
  expect(validateGameState(game.state).ok).toBe(true);
  return { game, before, source };
}

// Bind the two forecasts to the very same pre-decision input. Then
// execute each legal branch separately, including the native turn end.
export function compareRouteBranches(scene: ReturnType<typeof visibleRoute>) {
  const { game, before } = scene;
  const original = hashState(game.state);
  const input = game.input();
  const entry = readCorpPublicOffServerAccessThreat(input, "archives");
  const hq = readCorpCentralAgendaExposure(input, "hq");
  const waiting = assessCorpAgendaWindowRisk(input);
  const wait = play(game.state, read(game.state, "corp", "end_turn"));
  expect(assessCorpAgendaWindowRisk(game.input(wait))).toEqual(waiting);
  verifyReplay(before, wait);
  const installs = input.legalActions
    .filter(
      (a) =>
        a.type === "install_card" &&
        a.payload?.placement === "root" &&
        a.payload.serverId === "new_remote",
    )
    .map((action) => {
      const comparison = compareCorpAgendaInstallWindow(input, action, 0);
      if (comparison.knowledge !== "known") throw Error(comparison.reason);
      const install = play(
        game.state,
        read(game.state, "corp", "install_card", action.source, "new_remote"),
      );
      const after = play(install, read(install, "corp", "end_turn"));
      expect(comparison.before).toEqual(waiting);
      expect(comparison.actionId).toBe(action.actionId);
      expect(
        assessCorpAgendaWindowRisk(
          game.input(after),
          comparison.reservedScoreCredits,
        ),
      ).toEqual(comparison.after);
      verifyReplay(before, after);
      return { action, comparison, after };
    });
  expect(installs.length).toBeGreaterThan(0);
  expect(hashState(game.state)).toBe(original);
  return { entry, hq, wait, installs };
}

// Controlled commands, not a claim about the Runner's chosen policy.
export function playVisibleAttack(
  scene: ReturnType<typeof visibleRoute>,
  program: Program,
  mode: "active" | "direct" | "none",
) {
  const { game, before, source } = scene;
  const redirect = program === 274;
  const entry = redirect && mode !== "direct" ? "archives" : "hq";
  const points = () => getPlayerView(game.state, "runner").own.agendaPoints;
  const initial = points();
  game.perform("end_turn");
  if (!redirect) {
    game.perform("gain_credit", () => true, "runner");
    game.perform("gain_credit", () => true, "runner");
    expect(game.state.runner.credits).toBe(2);
  }
  const clicks = game.state.runner.clicks;
  if (mode === "active") {
    expect(source).toBeDefined();
    game.perform(
      "activated_card_ability",
      (a) =>
        a.source === source &&
        (redirect
          ? a.payload?.accessServerId === "hq"
          : a.payload?.serverId === "hq"),
      "runner",
    );
    if (!redirect)
      expect(game.state.cardInstances[source!]!.maintenance).toBe(true);
  } else
    game.perform("start_run", (a) => a.payload?.serverId === entry, "runner");
  expect(game.state.runner.clicks).toBe(clicks - 1);
  if (!redirect || mode !== "none")
    expect(game.state.run?.attackedServerId).toBe(entry);
  if (redirect && mode === "active")
    expect(game.state.run?.accessServerOverride).toBe("hq");
  if (entry === "hq") {
    game.perform("rez_ice");
    if (!redirect) {
      game.perform("pump_breaker", () => true, "runner");
      expect(game.state.runner.credits).toBe(1);
      game.perform("break_subroutine", () => true, "runner");
      expect(game.state.runner.credits).toBe(0);
    }
    game.perform("continue_run", () => true, "runner");
    if (!redirect) game.perform("continue_run", () => true, "runner");
  }
  const stolen = redirect
    ? mode === "active"
      ? 1
      : 0
    : mode === "active"
      ? 2
      : 1;
  if (stolen) expect(game.state.run?.accessCount).toBe(stolen === 2 ? 3 : 1);
  for (let i = 0; i < stolen; i++) {
    game.perform("access_card", () => true, "runner");
    game.perform("steal_agenda", () => true, "runner");
  }
  expect(game.state.run).toBeUndefined();
  expect(points() - initial).toBe(stolen * 2);
  expect(game.state.winner).toBe(mode === "active" ? "runner" : null);
  expect(validateGameState(game.state).ok).toBe(true);
  verifyReplay(before, game.state);
  return {
    initial,
    points: points(),
    stolen: points() - initial,
    hash: hashState(game.state),
  };
}
