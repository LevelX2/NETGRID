import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { expect, it, onTestFinished } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import type { CorpAgendaProbe } from "../plans/corp-agenda-probe";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { requireCorpDomain } from "./corp-ice-competition";
import { simulationEngineRuntimeOptions } from "./engine-selection";

const wall = 449;
const agenda = 408;
const standard = ORIGINALSET_DEFAULT_DECKS.corp;
const corpDeck = {
  ...standard,
  cards: [
    ...standard.cards.filter((card) => card.id !== wall && card.id !== agenda),
    { id: wall, quantity: 2 },
    { id: agenda, quantity: 1 },
  ],
};

function opening() {
  const state = createGameAfterSetup({
    seed: "corp-draw-tie-two-data-walls",
    corpDeck,
    runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
  });
  const s = play(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(agenda)
    .withCorpCardInHq(wall)
    .withCorpCredits(5)
    .withRunnerCredits(0);
  const idx = s.corp.rd.findIndex(
    (id) => s.cardInstances[id]?.definitionId === wall,
  );
  expect(idx).toBeGreaterThanOrEqual(0);
  const second = s.corp.rd.splice(idx, 1)[0]!;
  s.corp.hq.push(second);
  s.cardInstances[second]!.zone = { side: "corp", zone: "hq" };
  expect(validateGameState(s).ok).toBe(true);
  return s;
}

function inspect(state: GameState) {
  releaseAiMatchRuntime(state.matchId);
  const before = hashState(state);
  const cards = corpDeck.cards.map(({ id: cardId, quantity }) => ({
    cardId,
    quantity,
  }));
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: { deckSnapshotId: corpDeck.id, side: "corp", cards },
  });
  const probe: CorpAgendaProbe = { strategy: {} };
  chooseAiAction(input, {
    ...simulationEngineRuntimeOptions(state, "corp"),
    corpAgendaProbe: probe,
  });
  expect(hashState(state)).toBe(before);
  return requireCorpDomain(probe.strategy!).legalIce;
}

function line(initial: GameState, swap: boolean, target: "rd" | "remote") {
  let s = structuredClone(initial);
  onTestFinished(() => releaseAiMatchRuntime(s.matchId));
  const [agendaId, a, b] = s.corp.hq;
  const [central, remote] = swap ? [b!, a!] : [a!, b!];
  expect(central).not.toBe(remote);
  const step = (x: LegalAction) => (s = play(s, x));
  const install = (id: string, fort: string) =>
    read(s, "corp", "install_card", id, fort);
  const quote = (x: LegalAction) =>
    x.costs.map(({ clicks, credits }) => [clicks ?? 0, credits ?? 0]);
  const start = { credits: s.corp.credits, clicks: s.corp.clicks };
  const bindings = inspect(s);
  for (const fort of ["rd", "new_remote"]) {
    const x = install(central, fort);
    const y = install(remote, fort);
    expect(x.actionId).not.toBe(y.actionId);
    expect(quote(x)).toEqual(quote(y));
    if (fort === "rd")
      for (const z of [x, y])
        expect(bindings).toContainEqual(
          expect.objectContaining({
            actionId: z.actionId,
            ice: z.source,
            fort,
          }),
        );
  }
  step(install(central, "rd"));
  expect(s.corp.hq).toEqual([agendaId, remote]);
  step(install(remote, "new_remote"));
  const fort = s.corp.servers.find((x) => x.ice.includes(remote))!;
  expect(fort.kind).toBe("remote");
  step(install(agendaId!, fort.id));
  expect(s.corp.servers.find((x) => x.id === "rd")?.ice).toEqual([central]);
  expect(s.corp.servers.find((x) => x.id === fort.id)?.root).toEqual([
    agendaId,
  ]);
  expect(s.corp.credits).toBe(start.credits);
  expect(s.corp.clicks).toBe(start.clicks - 3);
  step(read(s, "corp", "end_turn"));
  const before = { credits: s.runner.credits, clicks: s.runner.clicks };
  const site = target === "rd" ? "rd" : fort.id;
  const ice = target === "rd" ? central : remote;
  step(read(s, "runner", "start_run", undefined, site));
  const rez = read(s, "corp", "rez_ice", ice);
  expect(quote(rez)).toEqual([[0, 1]]);
  step(rez);
  for (let i = 0; i < 6 && s.run; i++) step(read(s, "runner", "continue_run"));
  expect(s.run).toBeUndefined();
  expect(s.eventLog.at(-1)?.publicPayload).toMatchObject({
    actionType: "continue_run",
    result: "ended",
  });
  expect(s.corp.credits).toBe(start.credits - 1);
  expect(s.runner.credits).toBe(before.credits);
  expect(s.runner.clicks).toBe(before.clicks - 1);
  const points = (["corp", "runner"] as const).map(
    (side) => getPlayerView(s, side).own.agendaPoints,
  );
  expect(points).toEqual([0, 0]);
  verifyReplay(initial, s);
  return [points, s.corp.credits, s.runner.credits, s.runner.clicks];
}

it.each(["rd", "remote"] as const)(
  "keeps native %s defense equivalent without aliasing the two copies",
  (target) => {
    const initial = opening();
    expect(line(initial, false, target)).toEqual(line(initial, true, target));
  },
);
