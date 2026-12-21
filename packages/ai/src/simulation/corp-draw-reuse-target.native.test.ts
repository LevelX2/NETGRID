import {
  CARD_DEFINITIONS_BY_ID,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { play, read, verifyReplay } from "./corp-fort.test-support";

const first = 408; // Corporate War
const second = 415; // Hostile Takeover
const wall = 449; // Data Wall

const gate = 473,
  dwarf = 233,
  hqAgenda = 419,
  hqNonAgenda = 457;
const points = (id: number) => CARD_DEFINITIONS_BY_ID[id]!.agendaPoints!;

function opening(hasAgenda: boolean) {
  const standard = ORIGINALSET_DEFAULT_DECKS.corp;
  const ids = [first, second, wall, gate, hqAgenda, hqNonAgenda];
  const runner = ORIGINALSET_DEFAULT_DECKS.runner;
  const start = createGameAfterSetup({
    seed: "native-last-wall-or-hq",
    corpDeck: {
      ...standard,
      cards: [
        ...standard.cards.filter((c) => !ids.includes(c.id)),
        ...ids.map((id) => ({ id, quantity: 1 })),
      ],
    },
    runnerDeck: {
      ...runner,
      cards: [
        ...runner.cards.filter((c) => c.id !== dwarf),
        { id: dwarf, quantity: 1 },
      ],
    },
  });
  const s = play(start, read(start, "corp", "mandatory_draw"));
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpRemoteRoot(
      "r1",
      first,
      CARD_DEFINITIONS_BY_ID[first]!.advancementRequirement!,
    )
    .withRezzedCorpIceOnServer("r1", wall)
    .withCorpCardInHq(second)
    .withCorpCardInHq(gate)
    .withCorpCardInHq(hasAgenda ? hqAgenda : hqNonAgenda)
    .withRunnerProgramInstalled(dwarf)
    .withCorpCredits(12)
    .withRunnerCredits(5);
  s.corp.clicks = 2;
  expect(validateGameState(s).ok).toBe(true);
  expect(
    getPlayerView(s, "corp").opponent.rig?.map((c) => c.definitionId),
  ).toEqual([dwarf]);
  return s;
}

function line(
  initial: GameState,
  protection: "hq" | "r1",
  target: "hq" | "r1",
) {
  let s = structuredClone(initial);
  const old = s.corp.servers.find((x) => x.id === "r1")!;
  const [agendaA] = old.root;
  const [agendaB, newIce, hqCard] = s.corp.hq;
  const step = (
    side: Side,
    type: LegalAction["type"],
    source?: string,
    site?: string,
  ) => (s = play(s, read(s, side, type, source, site)));
  step("corp", "score_agenda", agendaA);
  step("corp", "install_card", agendaB, old.id);
  const before = s.corp.credits;
  expect(s.corp.clicks).toBe(1);
  step("corp", "install_card", newIce, protection);
  const install = before - s.corp.credits;
  expect(s.corp).toMatchObject({ clicks: 0, hq: [hqCard] });
  step("corp", "end_turn");
  const runnerClicks = s.runner.clicks;
  step("runner", "start_run", undefined, target);
  const funding = s.corp.credits;
  if (protection === target) step("corp", "rez_ice", newIce);
  const choices = [
    "break_subroutine",
    "access_card",
    "steal_agenda",
    "decline_trash",
    "continue_run",
  ] as const;
  let accesses = 0;
  for (let i = 0; i < 10 && s.run; i++) {
    const legal = getLegalActions(s, "runner");
    const a = choices
      .map((name) => legal.find((x) => x.type === name))
      .find(Boolean);
    if (!a)
      throw Error(s.timingPoint + ": " + legal.map((x) => x.type).join(","));
    if (a.type === "access_card") accesses++;
    s = play(s, a);
  }
  expect(s.run).toBeUndefined();
  expect(s.runner.clicks).toBe(runnerClicks - 1);
  if (!accesses) expect(s.eventLog.at(-1)?.publicPayload.result).toBe("ended");
  verifyReplay(initial, s);
  return {
    install,
    rez: funding - s.corp.credits,
    accesses,
    runner: 5 - s.runner.credits,
    points: getPlayerView(s, "runner").own.agendaPoints,
  };
}

it.each([false, true])(
  "measures each attack independently (agenda in HQ %s)",
  (hasAgenda) => {
    const start = opening(hasAgenda);
    for (const protection of ["hq", "r1"] as const)
      for (const target of ["hq", "r1"] as const) {
        const defended = protection === target;
        expect(line(start, protection, target)).toEqual({
          install: protection === "r1" ? 1 : 0,
          rez: defended ? 2 : 0,
          accesses: defended ? 0 : 1,
          runner: !defended && target === "r1" ? 1 : 0,
          points: defended
            ? 0
            : target === "r1"
              ? points(second)
              : hasAgenda
                ? points(hqAgenda)
                : 0,
        });
      }
  },
);
