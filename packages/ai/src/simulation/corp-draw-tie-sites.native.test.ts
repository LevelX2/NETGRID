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

const wall = 449;
const gate = 473;
const dwarf = 233;
const agenda = 408;

function deck(base: typeof ORIGINALSET_DEFAULT_DECKS.corp, ids: number[]) {
  return {
    ...base,
    cards: [
      ...base.cards.filter((card) => !ids.includes(card.id)),
      ...ids.map((id) => ({ id, quantity: 1 })),
    ],
  };
}

function position(breaker: boolean) {
  const start = createGameAfterSetup({
    seed: "different-ice-equal-reserve",
    corpDeck: deck(ORIGINALSET_DEFAULT_DECKS.corp, [agenda, wall, gate]),
    runnerDeck: deck(ORIGINALSET_DEFAULT_DECKS.runner, [dwarf]),
  });
  const s = play(start, read(start, "corp", "mandatory_draw"));
  const f = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(agenda)
    .withCorpCardInHq(wall)
    .withCorpCardInHq(gate)
    .withCorpCredits(5)
    .withRunnerCredits(5);
  if (breaker) f.withRunnerProgramInstalled(dwarf);
  // A non-agenda R&D top is fixture-only. The scripted runner does not use it.
  const slot = s.corp.rd.findIndex(
    (id) =>
      CARD_DEFINITIONS_BY_ID[s.cardInstances[id]!.definitionId!]?.type ===
      "ice",
  );
  expect(slot).toBeGreaterThanOrEqual(0);
  s.corp.rd.unshift(s.corp.rd.splice(slot, 1)[0]!);
  expect(validateGameState(s).ok).toBe(true);
  expect(
    getPlayerView(s, "corp").opponent.rig?.map((c) => c.definitionId) ?? [],
  ).toEqual(breaker ? [dwarf] : []);
  return s;
}

function line(initial: GameState, wallAtRd: boolean, target: "rd" | "remote") {
  let s = structuredClone(initial);
  const [agendaId, wallId, gateId] = s.corp.hq;
  const [rdIce, remoteIce] = (
    wallAtRd ? [wallId, gateId] : [gateId, wallId]
  ) as [string, string];
  const step = (
    type: LegalAction["type"],
    side: Side,
    source?: string,
    site?: string,
  ) => (s = play(s, read(s, side, type, source, site)));
  step("install_card", "corp", rdIce, "rd");
  step("install_card", "corp", remoteIce, "new_remote");
  const remote = s.corp.servers.find((fort) => fort.ice.includes(remoteIce))!;
  step("install_card", "corp", agendaId, remote.id);
  expect(s.corp).toMatchObject({ credits: 5, clicks: 0 });
  step("end_turn", "corp");
  const before = s.runner.clicks;
  const ice = target === "rd" ? rdIce : remoteIce;
  step("start_run", "runner", undefined, target === "rd" ? "rd" : remote.id);
  step("rez_ice", "corp", ice);
  expect(s.cardInstances[ice]?.rezzed).toBe(true);
  let accessed = false;
  let stopped = false;
  const choices = [
    "break_subroutine",
    "access_card",
    "steal_agenda",
    "decline_trash",
    "continue_run",
  ] as const;
  for (let i = 0; i < 10 && s.run; i++) {
    const legal = getLegalActions(s, "runner");
    const action = choices
      .map((name) => legal.find((a) => a.type === name))
      .find(Boolean);
    if (!action)
      throw Error(
        "Run blocked at " +
          s.timingPoint +
          ": " +
          legal.map((a) => a.type).join(","),
      );
    accessed ||= action.type === "access_card";
    s = play(s, action);
    stopped ||= s.eventLog.at(-1)?.publicPayload.result === "ended";
  }
  expect(s.run).toBeUndefined();
  expect(s.runner.clicks).toBe(before - 1);
  verifyReplay(initial, s);
  return {
    accessed,
    stopped: stopped && !accessed,
    rez: 5 - s.corp.credits,
    runner: 5 - s.runner.credits,
    points: getPlayerView(s, "runner").own.agendaPoints,
  };
}

it.each([false, true])(
  "distinguishes the fort behind the wall when visible Dwarf is %s",
  (breaker) => {
    const base = position(breaker);
    const rez = (id: number) => CARD_DEFINITIONS_BY_ID[id]!.rezCost!;
    for (const swap of [false, true]) {
      const rd = line(base, swap, "rd");
      const remote = line(base, swap, "remote");
      expect(rd.rez + remote.rez).toBe(rez(wall) + rez(gate));
      for (const result of [rd, remote]) {
        const wallHere = (result === rd) === swap;
        const through = wallHere && breaker;
        expect(result).toEqual({
          accessed: through,
          stopped: !through,
          rez: rez(wallHere ? wall : gate),
          runner: through ? 1 : 0,
          points:
            through && result === remote
              ? CARD_DEFINITIONS_BY_ID[agenda]!.agendaPoints
              : 0,
        });
      }
    }
  },
);
