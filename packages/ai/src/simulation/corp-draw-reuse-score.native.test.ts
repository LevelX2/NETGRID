import {
  CARD_DEFINITIONS_BY_ID,
  createGameAfterSetup,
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
import { actions, play, read, verifyReplay } from "./corp-fort.test-support";

const first = 408; // Corporate War
const second = 415; // Hostile Takeover
const wall = 449; // Data Wall

function opening() {
  const standard = ORIGINALSET_DEFAULT_DECKS.corp;
  const start = createGameAfterSetup({
    seed: "native-same-fort-second-score",
    corpDeck: {
      ...standard,
      cards: [
        ...standard.cards.filter((c) => ![first, second, wall].includes(c.id)),
        { id: first, quantity: 1 },
        { id: second, quantity: 1 },
        { id: wall, quantity: 2 },
      ],
    },
    runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
  });
  const s = play(start, read(start, "corp", "mandatory_draw"));
  const f = RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpRemoteRoot(
      "r1",
      first,
      CARD_DEFINITIONS_BY_ID[first]!.advancementRequirement!,
    )
    .withRezzedCorpIceOnServer("r1", wall)
    .withCorpCardInHq(second);
  f.withCorpCredits(12).withRunnerCredits(0);
  const idx = s.corp.rd.findIndex(
    (id) => s.cardInstances[id]?.definitionId === wall,
  );
  expect(idx).toBeGreaterThanOrEqual(0);
  const spare = s.corp.rd.splice(idx, 1)[0]!;
  s.corp.hq.push(spare);
  s.cardInstances[spare]!.zone = { side: "corp", zone: "hq" };
  s.corp.clicks = 1; // Last Corp click: exactly the extra install crosses the boundary.
  expect(validateGameState(s).ok).toBe(true);
  return s;
}

function scenario(initial: GameState, reuse: boolean, attack = false) {
  let s = structuredClone(initial);
  const old = s.corp.servers.find((x) => x.id === "r1")!;
  const [agendaA] = old.root;
  const [oldWall] = old.ice;
  const [agendaB, newWall] = s.corp.hq;
  let fort = old.id,
    wallId = oldWall,
    passes = 0,
    installs = 0;
  let installCredits = 0,
    advanceCredits = 0;
  const step = (
    type: LegalAction["type"],
    side: Side = "corp",
    source?: string,
    site?: string,
  ) => (s = play(s, read(s, side, type, source, site)));
  const install = (id: string, site: string) => {
    const { credits, clicks } = s.corp;
    step("install_card", "corp", id, site);
    expect(s.corp.clicks).toBe(clicks - 1);
    installCredits += credits - s.corp.credits;
    installs++;
  };
  const pass = () => {
    step("end_turn");
    step("end_turn", "runner");
    step("mandatory_draw");
    passes++;
  };
  const readFort = (id: string) => s.corp.servers.find((x) => x.id === id)!;

  step("score_agenda", "corp", agendaA);
  expect(s.corp.scoreArea).toContain(agendaA);
  expect(s.corp.clicks).toBe(1);
  expect(readFort(old.id)).toMatchObject({ root: [], ice: [oldWall] });
  expect(
    read(s, "corp", "install_card", agendaB, old.id).payload?.placement,
  ).toBe("root");
  if (!reuse) {
    install(newWall!, "new_remote");
    fort = s.corp.servers.find((x) => x.ice.includes(newWall!))!.id;
    wallId = newWall;
    expect(fort).not.toBe(old.id);
    pass();
  }
  install(agendaB!, fort);
  expect(readFort(fort)).toMatchObject({ root: [agendaB], ice: [wallId] });
  expect(readFort(old.id).ice).toEqual([oldWall]);
  if (attack) {
    step("end_turn");
    step("start_run", "runner", undefined, fort);
    const credits = s.corp.credits;
    if (!reuse) step("rez_ice", "corp", wallId);
    expect(s.corp.credits).toBe(credits - (reuse ? 0 : 1));
    expect(s.cardInstances[wallId!]!.rezzed).toBe(true);
    for (let i = 0; i < 6 && s.run; i++) step("continue_run", "runner");
    expect(s.run).toBeUndefined();
    expect(s.eventLog.at(-1)?.publicPayload.result).toBe("ended");
    expect(readFort(fort).root).toEqual([agendaB]);
    expect(getPlayerView(s, "runner").own.agendaPoints).toBe(0);
  } else {
    for (
      let i = 0;
      i < 6 && !actions(s, "corp", "score_agenda", agendaB).length;
      i++
    ) {
      if (!s.corp.clicks) pass();
      const credits = s.corp.credits;
      step("advance_card", "corp", agendaB);
      advanceCredits += credits - s.corp.credits;
    }
    step("score_agenda", "corp", agendaB);
    expect(s.corp.scoreArea).toEqual([agendaA, agendaB]);
    expect(readFort(fort)).toMatchObject({ root: [], ice: [wallId] });
  }
  verifyReplay(initial, s);
  return { passes, installs, installCredits, advanceCredits };
}

it("saves a Corp turn by keeping the scored fort", () => {
  const start = opening();
  expect(scenario(start, true)).toEqual({
    passes: 1,
    installs: 1,
    installCredits: 0,
    advanceCredits: 3,
  });
  expect(scenario(start, false)).toEqual({
    passes: 2,
    installs: 2,
    installCredits: 0,
    advanceCredits: 3,
  });
});

it.each([true, false])(
  "stops a prescribed attack on the second agenda (reuse %s)",
  (reuse) => {
    scenario(opening(), reuse, true);
  },
);
